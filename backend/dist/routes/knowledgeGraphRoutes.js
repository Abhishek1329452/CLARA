import express from 'express';
import { optionalAuth } from '../middleware/auth.js';
import { getKnowledgeGraph } from '../services/supabaseAdmin.js';
const router = express.Router();
// GET /api/knowledge-graph - Get the complete knowledge graph
router.get('/', optionalAuth, async (req, res) => {
    try {
        const { limit, node_type, search } = req.query;
        const graph = await getKnowledgeGraph();
        let { nodes, edges } = graph;
        // Apply filters if provided
        if (node_type) {
            nodes = nodes.filter(node => node.node_type === node_type);
            const nodeIds = new Set(nodes.map(n => n.id));
            edges = edges.filter(edge => nodeIds.has(edge.source_id) && nodeIds.has(edge.target_id));
        }
        if (search) {
            const searchLower = search.toLowerCase();
            nodes = nodes.filter(node => node.label.toLowerCase().includes(searchLower) ||
                JSON.stringify(node.properties).toLowerCase().includes(searchLower));
            const nodeIds = new Set(nodes.map(n => n.id));
            edges = edges.filter(edge => nodeIds.has(edge.source_id) && nodeIds.has(edge.target_id));
        }
        if (limit) {
            const limitNum = parseInt(limit);
            nodes = nodes.slice(0, limitNum);
            const nodeIds = new Set(nodes.map(n => n.id));
            edges = edges.filter(edge => nodeIds.has(edge.source_id) && nodeIds.has(edge.target_id));
        }
        // Calculate statistics
        const stats = {
            total_nodes: nodes.length,
            total_edges: edges.length,
            node_types: [...new Set(nodes.map(n => n.node_type))],
            relationship_types: [...new Set(edges.map(e => e.relationship_type))],
            avg_connections: nodes.length > 0 ? Math.round((edges.length * 2) / nodes.length * 100) / 100 : 0
        };
        res.json({
            success: true,
            data: {
                nodes: nodes,
                edges: edges,
                statistics: stats
            },
            metadata: {
                filters_applied: {
                    node_type: node_type || null,
                    search: search || null,
                    limit: limit ? parseInt(limit) : null
                },
                last_updated: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error fetching knowledge graph:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch knowledge graph',
            message: error.message
        });
    }
});
// GET /api/knowledge-graph/nodes/:nodeId - Get specific node with connections
router.get('/nodes/:nodeId', optionalAuth, async (req, res) => {
    try {
        const { nodeId } = req.params;
        const { include_neighbors = true } = req.query;
        const graph = await getKnowledgeGraph();
        const node = graph.nodes.find(n => n.id === nodeId);
        if (!node) {
            return res.status(404).json({
                success: false,
                error: 'Node not found',
                message: `Node with ID ${nodeId} not found`
            });
        }
        let responseData = { node };
        if (include_neighbors === 'true') {
            // Find connected edges
            const connectedEdges = graph.edges.filter(edge => edge.source_id === nodeId || edge.target_id === nodeId);
            // Find neighbor nodes
            const neighborIds = new Set();
            connectedEdges.forEach(edge => {
                if (edge.source_id === nodeId)
                    neighborIds.add(edge.target_id);
                if (edge.target_id === nodeId)
                    neighborIds.add(edge.source_id);
            });
            const neighbors = graph.nodes.filter(n => neighborIds.has(n.id));
            responseData = {
                node,
                connections: {
                    edges: connectedEdges,
                    neighbors: neighbors,
                    connection_count: connectedEdges.length
                }
            };
        }
        res.json({
            success: true,
            data: responseData
        });
    }
    catch (error) {
        console.error('Error fetching node:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch node',
            message: error.message
        });
    }
});
// GET /api/knowledge-graph/search/:query - Search knowledge graph
router.get('/search/:query', optionalAuth, async (req, res) => {
    try {
        const { query } = req.params;
        const { node_type, limit = 20 } = req.query;
        const graph = await getKnowledgeGraph();
        const searchLower = query.toLowerCase();
        // Search in node labels and properties
        let matchingNodes = graph.nodes.filter(node => {
            const labelMatch = node.label.toLowerCase().includes(searchLower);
            const propertyMatch = JSON.stringify(node.properties).toLowerCase().includes(searchLower);
            const typeMatch = node_type ? node.node_type === node_type : true;
            return (labelMatch || propertyMatch) && typeMatch;
        });
        // Sort by relevance (simple scoring)
        matchingNodes = matchingNodes.sort((a, b) => {
            const aScore = calculateRelevanceScore(a, searchLower);
            const bScore = calculateRelevanceScore(b, searchLower);
            return bScore - aScore;
        });
        // Limit results
        matchingNodes = matchingNodes.slice(0, parseInt(limit));
        // Get edges between matching nodes
        const nodeIds = new Set(matchingNodes.map(n => n.id));
        const relevantEdges = graph.edges.filter(edge => nodeIds.has(edge.source_id) && nodeIds.has(edge.target_id));
        res.json({
            success: true,
            data: {
                query: query,
                nodes: matchingNodes,
                edges: relevantEdges,
                total_matches: matchingNodes.length
            },
            metadata: {
                search_parameters: {
                    query,
                    node_type: node_type || 'all',
                    limit: parseInt(limit)
                }
            }
        });
    }
    catch (error) {
        console.error('Error searching knowledge graph:', error);
        res.status(500).json({
            success: false,
            error: 'Knowledge graph search failed',
            message: error.message
        });
    }
});
// GET /api/knowledge-graph/path/:sourceId/:targetId - Find path between nodes
router.get('/path/:sourceId/:targetId', optionalAuth, async (req, res) => {
    try {
        const { sourceId, targetId } = req.params;
        const { max_depth = 5 } = req.query;
        const graph = await getKnowledgeGraph();
        // Verify nodes exist
        const sourceNode = graph.nodes.find(n => n.id === sourceId);
        const targetNode = graph.nodes.find(n => n.id === targetId);
        if (!sourceNode || !targetNode) {
            return res.status(404).json({
                success: false,
                error: 'Node not found',
                message: 'Source or target node not found'
            });
        }
        // Find shortest path using BFS
        const path = findShortestPath(graph, sourceId, targetId, parseInt(max_depth));
        if (!path) {
            return res.json({
                success: true,
                data: {
                    path_found: false,
                    source: sourceNode,
                    target: targetNode,
                    message: 'No path found within maximum depth'
                }
            });
        }
        // Get the nodes and edges in the path
        const pathNodes = path.nodeIds.map(id => graph.nodes.find(n => n.id === id));
        const pathEdges = path.edgeIds.map(id => graph.edges.find(e => e.id === id));
        res.json({
            success: true,
            data: {
                path_found: true,
                source: sourceNode,
                target: targetNode,
                path: {
                    nodes: pathNodes,
                    edges: pathEdges,
                    length: path.nodeIds.length - 1,
                    total_weight: pathEdges.reduce((sum, edge) => sum + edge.weight, 0)
                }
            }
        });
    }
    catch (error) {
        console.error('Error finding path:', error);
        res.status(500).json({
            success: false,
            error: 'Path finding failed',
            message: error.message
        });
    }
});
// GET /api/knowledge-graph/analytics - Get knowledge graph analytics
router.get('/analytics', optionalAuth, async (req, res) => {
    try {
        const graph = await getKnowledgeGraph();
        // Calculate various analytics
        const nodeTypeCounts = graph.nodes.reduce((acc, node) => {
            acc[node.node_type] = (acc[node.node_type] || 0) + 1;
            return acc;
        }, {});
        const relationshipTypeCounts = graph.edges.reduce((acc, edge) => {
            acc[edge.relationship_type] = (acc[edge.relationship_type] || 0) + 1;
            return acc;
        }, {});
        // Calculate node degree distribution
        const nodeDegrees = graph.nodes.map(node => {
            const degree = graph.edges.filter(edge => edge.source_id === node.id || edge.target_id === node.id).length;
            return { nodeId: node.id, label: node.label, degree };
        });
        // Find highly connected nodes (hubs)
        const hubs = nodeDegrees
            .sort((a, b) => b.degree - a.degree)
            .slice(0, 10);
        // Calculate clustering metrics
        const avgDegree = nodeDegrees.reduce((sum, n) => sum + n.degree, 0) / nodeDegrees.length;
        const maxDegree = Math.max(...nodeDegrees.map(n => n.degree));
        const minDegree = Math.min(...nodeDegrees.map(n => n.degree));
        res.json({
            success: true,
            data: {
                overview: {
                    total_nodes: graph.nodes.length,
                    total_edges: graph.edges.length,
                    density: graph.nodes.length > 1
                        ? (2 * graph.edges.length) / (graph.nodes.length * (graph.nodes.length - 1))
                        : 0
                },
                node_types: nodeTypeCounts,
                relationship_types: relationshipTypeCounts,
                connectivity: {
                    average_degree: Math.round(avgDegree * 100) / 100,
                    max_degree: maxDegree,
                    min_degree: minDegree,
                    highly_connected_nodes: hubs
                },
                network_health: {
                    isolated_nodes: nodeDegrees.filter(n => n.degree === 0).length,
                    well_connected_nodes: nodeDegrees.filter(n => n.degree >= avgDegree).length,
                    hub_nodes: nodeDegrees.filter(n => n.degree >= avgDegree * 2).length
                }
            },
            metadata: {
                analysis_time: new Date().toISOString(),
                graph_version: '1.0'
            }
        });
    }
    catch (error) {
        console.error('Error generating analytics:', error);
        res.status(500).json({
            success: false,
            error: 'Analytics generation failed',
            message: error.message
        });
    }
});
// Helper functions
function calculateRelevanceScore(node, query) {
    let score = 0;
    // Exact match in label gets highest score
    if (node.label.toLowerCase() === query) {
        score += 100;
    }
    else if (node.label.toLowerCase().includes(query)) {
        score += 50;
    }
    // Properties match gets medium score
    const propertiesStr = JSON.stringify(node.properties).toLowerCase();
    if (propertiesStr.includes(query)) {
        score += 25;
    }
    // Node type relevance
    if (['trial', 'condition'].includes(node.node_type)) {
        score += 10;
    }
    return score;
}
function findShortestPath(graph, sourceId, targetId, maxDepth) {
    if (sourceId === targetId) {
        return { nodeIds: [sourceId], edgeIds: [] };
    }
    const visited = new Set();
    const queue = [{ nodeId: sourceId, path: [sourceId], edges: [] }];
    // Create adjacency map for faster lookup
    const adjacencyMap = new Map();
    graph.edges.forEach(edge => {
        if (!adjacencyMap.has(edge.source_id)) {
            adjacencyMap.set(edge.source_id, []);
        }
        if (!adjacencyMap.has(edge.target_id)) {
            adjacencyMap.set(edge.target_id, []);
        }
        adjacencyMap.get(edge.source_id).push({ nodeId: edge.target_id, edgeId: edge.id });
        adjacencyMap.get(edge.target_id).push({ nodeId: edge.source_id, edgeId: edge.id });
    });
    while (queue.length > 0) {
        const current = queue.shift();
        if (current.path.length > maxDepth) {
            continue;
        }
        if (current.nodeId === targetId) {
            return { nodeIds: current.path, edgeIds: current.edges };
        }
        if (visited.has(current.nodeId)) {
            continue;
        }
        visited.add(current.nodeId);
        const neighbors = adjacencyMap.get(current.nodeId) || [];
        for (const neighbor of neighbors) {
            if (!visited.has(neighbor.nodeId)) {
                queue.push({
                    nodeId: neighbor.nodeId,
                    path: [...current.path, neighbor.nodeId],
                    edges: [...current.edges, neighbor.edgeId]
                });
            }
        }
    }
    return null; // No path found
}
export default router;

import React, { useEffect, useRef, useState } from 'react';
import { Search, Filter, Expand, Download } from 'lucide-react';

interface KnowledgeNode {
  id: string;
  label: string;
  node_type: 'condition' | 'treatment' | 'biomarker' | 'criterion';
  properties: Record<string, any>;
  x?: number;
  y?: number;
}

interface KnowledgeEdge {
  id: string;
  source_id: string;
  target_id: string;
  relationship_type: string;
  weight: number;
  properties?: Record<string, any>;
}

interface KnowledgeGraphProps {
  width?: number;
  height?: number;
}

export default function KnowledgeGraph({ width = 800, height = 500 }: KnowledgeGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [nodes, setNodes] = useState<KnowledgeNode[]>([]);
  const [edges, setEdges] = useState<KnowledgeEdge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNodeType, setSelectedNodeType] = useState<string>('all');
  const [hoveredNode, setHoveredNode] = useState<KnowledgeNode | null>(null);

  // Sample knowledge graph data
  const sampleNodes: KnowledgeNode[] = [
    {
      id: '1',
      label: 'Melanoma',
      node_type: 'condition',
      properties: {
        description: 'A type of skin cancer that develops from melanocytes',
        prevalence: 'Affects about 100,000 people per year in the US',
        risk_factors: ['UV exposure', 'fair skin', 'family history']
      }
    },
    {
      id: '2',
      label: 'Pembrolizumab',
      node_type: 'treatment',
      properties: {
        description: 'PD-1 checkpoint inhibitor immunotherapy',
        mechanism: 'Blocks PD-1 receptor to enhance T-cell response',
        approved_indications: ['melanoma', 'lung cancer', 'head and neck cancer']
      }
    },
    {
      id: '3',
      label: 'PD-L1',
      node_type: 'biomarker',
      properties: {
        description: 'Programmed death-ligand 1 expression',
        test_method: 'Immunohistochemistry',
        clinical_significance: 'Predicts response to PD-1/PD-L1 inhibitors'
      }
    },
    {
      id: '4',
      label: 'ECOG Performance Status',
      node_type: 'criterion',
      properties: {
        description: 'Eastern Cooperative Oncology Group performance status scale',
        scale: '0-5 (0=fully active, 5=dead)',
        clinical_use: 'Assess patient functional status in cancer trials'
      }
    },
    {
      id: '5',
      label: 'B-Cell Lymphoma',
      node_type: 'condition',
      properties: {
        description: 'Cancer of B-lymphocytes',
        subtypes: ['DLBCL', 'Follicular', 'Marginal zone', 'Mantle cell'],
        typical_age: '60-70 years'
      }
    },
    {
      id: '6',
      label: 'CAR-T Cell Therapy',
      node_type: 'treatment',
      properties: {
        description: 'Chimeric Antigen Receptor T-cell therapy',
        mechanism: 'Genetically modified T-cells to target cancer cells',
        targets: ['CD19', 'CD22', 'BCMA']
      }
    }
  ];

  const sampleEdges: KnowledgeEdge[] = [
    {
      id: 'e1',
      source_id: '1',
      target_id: '2',
      relationship_type: 'treats',
      weight: 0.9
    },
    {
      id: 'e2',
      source_id: '2',
      target_id: '3',
      relationship_type: 'targets',
      weight: 0.8
    },
    {
      id: 'e3',
      source_id: '1',
      target_id: '4',
      relationship_type: 'requires_for_eligibility',
      weight: 1.0
    },
    {
      id: 'e4',
      source_id: '5',
      target_id: '6',
      relationship_type: 'treated_with',
      weight: 0.95
    }
  ];

  useEffect(() => {
    // Initialize with sample data
    const positionedNodes = sampleNodes.map((node, index) => ({
      ...node,
      x: Math.cos((index * 2 * Math.PI) / sampleNodes.length) * 150 + width / 2,
      y: Math.sin((index * 2 * Math.PI) / sampleNodes.length) * 150 + height / 2
    }));
    
    setNodes(positionedNodes);
    setEdges(sampleEdges);
    setLoading(false);
  }, [width, height]);

  useEffect(() => {
    if (!loading && canvasRef.current) {
      drawGraph();
    }
  }, [nodes, edges, hoveredNode, loading]);

  const drawGraph = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw edges
    edges.forEach(edge => {
      const sourceNode = nodes.find(n => n.id === edge.source_id);
      const targetNode = nodes.find(n => n.id === edge.target_id);
      
      if (sourceNode && targetNode && sourceNode.x && sourceNode.y && targetNode.x && targetNode.y) {
        ctx.beginPath();
        ctx.moveTo(sourceNode.x, sourceNode.y);
        ctx.lineTo(targetNode.x, targetNode.y);
        ctx.strokeStyle = `rgba(156, 163, 175, ${edge.weight})`;
        ctx.lineWidth = edge.weight * 3;
        ctx.stroke();

        // Draw relationship label
        const midX = (sourceNode.x + targetNode.x) / 2;
        const midY = (sourceNode.y + targetNode.y) / 2;
        ctx.fillStyle = '#6b7280';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(edge.relationship_type, midX, midY - 5);
      }
    });

    // Draw nodes
    nodes.forEach(node => {
      if (node.x && node.y) {
        // Node background
        ctx.beginPath();
        ctx.arc(node.x, node.y, 25, 0, 2 * Math.PI);
        
        // Color based on node type
        let nodeColor = '#3b82f6'; // default blue
        switch (node.node_type) {
          case 'condition':
            nodeColor = '#ef4444'; // red
            break;
          case 'treatment':
            nodeColor = '#10b981'; // green
            break;
          case 'biomarker':
            nodeColor = '#f59e0b'; // amber
            break;
          case 'criterion':
            nodeColor = '#8b5cf6'; // purple
            break;
        }
        
        ctx.fillStyle = hoveredNode?.id === node.id ? nodeColor : nodeColor + '80';
        ctx.fill();
        ctx.strokeStyle = nodeColor;
        ctx.lineWidth = hoveredNode?.id === node.id ? 3 : 2;
        ctx.stroke();

        // Node label
        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(node.label, node.x, node.y - 35);
      }
    });
  };

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    // Check if click is on a node
    const clickedNode = nodes.find(node => {
      if (node.x && node.y) {
        const distance = Math.sqrt(Math.pow(x - node.x, 2) + Math.pow(y - node.y, 2));
        return distance <= 25;
      }
      return false;
    });

    if (clickedNode) {
      setHoveredNode(hoveredNode?.id === clickedNode.id ? null : clickedNode);
    }
  };

  const filteredNodes = nodes.filter(node => {
    const matchesSearch = node.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         Object.values(node.properties).some(prop => 
                           typeof prop === 'string' && prop.toLowerCase().includes(searchTerm.toLowerCase())
                         );
    const matchesType = selectedNodeType === 'all' || node.node_type === selectedNodeType;
    return matchesSearch && matchesType;
  });

  const nodeTypeColors = {
    condition: '#ef4444',
    treatment: '#10b981',
    biomarker: '#f59e0b',
    criterion: '#8b5cf6'
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="loading-spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading knowledge graph...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center text-red-600">
          <p>Error loading knowledge graph: {error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Controls */}
      <div className="mb-4 flex flex-wrap gap-4 items-center justify-between">
        <div className="flex gap-4 items-center">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search nodes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
            />
          </div>
          
          <div className="relative">
            <Filter className="h-4 w-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <select
              value={selectedNodeType}
              onChange={(e) => setSelectedNodeType(e.target.value)}
              className="pl-9 pr-8 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
            >
              <option value="all">All Types</option>
              <option value="condition">Conditions</option>
              <option value="treatment">Treatments</option>
              <option value="biomarker">Biomarkers</option>
              <option value="criterion">Criteria</option>
            </select>
          </div>
        </div>

        <div className="flex gap-2">
          <button className="btn-secondary">
            <Expand className="h-4 w-4 mr-2" />
            Fullscreen
          </button>
          <button className="btn-secondary">
            <Download className="h-4 w-4 mr-2" />
            Export
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="mb-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
        <div className="flex flex-wrap gap-4 text-sm">
          {Object.entries(nodeTypeColors).map(([type, color]) => (
            <div key={type} className="flex items-center gap-2">
              <div 
                className="w-4 h-4 rounded-full" 
                style={{ backgroundColor: color }}
              ></div>
              <span className="capitalize">{type.replace('_', ' ')}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-6">
        {/* Graph Visualization */}
        <div className="flex-1">
          <div className="medical-card p-0 overflow-hidden">
            <canvas
              ref={canvasRef}
              width={width}
              height={height}
              onClick={handleCanvasClick}
              className="cursor-pointer"
              style={{ width: '100%', height: 'auto' }}
            />
          </div>
        </div>

        {/* Node Details Panel */}
        <div className="w-80">
          <div className="medical-card">
            <h3 className="font-semibold mb-4 text-gray-900 dark:text-gray-100">
              {hoveredNode ? 'Node Details' : 'Graph Statistics'}
            </h3>
            
            {hoveredNode ? (
              <div className="space-y-3">
                <div>
                  <h4 className="font-medium text-gray-900 dark:text-gray-100">{hoveredNode.label}</h4>
                  <span 
                    className="inline-block px-2 py-1 text-xs rounded-full text-white mt-1"
                    style={{ backgroundColor: nodeTypeColors[hoveredNode.node_type] }}
                  >
                    {hoveredNode.node_type}
                  </span>
                </div>
                
                <div className="space-y-2">
                  {Object.entries(hoveredNode.properties).map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-xs font-medium text-gray-500 dark:text-gray-400 capitalize">
                        {key.replace('_', ' ')}:
                      </dt>
                      <dd className="text-sm text-gray-900 dark:text-gray-100">
                        {Array.isArray(value) ? value.join(', ') : value}
                      </dd>
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => setHoveredNode(null)}
                  className="w-full btn-secondary mt-4"
                >
                  Close Details
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Total Nodes</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{filteredNodes.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Total Edges</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{edges.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Node Types</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-100">4</span>
                </div>
                
                <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
                  <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">Node Distribution</h4>
                  {Object.entries(nodeTypeColors).map(([type, color]) => {
                    const count = filteredNodes.filter(n => n.node_type === type).length;
                    return (
                      <div key={type} className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-3 h-3 rounded-full" 
                            style={{ backgroundColor: color }}
                          ></div>
                          <span className="text-xs capitalize">{type}</span>
                        </div>
                        <span className="text-xs font-medium">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
import express from 'express';
import { optionalAuth, extractUserId } from '../middleware/auth.js';
import { getSystemStats } from '../services/supabaseAdmin.js';
const router = express.Router();
// GET /api/stats - Get overall platform statistics
router.get('/', optionalAuth, async (req, res) => {
    try {
        const userId = extractUserId(req);
        // Get basic system stats
        const systemStats = await getSystemStats();
        // Add some demo/computed statistics
        const enhancedStats = {
            ...systemStats,
            successful_matches: Math.floor(systemStats.total_matches * 0.73), // 73% success rate
            popular_conditions: [
                { condition: 'Breast Cancer', count: 1247, growth: '+12%' },
                { condition: 'Lung Cancer', count: 1156, growth: '+8%' },
                { condition: 'Prostate Cancer', count: 892, growth: '+15%' },
                { condition: 'Colorectal Cancer', count: 678, growth: '+5%' },
                { condition: 'Melanoma', count: 445, growth: '+22%' }
            ],
            recent_activity: [
                {
                    type: 'new_trial',
                    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
                    details: {
                        title: 'Phase III Study of Novel Immunotherapy in Melanoma',
                        nct_id: 'NCT05123456'
                    }
                },
                {
                    type: 'patient_match',
                    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
                    details: {
                        confidence: 0.89,
                        condition: 'Breast Cancer'
                    }
                },
                {
                    type: 'criteria_extraction',
                    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
                    details: {
                        trial_count: 15,
                        processing_time: '2.3s'
                    }
                }
            ],
            platform_metrics: {
                uptime: '99.9%',
                avg_response_time: '234ms',
                ai_processing_accuracy: '94.2%',
                user_satisfaction: '4.7/5.0'
            },
            growth_metrics: {
                new_trials_this_month: 342,
                new_patients_this_month: 1247,
                matches_this_month: 5689,
                monthly_growth: '+18%'
            }
        };
        res.json({
            success: true,
            data: enhancedStats,
            metadata: {
                as_of: new Date().toISOString(),
                user_authenticated: !!userId,
                cache_ttl: 300 // 5 minutes
            }
        });
    }
    catch (error) {
        console.error('Error fetching statistics:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch statistics',
            message: error.message
        });
    }
});
// GET /api/stats/trends - Get trending data
router.get('/trends', optionalAuth, async (req, res) => {
    try {
        const { period = '30d', metric = 'matches' } = req.query;
        // Generate mock trending data based on period and metric
        const trendData = generateTrendData(period, metric);
        res.json({
            success: true,
            data: {
                period: period,
                metric: metric,
                trend_data: trendData,
                summary: {
                    total_value: trendData.reduce((sum, point) => sum + point.value, 0),
                    average_value: Math.round(trendData.reduce((sum, point) => sum + point.value, 0) / trendData.length),
                    peak_value: Math.max(...trendData.map((point) => point.value)),
                    trend_direction: calculateTrendDirection(trendData)
                }
            },
            metadata: {
                generated_at: new Date().toISOString(),
                data_points: trendData.length
            }
        });
    }
    catch (error) {
        console.error('Error fetching trends:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch trends',
            message: error.message
        });
    }
});
// GET /api/stats/performance - Get system performance metrics
router.get('/performance', optionalAuth, async (req, res) => {
    try {
        // Generate mock performance metrics
        const performanceMetrics = {
            api_performance: {
                average_response_time: 234,
                p95_response_time: 456,
                p99_response_time: 789,
                error_rate: 0.12,
                throughput_rps: 145.7
            },
            ai_processing: {
                gemini_avg_latency: 1847,
                gemini_success_rate: 0.987,
                criteria_extraction_accuracy: 0.942,
                matching_confidence_avg: 0.758
            },
            database: {
                query_avg_time: 23,
                connection_pool_usage: 0.34,
                cache_hit_rate: 0.892
            },
            system_resources: {
                cpu_usage: 0.23,
                memory_usage: 0.67,
                disk_usage: 0.45,
                network_throughput: '12.3 MB/s'
            },
            availability: {
                uptime_percentage: 99.94,
                incident_count_7d: 0,
                incident_count_30d: 1,
                last_incident: '2024-08-15T10:30:00Z'
            }
        };
        res.json({
            success: true,
            data: performanceMetrics,
            metadata: {
                measurement_time: new Date().toISOString(),
                measurement_window: '5m',
                next_update: new Date(Date.now() + 5 * 60 * 1000).toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error fetching performance metrics:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch performance metrics',
            message: error.message
        });
    }
});
// GET /api/stats/conditions - Get condition-specific statistics
router.get('/conditions', optionalAuth, async (req, res) => {
    try {
        const conditionStats = [
            {
                condition: 'Breast Cancer',
                total_trials: 1247,
                active_trials: 342,
                matched_patients: 2891,
                avg_match_confidence: 0.78,
                success_rate: 0.73,
                trending_up: true,
                popular_phases: ['PHASE2', 'PHASE3', 'PHASE1'],
                top_interventions: ['Immunotherapy', 'Targeted Therapy', 'Chemotherapy']
            },
            {
                condition: 'Lung Cancer',
                total_trials: 1156,
                active_trials: 298,
                matched_patients: 2456,
                avg_match_confidence: 0.75,
                success_rate: 0.71,
                trending_up: false,
                popular_phases: ['PHASE3', 'PHASE2', 'PHASE1'],
                top_interventions: ['Targeted Therapy', 'Immunotherapy', 'Radiation']
            },
            {
                condition: 'Prostate Cancer',
                total_trials: 892,
                active_trials: 267,
                matched_patients: 1789,
                avg_match_confidence: 0.82,
                success_rate: 0.76,
                trending_up: true,
                popular_phases: ['PHASE2', 'PHASE3', 'EARLY_PHASE1'],
                top_interventions: ['Hormone Therapy', 'Targeted Therapy', 'Immunotherapy']
            },
            {
                condition: 'Colorectal Cancer',
                total_trials: 678,
                active_trials: 156,
                matched_patients: 1234,
                avg_match_confidence: 0.73,
                success_rate: 0.69,
                trending_up: false,
                popular_phases: ['PHASE2', 'PHASE3', 'PHASE1'],
                top_interventions: ['Chemotherapy', 'Targeted Therapy', 'Immunotherapy']
            },
            {
                condition: 'Melanoma',
                total_trials: 445,
                active_trials: 123,
                matched_patients: 892,
                avg_match_confidence: 0.85,
                success_rate: 0.81,
                trending_up: true,
                popular_phases: ['PHASE1', 'PHASE2', 'EARLY_PHASE1'],
                top_interventions: ['Immunotherapy', 'Targeted Therapy', 'Combination Therapy']
            }
        ];
        res.json({
            success: true,
            data: {
                condition_statistics: conditionStats,
                summary: {
                    total_conditions_tracked: conditionStats.length,
                    highest_success_rate: Math.max(...conditionStats.map(c => c.success_rate)),
                    most_trials: conditionStats.reduce((max, c) => c.total_trials > max.total_trials ? c : max),
                    trending_conditions: conditionStats.filter(c => c.trending_up).length
                }
            },
            metadata: {
                last_updated: new Date().toISOString(),
                update_frequency: 'daily'
            }
        });
    }
    catch (error) {
        console.error('Error fetching condition statistics:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch condition statistics',
            message: error.message
        });
    }
});
// GET /api/stats/leaderboard - Get top performing entities
router.get('/leaderboard', optionalAuth, async (req, res) => {
    try {
        const { category = 'trials', limit = 10 } = req.query;
        let leaderboardData;
        switch (category) {
            case 'trials':
                leaderboardData = {
                    title: 'Most Matched Trials',
                    items: [
                        { rank: 1, name: 'Pembrolizumab in Advanced Melanoma', nct_id: 'NCT02234567', matches: 456, confidence: 0.89 },
                        { rank: 2, name: 'CAR-T Therapy for B-Cell Lymphoma', nct_id: 'NCT02345678', matches: 398, confidence: 0.87 },
                        { rank: 3, name: 'Immunotherapy Combination Study', nct_id: 'NCT02456789', matches: 367, confidence: 0.85 },
                        { rank: 4, name: 'Targeted Therapy for Breast Cancer', nct_id: 'NCT02567890', matches: 298, confidence: 0.82 },
                        { rank: 5, name: 'Novel Drug for Lung Cancer', nct_id: 'NCT02678901', matches: 267, confidence: 0.78 }
                    ]
                };
                break;
            case 'sponsors':
                leaderboardData = {
                    title: 'Most Active Sponsors',
                    items: [
                        { rank: 1, name: 'National Cancer Institute', active_trials: 234, total_trials: 1567, success_rate: 0.74 },
                        { rank: 2, name: 'Pfizer', active_trials: 189, total_trials: 892, success_rate: 0.78 },
                        { rank: 3, name: 'Bristol Myers Squibb', active_trials: 156, total_trials: 743, success_rate: 0.71 },
                        { rank: 4, name: 'Roche', active_trials: 134, total_trials: 567, success_rate: 0.83 },
                        { rank: 5, name: 'Novartis', active_trials: 123, total_trials: 498, success_rate: 0.76 }
                    ]
                };
                break;
            case 'institutions':
                leaderboardData = {
                    title: 'Top Research Institutions',
                    items: [
                        { rank: 1, name: 'MD Anderson Cancer Center', trials_conducted: 345, patients_enrolled: 12456, research_score: 0.94 },
                        { rank: 2, name: 'Memorial Sloan Kettering', trials_conducted: 298, patients_enrolled: 9867, research_score: 0.91 },
                        { rank: 3, name: 'Mayo Clinic', trials_conducted: 267, patients_enrolled: 8945, research_score: 0.89 },
                        { rank: 4, name: 'Johns Hopkins', trials_conducted: 234, patients_enrolled: 7823, research_score: 0.87 },
                        { rank: 5, name: 'Dana-Farber Cancer Institute', trials_conducted: 198, patients_enrolled: 6789, research_score: 0.85 }
                    ]
                };
                break;
            default:
                return res.status(400).json({
                    success: false,
                    error: 'Invalid category',
                    message: 'Supported categories: trials, sponsors, institutions'
                });
        }
        // Limit results if requested
        if (limit) {
            leaderboardData.items = leaderboardData.items.slice(0, parseInt(limit));
        }
        res.json({
            success: true,
            data: leaderboardData,
            metadata: {
                category: category,
                limit_applied: parseInt(limit),
                last_updated: new Date().toISOString()
            }
        });
    }
    catch (error) {
        console.error('Error fetching leaderboard:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch leaderboard',
            message: error.message
        });
    }
});
// Helper functions
function generateTrendData(period, metric) {
    const data = [];
    const now = new Date();
    let points, interval;
    switch (period) {
        case '7d':
            points = 7;
            interval = 24 * 60 * 60 * 1000; // 1 day
            break;
        case '30d':
            points = 30;
            interval = 24 * 60 * 60 * 1000; // 1 day
            break;
        case '90d':
            points = 90;
            interval = 24 * 60 * 60 * 1000; // 1 day
            break;
        default:
            points = 30;
            interval = 24 * 60 * 60 * 1000;
    }
    for (let i = points - 1; i >= 0; i--) {
        const date = new Date(now.getTime() - i * interval);
        let baseValue;
        switch (metric) {
            case 'matches':
                baseValue = 150;
                break;
            case 'trials':
                baseValue = 25;
                break;
            case 'patients':
                baseValue = 40;
                break;
            default:
                baseValue = 100;
        }
        // Add some realistic variation
        const variation = Math.random() * 0.4 + 0.8; // 80-120% of base value
        const trend = (points - i) * 0.02; // Slight upward trend
        data.push({
            date: date.toISOString().split('T')[0],
            value: Math.round(baseValue * variation * (1 + trend))
        });
    }
    return data;
}
function calculateTrendDirection(data) {
    if (data.length < 2)
        return 'stable';
    const firstHalf = data.slice(0, Math.floor(data.length / 2));
    const secondHalf = data.slice(Math.floor(data.length / 2));
    const firstAvg = firstHalf.reduce((sum, point) => sum + point.value, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, point) => sum + point.value, 0) / secondHalf.length;
    const change = (secondAvg - firstAvg) / firstAvg;
    if (change > 0.05)
        return 'up';
    if (change < -0.05)
        return 'down';
    return 'stable';
}
export default router;

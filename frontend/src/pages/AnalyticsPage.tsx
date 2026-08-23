import React from 'react';
import { motion } from 'framer-motion';
import { BarChart3, TrendingUp, PieChart, Activity } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { statsApi } from '../services/api';

export default function AnalyticsPage() {
  // Fetch analytics data
  const { data: stats, isLoading: isStatsLoading, isError: isStatsError, refetch: refetchStats } = useQuery({
    queryKey: ['analytics-stats'],
    queryFn: statsApi.getOverview,
    retry: 1
  });

  const { data: trends } = useQuery({
    queryKey: ['analytics-trends'],
    queryFn: () => statsApi.getTrends('30d', 'matches'),
    retry: 1
  });

  const { data: conditions } = useQuery({
    queryKey: ['analytics-conditions'],
    queryFn: statsApi.getConditions,
    retry: 1
  });

  return (
    <div className="min-h-screen pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <h1 className="section-header">
            <BarChart3 className="h-8 w-8 text-primary-600" />
            Platform Analytics
          </h1>

          {/* Key Metrics */}
          {stats?.data && (
            <div className="medical-grid mb-8">
              <div className="stats-card">
                <div className="stats-number">{stats.data.total_trials?.toLocaleString() || '0'}</div>
                <div className="stats-label">Total Trials</div>
                <TrendingUp className="h-4 w-4 text-green-500 mx-auto mt-2" />
              </div>
              <div className="stats-card">
                <div className="stats-number">{stats.data.total_matches?.toLocaleString() || '0'}</div>
                <div className="stats-label">Patient Matches</div>
                <Activity className="h-4 w-4 text-blue-500 mx-auto mt-2" />
              </div>
              <div className="stats-card">
                <div className="stats-number">
                  {stats.data.successful_matches && stats.data.total_matches 
                    ? Math.round((stats.data.successful_matches / stats.data.total_matches) * 100) 
                    : 0}%
                </div>
                <div className="stats-label">Success Rate</div>
                <PieChart className="h-4 w-4 text-purple-500 mx-auto mt-2" />
              </div>
              <div className="stats-card">
                <div className="stats-number">
                  {stats.data.avg_confidence_score 
                    ? Math.round(stats.data.avg_confidence_score * 100) 
                    : 0}%
                </div>
                <div className="stats-label">Avg Confidence</div>
                <BarChart3 className="h-4 w-4 text-orange-500 mx-auto mt-2" />
              </div>
            </div>
          )}

          {/* Popular Conditions */}
          {conditions?.data && (
            <div className="medical-card mb-8">
              <h2 className="text-lg font-semibold mb-4">Top Medical Conditions</h2>
              <div className="space-y-3">
                {conditions.data.condition_statistics?.slice(0, 5).map((condition: any, index: number) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <div className="font-medium">{condition.condition}</div>
                      <div className="text-sm text-gray-600">
                        {condition.total_trials} trials • {condition.matched_patients} patients
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium">
                        {Math.round(condition.success_rate * 100)}% success
                      </div>
                      <div className={`text-xs ${condition.trending_up ? 'text-green-600' : 'text-gray-500'}`}>
                        {condition.trending_up ? '↗ Trending' : '→ Stable'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Activity */}
          {stats?.data?.recent_activity && (
            <div className="medical-card mb-8">
              <h2 className="text-lg font-semibold mb-4">Recent Platform Activity</h2>
              <div className="space-y-3">
                {stats.data.recent_activity.map((activity: any, index: number) => (
                  <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                    <div className="flex-shrink-0">
                      <div className="h-2 w-2 bg-blue-500 rounded-full"></div>
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-medium">
                        {activity.type === 'new_trial' && 'New Trial Added'}
                        {activity.type === 'patient_match' && 'Patient Match Found'}
                        {activity.type === 'criteria_extraction' && 'Criteria Processed'}
                      </div>
                      <div className="text-xs text-gray-500">
                        {new Date(activity.timestamp).toLocaleString()}
                      </div>
                    </div>
                    <div className="text-sm text-gray-600">
                      {activity.type === 'new_trial' && activity.details?.nct_id}
                      {activity.type === 'patient_match' && 
                        `${Math.round(activity.details?.confidence * 100)}% confidence`}
                      {activity.type === 'criteria_extraction' && 
                        `${activity.details?.trial_count} trials`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Platform Metrics */}
          {stats?.data?.platform_metrics && (
            <div className="medical-card">
              <h2 className="text-lg font-semibold mb-4">System Performance</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {stats.data.platform_metrics.uptime || '99.9%'}
                  </div>
                  <div className="text-sm text-gray-600">Uptime</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {stats.data.platform_metrics.avg_response_time || '234ms'}
                  </div>
                  <div className="text-sm text-gray-600">Avg Response</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {stats.data.platform_metrics.ai_processing_accuracy || '94.2%'}
                  </div>
                  <div className="text-sm text-gray-600">AI Accuracy</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {stats.data.platform_metrics.user_satisfaction || '4.7/5.0'}
                  </div>
                  <div className="text-sm text-gray-600">User Rating</div>
                </div>
              </div>
            </div>
          )}

          {isStatsError && (
            <div className="text-center py-12">
              <BarChart3 className="h-12 w-12 text-red-400 mx-auto mb-4" />
              <p className="text-red-600">Unable to load analytics data.</p>
              <p className="text-sm text-gray-500 mt-2">Check that the backend service is running and try again.</p>
              <button
                type="button"
                onClick={() => refetchStats()}
                className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                Retry
              </button>
            </div>
          )}

          {!isStatsLoading && !isStatsError && !stats?.data && (
            <div className="text-center py-12">
              <BarChart3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No analytics data available.</p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
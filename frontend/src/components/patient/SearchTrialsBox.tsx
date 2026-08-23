import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { Search, Filter, ExternalLink, MapPin, Users, Calendar, ChevronRight } from 'lucide-react';
import { trialsApi } from '../../services/api';

export default function SearchTrialsBox() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilters, setSearchFilters] = useState({
    condition: '',
    phase: '',
    status: 'RECRUITING'
  });
  const [showResults, setShowResults] = useState(false);

  // Search trials
  const { data: searchResults, isLoading, error } = useQuery({
    queryKey: ['trials-search', searchQuery, searchFilters],
    queryFn: () => trialsApi.search(searchQuery, searchFilters),
    enabled: searchQuery.length > 0 || Object.values(searchFilters).some(v => v),
    retry: 2
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setShowResults(true);
  };

  const trials = searchResults?.data?.trials || [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-gray-200 dark:border-gray-700"
    >
      <div className="flex items-center mb-4">
        <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-lg">
          <Search className="h-6 w-6 text-blue-600 dark:text-blue-400" />
        </div>
        <h3 className="ml-3 text-lg font-semibold text-gray-900 dark:text-white">
          Search Clinical Trials
        </h3>
      </div>

      <p className="text-gray-600 dark:text-gray-300 mb-4 text-sm">
        Find clinical trials that match your medical condition and requirements.
      </p>

      {/* Search Form */}
      <form onSubmit={handleSearch} className="space-y-3">
        <div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by condition, drug, or keywords..."
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={searchFilters.phase}
            onChange={(e) => setSearchFilters({...searchFilters, phase: e.target.value})}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white text-sm"
          >
            <option value="">All Phases</option>
            <option value="Phase 1">Phase 1</option>
            <option value="Phase 2">Phase 2</option>
            <option value="Phase 3">Phase 3</option>
            <option value="Phase 4">Phase 4</option>
          </select>

          <select
            value={searchFilters.status}
            onChange={(e) => setSearchFilters({...searchFilters, status: e.target.value})}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white text-sm"
          >
            <option value="RECRUITING">Recruiting</option>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>

        <button
          type="submit"
          className="w-full flex items-center justify-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors duration-200 text-sm"
        >
          <Search className="h-4 w-4 mr-2" />
          Search Trials
          <ChevronRight className="h-4 w-4 ml-2" />
        </button>
      </form>

      {/* Search Results */}
      {showResults && (
        <div className="mt-4 border-t border-gray-200 dark:border-gray-700 pt-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-4">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            </div>
          ) : error ? (
            <p className="text-red-500 text-sm">Error searching trials. Please try again.</p>
          ) : trials.length > 0 ? (
            <div className="space-y-3 max-h-40 overflow-y-auto">
              {trials.slice(0, 3).map((trial: any) => (
                <div key={trial.id} className="p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                  <h4 className="font-medium text-gray-900 dark:text-white text-sm line-clamp-2">
                    {trial.briefTitle}
                  </h4>
                  <div className="flex items-center mt-2 text-xs text-gray-600 dark:text-gray-300">
                    <MapPin className="h-3 w-3 mr-1" />
                    <span className="mr-3">{trial.locations?.[0]?.city}</span>
                    <Users className="h-3 w-3 mr-1" />
                    <span>{trial.enrollment}</span>
                  </div>
                </div>
              ))}
              {trials.length > 3 && (
                <p className="text-center text-blue-600 dark:text-blue-400 text-sm">
                  +{trials.length - 3} more trials available
                </p>
              )}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">No trials found. Try different search terms.</p>
          )}
        </div>
      )}
    </motion.div>
  );
}
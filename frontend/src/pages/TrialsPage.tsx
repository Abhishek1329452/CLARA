import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, Filter, ExternalLink, MapPin, Users, Calendar, Plus, X, CheckCircle, FileText } from 'lucide-react';
import { trialsApi } from '../services/api';

// Mock patient data for assignment
const mockPatients = [
  { id: 1, name: "Sarah Johnson", condition: "Cardiovascular Disease", bloodGroup: "O+" },
  { id: 2, name: "Michael Chen", condition: "Type 2 Diabetes", bloodGroup: "A-" },
  { id: 3, name: "Emily Rodriguez", condition: "Hypertension", bloodGroup: "B+" },
  { id: 4, name: "David Wilson", condition: "Obesity", bloodGroup: "AB+" },
  { id: 5, name: "Lisa Anderson", condition: "Pre-diabetes", bloodGroup: "O-" },
  { id: 6, name: "Robert Kim", condition: "Hypertension", bloodGroup: "A+" },
];

export default function TrialsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const fromPatients = searchParams.get('from') === 'patients';

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilters, setSearchFilters] = useState({
    condition: '',
    phase: '',
    status: 'RECRUITING'
  });
  const [showPatientSelector, setShowPatientSelector] = useState(false);
  const [selectedTrial, setSelectedTrial] = useState(null);
  const [assignedTrials, setAssignedTrials] = useState({});

  useEffect(() => {
    if (fromPatients) {
      // Auto-focus search when coming from patients page
      document.querySelector<HTMLInputElement>('input[type="text"]')?.focus();
    }
  }, [fromPatients]);

  // Search trials
  const { data: searchResults, isLoading, error } = useQuery({
    queryKey: ['trials-search', searchQuery, searchFilters],
    queryFn: () => trialsApi.search(searchQuery, searchFilters),
    enabled: searchQuery.length > 0 || Object.values(searchFilters).some(v => v),
    retry: 2
  });

  // Popular categories
  const { data: popularCategories } = useQuery({
    queryKey: ['popular-categories'],
    queryFn: trialsApi.getPopularCategories,
    retry: 1
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // Query will automatically trigger due to searchQuery dependency
  };

  const handleAddTrial = (trial) => {
    setSelectedTrial(trial);
    setShowPatientSelector(true);
  };

  const handleAssignToPatient = (patientId) => {
    if (selectedTrial) {
      setAssignedTrials(prev => ({
        ...prev,
        [`${selectedTrial.nct_id}-${patientId}`]: {
          trial: selectedTrial,
          patientId: patientId,
          patientName: mockPatients.find(p => p.id === patientId)?.name,
          assignedDate: new Date().toISOString()
        }
      }));
      setShowPatientSelector(false);
      setSelectedTrial(null);

      // Show success message
      alert(`Trial "${selectedTrial.title}" has been assigned to ${mockPatients.find(p => p.id === patientId)?.name}`);
    }
  };

  const trials = searchResults?.data?.trials || [];
  const categories = popularCategories?.data?.categories || [];

  return (
    <div className="min-h-screen pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <div className="flex items-center justify-between mb-8">
            <h1 className="section-header">
              <Search className="h-8 w-8 text-primary-600" />
              {fromPatients ? 'Import Trial Data for Patients' : 'Clinical Trials'}
            </h1>
            {fromPatients && (
              <button
                onClick={() => navigate('/patients')}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg transition-colors"
              >
                ← Back to Patients
              </button>
            )}
          </div>

          {/* Search Section */}
          <div className="medical-card mb-8">
            <form onSubmit={handleSearch} className="space-y-4">
              <div className="flex gap-4">
                <div className="flex-1">
                  <input
                    type="text"
                    placeholder="Search trials by condition, treatment, or keyword..."
                    className="input-field"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn-primary">
                  <Search className="h-4 w-4 mr-2" />
                  Search
                </button>
              </div>

              <div className="flex gap-4">
                <select
                  className="input-field"
                  value={searchFilters.condition}
                  onChange={(e) => setSearchFilters({ ...searchFilters, condition: e.target.value })}
                >
                  <option value="">All Conditions</option>
                  <option value="breast cancer">Breast Cancer</option>
                  <option value="lung cancer">Lung Cancer</option>
                  <option value="melanoma">Melanoma</option>
                  <option value="lymphoma">Lymphoma</option>
                </select>

                <select
                  className="input-field"
                  value={searchFilters.phase}
                  onChange={(e) => setSearchFilters({ ...searchFilters, phase: e.target.value })}
                >
                  <option value="">All Phases</option>
                  <option value="EARLY_PHASE1">Early Phase 1</option>
                  <option value="PHASE1">Phase 1</option>
                  <option value="PHASE2">Phase 2</option>
                  <option value="PHASE3">Phase 3</option>
                  <option value="PHASE4">Phase 4</option>
                </select>

                <select
                  className="input-field"
                  value={searchFilters.status}
                  onChange={(e) => setSearchFilters({ ...searchFilters, status: e.target.value })}
                >
                  <option value="">All Status</option>
                  <option value="RECRUITING">Recruiting</option>
                  <option value="ACTIVE_NOT_RECRUITING">Active, Not Recruiting</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              </div>
            </form>
          </div>

          {/* Popular Categories */}
          {categories.length > 0 && (
            <div className="mb-8">
              <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--foreground)' }}>Popular Categories</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {categories.map((category, index) => (
                  <button
                    key={index}
                    onClick={() => setSearchQuery(category.category)}
                    className="medical-card p-4 text-center hover-scale cursor-pointer"
                  >
                    <div className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{category.category}</div>
                    <div className="text-xs mt-1" style={{ color: 'var(--muted-foreground)' }}>
                      {category.active_count} active
                    </div>
                    {category.trending && (
                      <div className="medical-badge-green mt-2 text-xs">Trending</div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Results */}
          {isLoading && (
            <div className="text-center py-12">
              <div className="loading-spinner mx-auto mb-4"></div>
              <p style={{ color: 'var(--muted-foreground)' }}>Searching clinical trials...</p>
            </div>
          )}

          {error && (
            <div className="medical-card bg-red-50 border-red-200">
              <p style={{ color: 'rgb(220, 38, 38)' }}>Error searching trials. Please try again.</p>
            </div>
          )}

          {trials.length > 0 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>
                  Search Results ({searchResults?.data?.total_count || trials.length})
                </h2>
              </div>

              {trials.map((trial: any) => (
                <motion.div
                  key={trial.nct_id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="medical-card hover-scale"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2" style={{ color: 'var(--foreground)' }}>
                        {trial.title}
                      </h3>
                      <div className="flex items-center space-x-4 text-sm" style={{ color: 'var(--muted-foreground)' }}>
                        <span className="flex items-center">
                          <Calendar className="h-4 w-4 mr-1" />
                          {trial.nct_id}
                        </span>
                        {trial.phase && (
                          <span className="medical-badge-blue">
                            {trial.phase.replace('_', ' ')}
                          </span>
                        )}
                        <span className={`medical-badge-${
                          trial.status === 'RECRUITING' ? 'green' :
                          trial.status === 'ACTIVE_NOT_RECRUITING' ? 'yellow' : 'gray'
                        }`}>
                          {trial.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      {fromPatients && (
                        <button
                          onClick={() => handleAddTrial(trial)}
                          className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center"
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add Trial
                        </button>
                      )}
                      <button
                        onClick={() => navigate(`/trials/${trial.nct_id}`)}
                        className="btn-secondary"
                      >
                        <FileText className="h-4 w-4 mr-2" />
                        See Details
                      </button>
                    </div>
                  </div>

                  <div className="mb-3">
                    <div className="flex flex-wrap gap-2">
                      {trial.conditions?.slice(0, 3).map((condition: string, index: number) => (
                        <span key={index} className="medical-badge-blue">
                          {condition}
                        </span>
                      ))}
                    </div>
                  </div>

                  {trial.locations && trial.locations.length > 0 && (
                    <div className="flex items-center text-sm" style={{ color: 'var(--muted-foreground)' }}>
                      <MapPin className="h-4 w-4 mr-1" />
                      <span>
                        {trial.locations[0].city}, {trial.locations[0].state}
                        {trial.locations.length > 1 && ` +${trial.locations.length - 1} more`}
                      </span>
                    </div>
                  )}

                  {trial.enrollment && (
                    <div className="flex items-center text-sm mt-2" style={{ color: 'var(--muted-foreground)' }}>
                      <Users className="h-4 w-4 mr-1" />
                      <span>Target enrollment: {trial.enrollment} participants</span>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          )}

          {trials.length === 0 && searchQuery && !isLoading && (
            <div className="text-center py-12">
              <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p style={{ color: 'var(--muted-foreground)' }}>No trials found matching your search criteria.</p>
              <p className="text-sm mt-2" style={{ color: 'var(--muted-foreground)' }}>Try different keywords or adjust your filters.</p>
            </div>
          )}

          {!searchQuery && trials.length === 0 && !isLoading && (
            <div className="text-center py-12">
              <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p style={{ color: 'var(--muted-foreground)' }}>Start searching to discover clinical trials.</p>
              <p className="text-sm mt-2" style={{ color: 'var(--muted-foreground)' }}>Use the search bar above to find relevant studies.</p>
            </div>
          )}

          {/* Patient Assignment Modal */}
          {showPatientSelector && selectedTrial && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-4">
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-sm max-h-[80vh] overflow-y-auto">
                <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                      <Plus className="h-5 w-5 text-green-600 dark:text-green-400" />
                    </div>
                    <h3 className="text-md font-semibold text-gray-900 dark:text-white">Assign Trial to Patient</h3>
                  </div>
                  <button
                    onClick={() => setShowPatientSelector(false)}
                    className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-4">
                  <div className="mb-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                    <h4 className="font-medium text-blue-900 dark:text-blue-200 text-sm mb-1">
                      Selected Trial:
                    </h4>
                    <p className="text-blue-800 dark:text-blue-300 text-sm">
                      {selectedTrial.title}
                    </p>
                    <p className="text-blue-600 dark:text-blue-400 text-xs mt-1">
                      {selectedTrial.nct_id}
                    </p>
                  </div>

                  <div className="mb-3">
                    <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                      Select Patient:
                    </h4>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {mockPatients.map((patient) => (
                        <button
                          key={patient.id}
                          onClick={() => handleAssignToPatient(patient.id)}
                          className="w-full text-left p-3 border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:border-blue-300 dark:hover:border-blue-600 transition-colors"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium text-gray-900 dark:text-white">
                                {patient.name}
                              </div>
                              <div className="text-sm text-gray-600 dark:text-gray-400">
                                {patient.condition} • {patient.bloodGroup}
                              </div>
                            </div>
                            <div className="h-8 w-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold text-xs">
                              {patient.name.split(' ').map(n => n[0]).join('')}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-end space-x-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                    <button
                      onClick={() => setShowPatientSelector(false)}
                      className="px-4 py-2 text-gray-700 bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-200 dark:hover:bg-gray-500 rounded-lg transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
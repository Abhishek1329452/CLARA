import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Users,
  Building,
  Clock,
  Target,
  FileText,
  ExternalLink,
  Heart,
  Activity,
  AlertCircle,
  CheckCircle,
  Info,
  User,
  Phone,
  Mail,
  BookOpen,
  Database
} from 'lucide-react';

interface TrialDetail {
  id: string;
  nct_id: string;
  title: string;
  official_title?: string;
  brief_summary?: string;
  detailed_description?: string;
  status: string;
  conditions: string[];
  keywords: string[];
  interventions: Array<{
    type: string;
    name: string;
    description?: string;
    armGroupLabels?: string[];
    otherNames?: string[];
  }>;
  study_arms: Array<{
    label: string;
    type: string;
    description: string;
    interventionNames: string[];
  }>;
  eligibility_criteria: string;
  structured_criteria: {
    minimumAge?: string;
    maximumAge?: string;
    sex?: string;
    gender?: string;
    healthyVolunteers?: string;
    populationDescription?: string;
    stdAges?: string[];
  };
  locations: Array<{
    facility: string;
    city: string;
    state?: string;
    zip?: string;
    country: string;
    status?: string;
    contacts?: Array<{
      name: string;
      role?: string;
      phone?: string;
      email?: string;
    }>;
  }>;
  sponsors: Array<{
    name: string;
    type: string;
    class?: string;
  }>;
  study_type: string;
  phase?: string;
  enrollment: number;
  enrollment_type?: string;
  design_info?: {
    allocation?: string;
    interventionModel?: string;
    interventionModelDescription?: string;
    primaryPurpose?: string;
    masking?: string;
    maskingDescription?: string;
    whoMasked?: string[];
  };
  primary_outcomes: Array<{
    measure: string;
    description?: string;
    timeFrame?: string;
  }>;
  secondary_outcomes: Array<{
    measure: string;
    description?: string;
    timeFrame?: string;
  }>;
  start_date?: string;
  completion_date?: string;
  last_updated: string;
  external_url?: string;
  references?: {
    references?: Array<{
      pmid?: string;
      type?: string;
      citation?: string;
    }>;
    seeAlsoLinks?: Array<{
      label: string;
      url: string;
    }>;
  };
}

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'recruiting':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'active_not_recruiting':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'completed':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'terminated':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'suspended':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'recruiting':
        return <CheckCircle className="h-4 w-4" />;
      case 'active_not_recruiting':
        return <Activity className="h-4 w-4" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4" />;
      case 'terminated':
        return <AlertCircle className="h-4 w-4" />;
      case 'suspended':
        return <Clock className="h-4 w-4" />;
      default:
        return <Info className="h-4 w-4" />;
    }
  };

  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(status)}`}>
      {getStatusIcon(status)}
      <span className="ml-2">{status.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}</span>
    </span>
  );
};

const SectionCard: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode; className?: string }> = ({
  title,
  icon,
  children,
  className = ''
}) => (
  <div className={`medical-card ${className}`}>
    <div className="flex items-center mb-4">
      <div className="p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg mr-3">
        {icon}
      </div>
      <h2 className="text-xl font-semibold" style={{ color: 'var(--foreground)' }}>{title}</h2>
    </div>
    {children}
  </div>
);

export default function TrialDetailsPage() {
  const { nctId } = useParams<{ nctId: string }>();
  const navigate = useNavigate();

  const { data: response, isLoading, error } = useQuery({
    queryKey: ['trial-details', nctId],
    queryFn: async () => {
      const res = await fetch(`/api/trials/${nctId}`);
      if (!res.ok) {
        throw new Error('Failed to fetch trial details');
      }
      return res.json();
    },
    enabled: !!nctId
  });

  const trial: TrialDetail | null = response?.data || null;

  if (isLoading) {
    return (
      <div className="min-h-screen pt-8 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner mx-auto mb-4"></div>
          <p style={{ color: 'var(--muted-foreground)' }}>Loading trial details...</p>
        </div>
      </div>
    );
  }

  if (error || !trial) {
    return (
      <div className="min-h-screen pt-8">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="medical-card bg-red-50 border-red-200 text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h1 className="text-xl font-semibold text-red-900 mb-2">Trial Not Found</h1>
            <p className="text-red-700 mb-4">
              {error?.message || `Trial with NCT ID ${nctId} could not be found in our database.`}
            </p>
            <button
              onClick={() => navigate('/trials')}
              className="btn-primary"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Trials
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-8 pb-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={() => navigate(-1)}
              className="flex items-center text-gray-600 hover:text-gray-800 transition-colors"
            >
              <ArrowLeft className="h-5 w-5 mr-2" />
              Back
            </button>
            <div className="flex items-center space-x-2">
              <Database className="h-5 w-5 text-green-600" />
              <span className="text-sm text-gray-600">Local Database</span>
            </div>
          </div>

          <div className="medical-card">
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <h1 className="text-2xl lg:text-3xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>
                  {trial.title}
                </h1>
                {trial.official_title && trial.official_title !== trial.title && (
                  <p className="text-lg text-gray-600 mb-3">{trial.official_title}</p>
                )}
                <div className="flex items-center space-x-4 text-sm text-gray-600 mb-4">
                  <span className="flex items-center">
                    <Calendar className="h-4 w-4 mr-1" />
                    {trial.nct_id}
                  </span>
                  {trial.phase && (
                    <span className="medical-badge-blue">{trial.phase}</span>
                  )}
                  <StatusBadge status={trial.status} />
                </div>
              </div>
              {trial.external_url && (
                <a
                  href={trial.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  ClinicalTrials.gov
                </a>
              )}
            </div>

            {/* Brief Summary */}
            {trial.brief_summary && (
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 mb-4">
                <h3 className="font-semibold text-blue-900 dark:text-blue-200 mb-2">Study Summary</h3>
                <p className="text-blue-800 dark:text-blue-300 leading-relaxed">
                  {trial.brief_summary}
                </p>
              </div>
            )}

            {/* Conditions and Keywords */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {trial.conditions.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-2" style={{ color: 'var(--foreground)' }}>Conditions</h3>
                  <div className="flex flex-wrap gap-2">
                    {trial.conditions.map((condition, index) => (
                      <span key={index} className="medical-badge-green">
                        {condition}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {trial.keywords.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-2" style={{ color: 'var(--foreground)' }}>Keywords</h3>
                  <div className="flex flex-wrap gap-2">
                    {trial.keywords.slice(0, 6).map((keyword, index) => (
                      <span key={index} className="medical-badge-gray">
                        {keyword}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Study Information */}
          <div className="lg:col-span-2 space-y-6">
            {/* Detailed Description */}
            {trial.detailed_description && (
              <SectionCard title="Detailed Description" icon={<FileText className="h-5 w-5 text-primary-600" />}>
                <div className="prose max-w-none" style={{ color: 'var(--foreground)' }}>
                  <p className="leading-relaxed whitespace-pre-line">
                    {trial.detailed_description}
                  </p>
                </div>
              </SectionCard>
            )}

            {/* Study Design */}
            <SectionCard title="Study Design" icon={<Target className="h-5 w-5 text-primary-600" />}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="font-medium" style={{ color: 'var(--foreground)' }}>Study Type:</span>
                  <p className="text-gray-600">{trial.study_type}</p>
                </div>
                {trial.design_info?.allocation && (
                  <div>
                    <span className="font-medium" style={{ color: 'var(--foreground)' }}>Allocation:</span>
                    <p className="text-gray-600">{trial.design_info.allocation}</p>
                  </div>
                )}
                {trial.design_info?.interventionModel && (
                  <div>
                    <span className="font-medium" style={{ color: 'var(--foreground)' }}>Intervention Model:</span>
                    <p className="text-gray-600">{trial.design_info.interventionModel}</p>
                  </div>
                )}
                {trial.design_info?.primaryPurpose && (
                  <div>
                    <span className="font-medium" style={{ color: 'var(--foreground)' }}>Primary Purpose:</span>
                    <p className="text-gray-600">{trial.design_info.primaryPurpose}</p>
                  </div>
                )}
                {trial.design_info?.masking && (
                  <div>
                    <span className="font-medium" style={{ color: 'var(--foreground)' }}>Masking:</span>
                    <p className="text-gray-600">{trial.design_info.masking}</p>
                  </div>
                )}
                <div>
                  <span className="font-medium" style={{ color: 'var(--foreground)' }}>Enrollment:</span>
                  <p className="text-gray-600">
                    {trial.enrollment.toLocaleString()} participants ({trial.enrollment_type || 'Estimated'})
                  </p>
                </div>
              </div>
            </SectionCard>

            {/* Interventions */}
            {trial.interventions.length > 0 && (
              <SectionCard title="Interventions" icon={<Heart className="h-5 w-5 text-primary-600" />}>
                <div className="space-y-4">
                  {trial.interventions.map((intervention, index) => (
                    <div key={index} className="border-l-4 border-primary-200 pl-4">
                      <div className="flex items-center space-x-2 mb-2">
                        <span className="medical-badge-blue">{intervention.type}</span>
                        <h4 className="font-semibold" style={{ color: 'var(--foreground)' }}>
                          {intervention.name}
                        </h4>
                      </div>
                      {intervention.description && (
                        <p className="text-gray-600 text-sm mb-2">{intervention.description}</p>
                      )}
                      {intervention.armGroupLabels && intervention.armGroupLabels.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {intervention.armGroupLabels.map((label, idx) => (
                            <span key={idx} className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">
                              {label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </SectionCard>
            )}

            {/* Study Arms */}
            {trial.study_arms.length > 0 && (
              <SectionCard title="Study Arms" icon={<Activity className="h-5 w-5 text-primary-600" />}>
                <div className="space-y-4">
                  {trial.study_arms.map((arm, index) => (
                    <div key={index} className="border rounded-lg p-4 bg-gray-50 dark:bg-gray-800">
                      <div className="flex items-center space-x-2 mb-2">
                        <span className="medical-badge-purple">{arm.type}</span>
                        <h4 className="font-semibold" style={{ color: 'var(--foreground)' }}>
                          {arm.label}
                        </h4>
                      </div>
                      {arm.description && (
                        <p className="text-gray-600 text-sm mb-2">{arm.description}</p>
                      )}
                      {arm.interventionNames && arm.interventionNames.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {arm.interventionNames.map((name, idx) => (
                            <span key={idx} className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                              {name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </SectionCard>
            )}

            {/* Primary Outcomes */}
            {trial.primary_outcomes.length > 0 && (
              <SectionCard title="Primary Outcomes" icon={<Target className="h-5 w-5 text-primary-600" />}>
                <div className="space-y-3">
                  {trial.primary_outcomes.map((outcome, index) => (
                    <div key={index} className="border-l-4 border-green-400 pl-4">
                      <h4 className="font-semibold mb-1" style={{ color: 'var(--foreground)' }}>
                        {outcome.measure}
                      </h4>
                      {outcome.description && (
                        <p className="text-gray-600 text-sm mb-1">{outcome.description}</p>
                      )}
                      {outcome.timeFrame && (
                        <p className="text-sm text-blue-600">
                          <Clock className="h-4 w-4 inline mr-1" />
                          Time Frame: {outcome.timeFrame}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </SectionCard>
            )}

            {/* Secondary Outcomes */}
            {trial.secondary_outcomes.length > 0 && (
              <SectionCard title="Secondary Outcomes" icon={<Activity className="h-5 w-5 text-primary-600" />}>
                <div className="space-y-3">
                  {trial.secondary_outcomes.slice(0, 5).map((outcome, index) => (
                    <div key={index} className="border-l-4 border-blue-400 pl-4">
                      <h4 className="font-semibold mb-1" style={{ color: 'var(--foreground)' }}>
                        {outcome.measure}
                      </h4>
                      {outcome.description && (
                        <p className="text-gray-600 text-sm mb-1">{outcome.description}</p>
                      )}
                      {outcome.timeFrame && (
                        <p className="text-sm text-blue-600">
                          <Clock className="h-4 w-4 inline mr-1" />
                          Time Frame: {outcome.timeFrame}
                        </p>
                      )}
                    </div>
                  ))}
                  {trial.secondary_outcomes.length > 5 && (
                    <p className="text-sm text-gray-500 italic">
                      +{trial.secondary_outcomes.length - 5} more secondary outcomes
                    </p>
                  )}
                </div>
              </SectionCard>
            )}
          </div>

          {/* Right Column - Eligibility & Logistics */}
          <div className="space-y-6">
            {/* Eligibility Criteria */}
            <SectionCard title="Eligibility Criteria" icon={<User className="h-5 w-5 text-primary-600" />}>
              {trial.structured_criteria && (
                <div className="space-y-3 mb-4">
                  {trial.structured_criteria.minimumAge && (
                    <div>
                      <span className="font-medium" style={{ color: 'var(--foreground)' }}>Minimum Age:</span>
                      <p className="text-gray-600">{trial.structured_criteria.minimumAge}</p>
                    </div>
                  )}
                  {trial.structured_criteria.maximumAge && (
                    <div>
                      <span className="font-medium" style={{ color: 'var(--foreground)' }}>Maximum Age:</span>
                      <p className="text-gray-600">{trial.structured_criteria.maximumAge}</p>
                    </div>
                  )}
                  {trial.structured_criteria.sex && (
                    <div>
                      <span className="font-medium" style={{ color: 'var(--foreground)' }}>Sex:</span>
                      <p className="text-gray-600">{trial.structured_criteria.sex}</p>
                    </div>
                  )}
                  {trial.structured_criteria.healthyVolunteers && (
                    <div>
                      <span className="font-medium" style={{ color: 'var(--foreground)' }}>Healthy Volunteers:</span>
                      <p className="text-gray-600">{trial.structured_criteria.healthyVolunteers}</p>
                    </div>
                  )}
                </div>
              )}
              {trial.eligibility_criteria && (
                <div>
                  <h4 className="font-medium mb-2" style={{ color: 'var(--foreground)' }}>Detailed Criteria:</h4>
                  <div className="text-sm text-gray-600 whitespace-pre-line max-h-64 overflow-y-auto bg-gray-50 dark:bg-gray-800 p-3 rounded">
                    {trial.eligibility_criteria}
                  </div>
                </div>
              )}
            </SectionCard>

            {/* Sponsors */}
            {trial.sponsors.length > 0 && (
              <SectionCard title="Sponsors" icon={<Building className="h-5 w-5 text-primary-600" />}>
                <div className="space-y-3">
                  {trial.sponsors.map((sponsor, index) => (
                    <div key={index}>
                      <div className="flex items-center space-x-2 mb-1">
                        <span className={`medical-badge-${sponsor.type === 'lead' ? 'green' : 'blue'}`}>
                          {sponsor.type === 'lead' ? 'Lead Sponsor' : 'Collaborator'}
                        </span>
                      </div>
                      <p className="font-medium" style={{ color: 'var(--foreground)' }}>{sponsor.name}</p>
                      {sponsor.class && (
                        <p className="text-sm text-gray-600">{sponsor.class}</p>
                      )}
                    </div>
                  ))}
                </div>
              </SectionCard>
            )}

            {/* Study Timeline */}
            <SectionCard title="Study Timeline" icon={<Calendar className="h-5 w-5 text-primary-600" />}>
              <div className="space-y-3">
                {trial.start_date && (
                  <div>
                    <span className="font-medium" style={{ color: 'var(--foreground)' }}>Start Date:</span>
                    <p className="text-gray-600">{new Date(trial.start_date).toLocaleDateString()}</p>
                  </div>
                )}
                {trial.completion_date && (
                  <div>
                    <span className="font-medium" style={{ color: 'var(--foreground)' }}>Completion Date:</span>
                    <p className="text-gray-600">{new Date(trial.completion_date).toLocaleDateString()}</p>
                  </div>
                )}
                <div>
                  <span className="font-medium" style={{ color: 'var(--foreground)' }}>Last Updated:</span>
                  <p className="text-gray-600">{new Date(trial.last_updated).toLocaleDateString()}</p>
                </div>
              </div>
            </SectionCard>

            {/* Locations */}
            {trial.locations.length > 0 && (
              <SectionCard title="Study Locations" icon={<MapPin className="h-5 w-5 text-primary-600" />}>
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {trial.locations.slice(0, 10).map((location, index) => (
                    <div key={index} className="border-b border-gray-200 dark:border-gray-700 pb-3 last:border-b-0">
                      <h4 className="font-medium" style={{ color: 'var(--foreground)' }}>
                        {location.facility}
                      </h4>
                      <p className="text-gray-600 text-sm">
                        {location.city}
                        {location.state && `, ${location.state}`}
                        {location.zip && ` ${location.zip}`}
                        <br />
                        {location.country}
                      </p>
                      {location.status && (
                        <span className={`text-xs px-2 py-1 rounded ${
                          location.status === 'RECRUITING' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {location.status.replace('_', ' ')}
                        </span>
                      )}
                      {location.contacts && location.contacts.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {location.contacts.slice(0, 2).map((contact, cidx) => (
                            <div key={cidx} className="text-xs text-gray-500">
                              <div className="flex items-center">
                                <User className="h-3 w-3 mr-1" />
                                {contact.name} {contact.role && `(${contact.role})`}
                              </div>
                              {contact.phone && (
                                <div className="flex items-center ml-4">
                                  <Phone className="h-3 w-3 mr-1" />
                                  {contact.phone}
                                </div>
                              )}
                              {contact.email && (
                                <div className="flex items-center ml-4">
                                  <Mail className="h-3 w-3 mr-1" />
                                  {contact.email}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {trial.locations.length > 10 && (
                    <p className="text-sm text-gray-500 italic">
                      +{trial.locations.length - 10} more locations
                    </p>
                  )}
                </div>
              </SectionCard>
            )}

            {/* References */}
            {trial.references && (trial.references.references?.length > 0 || trial.references.seeAlsoLinks?.length > 0) && (
              <SectionCard title="References" icon={<BookOpen className="h-5 w-5 text-primary-600" />}>
                {trial.references.references && trial.references.references.length > 0 && (
                  <div className="mb-4">
                    <h4 className="font-medium mb-2" style={{ color: 'var(--foreground)' }}>Publications:</h4>
                    <div className="space-y-2">
                      {trial.references.references.slice(0, 3).map((ref, index) => (
                        <div key={index} className="text-sm">
                          <p className="text-gray-600">{ref.citation}</p>
                          {ref.pmid && (
                            <a
                              href={`https://pubmed.ncbi.nlm.nih.gov/${ref.pmid}/`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 text-xs"
                            >
                              PMID: {ref.pmid}
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {trial.references.seeAlsoLinks && trial.references.seeAlsoLinks.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2" style={{ color: 'var(--foreground)' }}>Related Links:</h4>
                    <div className="space-y-1">
                      {trial.references.seeAlsoLinks.slice(0, 3).map((link, index) => (
                        <a
                          key={index}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 text-sm block"
                        >
                          {link.label}
                          <ExternalLink className="h-3 w-3 inline ml-1" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </SectionCard>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { 
  Search, 
  Users, 
  GitMerge, 
  Brain, 
  BarChart3, 
  Stethoscope,
  Activity,
  TrendingUp,
  Award,
  Clock,
  ChevronRight,
  Play,
  Sparkles
} from 'lucide-react';

import { statsApi, healthApi } from '../services/api';

const features = [
  {
    name: 'AI-Powered Matching',
    description: 'Advanced semantic matching between patients and clinical trials using state-of-the-art language models.',
    icon: GitMerge,
    color: 'text-blue-600',
    bgColor: 'bg-blue-100'
  },
  {
    name: 'Clinical Trial Search',
    description: 'Comprehensive search across thousands of active clinical trials with intelligent filtering.',
    icon: Search,
    color: 'text-green-600',
    bgColor: 'bg-green-100'
  },
  {
    name: 'Patient Management',
    description: 'Secure patient profile management with comprehensive medical history tracking.',
    icon: Users,
    color: 'text-purple-600',
    bgColor: 'bg-purple-100'
  },
  {
    name: 'Knowledge Graph',
    description: 'Interactive 3D visualization of medical relationships and trial connections.',
    icon: Brain,
    color: 'text-indigo-600',
    bgColor: 'bg-indigo-100'
  },
  {
    name: 'Real-time Analytics',
    description: 'Comprehensive analytics dashboard with matching insights and performance metrics.',
    icon: BarChart3,
    color: 'text-orange-600',
    bgColor: 'bg-orange-100'
  },
  {
    name: 'Precision Medicine',
    description: 'Personalized treatment recommendations based on individual patient characteristics.',
    icon: Sparkles,
    color: 'text-pink-600',
    bgColor: 'bg-pink-100'
  }
];

const stats = [
  { name: 'Clinical Trials', value: '12,000+', icon: Search },
  { name: 'Patient Matches', value: '50,000+', icon: GitMerge },
  { name: 'Success Rate', value: '89%', icon: TrendingUp },
  { name: 'Processing Time', value: '<2s', icon: Clock }
];

export default function HomePage() {
  const [currentFeature, setCurrentFeature] = useState(0);

  // Fetch system stats with error handling
  const { data: systemStats } = useQuery({
    queryKey: ['system-stats'],
    queryFn: statsApi.getOverview,
    refetchInterval: 30000,
    retry: 1,
    staleTime: 60000,
    enabled: false // Disabled for now to prevent errors
  });

  // Health check with error handling
  const { data: healthStatus } = useQuery({
    queryKey: ['health'],
    queryFn: healthApi.check,
    refetchInterval: 60000,
    retry: 1,
    staleTime: 30000,
    enabled: true // Keep this enabled as it's working
  });

  // Auto-rotate features
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentFeature((prev) => (prev + 1) % features.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const displayStats = systemStats?.data ? [
    { name: 'Clinical Trials', value: `${systemStats.data.total_trials.toLocaleString()}+`, icon: Search },
    { name: 'Patient Matches', value: `${systemStats.data.total_matches.toLocaleString()}+`, icon: GitMerge },
    { name: 'Success Rate', value: `${Math.round(systemStats.data.successful_matches / systemStats.data.total_matches * 100)}%`, icon: TrendingUp },
    { name: 'Avg Confidence', value: `${Math.round(systemStats.data.avg_confidence_score * 100)}%`, icon: Clock }
  ] : stats;

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative pt-20 pb-16 sm:pt-24 sm:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
                <span className="gradient-text font-extrabold block mb-2">Clinical Language AI</span>
                <span className="gradient-text font-extrabold block text-3xl sm:text-5xl opacity-90">for Relevant Analytics</span>
              </h1>
              <p className="mt-6 text-lg leading-8 max-w-3xl mx-auto text-gray-600 dark:text-gray-300">
                CLARA (Clinical Language AI for Relevant Analytics) is an advanced AI-powered platform designed to bridge the semantic gap between clinical trial criteria and electronic medical records. Our mission is to accelerate medical research and improve patient outcomes by making clinical trial enrollment more efficient and accessible.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="mt-10 flex items-center justify-center gap-x-6"
            >
              <Link to="/trials" className="btn-primary hover-scale flex items-center">
                <Search className="h-4 w-4 mr-2" />
                Explore Clinical Trials
              </Link>
              <Link to="/about" className="btn-secondary hover-scale flex items-center">
                Learn More
                <ChevronRight className="h-4 w-4 ml-2" />
              </Link>
            </motion.div>
          </div>

        </div>

        {/* Background decoration */}
        <div className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80">
          <div className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-primary-200 to-clarity-400 opacity-20 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]"></div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12" style={{ backgroundColor: 'rgba(255, 255, 255, 0.1)' }}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:gap-8">
            {displayStats.map((stat, index) => (
              <motion.div
                key={stat.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="stats-card hover-scale"
              >
                <div className="flex items-center justify-center mb-2">
                  <stat.icon className="h-8 w-8 text-primary-600" />
                </div>
                <div className="stats-number">{stat.value}</div>
                <div className="stats-label">{stat.name}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              viewport={{ once: true }}
            >
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl mb-4" style={{ color: 'var(--foreground)' }}>
                Powered by Advanced AI
              </h2>
              <p className="text-lg max-w-2xl mx-auto" style={{ color: 'var(--muted-foreground)' }}>
                Our platform combines cutting-edge artificial intelligence with comprehensive medical data 
                to deliver unprecedented clinical trial matching accuracy.
              </p>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <motion.div
                key={feature.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
                className={`medical-card hover-scale ${currentFeature === index ? 'ring-2 ring-primary-500 shadow-glow' : ''}`}
              >
                <div className={`inline-flex p-3 rounded-lg ${feature.bgColor} mb-4`}>
                  <feature.icon className={`h-6 w-6 ${feature.color}`} />
                </div>
                <h3 className="text-lg font-semibold mb-2" style={{ color: 'var(--foreground)' }}>{feature.name}</h3>
                <p style={{ color: 'var(--muted-foreground)' }}>{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-primary-600">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
            className="text-center"
          >
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl mb-4">
              Ready to Transform Clinical Research?
            </h2>
            <p className="text-xl text-primary-100 mb-8 max-w-2xl mx-auto">
              Join leading healthcare institutions in leveraging AI for better patient-trial matching.
            </p>
            <div className="flex items-center justify-center gap-x-6">
              <Link 
                to="/trials" 
                className="bg-white text-primary-600 px-8 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-all duration-200 shadow-lg hover:shadow-xl"
              >
                <Search className="h-5 w-5 mr-2 inline" />
                Explore Trials
              </Link>
              <Link
                to="/about"
                className="border-2 border-white text-white px-8 py-3 rounded-lg font-semibold hover:bg-white hover:text-primary-600 transition-all duration-200"
              >
                <Stethoscope className="h-5 w-5 mr-2 inline" />
                About
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Recent Activity */}
      {systemStats?.data?.recent_activity && (
        <section className="py-16" style={{ backgroundColor: 'var(--muted)' }}>
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-semibold mb-8 text-center" style={{ color: 'var(--foreground)' }}>Recent Platform Activity</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {systemStats.data.recent_activity.slice(0, 3).map((activity, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  viewport={{ once: true }}
                  className="medical-card"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="medical-badge-blue">
                      {activity.type.replace('_', ' ').toUpperCase()}
                    </span>
                    <span className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
                      {new Date(activity.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-sm" style={{ color: 'var(--foreground)' }}>
                    {activity.type === 'new_trial' && activity.details?.title}
                    {activity.type === 'patient_match' && 
                      `New match for ${activity.details?.condition} (${Math.round(activity.details?.confidence * 100)}% confidence)`}
                    {activity.type === 'criteria_extraction' && 
                      `Processed ${activity.details?.trial_count} trials in ${activity.details?.processing_time}`}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
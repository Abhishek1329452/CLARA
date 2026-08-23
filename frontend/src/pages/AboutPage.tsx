import React from 'react';
import { motion } from 'framer-motion';
import { Info, Award, Users, Target, Brain, Heart, Shield, Zap } from 'lucide-react';

const features = [
  {
    icon: Brain,
    title: 'Advanced AI Technology',
    description: 'Powered by Google\'s Gemini AI for sophisticated medical language understanding and semantic matching.'
  },
  {
    icon: Shield,
    title: 'HIPAA Compliant',
    description: 'Enterprise-grade security with full HIPAA compliance for patient data protection and privacy.'
  },
  {
    icon: Zap,
    title: 'Real-time Processing',
    description: 'Lightning-fast trial matching with results delivered in under 2 seconds for immediate insights.'
  },
  {
    icon: Target,
    title: 'Precision Medicine',
    description: 'Personalized treatment recommendations based on individual patient characteristics and medical history.'
  }
];

const team = [
  {
    name: 'TANISHQ ROY CHOWDHURY',
    role: 'RESEARCH & INNOVATION HEAD',
    description: 'Leading cutting-edge AI research and medical innovation strategies to advance clinical trial matching technology.',
    avatar: '👨‍🔬',
    specialties: ['AI Research', 'Medical Innovation', 'Clinical Algorithms']
  },
  {
    name: 'TANISHQ & DAKSHESH',
    role: 'SOFTWARE DEVELOPERS & ENGINEERING DIVISION',
    description: 'Full-stack engineering team responsible for platform architecture, backend systems, and scalable infrastructure.',
    avatar: '👨‍💻',
    specialties: ['Full-Stack Development', 'System Architecture', 'API Design']
  },
  {
    name: 'DAKSHESH SAHU',
    role: 'UI/UX STRATEGIST & DESIGN ARCHITECT',
    description: 'Crafting intuitive user experiences and designing the visual architecture that makes complex medical data accessible.',
    avatar: '👨‍🎨',
    specialties: ['UI/UX Design', 'Design Systems', 'User Research']
  }
];

export default function AboutPage() {
  return (
    <div className="min-h-screen pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <h1 className="section-header">
            <Info className="h-8 w-8 text-primary-600" />
            About CLARA
          </h1>

          {/* Mission Section */}
          <div className="medical-card mb-12">
            <div className="text-center">
              <h2 className="text-3xl font-bold gradient-text mb-6">
                <span className="block">Clinical Language AI</span>
                <span className="block text-2xl opacity-90">for Relevant Analytics</span>
              </h2>
              <p className="text-lg text-white max-w-4xl mx-auto leading-relaxed">
                CLARA (Clinical Language AI for Relevant Analytics) is an advanced AI-powered platform designed to
                bridge the semantic gap between clinical trial criteria and electronic medical records. Our mission
                is to accelerate medical research and improve patient outcomes by making clinical trial enrollment
                more efficient and accessible.
              </p>
            </div>
          </div>

          {/* Problem & Solution */}
          <div className="grid md:grid-cols-2 gap-8 mb-12">
            <div className="medical-card bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800">
              <h3 className="text-xl font-semibold text-red-800 dark:text-red-200 mb-4 flex items-center">
                <Heart className="h-6 w-6 mr-2" />
                The Challenge
              </h3>
              <ul className="space-y-3 text-red-700 dark:text-red-300">
                <li>• 80% of clinical trials fail to enroll patients on time</li>
                <li>• Complex eligibility criteria in free-form language</li>
                <li>• Inconsistent data formats across EMR systems</li>
                <li>• Manual screening is time-intensive and error-prone</li>
                <li>• Patients miss potentially life-saving treatments</li>
              </ul>
            </div>

            <div className="medical-card bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-800">
              <h3 className="text-xl font-semibold text-green-800 dark:text-green-200 mb-4 flex items-center">
                <Target className="h-6 w-6 mr-2" />
                Our Solution
              </h3>
              <ul className="space-y-3 text-green-700 dark:text-green-300">
                <li>• AI-powered semantic matching technology</li>
                <li>• Automated eligibility criteria extraction</li>
                <li>• Real-time confidence scoring and explanations</li>
                <li>• Integration with multiple data sources</li>
                <li>• Scalable platform for healthcare institutions</li>
              </ul>
            </div>
          </div>

          {/* Key Features */}
          <div className="mb-12">
            <h2 className="text-2xl font-semibold text-center mb-8">Platform Capabilities</h2>
            <div className="grid md:grid-cols-2 gap-6">
              {features.map((feature, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  viewport={{ once: true }}
                  className="medical-card"
                >
                  <div className="flex items-start space-x-3">
                    <div className="bg-primary-100 p-2 rounded-lg">
                      <feature.icon className="h-6 w-6 text-primary-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold mb-2">{feature.title}</h3>
                      <p className="text-gray-600 text-sm">{feature.description}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Technology Stack */}
          <div className="medical-card mb-12">
            <h2 className="text-2xl font-semibold mb-6 text-center">Technology Stack</h2>
            <div className="grid md:grid-cols-3 gap-8">
              <div>
                <h3 className="font-semibold text-primary-600 mb-3">AI & Machine Learning</h3>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Google Gemini 1.5 Flash</li>
                  <li>• Natural Language Processing</li>
                  <li>• Semantic Vector Search</li>
                  <li>• Confidence Scoring</li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-primary-600 mb-3">Frontend & UX</h3>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• React 18 + TypeScript</li>
                  <li>• Three.js for 3D visualization</li>
                  <li>• Framer Motion animations</li>
                  <li>• Responsive Tailwind CSS</li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-primary-600 mb-3">Backend & Data</h3>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Node.js + Express API</li>
                  <li>• PostgreSQL with pgvector</li>
                  <li>• Supabase platform</li>
                  <li>• Real-time WebSocket</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Team Sentinels */}
          <div className="mb-12">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold gradient-text mb-4">TEAM SENTINELS</h2>
              <p className="text-gray-600 max-w-2xl mx-auto">
                Meet the dedicated professionals who are revolutionizing clinical trial matching through innovative AI technology and exceptional design.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
              {team.map((member, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  viewport={{ once: true }}
                  className="medical-card text-center group hover:scale-105 transition-all duration-300"
                >
                  <div className="relative mb-6">
                    <div className="text-6xl mb-4 transform group-hover:scale-110 transition-transform duration-300">
                      {member.avatar}
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-br from-primary-500/20 to-clarity-500/20 rounded-full blur-xl group-hover:blur-2xl transition-all duration-300"></div>
                  </div>
                  
                  <h3 className="font-bold text-lg mb-2 text-gray-900 dark:text-white">
                    {member.name}
                  </h3>
                  
                  <div className="text-sm font-semibold text-primary-600 mb-3 uppercase tracking-wide">
                    {member.role}
                  </div>
                  
                  <p className="text-sm text-gray-600 dark:text-gray-300 mb-4 leading-relaxed">
                    {member.description}
                  </p>
                  
                  <div className="flex flex-wrap gap-2 justify-center">
                    {member.specialties.map((specialty, idx) => (
                      <span 
                        key={idx}
                        className="px-3 py-1 bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300 rounded-full text-xs font-medium"
                      >
                        {specialty}
                      </span>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
            
            {/* Team Stats */}
            <div className="mt-12 grid md:grid-cols-3 gap-6">
              <div className="text-center p-6 bg-gradient-to-br from-primary-50 to-clarity-50 dark:from-primary-900/20 dark:to-clarity-900/20 rounded-xl">
                <div className="text-2xl font-bold text-primary-600 mb-1">100+</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Hours of Research</div>
              </div>
              <div className="text-center p-6 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-xl">
                <div className="text-2xl font-bold text-green-600 mb-1">5+</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">AI Models Integrated</div>
              </div>
              <div className="text-center p-6 bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20 rounded-xl">
                <div className="text-2xl font-bold text-purple-600 mb-1">24/7</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Platform Availability</div>
              </div>
            </div>
          </div>

          {/* Awards & Recognition */}
          <div className="medical-card bg-gradient-to-r from-primary-50 to-clarity-50 dark:from-primary-900/30 dark:to-clarity-900/30 text-center">
            <Award className="h-12 w-12 text-primary-600 dark:text-primary-400 mx-auto mb-4" />
            <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">GE Healthcare Precision Care Challenge 2025</h2>
            <p className="text-gray-700 dark:text-gray-300 max-w-2xl mx-auto">
              CLARA was developed for the GE Healthcare Precision Care Challenge 2025 Grand Finale,
              representing the cutting edge of AI-powered clinical research technology. Our platform
              demonstrates the potential for artificial intelligence to transform healthcare delivery
              and improve patient outcomes through better clinical trial matching.
            </p>
            <div className="mt-6 inline-flex items-center space-x-2 bg-white dark:bg-gray-800 px-4 py-2 rounded-full shadow-sm">
              <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-medium text-gray-900 dark:text-white">Competition Finalist</span>
            </div>
          </div>

          {/* Contact */}
          <div className="text-center mt-12 py-8">
            <h2 className="text-xl font-semibold mb-4">Get in Touch</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-6">
              Interested in learning more about CLARA or exploring partnership opportunities?
            </p>
            <div className="medical-card max-w-lg mx-auto mb-6">
              <div className="flex items-center justify-center space-x-2 text-primary-600 mb-2">
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                  <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                </svg>
                <span className="font-medium">Contact Email</span>
              </div>
              <a 
                href="mailto:noreply@clara.app" 
                className="text-primary-600 hover:text-primary-700 font-medium text-lg transition-colors duration-200"
              >
                noreply@clara.app
              </a>
            </div>
            <div className="flex justify-center space-x-4">
              <a href="mailto:noreply@clara.app?subject=CLARA Inquiry" className="btn-primary">
                Contact Us
              </a>
              <a href="mailto:noreply@clara.app?subject=CLARA Demo Request" className="btn-secondary">
                Request Demo
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
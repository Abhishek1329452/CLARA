import React from 'react';
import { motion } from 'framer-motion';
import { GitMerge, Zap, Target, Brain, FileText, Search, CheckCircle, BarChart3, Users, Clock } from 'lucide-react';

export default function MatchingPage() {
  return (
    <div className="min-h-screen pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <h1 className="section-header">
            <GitMerge className="h-8 w-8 text-primary-600" />
            AI-Powered Matching
          </h1>
          
          <div className="text-center py-20">
            <div className="relative mb-8">
              <GitMerge className="h-16 w-16 text-gray-300 mx-auto" />
              <div className="absolute -top-2 -right-2">
                <Zap className="h-6 w-6 text-yellow-500 animate-pulse" />
              </div>
            </div>
            <h3 className="text-lg font-semibold text-gray-600 mb-2">AI-Powered Patient-Trial Matching</h3>
            <p className="text-gray-500 mb-8">Advanced semantic matching using state-of-the-art language models</p>
            
            <div className="medical-grid max-w-4xl mx-auto">
              <div className="medical-card text-center">
                <Brain className="h-8 w-8 text-purple-600 mx-auto mb-3" />
                <h4 className="font-semibold mb-2">Semantic Analysis</h4>
                <p className="text-sm text-gray-600">AI understands medical language and context</p>
              </div>
              
              <div className="medical-card text-center">
                <Target className="h-8 w-8 text-green-600 mx-auto mb-3" />
                <h4 className="font-semibold mb-2">Precision Matching</h4>
                <p className="text-sm text-gray-600">High-confidence eligibility assessment</p>
              </div>
              
              <div className="medical-card text-center">
                <Zap className="h-8 w-8 text-yellow-600 mx-auto mb-3" />
                <h4 className="font-semibold mb-2">Real-time Results</h4>
                <p className="text-sm text-gray-600">Fast processing with detailed explanations</p>
              </div>
            </div>
            
            {/* How Matching Works - Step by Step */}
            <div className="mt-12">
              <motion.h3
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.6 }}
                className="text-2xl font-bold text-center mb-8 text-gray-900 dark:text-white"
              >
                How Our AI Matching Process Works
              </motion.h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
                {/* Step 1: OCR Document Processing */}
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4, duration: 0.6 }}
                  className="medical-card text-center"
                >
                  <div className="bg-blue-100 dark:bg-blue-900/30 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                    <FileText className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="bg-blue-600 text-white text-xs font-bold py-1 px-3 rounded-full inline-block mb-3">STEP 1</div>
                  <h4 className="font-semibold mb-3 text-gray-900 dark:text-white">OCR Document Processing</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    Advanced OCR technology extracts text from uploaded medical documents (PDFs, images) with enhanced processing for medical terminology and handwritten notes.
                  </p>
                </motion.div>

                {/* Step 2: Medical Entity Extraction */}
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5, duration: 0.6 }}
                  className="medical-card text-center"
                >
                  <div className="bg-green-100 dark:bg-green-900/30 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                    <Search className="h-8 w-8 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="bg-green-600 text-white text-xs font-bold py-1 px-3 rounded-full inline-block mb-3">STEP 2</div>
                  <h4 className="font-semibold mb-3 text-gray-900 dark:text-white">AI Entity Extraction</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    Google Gemini AI identifies and extracts medical entities including demographics, biomarkers, medications, lab results, and clinical conditions from the processed text.
                  </p>
                </motion.div>

                {/* Step 3: CLARA Report Generation */}
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6, duration: 0.6 }}
                  className="medical-card text-center"
                >
                  <div className="bg-purple-100 dark:bg-purple-900/30 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                    <Brain className="h-8 w-8 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div className="bg-purple-600 text-white text-xs font-bold py-1 px-3 rounded-full inline-block mb-3">STEP 3</div>
                  <h4 className="font-semibold mb-3 text-gray-900 dark:text-white">CLARA Report Generation</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    AI analyzes extracted medical data to generate comprehensive reports including patient summaries, clinical assessments, biomarker analysis, and treatment recommendations.
                  </p>
                </motion.div>

                {/* Step 4: Clinical Trial Matching */}
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.7, duration: 0.6 }}
                  className="medical-card text-center"
                >
                  <div className="bg-orange-100 dark:bg-orange-900/30 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                    <Target className="h-8 w-8 text-orange-600 dark:text-orange-400" />
                  </div>
                  <div className="bg-orange-600 text-white text-xs font-bold py-1 px-3 rounded-full inline-block mb-3">STEP 4</div>
                  <h4 className="font-semibold mb-3 text-gray-900 dark:text-white">Clinical Trial Matching</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    The system searches ClinicalTrials.gov database by patient conditions and uses AI to match patient profiles with relevant clinical trials, providing eligibility scores and explanations.
                  </p>
                </motion.div>
              </div>

              {/* Process Summary */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8, duration: 0.6 }}
                className="medical-card max-w-4xl mx-auto mt-8 bg-gradient-to-r from-primary-50 to-clarity-50 dark:from-primary-900/20 dark:to-clarity-900/20"
              >
                <div className="flex items-center mb-4">
                  <Clock className="h-6 w-6 text-primary-600 mr-3" />
                  <h4 className="font-semibold text-primary-900 dark:text-primary-100">How CLARA Works</h4>
                </div>
                <p className="text-sm text-primary-800 dark:text-primary-200">
                  This 4-step process powered by Google Gemini AI typically completes in under 2 minutes. CLARA processes medical documents
                  using advanced OCR, extracts clinical entities with high confidence scores, generates comprehensive medical reports,
                  and matches patients with relevant clinical trials from ClinicalTrials.gov database.
                </p>
                <div className="mt-4 text-xs text-primary-700 dark:text-primary-300">
                  <strong>Technology Stack:</strong> OCR Service + Google Gemini AI + ClinicalTrials.gov API + Supabase Database
                </div>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
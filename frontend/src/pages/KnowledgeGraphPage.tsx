import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Brain, Info, BookOpen, TrendingUp } from 'lucide-react';
import KnowledgeGraph from '../components/KnowledgeGraph';

export default function KnowledgeGraphPage() {
  const [activeTab, setActiveTab] = useState('graph');

  const tabs = [
    { id: 'graph', label: 'Knowledge Graph', icon: Brain },
    { id: 'insights', label: 'Insights', icon: TrendingUp },
    { id: 'documentation', label: 'Documentation', icon: BookOpen }
  ];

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
              <Brain className="h-8 w-8 text-primary-600" />
              Medical Knowledge Graph
            </h1>
            <div className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2">
              <Info className="h-4 w-4" />
              Interactive visualization of medical relationships
            </div>
          </div>

          {/* Tabs */}
          <div className="mb-6">
            <div className="border-b border-gray-200 dark:border-gray-700">
              <nav className="-mb-px flex space-x-8">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`
                      flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm transition-colors duration-200
                      ${activeTab === tab.id
                        ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                        : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                      }
                    `}
                  >
                    <tab.icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                ))}
              </nav>
            </div>
          </div>

          {/* Tab Content */}
          {activeTab === 'graph' && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
            >
              <KnowledgeGraph width={800} height={500} />
            </motion.div>
          )}

          {activeTab === 'insights' && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              <div className="medical-card">
                <h3 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">Most Connected Conditions</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Melanoma</span>
                    <span className="text-xs bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 px-2 py-1 rounded-full">12 connections</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">B-Cell Lymphoma</span>
                    <span className="text-xs bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 px-2 py-1 rounded-full">8 connections</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Breast Cancer</span>
                    <span className="text-xs bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 px-2 py-1 rounded-full">7 connections</span>
                  </div>
                </div>
              </div>

              <div className="medical-card">
                <h3 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">Popular Treatments</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Pembrolizumab</span>
                    <span className="text-xs bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 px-2 py-1 rounded-full">FDA Approved</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">CAR-T Cell Therapy</span>
                    <span className="text-xs bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 px-2 py-1 rounded-full">Breakthrough</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Immunotherapy</span>
                    <span className="text-xs bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 px-2 py-1 rounded-full">Standard Care</span>
                  </div>
                </div>
              </div>

              <div className="medical-card">
                <h3 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">Key Biomarkers</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">PD-L1</span>
                    <span className="text-xs bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200 px-2 py-1 rounded-full">Predictive</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">HER2</span>
                    <span className="text-xs bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200 px-2 py-1 rounded-full">Targetable</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">BRCA1/2</span>
                    <span className="text-xs bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200 px-2 py-1 rounded-full">Hereditary</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'documentation' && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className="medical-card"
            >
              <h3 className="font-semibold mb-6 text-gray-900 dark:text-gray-100">Knowledge Graph Documentation</h3>
              
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <h4>Understanding the Knowledge Graph</h4>
                <p>
                  The CLARA knowledge graph visualizes the complex relationships between medical concepts, 
                  treatments, biomarkers, and clinical criteria. Each node represents a distinct medical entity, 
                  while edges show how these entities relate to each other.
                </p>

                <h4>Node Types</h4>
                <ul>
                  <li><strong>Conditions (Red):</strong> Diseases, disorders, and medical conditions</li>
                  <li><strong>Treatments (Green):</strong> Therapeutic interventions, drugs, and procedures</li>
                  <li><strong>Biomarkers (Amber):</strong> Molecular indicators and diagnostic markers</li>
                  <li><strong>Criteria (Purple):</strong> Clinical assessment tools and eligibility criteria</li>
                </ul>

                <h4>Relationship Types</h4>
                <ul>
                  <li><strong>Treats:</strong> A treatment is used to treat a condition</li>
                  <li><strong>Targets:</strong> A treatment targets a specific biomarker</li>
                  <li><strong>Requires:</strong> A condition requires specific criteria for assessment</li>
                  <li><strong>Associated with:</strong> General associations between entities</li>
                </ul>

                <h4>Interactive Features</h4>
                <ul>
                  <li>Click on nodes to view detailed information</li>
                  <li>Use search to find specific entities</li>
                  <li>Filter by node type to focus on specific categories</li>
                  <li>Export the graph for external analysis</li>
                </ul>

                <h4>Data Sources</h4>
                <p>
                  The knowledge graph is constructed from multiple authoritative medical sources including 
                  FDA drug databases, clinical trial registries, biomarker databases, and published medical literature.
                </p>
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
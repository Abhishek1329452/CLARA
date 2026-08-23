import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, Users, GitMerge, TrendingUp, Home } from 'lucide-react';

export default function DashboardPage() {
  const navigate = useNavigate();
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
              <Activity className="h-8 w-8 text-primary-600" />
              Dashboard
            </h1>
            <Link
              to="/"
              className="flex items-center space-x-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors duration-200 shadow-sm hover:shadow-md"
              title="Go to Home"
            >
              <Home className="h-5 w-5" />
              <span>Home</span>
            </Link>
          </div>
          
          <div className="medical-grid">
            <motion.button
              onClick={() => navigate('/patients')}
              className="medical-card hover:shadow-lg transition-all duration-200 cursor-pointer hover:scale-105 text-left w-full"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">My Patients</h3>
                <Users className="h-5 w-5 text-gray-500" />
              </div>
              <div className="stats-number">12</div>
              <p className="text-sm text-gray-600">Active patient profiles</p>
            </motion.button>

            <motion.button
              onClick={() => navigate('/matching')}
              className="medical-card hover:shadow-lg transition-all duration-200 cursor-pointer hover:scale-105 text-left w-full"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Recent Matches</h3>
                <GitMerge className="h-5 w-5 text-gray-500" />
              </div>
              <div className="stats-number">34</div>
              <p className="text-sm text-gray-600">This month</p>
            </motion.button>

            <div className="medical-card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Success Rate</h3>
                <TrendingUp className="h-5 w-5 text-gray-500" />
              </div>
              <div className="stats-number">87%</div>
              <p className="text-sm text-gray-600">Match confidence</p>
            </div>
          </div>

        </motion.div>
      </div>
    </div>
  );
}
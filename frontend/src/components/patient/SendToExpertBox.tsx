import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Send, UserCheck, CheckCircle, Clock, MessageSquare } from 'lucide-react';

interface SendToExpertBoxProps {
  hasGeneratedReport: boolean;
  onSendToExpert: () => void;
}

export default function SendToExpertBox({ hasGeneratedReport, onSendToExpert }: SendToExpertBoxProps) {
  const [isSending, setIsSending] = useState(false);
  const [hasSent, setHasSent] = useState(false);
  const [selectedExpert, setSelectedExpert] = useState('');

  const experts = [
    {
      id: 'dr-smith',
      name: 'Dr. Sarah Smith',
      specialty: 'Cardiologist',
      experience: '15 years',
      availability: 'Available today',
      rating: 4.9
    },
    {
      id: 'dr-johnson',
      name: 'Dr. Michael Johnson',
      specialty: 'Internal Medicine',
      experience: '12 years',
      availability: 'Available tomorrow',
      rating: 4.8
    },
    {
      id: 'dr-williams',
      name: 'Dr. Emily Williams',
      specialty: 'Preventive Medicine',
      experience: '10 years',
      availability: 'Available in 2 hours',
      rating: 4.9
    }
  ];

  const handleSendToExpert = async () => {
    if (!selectedExpert) return;

    setIsSending(true);

    // Simulate sending report to expert
    setTimeout(() => {
      setHasSent(true);
      setIsSending(false);
      onSendToExpert();
    }, 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5 }}
      className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-gray-200 dark:border-gray-700"
    >
      <div className="flex items-center mb-4">
        <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-lg">
          <UserCheck className="h-6 w-6 text-blue-600 dark:text-blue-400" />
        </div>
        <h3 className="ml-3 text-lg font-semibold text-gray-900 dark:text-white">
          Send to Expert
        </h3>
      </div>

      <p className="text-gray-600 dark:text-gray-300 mb-4 text-sm">
        Send your CLARA report to a medical expert for professional review and consultation.
      </p>

      {!hasGeneratedReport ? (
        <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-center">
          <Send className="h-8 w-8 text-amber-500 mx-auto mb-2" />
          <p className="text-sm text-amber-700 dark:text-amber-300">
            Generate your CLARA report first to send to an expert
          </p>
        </div>
      ) : hasSent ? (
        <div className="space-y-3">
          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
            <div className="flex items-center mb-2">
              <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400 mr-2" />
              <span className="font-medium text-green-700 dark:text-green-300">Report Sent Successfully!</span>
            </div>
            <p className="text-sm text-green-600 dark:text-green-400">
              Your CLARA report has been sent to {experts.find(e => e.id === selectedExpert)?.name}.
              You should receive a response within 24 hours.
            </p>
          </div>

          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div className="flex items-center text-blue-700 dark:text-blue-300">
              <Clock className="h-4 w-4 mr-2" />
              <span className="text-sm font-medium">Expected Response Time: 2-4 hours</span>
            </div>
          </div>

          <button
            onClick={() => {
              setHasSent(false);
              setSelectedExpert('');
            }}
            className="w-full px-4 py-2 bg-gray-200 dark:bg-gray-600 hover:bg-gray-300 dark:hover:bg-gray-500 text-gray-700 dark:text-gray-200 rounded-lg transition-colors duration-200 text-sm font-medium"
          >
            Send to Another Expert
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Expert Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Choose an Expert:
            </label>
            <div className="space-y-2">
              {experts.map((expert) => (
                <label
                  key={expert.id}
                  className={`flex items-center p-3 border rounded-lg cursor-pointer transition-colors duration-200 ${
                    selectedExpert === expert.id
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="expert"
                    value={expert.id}
                    checked={selectedExpert === expert.id}
                    onChange={(e) => setSelectedExpert(e.target.value)}
                    className="mr-3 text-blue-600 focus:ring-blue-500"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-gray-900 dark:text-white text-sm">
                        {expert.name}
                      </h4>
                      <div className="flex items-center">
                        <span className="text-yellow-400">★</span>
                        <span className="text-xs text-gray-600 dark:text-gray-400 ml-1">
                          {expert.rating}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-blue-600 dark:text-blue-400">{expert.specialty}</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-gray-500">{expert.experience} experience</span>
                      <span className="text-xs text-green-600 dark:text-green-400">{expert.availability}</span>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Send Button */}
          <button
            onClick={handleSendToExpert}
            disabled={!selectedExpert || isSending}
            className="flex items-center justify-center w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg transition-colors duration-200 font-medium"
          >
            {isSending ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                Sending Report...
              </>
            ) : (
              <>
                <Send className="h-5 w-5 mr-3" />
                {selectedExpert ? 'Send to Expert' : 'Select an Expert First'}
              </>
            )}
          </button>

          {selectedExpert && (
            <div className="p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <p className="text-xs text-gray-600 dark:text-gray-300">
                ℹ️ Your report will be reviewed confidentially. The expert will respond with professional
                medical insights and may suggest next steps or additional consultations.
              </p>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
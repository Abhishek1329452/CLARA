import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Send, Bot } from 'lucide-react';

interface AIExplainsBoxProps {
  hasGeneratedReport: boolean;
}

export default function AIExplainsBox({ hasGeneratedReport }: AIExplainsBoxProps) {
  const [aiQuery, setAiQuery] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<Array<{question: string, answer: string}>>([]);

  const handleAiQuery = async () => {
    if (!aiQuery.trim()) return;

    setIsAiLoading(true);

    // Simulate AI response with more realistic medical explanations
    setTimeout(() => {
      let response = '';

      if (aiQuery.toLowerCase().includes('cholesterol')) {
        response = `**Understanding Cholesterol in Simple Terms:**

Cholesterol is like oil in your blood. Your body needs some, but too much can cause problems.

🔴 **LDL (Bad Cholesterol)**: Think of this as sticky tape that can stick to your blood vessel walls. Your level of 145 mg/dL is a bit high - we want it under 100.

🟢 **HDL (Good Cholesterol)**: This is like a cleanup crew that removes the sticky tape. Your level of 55 mg/dL is good!

**What you can do:**
• Eat more fish, nuts, and olive oil
• Reduce fried foods and red meat
• Walk 30 minutes daily
• Consider oats for breakfast (they help lower cholesterol naturally)

Think of it like cleaning your house - you want good cleaners (HDL) and less mess (LDL)!`;
      } else if (aiQuery.toLowerCase().includes('blood pressure')) {
        response = `**Blood Pressure Explained Simply:**

Blood pressure is like water pressure in a garden hose. Your reading of 138/85 mmHg means:

🔴 **Top Number (138)**: The pressure when your heart beats (like turning the faucet on full)
🔴 **Bottom Number (85)**: The pressure when your heart rests (like the hose pressure when faucet is barely on)

**What "Pre-hypertension" means:**
• Your numbers are higher than ideal (120/80) but not yet high blood pressure
• It's like a yellow traffic light - time to slow down and be careful
• Good news: you can often fix this with lifestyle changes!

**Easy ways to help:**
• Less salt (like putting down the salt shaker)
• More walking (even 10 minutes helps)
• Deep breathing exercises
• Limit caffeine

Think of your blood vessels like garden hoses - we want gentle, steady flow, not high pressure that might damage the hose!`;
      } else {
        response = `Based on your CLARA report and your question "${aiQuery}", here's what I can explain in simple terms:

**Key Points to Understand:**

1. **Your Health Status**: Your test results show you're in the "watch and improve" category - not sick, but there's room for better health.

2. **Prevention Focus**: Many of the recommendations are about preventing future problems, like regular car maintenance prevents breakdowns.

3. **Lifestyle Impact**: Small daily changes can make big differences over time - think of it like saving money, small amounts add up!

4. **Working with Your Doctor**: These results are like a roadmap for conversations with your healthcare provider.

**Next Steps Made Simple:**
• Think of recommendations as suggestions, not urgent demands
• Focus on one change at a time
• Celebrate small improvements
• Regular check-ups help track progress

Would you like me to explain any specific part of your report in more detail?`;
      }

      setAiResponse(response);
      setConversationHistory(prev => [...prev, { question: aiQuery, answer: response }]);
      setAiQuery('');
      setIsAiLoading(false);
    }, 2000);
  };

  const quickQuestions = [
    "What does my cholesterol level mean?",
    "Explain my blood pressure results",
    "What are the clinical trials for?",
    "How serious are my results?",
    "What should I do first?"
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-gray-200 dark:border-gray-700"
    >
      <div className="flex items-center mb-4">
        <div className="p-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg">
          <Bot className="h-6 w-6 text-white" />
        </div>
        <h3 className="ml-3 text-lg font-semibold text-gray-900 dark:text-white">
          AI Explains
        </h3>
      </div>

      <p className="text-gray-600 dark:text-gray-300 mb-4 text-sm">
        Ask CLARA to explain your medical report in simple, easy-to-understand language.
      </p>

      {!hasGeneratedReport ? (
        <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-center">
          <Sparkles className="h-8 w-8 text-amber-500 mx-auto mb-2" />
          <p className="text-sm text-amber-700 dark:text-amber-300">
            Generate your CLARA report first to use AI explanations
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Quick Question Buttons */}
          <div className="grid grid-cols-1 gap-2">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Quick Questions:</p>
            {quickQuestions.slice(0, 3).map((question, index) => (
              <button
                key={index}
                onClick={() => setAiQuery(question)}
                className="text-left px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700 hover:bg-purple-50 dark:hover:bg-purple-900/20 text-gray-700 dark:text-gray-300 rounded-lg transition-colors duration-200"
              >
                {question}
              </button>
            ))}
          </div>

          {/* Chat Input */}
          <div className="flex space-x-2">
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="Ask me anything about your report..."
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-700 dark:text-white text-sm"
              onKeyPress={(e) => e.key === 'Enter' && handleAiQuery()}
              disabled={isAiLoading}
            />
            <button
              onClick={handleAiQuery}
              disabled={isAiLoading || !aiQuery.trim()}
              className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg transition-all duration-200 font-medium"
            >
              {isAiLoading ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* AI Response */}
          {aiResponse && (
            <div className="p-4 bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-lg border border-purple-200 dark:border-purple-700">
              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0">
                  <Bot className="h-5 w-5 text-purple-600 dark:text-purple-400 mt-1" />
                </div>
                <div className="flex-1">
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <div className="whitespace-pre-line text-gray-700 dark:text-gray-300 text-sm">
                      {aiResponse}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Conversation History */}
          {conversationHistory.length > 1 && (
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Previous Questions:</p>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {conversationHistory.slice(-3, -1).map((conv, index) => (
                  <div key={index} className="p-2 bg-gray-50 dark:bg-gray-700 rounded text-xs">
                    <p className="font-medium text-gray-800 dark:text-gray-200">Q: {conv.question}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
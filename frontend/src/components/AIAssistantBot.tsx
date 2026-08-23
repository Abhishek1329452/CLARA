import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, User, Minimize2, Maximize2 } from 'lucide-react';

interface Message {
  id: string;
  type: 'bot' | 'user';
  content: string;
  timestamp: Date;
}

const initialMessages: Message[] = [
  {
    id: '1',
    type: 'bot',
    content: '👋 Welcome to CLARA! I\'m your AI assistant. I\'m here to help you learn about our clinical trial matching platform. Feel free to ask me about our services, how to get started, or anything else you\'d like to know!',
    timestamp: new Date()
  }
];

const quickActions = [
  '🔍 How does CLARA work?',
  '🏥 What are clinical trials?',
  '🎯 How do you match patients?',
  '🔒 Is my data secure?',
  '📞 Contact information'
];

const botResponses = {
  greetings: [
    "Hello! Welcome to CLARA! 🌟 I'm your AI assistant. How can I help you learn about our clinical trial matching platform today?",
    "Hi there! Great to see you at CLARA! 👋 I'm here to help you explore our AI-powered clinical trial services.",
    "Welcome! I'm CLARA's AI assistant. Ready to help you discover how we can match you with clinical trials! ✨"
  ],
  howItWorks: [
    "CLARA works in 3 simple steps! 🎯\n\n1️⃣ Upload your medical information (securely encrypted)\n2️⃣ Our AI analyzes trial criteria and your data\n3️⃣ Get personalized trial matches with confidence scores\n\nWe use Google's Gemini AI to understand complex medical language and find the best matches for you!",
    "Great question! 🚀 CLARA uses advanced AI to:\n\n• Analyze clinical trial eligibility criteria\n• Process patient medical records\n• Provide intelligent matching with confidence scores\n• Ensure HIPAA-compliant security\n\nIt's like having a medical research assistant working 24/7 to find opportunities for you!"
  ],
  clinicalTrials: [
    "Clinical trials are research studies that test new treatments, drugs, or medical devices! 🏥\n\nThey're essential for:\n• Developing new medications\n• Testing treatment effectiveness\n• Improving patient outcomes\n• Advancing medical science\n\nCLARA helps patients find trials that could be life-changing by matching their medical profile with study requirements.",
    "Clinical trials are the backbone of medical advancement! 💊\n\nTypes include:\n• Drug trials (testing new medications)\n• Device studies (medical equipment)\n• Behavioral interventions\n• Prevention studies\n\nOur platform has access to thousands of trials from ClinicalTrials.gov and helps you find the ones that fit your specific situation."
  ],
  matching: [
    "Our AI matching system is quite sophisticated! 🤖\n\nWe use:\n• Natural Language Processing to understand trial criteria\n• Semantic analysis of medical records\n• Machine learning for accurate scoring\n• Multi-factor compatibility assessment\n\nEach match comes with a confidence score so you know how well you fit the trial requirements. It's like having a personal medical research team!",
    "CLARA's matching process combines several technologies! ⚡\n\n• AI reads and understands complex trial requirements\n• Your medical data is analyzed for compatibility\n• We provide detailed eligibility breakdowns\n• Confidence scores help prioritize opportunities\n\nThe result? Faster, more accurate trial matching than traditional methods!"
  ],
  security: [
    "Your privacy and security are our top priorities! 🔒\n\n• HIPAA-compliant data handling\n• End-to-end encryption\n• Secure cloud infrastructure\n• No data sharing without consent\n• Regular security audits\n\nYour medical information is protected with enterprise-grade security measures. We never compromise on data protection!",
    "Data security is fundamental to everything we do! 🛡️\n\n• All data encrypted in transit and at rest\n• SOC 2 Type II compliance\n• Regular penetration testing\n• GDPR compliant for international users\n• Zero-trust security architecture\n\nYou can trust that your sensitive medical information is completely secure with us."
  ],
  contact: [
    "I'd be happy to connect you with our team! 📧\n\n📨 Email: noreply@clara.app\n🌐 Website: You're already here!\n💬 Chat: Continue talking with me anytime\n📞 For demos: Let me know and I can help arrange one\n\nOur team is always ready to help with questions, demonstrations, or partnership discussions!",
    "Here are the best ways to reach us: 📞\n\n• Continue chatting with me for immediate help\n• Email our team at noreply@clara.app\n• Request a demo through our platform\n• I can also guide you through features right now\n\nWe're committed to providing excellent support for all our users!"
  ]
};

export default function AIAssistantBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showQuickActions, setShowQuickActions] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen && !isMinimized && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen, isMinimized]);

  // Auto-greet when first opened
  useEffect(() => {
    if (isOpen && messages.length === 1) {
      setTimeout(() => {
        const welcomeMessage: Message = {
          id: 'welcome-2',
          type: 'bot',
          content: '✨ Quick tip: You can click on any of the suggested topics below, or just type your question! I\'m here to make your visit as helpful as possible.',
          timestamp: new Date()
        };
        setMessages(prev => [...prev, welcomeMessage]);
      }, 2000);
    }
  }, [isOpen]);

  const getBotResponse = async (userMessage: string): Promise<string> => {
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: userMessage,
          context: 'CLARA AI Assistant - Clinical Trial Platform',
          systemPrompt: `You are CLARA's helpful AI assistant! Welcome visitors and guide them through our clinical trial matching platform.

Key information to share:
- CLARA uses AI (Google Gemini) for clinical trial matching
- We provide secure, HIPAA-compliant services
- Platform includes trial search, patient matching, analytics
- Contact: noreply@clara.app
- We help patients find relevant clinical trials with confidence scores

Be warm, professional, and informative. Use emojis to be friendly but maintain professionalism.`
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success && data.response) {
          return data.response;
        }
      }
    } catch (error) {
      console.log('AI API not available, using fallback responses');
    }

    // Fallback responses
    const message = userMessage.toLowerCase();

    if (message.includes('hello') || message.includes('hi') || message.includes('hey')) {
      return botResponses.greetings[Math.floor(Math.random() * botResponses.greetings.length)];
    }

    if (message.includes('how') && (message.includes('work') || message.includes('clara'))) {
      return botResponses.howItWorks[Math.floor(Math.random() * botResponses.howItWorks.length)];
    }

    if (message.includes('clinical trial') || message.includes('what are clinical')) {
      return botResponses.clinicalTrials[Math.floor(Math.random() * botResponses.clinicalTrials.length)];
    }

    if (message.includes('match') || message.includes('matching')) {
      return botResponses.matching[Math.floor(Math.random() * botResponses.matching.length)];
    }

    if (message.includes('secure') || message.includes('security') || message.includes('safe')) {
      return botResponses.security[Math.floor(Math.random() * botResponses.security.length)];
    }

    if (message.includes('contact') || message.includes('email') || message.includes('support')) {
      return botResponses.contact[Math.floor(Math.random() * botResponses.contact.length)];
    }

    // Default helpful responses
    const defaultResponses = [
      "That's a great question! 🤔 CLARA specializes in making clinical trial discovery simple and effective. Would you like me to explain how our AI matching works or help you understand clinical trials better?",
      "I'd love to help you with that! ✨ CLARA offers powerful tools for clinical trial research. Are you interested in learning about patient matching, our security measures, or something specific?",
      "Thanks for asking! 🌟 As your AI assistant, I can explain CLARA's features, help you understand clinical trials, or connect you with our team. What would be most helpful for you right now?"
    ];

    return defaultResponses[Math.floor(Math.random() * defaultResponses.length)];
  };

  const handleSendMessage = async (messageText?: string) => {
    const text = messageText || inputValue.trim();
    if (!text) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: text,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setShowQuickActions(false);
    setIsTyping(true);

    setTimeout(async () => {
      try {
        const responseContent = await getBotResponse(text);
        const botResponse: Message = {
          id: (Date.now() + 1).toString(),
          type: 'bot',
          content: responseContent,
          timestamp: new Date()
        };

        setMessages(prev => [...prev, botResponse]);
        setIsTyping(false);
      } catch (error) {
        console.error('Error getting bot response:', error);
        const errorResponse: Message = {
          id: (Date.now() + 1).toString(),
          type: 'bot',
          content: "I apologize, but I'm having a small technical issue! 😅 No worries though - I'm still here to help you learn about CLARA. Try asking me about our features or how to get started!",
          timestamp: new Date()
        };
        setMessages(prev => [...prev, errorResponse]);
        setIsTyping(false);
      }
    }, 1200);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const BotIcon = () => (
    <div className="w-6 h-6 border-2 border-white rounded-lg flex flex-col items-center justify-center">
      <div className="flex space-x-1 mb-0.5">
        <div className="w-1 h-1 bg-white rounded-full"></div>
        <div className="w-1 h-1 bg-white rounded-full"></div>
      </div>
      <div className="w-2 h-0.5 bg-white rounded-full"></div>
    </div>
  );

  return (
    <>
      {/* Floating Chat Button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0, opacity: 0, y: 100 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0, opacity: 0, y: 100 }}
            whileHover={{ scale: 1.1, y: -5 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsOpen(true)}
            className="fixed bottom-6 right-6 z-50 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white p-4 rounded-full shadow-lg transition-all duration-300"
          >
            <BotIcon />

            {/* Pulse indicator */}
            <motion.div
              className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full"
              animate={{ scale: [1, 1.2, 1], opacity: [0.7, 1, 0.7] }}
              transition={{ duration: 2, repeat: Infinity }}
            />

            {/* Tooltip */}
            <div className="absolute bottom-full right-0 mb-3 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
              💬 Chat with CLARA AI Assistant
              <div className="absolute top-full right-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900"></div>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ scale: 0, opacity: 0, originX: 1, originY: 1 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0, originX: 1, originY: 1 }}
            transition={{ type: "spring", duration: 0.4 }}
            className={`fixed bottom-6 right-6 z-50 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 ${
              isMinimized ? 'h-16 w-80' : 'h-[500px] w-80'
            } flex flex-col overflow-hidden transition-all duration-300`}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <BotIcon />
                  <div>
                    <h3 className="font-semibold text-sm">CLARA AI Assistant</h3>
                    <div className="flex items-center space-x-1 text-xs opacity-90">
                      <div className="h-2 w-2 bg-green-400 rounded-full"></div>
                      <span>{isTyping ? 'Typing...' : 'Online'}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setIsMinimized(!isMinimized)}
                    className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                  >
                    {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      setIsMinimized(false);
                    }}
                    className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Messages */}
            {!isMinimized && (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 dark:bg-gray-900">
                  {messages.map((message, index) => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                      className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`flex items-start space-x-2 max-w-[85%] ${message.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                          message.type === 'user'
                            ? 'bg-blue-100 dark:bg-blue-900'
                            : 'bg-gray-100 dark:bg-gray-700'
                        }`}>
                          {message.type === 'user' ? (
                            <User className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                          ) : (
                            <BotIcon />
                          )}
                        </div>
                        <div
                          className={`px-4 py-3 rounded-2xl text-sm ${
                            message.type === 'user'
                              ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white'
                              : 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-600'
                          }`}
                        >
                          {message.content}
                        </div>
                      </div>
                    </motion.div>
                  ))}

                  {/* Quick Actions */}
                  {showQuickActions && messages.length <= 2 && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-center"
                    >
                      <div className="bg-white dark:bg-gray-700 rounded-xl p-3 border border-gray-200 dark:border-gray-600">
                        <p className="text-xs text-gray-600 dark:text-gray-400 mb-2 text-center">Quick questions:</p>
                        <div className="space-y-1">
                          {quickActions.map((action, index) => (
                            <button
                              key={action}
                              onClick={() => handleSendMessage(action)}
                              className="block w-full text-xs px-3 py-2 bg-gray-50 dark:bg-gray-600 hover:bg-gray-100 dark:hover:bg-gray-500 text-gray-700 dark:text-gray-300 rounded-lg transition-colors text-left"
                            >
                              {action}
                            </button>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Typing indicator */}
                  {isTyping && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-start"
                    >
                      <div className="flex items-start space-x-2">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                          <BotIcon />
                        </div>
                        <div className="px-4 py-3 bg-white dark:bg-gray-700 rounded-2xl border border-gray-200 dark:border-gray-600">
                          <div className="flex space-x-1">
                            {[0, 1, 2].map((i) => (
                              <motion.div
                                key={i}
                                className="w-2 h-2 bg-gray-400 rounded-full"
                                animate={{ y: [0, -6, 0] }}
                                transition={{
                                  duration: 0.6,
                                  repeat: Infinity,
                                  delay: i * 0.1
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="p-4 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
                  <div className="flex items-center space-x-3">
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder="Type your message..."
                      className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white text-sm"
                      disabled={isTyping}
                    />
                    <button
                      onClick={() => handleSendMessage()}
                      disabled={!inputValue.trim() || isTyping}
                      className="p-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Search,
  Upload,
  Brain,
  FileText,
  MessageSquare,
  Send,
  Stethoscope,
  Activity,
  TrendingUp,
  Clock,
  ChevronRight,
  Sparkles,
  Heart,
  Shield,
  Users
} from 'lucide-react';
import SearchTrialsBox from '../components/patient/SearchTrialsBox';
import UploadReportBox from '../components/patient/UploadReportBox';
import GenerateClaraReportBox from '../components/patient/GenerateClaraReportBox';
import AIExplainsBox from '../components/patient/AIExplainsBox';
import SendToExpertBox from '../components/patient/SendToExpertBox';
import ChatWithDoctorBox from '../components/patient/ChatWithDoctorBox';

const healthStats = [
  { name: 'Available Trials', value: '12,000+', icon: Search, color: 'text-blue-600' },
  { name: 'Success Matches', value: '89%', icon: TrendingUp, color: 'text-green-600' },
  { name: 'Average Response', value: '<2 hrs', icon: Clock, color: 'text-purple-600' },
  { name: 'Expert Reviews', value: '24/7', icon: Stethoscope, color: 'text-red-600' }
];

const quickActions = [
  {
    title: 'Upload Medical Reports',
    description: 'Secure upload for AI analysis and insights',
    icon: Upload,
    color: 'from-green-500 to-green-600',
    bgColor: 'bg-green-50 dark:bg-green-900/20',
    component: 'upload'
  },
  {
    title: 'Generate CLARA Report',
    description: 'AI-powered analysis of your medical data',
    icon: Brain,
    color: 'from-purple-500 to-purple-600',
    bgColor: 'bg-purple-50 dark:bg-purple-900/20',
    component: 'generate'
  },
  {
    title: 'Ask an Expert',
    description: 'Get personalized guidance about your CLARA report',
    icon: MessageSquare,
    color: 'from-blue-500 to-blue-600',
    bgColor: 'bg-blue-50 dark:bg-blue-900/20',
    component: 'expert'
  }
];

export default function PatientDashboard() {
  const [generatedReport, setGeneratedReport] = useState<string>('');
  const [hasReportSent, setHasReportSent] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [claraReport, setClaraReport] = useState<any>(null);
  const [showExpertChat, setShowExpertChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);

  // Refs for smooth scrolling to sections
  const dynamicSectionRef = useRef<HTMLElement>(null);
  const advancedSectionRef = useRef<HTMLElement>(null);

  const handleReportGenerated = (report: string) => {
    setGeneratedReport(report);
    // Scroll to advanced features section after report generation
    setTimeout(() => {
      if (advancedSectionRef.current) {
        scrollToSection(advancedSectionRef);
      }
    }, 500); // Allow time for section to render
  };

  const handleClaraReportGenerated = (report: any) => {
    setClaraReport(report);
    setGeneratedReport(JSON.stringify(report, null, 2));
    // Scroll to advanced features section after report generation
    setTimeout(() => {
      if (advancedSectionRef.current) {
        scrollToSection(advancedSectionRef);
      }
    }, 800); // Allow time for section to render
  };

  // Handle file upload completion - redirect to generate section
  const handleFileUploadComplete = (report: any) => {
    setClaraReport(report);
    setGeneratedReport(JSON.stringify(report, null, 2));
    // Redirect to generate section after successful upload
    setActiveSection('generate');
    // Scroll to the section after a delay to allow rendering
    setTimeout(() => {
      if (dynamicSectionRef.current) {
        scrollToSection(dynamicSectionRef);
      }
    }, 800);
  };

  const handleSendToExpert = () => {
    setHasReportSent(true);
  };

  // Smooth scroll function
  const scrollToSection = (sectionRef: React.RefObject<HTMLElement>) => {
    if (sectionRef.current) {
      sectionRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  // Handle section activation with smooth scroll
  const handleSectionClick = (sectionType: string) => {
    setActiveSection(sectionType);
  };

  // Effect to scroll when activeSection changes
  useEffect(() => {
    if (activeSection && dynamicSectionRef.current) {
      setTimeout(() => {
        scrollToSection(dynamicSectionRef);
      }, 300); // Increased delay for smoother experience
    }
  }, [activeSection]);

  const handleAskExpert = () => {
    if (!generatedReport) {
      alert('Please generate a CLARA report first before asking an expert.');
      return;
    }

    // Initialize chat with the CLARA report
    const initialMessage = {
      id: '1',
      sender: 'patient',
      message: 'I would like to discuss my CLARA report with an expert. Here is my report:',
      time: new Date().toLocaleTimeString(),
      type: 'text',
      attachment: {
        type: 'pdf',
        name: 'CLARA_Medical_Report.pdf',
        content: generatedReport
      }
    };

    const doctorResponse = {
      id: '2',
      sender: 'doctor',
      message: `Hello! I've received your CLARA report and I'm reviewing it now. Thank you for sharing this comprehensive analysis.

I can see some important findings that we should discuss:

• **Cardiovascular Risk Factors**: Your cholesterol and blood pressure readings show early warning signs that we can address proactively
• **Prevention Focus**: The good news is you're in the prevention category, not urgent treatment
• **Lifestyle Impact**: Small changes can make a significant difference in your health trajectory

What specific aspect of your report would you like to discuss first? I'm here to help you understand these results and create a personalized action plan.`,
      time: new Date().toLocaleTimeString(),
      type: 'text'
    };

    setChatMessages([initialMessage, doctorResponse]);
    setShowExpertChat(true);
  };

  return (
    <div className="min-h-screen">
      {/* Combined Hero and Actions Section */}
      <section className="relative pt-20 pb-16 sm:pt-24 sm:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.2, ease: "easeOut" }}
            >
              <div className="flex items-center justify-center mb-6">
                <div className="relative mr-4">
                  <div className="h-16 w-16 bg-gradient-to-r from-primary-500 to-clarity-500 rounded-full flex items-center justify-center">
                    <Heart className="h-8 w-8 text-white" />
                  </div>
                  <div className="absolute -top-1 -right-1 h-4 w-4 bg-green-500 rounded-full animate-pulse"></div>
                </div>
                <h1 className="text-4xl font-bold tracking-tight sm:text-5xl text-left" style={{ color: 'var(--foreground)' }}>
                  Welcome to Your
                  <br />
                  <span className="gradient-text">Health Dashboard</span>
                </h1>
              </div>

              <p className="text-lg leading-8 max-w-3xl mx-auto mb-8" style={{ color: 'var(--muted-foreground)' }}>
                Your personalized gateway to clinical trials, AI-powered health insights, and expert medical guidance.
                Choose from our powerful tools designed to help you find the right clinical trials and get expert medical insights.
              </p>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {quickActions.map((action, index) => (
              <motion.button
                key={action.title}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: index * 0.2 + 0.4, ease: "easeOut" }}
                onClick={() => handleSectionClick(action.component)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSectionClick(action.component);
                  }
                }}
                className={`medical-card hover-scale text-left focus:ring-4 focus:ring-primary-500 focus:ring-opacity-50 ${activeSection === action.component ? 'ring-2 ring-primary-500 shadow-glow' : ''}`}
                aria-label={`${action.title}: ${action.description}`}
                aria-pressed={activeSection === action.component}
                tabIndex={0}
              >
                <div className={`inline-flex p-4 rounded-xl bg-gradient-to-r ${action.color} mb-4`}>
                  <action.icon className="h-8 w-8 text-white" />
                </div>
                <h3 className="text-xl font-semibold mb-3" style={{ color: 'var(--foreground)' }}>{action.title}</h3>
                <p className="text-base" style={{ color: 'var(--muted-foreground)' }}>{action.description}</p>
                <div className="mt-4 flex items-center text-primary-600 font-medium">
                  Get Started
                  <ChevronRight className="h-4 w-4 ml-1" />
                </div>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Background decoration */}
        <div className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80">
          <div className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-primary-200 to-clarity-400 opacity-20 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]"></div>
        </div>
      </section>

      {/* Dynamic Content Sections */}
      {activeSection && (
        <section ref={dynamicSectionRef} className="py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="mb-12"
            >
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="p-8">
                  {activeSection === 'search' && <SearchTrialsBox />}
                  {activeSection === 'upload' && (
                    <UploadReportBox
                      onReportGenerated={handleFileUploadComplete}
                    />
                  )}
                  {activeSection === 'generate' && (
                    <GenerateClaraReportBox
                      claraReport={claraReport}
                      onReportGenerated={handleReportGenerated}
                      uploadedFiles={[]}
                    />
                  )}
                  {activeSection === 'expert' && (
                    <div className="text-center">
                      <div className="mb-6">
                        <div className="mx-auto h-16 w-16 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full flex items-center justify-center mb-4">
                          <MessageSquare className="h-8 w-8 text-white" />
                        </div>
                        <h3 className="text-2xl font-semibold mb-2" style={{ color: 'var(--foreground)' }}>
                          Ask an Expert
                        </h3>
                        <p className="text-base mb-6" style={{ color: 'var(--muted-foreground)' }}>
                          Get personalized guidance about your CLARA report from medical experts
                        </p>
                      </div>

                      {!generatedReport ? (
                        <div className="p-6 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800 mb-6">
                          <p className="text-amber-700 dark:text-amber-300 mb-4">
                            Please generate a CLARA report first to discuss with an expert
                          </p>
                          <button
                            onClick={() => handleSectionClick('generate')}
                            className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
                          >
                            Generate CLARA Report
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                            <p className="text-green-700 dark:text-green-300 mb-4">
                              ✅ Your CLARA report is ready to share with an expert
                            </p>
                          </div>

                          <button
                            onClick={() => {
                              // Scroll to Advanced Health Services section
                              if (advancedSectionRef.current) {
                                scrollToSection(advancedSectionRef);
                              }
                            }}
                            className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors hover:scale-105 transform"
                          >
                            Start Expert Consultation
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      )}

      {/* Advanced Features - Show after report generation */}
      {generatedReport && (
        <section ref={advancedSectionRef} className="py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.8, ease: "easeOut" }}
              className="mb-12"
            >
              <div className="text-center mb-8">
                <h3 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>
                  Advanced Health Services
                </h3>
                <p style={{ color: 'var(--muted-foreground)' }}>
                  Unlock additional features with your generated report
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <AIExplainsBox hasGeneratedReport={!!generatedReport} />
                <SendToExpertBox
                  hasGeneratedReport={!!generatedReport}
                  onSendToExpert={handleSendToExpert}
                />
                <ChatWithDoctorBox hasReportSent={hasReportSent} claraReport={generatedReport} />
              </div>
            </motion.div>

            {/* Generated Report Display */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.8, ease: "easeOut" }}
              className="medical-card"
            >
              <div className="flex items-center mb-6">
                <div className="p-3 bg-gradient-to-r from-purple-500 to-purple-600 rounded-lg">
                  <FileText className="h-6 w-6 text-white" />
                </div>
                <h3 className="ml-4 text-xl font-semibold" style={{ color: 'var(--foreground)' }}>
                  Your CLARA Health Report
                </h3>
              </div>

              <div className="prose dark:prose-invert max-w-none">
                <div className="whitespace-pre-line text-gray-700 dark:text-gray-300 leading-relaxed">
                  {generatedReport}
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      )}

      {/* Support Section */}
      <section className="py-16 bg-gradient-to-r from-primary-600 to-clarity-600">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.0, ease: "easeOut" }}
            viewport={{ once: true }}
            className="text-center"
          >
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl mb-4">
              Need Help? We're Here for You
            </h2>
            <p className="text-xl text-primary-100 mb-8 max-w-2xl mx-auto">
              Our medical experts and AI are available 24/7 to support your health journey.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-x-6">
              <button
                className="bg-white text-primary-600 px-8 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-all duration-200 shadow-lg hover:shadow-xl flex items-center w-full sm:w-auto justify-center"
                aria-label="Start a chat with our medical support team"
              >
                <MessageSquare className="h-5 w-5 mr-2" />
                Chat with Support
              </button>
              <Link
                to="/about"
                className="border-2 border-white text-white px-8 py-3 rounded-lg font-semibold hover:bg-white hover:text-primary-600 transition-all duration-200 flex items-center w-full sm:w-auto justify-center"
                aria-label="Learn more about CLARA and our services"
              >
                <Users className="h-5 w-5 mr-2" />
                Learn More
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Expert Chat Modal */}
      {showExpertChat && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-4xl h-5/6 flex flex-col">
            {/* Chat Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-3">
                <div className="relative">
                  <div className="h-10 w-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                    <Stethoscope className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 h-3 w-3 bg-green-500 rounded-full border-2 border-white dark:border-gray-800"></div>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white">Dr. Sarah Smith</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Online • Cardiologist & Medical Expert
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowExpertChat(false)}
                className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
              >
                ✕
              </button>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === 'patient' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`flex items-start space-x-2 max-w-3xl ${msg.sender === 'patient' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
                      msg.sender === 'patient'
                        ? 'bg-blue-100 dark:bg-blue-900'
                        : 'bg-green-100 dark:bg-green-900'
                    }`}>
                      {msg.sender === 'patient' ? (
                        <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      ) : (
                        <Stethoscope className="h-4 w-4 text-green-600 dark:text-green-400" />
                      )}
                    </div>
                    <div
                      className={`px-4 py-3 rounded-lg ${
                        msg.sender === 'patient'
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white'
                      }`}
                    >
                      <p className="text-sm whitespace-pre-line">{msg.message}</p>

                      {/* PDF Attachment */}
                      {msg.attachment && msg.attachment.type === 'pdf' && (
                        <div className="mt-3 p-3 bg-white bg-opacity-20 rounded-lg border border-white border-opacity-30">
                          <div className="flex items-center space-x-2">
                            <FileText className="h-4 w-4" />
                            <span className="text-xs font-medium">{msg.attachment.name}</span>
                          </div>
                          <p className="text-xs mt-1 opacity-75">CLARA Medical Report attached</p>
                        </div>
                      )}

                      <p className={`text-xs mt-2 ${
                        msg.sender === 'patient'
                          ? 'text-blue-100'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}>
                        {msg.time}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Reply Suggestions */}
            <div className="px-4 py-2 border-t border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Quick questions:</p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    const newMsg = {
                      id: Date.now().toString(),
                      sender: 'patient',
                      message: "What do my cholesterol numbers mean?",
                      time: new Date().toLocaleTimeString(),
                      type: 'text'
                    };
                    setChatMessages(prev => [...prev, newMsg]);
                  }}
                  className="px-3 py-1 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-blue-100 dark:hover:bg-blue-900/20 text-gray-700 dark:text-gray-300 rounded-full transition-colors duration-200"
                >
                  What do my cholesterol numbers mean?
                </button>
                <button
                  onClick={() => {
                    const newMsg = {
                      id: Date.now().toString(),
                      sender: 'patient',
                      message: "Should I be worried about these results?",
                      time: new Date().toLocaleTimeString(),
                      type: 'text'
                    };
                    setChatMessages(prev => [...prev, newMsg]);
                  }}
                  className="px-3 py-1 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-blue-100 dark:hover:bg-blue-900/20 text-gray-700 dark:text-gray-300 rounded-full transition-colors duration-200"
                >
                  Should I be worried?
                </button>
                <button
                  onClick={() => {
                    const newMsg = {
                      id: Date.now().toString(),
                      sender: 'patient',
                      message: "What lifestyle changes do you recommend?",
                      time: new Date().toLocaleTimeString(),
                      type: 'text'
                    };
                    setChatMessages(prev => [...prev, newMsg]);
                  }}
                  className="px-3 py-1 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-blue-100 dark:hover:bg-blue-900/20 text-gray-700 dark:text-gray-300 rounded-full transition-colors duration-200"
                >
                  Lifestyle changes?
                </button>
              </div>
            </div>

            {/* Chat Input */}
            <div className="p-4 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  placeholder="Ask about your CLARA report..."
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                />
                <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors duration-200">
                  <Send className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
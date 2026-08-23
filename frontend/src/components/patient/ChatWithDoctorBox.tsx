import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MessageSquare, Send, X, Phone, Video, Paperclip, User, Stethoscope } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'patient' | 'doctor';
  message: string;
  time: string;
  type?: 'text' | 'image' | 'file' | 'attachment';
  attachment?: {
    type: 'pdf' | 'image' | 'document';
    name: string;
    content?: string;
  };
}

interface ChatWithDoctorBoxProps {
  hasReportSent: boolean;
  claraReport?: string;
}

export default function ChatWithDoctorBox({ hasReportSent, claraReport }: ChatWithDoctorBoxProps) {
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [doctorOnline, setDoctorOnline] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const initializeChat = () => {
    if (!hasReportSent) return;

    setShowChat(true);
    if (chatMessages.length === 0) {
      // Patient's initial message with CLARA report attachment
      const patientMessage: ChatMessage = {
        id: '1',
        sender: 'patient',
        message: 'I would like to discuss my CLARA report with you. I have attached my report for your review.',
        time: new Date().toLocaleTimeString(),
        type: 'attachment',
        attachment: {
          type: 'pdf',
          name: 'CLARA_Medical_Report.pdf',
          content: claraReport || 'CLARA Report content'
        }
      };

      // Doctor's response
      const doctorMessage: ChatMessage = {
        id: '2',
        sender: 'doctor',
        message: `Hello! I've received and reviewed your CLARA report. I can see some interesting findings that we should discuss.

Your cardiovascular risk factors are manageable with the right approach. I'd like to talk about:
• Your cholesterol levels and what they mean
• Blood pressure management strategies
• Lifestyle modifications that can make a real difference

Do you have any immediate questions about your results?`,
        time: new Date().toLocaleTimeString(),
        type: 'text'
      };

      setChatMessages([patientMessage, doctorMessage]);
    }
  };

  const sendMessage = () => {
    if (!newMessage.trim()) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      sender: 'patient',
      message: newMessage,
      time: new Date().toLocaleTimeString(),
      type: 'text'
    };

    setChatMessages(prev => [...prev, userMessage]);
    setNewMessage('');
    setIsTyping(true);

    // Simulate doctor response based on message content
    setTimeout(() => {
      let doctorResponse = '';

      if (newMessage.toLowerCase().includes('cholesterol')) {
        doctorResponse = `Good question about cholesterol! Your LDL at 145 mg/dL is above our target of <100. Here's what I recommend:

1. **Dietary changes**: Focus on Mediterranean-style eating - more fish, olive oil, nuts, and vegetables
2. **Exercise**: Even 30 minutes of walking daily can help
3. **Monitor progress**: We'll recheck in 3 months

The good news is your HDL (good cholesterol) is healthy at 55 mg/dL. Would you like specific meal planning suggestions?`;
      } else if (newMessage.toLowerCase().includes('blood pressure')) {
        doctorResponse = `Your blood pressure of 138/85 puts you in the pre-hypertension category. This is actually good news because it means we can often address it without medication:

**Immediate steps:**
• Reduce sodium to <2300mg daily
• Increase potassium-rich foods (bananas, spinach)
• Practice stress reduction (deep breathing, meditation)
• Regular exercise

I'd like you to monitor your BP at home for 2 weeks. Can you get a home monitor?`;
      } else if (newMessage.toLowerCase().includes('worried') || newMessage.toLowerCase().includes('concerned')) {
        doctorResponse = `I understand your concerns, and it's completely normal to feel this way when seeing medical results.

The important thing to remember is that these findings put you in the "preventive care" category, not the "treatment urgent" category. You have time to make positive changes.

Think of this as an early warning system that's working perfectly - we're catching things early when they're most manageable.

What specific aspect worries you most? Let's address it directly.`;
      } else {
        doctorResponse = `Thank you for that information. Based on your CLARA report and our conversation, I think you're taking the right approach by being proactive about your health.

My next recommendation would be to schedule an in-person consultation within the next 2-3 weeks so we can:
• Do a complete physical exam
• Discuss your family history in detail
• Create a personalized action plan

In the meantime, focus on the lifestyle changes we've discussed. Any other questions about your report?`;
      }

      const doctorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'doctor',
        message: doctorResponse,
        time: new Date().toLocaleTimeString(),
        type: 'text'
      };

      setChatMessages(prev => [...prev, doctorMessage]);
      setIsTyping(false);
    }, 2000 + Math.random() * 2000); // Random delay to simulate thinking
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const fileMessage: ChatMessage = {
      id: Date.now().toString(),
      sender: 'patient',
      message: 'I have uploaded a document for you to review.',
      time: new Date().toLocaleTimeString(),
      type: 'attachment',
      attachment: {
        type: file.type.includes('pdf') ? 'pdf' : file.type.includes('image') ? 'image' : 'document',
        name: file.name
      }
    };

    setChatMessages(prev => [...prev, fileMessage]);

    // Clear the file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCallRequest = (type: 'voice' | 'video') => {
    const callMessage: ChatMessage = {
      id: Date.now().toString(),
      sender: 'patient',
      message: `I would like to request a ${type} call to discuss my report in more detail. Please let me know when you're available.`,
      time: new Date().toLocaleTimeString(),
      type: 'text'
    };

    setChatMessages(prev => [...prev, callMessage]);
  };

  const quickReplies = [
    "What should I do about my cholesterol?",
    "Is my blood pressure dangerous?",
    "Should I be worried about these results?",
    "What lifestyle changes do you recommend?",
    "When should I schedule a follow-up?"
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.6 }}
      className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border border-gray-200 dark:border-gray-700"
    >
      <div className="flex items-center mb-4">
        <div className="p-3 bg-green-100 dark:bg-green-900 rounded-lg">
          <MessageSquare className="h-6 w-6 text-green-600 dark:text-green-400" />
        </div>
        <h3 className="ml-3 text-lg font-semibold text-gray-900 dark:text-white">
          Chat with Doctor
        </h3>
      </div>

      <p className="text-gray-600 dark:text-gray-300 mb-4 text-sm">
        Have a real-time conversation with your healthcare provider about your CLARA report results.
      </p>

      {!hasReportSent ? (
        <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-center">
          <MessageSquare className="h-8 w-8 text-amber-500 mx-auto mb-2" />
          <p className="text-sm text-amber-700 dark:text-amber-300">
            Send your report to an expert first to enable chat
          </p>
        </div>
      ) : (
        <button
          onClick={initializeChat}
          className="flex items-center justify-center w-full px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors duration-200 font-medium"
        >
          <MessageSquare className="h-5 w-5 mr-3" />
          {chatMessages.length > 0 ? 'Continue Chat' : 'Start Chat with Doctor'}
        </button>
      )}

      {/* Chat Interface */}
      {showChat && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-4xl h-5/6 flex flex-col">
            {/* Chat Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-3">
                <div className="relative">
                  <div className="h-10 w-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                    <Stethoscope className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  {doctorOnline && (
                    <div className="absolute -bottom-1 -right-1 h-3 w-3 bg-green-500 rounded-full border-2 border-white dark:border-gray-800"></div>
                  )}
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white">Dr. Sarah Smith</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {doctorOnline ? 'Online • Cardiologist' : 'Away • Will respond soon'}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleCallRequest('voice')}
                  className="p-2 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20"
                  title="Request voice call"
                >
                  <Phone className="h-5 w-5" />
                </button>
                <button
                  onClick={() => handleCallRequest('video')}
                  className="p-2 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20"
                  title="Request video call"
                >
                  <Video className="h-5 w-5" />
                </button>
                <button
                  onClick={() => setShowChat(false)}
                  className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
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
                        <User className="h-4 w-4 text-blue-600 dark:text-blue-400" />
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

                      {/* Attachment Display */}
                      {msg.attachment && (
                        <div className={`mt-3 p-3 rounded-lg border ${
                          msg.sender === 'patient'
                            ? 'bg-white bg-opacity-20 border-white border-opacity-30'
                            : 'bg-gray-50 dark:bg-gray-600 border-gray-300 dark:border-gray-500'
                        }`}>
                          <div className="flex items-center space-x-2">
                            <Paperclip className="h-4 w-4" />
                            <span className="text-xs font-medium">{msg.attachment.name}</span>
                          </div>
                          <p className={`text-xs mt-1 ${
                            msg.sender === 'patient' ? 'opacity-75' : 'text-gray-500 dark:text-gray-400'
                          }`}>
                            {msg.attachment.type.toUpperCase()} attachment
                          </p>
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

              {isTyping && (
                <div className="flex justify-start">
                  <div className="flex items-center space-x-2">
                    <div className="h-8 w-8 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                      <Stethoscope className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                    <div className="bg-gray-100 dark:bg-gray-700 px-4 py-3 rounded-lg">
                      <div className="flex space-x-1">
                        <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce"></div>
                        <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Replies */}
            {chatMessages.length <= 2 && (
              <div className="px-4 py-2 border-t border-gray-200 dark:border-gray-700">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Quick questions:</p>
                <div className="flex flex-wrap gap-2">
                  {quickReplies.slice(0, 3).map((reply, index) => (
                    <button
                      key={index}
                      onClick={() => setNewMessage(reply)}
                      className="px-3 py-1 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-blue-100 dark:hover:bg-blue-900/20 text-gray-700 dark:text-gray-300 rounded-full transition-colors duration-200"
                    >
                      {reply}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Chat Input */}
            <div className="p-4 border-t border-gray-200 dark:border-gray-700">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
              />
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                  title="Upload document"
                >
                  <Paperclip className="h-5 w-5" />
                </button>
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type your message..."
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                  disabled={isTyping}
                />
                <button
                  onClick={sendMessage}
                  disabled={!newMessage.trim() || isTyping}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-lg transition-colors duration-200"
                >
                  <Send className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
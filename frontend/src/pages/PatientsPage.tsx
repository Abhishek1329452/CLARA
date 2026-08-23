import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Users, Plus, Upload, Bell, MessageSquare, CheckCircle, X, Clock, Droplet, Activity, Calendar, FileText, Stethoscope, User, Phone, Mail } from 'lucide-react';

// Mock data for demonstration
const mockPatients = [
  {
    id: 1,
    name: "Sarah Johnson",
    age: 45,
    bloodGroup: "O+",
    condition: "Cardiovascular Disease",
    lastVisit: "2024-01-15",
    phone: "+1 (555) 123-4567",
    email: "sarah.johnson@email.com",
    status: "Active",
    riskLevel: "Medium",
    medications: ["Lisinopril", "Metformin"],
    nextAppointment: "2024-02-15",
    assignedTrials: [
      { id: "NCT12345", title: "Cardiovascular Prevention Trial", phase: "Phase 3", status: "RECRUITING" }
    ]
  },
  {
    id: 2,
    name: "Michael Chen",
    age: 52,
    bloodGroup: "A-",
    condition: "Type 2 Diabetes",
    lastVisit: "2024-01-10",
    phone: "+1 (555) 987-6543",
    email: "m.chen@email.com",
    status: "Active",
    riskLevel: "High",
    medications: ["Metformin", "Insulin"],
    nextAppointment: "2024-02-08",
    assignedTrials: []
  },
  {
    id: 3,
    name: "Emily Rodriguez",
    age: 38,
    bloodGroup: "B+",
    condition: "Hypertension",
    lastVisit: "2024-01-20",
    phone: "+1 (555) 456-7890",
    email: "emily.r@email.com",
    status: "Active",
    riskLevel: "Low",
    medications: ["Amlodipine"],
    nextAppointment: "2024-03-01",
    assignedTrials: [
      { id: "NCT67890", title: "Hypertension Management Study", phase: "Phase 2", status: "RECRUITING" }
    ]
  }
];

const mockNotifications = [
  {
    id: 1,
    patientName: "John Davis",
    type: "expert_advice",
    message: "Requesting expert review of CLARA report - Cardiovascular analysis needed",
    timestamp: "2 hours ago",
    claraReport: "Sample CLARA report content...",
    patientInfo: {
      age: 48,
      bloodGroup: "AB+",
      condition: "Suspected CAD",
      phone: "+1 (555) 111-2222",
      email: "john.davis@email.com"
    }
  },
  {
    id: 2,
    patientName: "Lisa Anderson",
    type: "connect_doctor",
    message: "Would like to connect for diabetes management consultation",
    timestamp: "4 hours ago",
    claraReport: "Diabetes risk assessment report...",
    patientInfo: {
      age: 55,
      bloodGroup: "O-",
      condition: "Pre-diabetes",
      phone: "+1 (555) 333-4444",
      email: "lisa.anderson@email.com"
    }
  },
  {
    id: 3,
    patientName: "Robert Kim",
    type: "expert_advice",
    message: "Seeking second opinion on treatment options from CLARA analysis",
    timestamp: "6 hours ago",
    claraReport: "Treatment recommendation analysis...",
    patientInfo: {
      age: 42,
      bloodGroup: "A+",
      condition: "Hypertension",
      phone: "+1 (555) 555-6666",
      email: "robert.kim@email.com"
    }
  }
];

export default function PatientsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState(mockNotifications);
  const [patients, setPatients] = useState(mockPatients);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAddPatientForm, setShowAddPatientForm] = useState(false);
  const [newPatientData, setNewPatientData] = useState({
    name: '',
    age: '',
    bloodGroup: 'A+',
    condition: '',
    phone: '',
    email: '',
    medications: '',
    allergies: '',
    emergencyContact: '',
    insuranceId: ''
  });

  // Ref for smooth scrolling to notifications section
  const notificationsRef = useRef(null);

  const handleAcceptPatient = (notification) => {
    // Add patient to the patients list
    const newPatient = {
      id: Date.now(),
      name: notification.patientName,
      age: notification.patientInfo.age,
      bloodGroup: notification.patientInfo.bloodGroup,
      condition: notification.patientInfo.condition,
      lastVisit: new Date().toISOString().split('T')[0],
      phone: notification.patientInfo.phone,
      email: notification.patientInfo.email,
      status: "New",
      riskLevel: "Pending Assessment",
      medications: [],
      nextAppointment: "To be scheduled",
      claraReport: notification.claraReport,
      assignedTrials: []
    };

    setPatients([...patients, newPatient]);

    // Remove notification
    setNotifications(notifications.filter(n => n.id !== notification.id));

    // Initialize chat
    const initialMessage = {
      id: 1,
      sender: 'doctor',
      message: `Hello ${notification.patientName}! I've received your CLARA report and request. I'm reviewing your medical information and will provide you with expert guidance.`,
      time: new Date().toLocaleTimeString(),
      type: 'text'
    };

    setChatMessages([initialMessage]);
    setSelectedPatient(newPatient);
    setShowChat(true);
  };

  const handleDeclinePatient = (notificationId) => {
    setNotifications(notifications.filter(n => n.id !== notificationId));
  };

  const handleChatWithPatient = (patient) => {
    setSelectedPatient(patient);

    // Initialize chat if not already started
    if (chatMessages.length === 0) {
      const initialMessage = {
        id: 1,
        sender: 'doctor',
        message: `Hello ${patient.name}! How can I help you today?`,
        time: new Date().toLocaleTimeString(),
        type: 'text'
      };
      setChatMessages([initialMessage]);
    }

    setShowChat(true);
  };

  const handleToggleNotifications = () => {
    setShowNotifications(!showNotifications);
    // Scroll to notifications section when showing
    if (!showNotifications) {
      setTimeout(() => {
        if (notificationsRef.current) {
          notificationsRef.current.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }
      }, 100); // Reduced delay for faster response
    }
  };

  const handleAddPatient = () => {
    const medications = newPatientData.medications
      ? newPatientData.medications.split(',').map(med => med.trim())
      : [];

    const newPatient = {
      id: Date.now(),
      name: newPatientData.name,
      age: parseInt(newPatientData.age),
      bloodGroup: newPatientData.bloodGroup,
      condition: newPatientData.condition,
      lastVisit: new Date().toISOString().split('T')[0],
      phone: newPatientData.phone,
      email: newPatientData.email,
      status: "Active",
      riskLevel: "Pending Assessment",
      medications: medications,
      nextAppointment: "To be scheduled",
      allergies: newPatientData.allergies,
      emergencyContact: newPatientData.emergencyContact,
      insuranceId: newPatientData.insuranceId,
      assignedTrials: []
    };

    setPatients([...patients, newPatient]);
    setShowAddPatientForm(false);

    // Reset form
    setNewPatientData({
      name: '',
      age: '',
      bloodGroup: 'A+',
      condition: '',
      phone: '',
      email: '',
      medications: '',
      allergies: '',
      emergencyContact: '',
      insuranceId: ''
    });
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setNewPatientData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const getRiskLevelColor = (riskLevel) => {
    switch (riskLevel) {
      case 'High': return 'bg-red-100 text-red-800 border-red-200';
      case 'Medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'Low': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };
  return (
    <div className="min-h-screen pt-4">
      <div className="mx-auto max-w-7xl px-3 sm:px-4 lg:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <h1 className="section-header">
              <Users className="h-8 w-8 text-primary-600" />
              Patient Management
            </h1>
            <div className="flex flex-wrap gap-2">
              {/* Notifications */}
              <div className="relative">
                <button
                  onClick={handleToggleNotifications}
                  className={`btn-secondary relative ${showNotifications ? 'bg-blue-100 text-blue-800 border-blue-300' : ''}`}
                >
                  <Bell className="h-4 w-4 mr-2" />
                  Notifications
                  {notifications.length > 0 && (
                    <span className="absolute -top-2 -right-2 h-5 w-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                      {notifications.length}
                    </span>
                  )}
                </button>
              </div>
              <button
                onClick={() => navigate('/trials?from=patients')}
                className="btn-secondary"
              >
                <Upload className="h-4 w-4 mr-2" />
                Import Data
              </button>
              <button
                onClick={() => setShowAddPatientForm(true)}
                className="btn-primary"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Patient
              </button>
            </div>
          </div>

          {/* Patients List - Now First */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold mb-4 flex items-center">
              <Users className="h-5 w-5 mr-2 text-primary-600" />
              My Patients ({patients.length})
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {patients.map((patient, index) => (
                <motion.div
                  key={patient.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1, duration: 0.6, ease: "easeOut" }}
                  className="medical-card hover:shadow-lg transition-all duration-200"
                >
                  {/* Patient Header */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center">
                      <div className="h-12 w-12 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold text-lg">
                        {patient.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div className="ml-3">
                        <h4 className="font-semibold text-gray-900 dark:text-white">
                          {patient.name}
                        </h4>
                        <p className="text-sm text-gray-500">Age: {patient.age}</p>
                      </div>
                    </div>
                    <span className={`px-2 py-1 text-xs rounded-full border ${getRiskLevelColor(patient.riskLevel)}`}>
                      {patient.riskLevel}
                    </span>
                  </div>

                  {/* Patient Details */}
                  <div className="space-y-3 mb-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Droplet className="h-4 w-4 text-red-500 mr-2" />
                        <span className="text-sm text-gray-600">Blood Group</span>
                      </div>
                      <span className="font-medium">{patient.bloodGroup}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Activity className="h-4 w-4 text-green-500 mr-2" />
                        <span className="text-sm text-gray-600">Condition</span>
                      </div>
                      <span className="font-medium text-sm">{patient.condition}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Calendar className="h-4 w-4 text-blue-500 mr-2" />
                        <span className="text-sm text-gray-600">Last Visit</span>
                      </div>
                      <span className="font-medium text-sm">{patient.lastVisit}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Phone className="h-4 w-4 text-purple-500 mr-2" />
                        <span className="text-sm text-gray-600">Phone</span>
                      </div>
                      <span className="font-medium text-sm">{patient.phone}</span>
                    </div>
                  </div>

                  {/* Medications */}
                  {patient.medications.length > 0 && (
                    <div className="mb-4">
                      <div className="flex items-center mb-2">
                        <Stethoscope className="h-4 w-4 text-orange-500 mr-2" />
                        <span className="text-sm text-gray-600">Current Medications</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {patient.medications.map((med, idx) => (
                          <span key={idx} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                            {med}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Assigned Trials */}
                  {patient.assignedTrials && patient.assignedTrials.length > 0 && (
                    <div className="mb-4">
                      <div className="flex items-center mb-2">
                        <FileText className="h-4 w-4 text-purple-500 mr-2" />
                        <span className="text-sm text-gray-600">Assigned Clinical Trials</span>
                      </div>
                      <div className="space-y-2">
                        {patient.assignedTrials.map((trial, idx) => (
                          <div key={idx} className="p-2 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
                            <div className="text-xs font-medium text-purple-800 dark:text-purple-200">
                              {trial.title}
                            </div>
                            <div className="flex items-center space-x-2 mt-1">
                              <span className="text-xs text-purple-600 dark:text-purple-400">{trial.id}</span>
                              <span className="px-1 py-0.5 bg-purple-200 text-purple-800 text-xs rounded">
                                {trial.phase}
                              </span>
                              <span className="px-1 py-0.5 bg-green-200 text-green-800 text-xs rounded">
                                {trial.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex space-x-2 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <button
                      onClick={() => handleChatWithPatient(patient)}
                      className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center"
                    >
                      <MessageSquare className="h-4 w-4 mr-1" />
                      Chat
                    </button>
                    <button className="flex-1 px-3 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center">
                      <FileText className="h-4 w-4 mr-1" />
                      Reports
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Patient Connection Notifications - Now Below and Conditional */}
          {showNotifications && notifications.length > 0 && (
            <motion.div
              ref={notificationsRef}
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="mb-8"
            >
              <h3 className="text-lg font-semibold mb-4 flex items-center">
                <Bell className="h-5 w-5 mr-2 text-amber-500" />
                Patient Connection Requests ({notifications.length})
              </h3>
              <div className="space-y-4">
                {notifications.map((notification, index) => (
                  <motion.div
                    key={notification.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1, duration: 0.6 }}
                    className="bg-white dark:bg-gray-800 border-l-4 border-blue-500 rounded-lg shadow-sm p-6"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center mb-2">
                          <User className="h-5 w-5 text-blue-600 mr-2" />
                          <h4 className="font-semibold text-gray-900 dark:text-white">
                            {notification.patientName}
                          </h4>
                          <span className={`ml-3 px-2 py-1 text-xs rounded-full ${
                            notification.type === 'expert_advice'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {notification.type === 'expert_advice' ? 'Expert Advice' : 'Connect Request'}
                          </span>
                        </div>
                        <p className="text-gray-600 dark:text-gray-300 mb-3">
                          {notification.message}
                        </p>

                        {/* Patient Info Preview */}
                        <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-4">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <span className="text-gray-500">Age:</span>
                              <div className="font-medium">{notification.patientInfo.age} years</div>
                            </div>
                            <div>
                              <span className="text-gray-500">Blood Group:</span>
                              <div className="font-medium flex items-center">
                                <Droplet className="h-3 w-3 mr-1 text-red-500" />
                                {notification.patientInfo.bloodGroup}
                              </div>
                            </div>
                            <div>
                              <span className="text-gray-500">Condition:</span>
                              <div className="font-medium">{notification.patientInfo.condition}</div>
                            </div>
                            <div>
                              <span className="text-gray-500">Contact:</span>
                              <div className="font-medium">{notification.patientInfo.phone}</div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center text-sm text-gray-500">
                          <Clock className="h-4 w-4 mr-1" />
                          {notification.timestamp}
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 ml-4">
                        <button
                          onClick={() => handleAcceptPatient(notification)}
                          className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center"
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Accept
                        </button>
                        <button
                          onClick={() => handleDeclinePatient(notification.id)}
                          className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center"
                        >
                          <X className="h-4 w-4 mr-1" />
                          Decline
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Add Patient Form Modal */}
          {showAddPatientForm && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-4">
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-lg h-[95vh] flex flex-col">
                <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                      <Plus className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Add New Patient</h3>
                  </div>
                  <button
                    onClick={() => setShowAddPatientForm(false)}
                    className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    ✕
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  <form onSubmit={(e) => { e.preventDefault(); handleAddPatient(); }} className="space-y-4">
                    {/* Basic Information */}
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3 flex items-center">
                        <User className="h-4 w-4 mr-2" />
                        Basic Information
                      </h4>
                      <div className="grid grid-cols-1 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Full Name *
                          </label>
                          <input
                            type="text"
                            name="name"
                            value={newPatientData.name}
                            onChange={handleFormChange}
                            required
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                            placeholder="Enter full name"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Age *
                          </label>
                          <input
                            type="number"
                            name="age"
                            value={newPatientData.age}
                            onChange={handleFormChange}
                            required
                            min="1"
                            max="120"
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                            placeholder="Enter age"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Blood Group *
                          </label>
                          <select
                            name="bloodGroup"
                            value={newPatientData.bloodGroup}
                            onChange={handleFormChange}
                            required
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                          >
                            <option value="A+">A+</option>
                            <option value="A-">A-</option>
                            <option value="B+">B+</option>
                            <option value="B-">B-</option>
                            <option value="AB+">AB+</option>
                            <option value="AB-">AB-</option>
                            <option value="O+">O+</option>
                            <option value="O-">O-</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Primary Condition *
                          </label>
                          <input
                            type="text"
                            name="condition"
                            value={newPatientData.condition}
                            onChange={handleFormChange}
                            required
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                            placeholder="e.g., Diabetes, Hypertension"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Contact Information */}
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3 flex items-center">
                        <Phone className="h-4 w-4 mr-2" />
                        Contact Information
                      </h4>
                      <div className="grid grid-cols-1 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Phone Number *
                          </label>
                          <input
                            type="tel"
                            name="phone"
                            value={newPatientData.phone}
                            onChange={handleFormChange}
                            required
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                            placeholder="+1 (555) 123-4567"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Email Address
                          </label>
                          <input
                            type="email"
                            name="email"
                            value={newPatientData.email}
                            onChange={handleFormChange}
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                            placeholder="patient@email.com"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Emergency Contact
                          </label>
                          <input
                            type="text"
                            name="emergencyContact"
                            value={newPatientData.emergencyContact}
                            onChange={handleFormChange}
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                            placeholder="Name: +1 (555) 987-6543"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Insurance ID
                          </label>
                          <input
                            type="text"
                            name="insuranceId"
                            value={newPatientData.insuranceId}
                            onChange={handleFormChange}
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                            placeholder="Insurance ID number"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Medical Information */}
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3 flex items-center">
                        <Stethoscope className="h-4 w-4 mr-2" />
                        Medical Information
                      </h4>
                      <div className="grid grid-cols-1 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Current Medications
                          </label>
                          <input
                            type="text"
                            name="medications"
                            value={newPatientData.medications}
                            onChange={handleFormChange}
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                            placeholder="Separate medications with commas (e.g., Lisinopril, Metformin)"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Known Allergies
                          </label>
                          <input
                            type="text"
                            name="allergies"
                            value={newPatientData.allergies}
                            onChange={handleFormChange}
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                            placeholder="List any known allergies"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Form Buttons */}
                    <div className="sticky bottom-0 bg-white dark:bg-gray-800 flex items-center justify-end space-x-3 pt-3 mt-6 border-t border-gray-200 dark:border-gray-700">
                      <button
                        type="button"
                        onClick={() => setShowAddPatientForm(false)}
                        className="px-4 py-2 text-gray-700 bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-200 dark:hover:bg-gray-500 rounded-lg transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium flex items-center"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Add Patient
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* Chat Modal */}
          {showChat && selectedPatient && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-4">
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-4xl h-[95vh] flex flex-col">
                {/* Chat Header */}
                <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center space-x-3">
                    <div className="h-10 w-10 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
                      {selectedPatient.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-900 dark:text-white">{selectedPatient.name}</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {selectedPatient.condition} • {selectedPatient.bloodGroup} • Age {selectedPatient.age}
                      </p>
                    </div>
                    {selectedPatient.claraReport && (
                      <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded-full">
                        CLARA Report Available
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => setShowChat(false)}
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
                      className={`flex ${msg.sender === 'doctor' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`flex items-start space-x-2 max-w-3xl ${msg.sender === 'doctor' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                        <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
                          msg.sender === 'doctor'
                            ? 'bg-blue-100 dark:bg-blue-900'
                            : 'bg-green-100 dark:bg-green-900'
                        }`}>
                          {msg.sender === 'doctor' ? (
                            <Stethoscope className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                          ) : (
                            <User className="h-4 w-4 text-green-600 dark:text-green-400" />
                          )}
                        </div>
                        <div
                          className={`px-4 py-3 rounded-lg ${
                            msg.sender === 'doctor'
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white'
                          }`}
                        >
                          <p className="text-sm whitespace-pre-line">{msg.message}</p>
                          <p className={`text-xs mt-2 ${
                            msg.sender === 'doctor'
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

                {/* CLARA Report Preview */}
                {selectedPatient.claraReport && (
                  <div className="px-4 py-2 border-t border-gray-200 dark:border-gray-700 bg-purple-50 dark:bg-purple-900/20">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <FileText className="h-4 w-4 text-purple-600 mr-2" />
                        <span className="text-sm font-medium text-purple-800 dark:text-purple-200">
                          CLARA Medical Report
                        </span>
                      </div>
                      <button className="text-xs text-purple-600 hover:text-purple-800 underline">
                        View Full Report
                      </button>
                    </div>
                  </div>
                )}

                {/* Quick Reply Suggestions */}
                <div className="px-4 py-2 border-t border-gray-200 dark:border-gray-700">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Quick responses:</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        const newMsg = {
                          id: Date.now(),
                          sender: 'doctor',
                          message: "I've reviewed your CLARA report. Let's discuss the key findings and next steps.",
                          time: new Date().toLocaleTimeString(),
                          type: 'text'
                        };
                        setChatMessages([...chatMessages, newMsg]);
                      }}
                      className="px-3 py-1 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-blue-100 dark:hover:bg-blue-900/20 text-gray-700 dark:text-gray-300 rounded-full transition-colors duration-200"
                    >
                      Review CLARA Report
                    </button>
                    <button
                      onClick={() => {
                        const newMsg = {
                          id: Date.now(),
                          sender: 'doctor',
                          message: "Based on your results, I recommend scheduling a follow-up appointment to discuss treatment options.",
                          time: new Date().toLocaleTimeString(),
                          type: 'text'
                        };
                        setChatMessages([...chatMessages, newMsg]);
                      }}
                      className="px-3 py-1 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-blue-100 dark:hover:bg-blue-900/20 text-gray-700 dark:text-gray-300 rounded-full transition-colors duration-200"
                    >
                      Schedule Follow-up
                    </button>
                    <button
                      onClick={() => {
                        const newMsg = {
                          id: Date.now(),
                          sender: 'doctor',
                          message: "The results look promising. Continue with your current treatment plan and monitor symptoms.",
                          time: new Date().toLocaleTimeString(),
                          type: 'text'
                        };
                        setChatMessages([...chatMessages, newMsg]);
                      }}
                      className="px-3 py-1 text-xs bg-gray-100 dark:bg-gray-700 hover:bg-blue-100 dark:hover:bg-blue-900/20 text-gray-700 dark:text-gray-300 rounded-full transition-colors duration-200"
                    >
                      Continue Treatment
                    </button>
                  </div>
                </div>

                {/* Chat Input */}
                <div className="p-4 border-t border-gray-200 dark:border-gray-700">
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      placeholder="Type your message..."
                      className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                    />
                    <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors duration-200">
                      <MessageSquare className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
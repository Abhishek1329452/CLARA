import React from 'react';
import { useUser } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { UserCircle, Stethoscope, Activity, Home, ArrowLeft } from 'lucide-react';

interface RoleSelectionProps {
  onRoleSelect?: (role: string) => void;
}

const roles = [
  {
    id: 'patient',
    name: 'Continue as Patient',
    description: 'Search for clinical trials, manage your medical records, and find treatment options',
    icon: UserCircle,
    color: 'bg-blue-500',
    hoverColor: 'hover:bg-blue-600',
    borderColor: 'border-blue-200',
    hoverBorderColor: 'hover:border-blue-400',
    path: '/patient-dashboard'
  },
  {
    id: 'doctor',
    name: 'Continue as Doctor',
    description: 'Find trials for patients, access medical tools, and manage patient care',
    icon: Stethoscope,
    color: 'bg-green-500',
    hoverColor: 'hover:bg-green-600',
    borderColor: 'border-green-200',
    hoverBorderColor: 'hover:border-green-400',
    path: '/dashboard'
  },
  {
    id: 'admin',
    name: 'Continue as Hospital Admin',
    description: 'Manage hospital data, oversee trial programs, and view system analytics',
    icon: Activity,
    color: 'bg-purple-500',
    hoverColor: 'hover:bg-purple-600',
    borderColor: 'border-purple-200',
    hoverBorderColor: 'hover:border-purple-400',
    path: '/analytics'
  },
  {
    id: 'home',
    name: 'Go to Home Page',
    description: 'Continue to the main CLARA homepage while staying signed in',
    icon: Home,
    color: 'bg-gray-500',
    hoverColor: 'hover:bg-gray-600',
    borderColor: 'border-gray-200',
    hoverBorderColor: 'hover:border-gray-400',
    path: '/'
  }
];

export default function RoleSelection({ onRoleSelect }: RoleSelectionProps) {
  const { user } = useUser();
  const navigate = useNavigate();

  const handleRoleSelection = async (roleId: string) => {
    try {
      // Find the selected role details
      const selectedRole = roles.find(role => role.id === roleId);

      // Only update user metadata for actual roles, not for home
      if (roleId !== 'home') {
        await user?.update({
          unsafeMetadata: {
            ...user.unsafeMetadata,
            role: roleId,
            roleSetAt: new Date().toISOString()
          }
        });
      }

      // Call callback if provided
      if (onRoleSelect) {
        onRoleSelect(roleId);
      }

      // Navigate to the appropriate page based on role
      if (selectedRole) {
        navigate(selectedRole.path);
      }

      // Clear any stored role from localStorage
      localStorage.removeItem('selectedRole');
      localStorage.removeItem('bypassRoleSelection');

    } catch (error) {
      console.error('Error updating user role:', error);
    }
  };

  const handleBackToHome = () => {
    // Set a flag to bypass role selection and navigate to home
    localStorage.setItem('bypassRoleSelection', 'true');
    navigate('/');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-blue-50 dark:from-gray-900 dark:to-gray-800 py-12 px-4 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-2xl w-full space-y-8"
      >
        {/* Back Button */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="flex justify-start"
        >
          <button
            onClick={handleBackToHome}
            className="flex items-center space-x-2 px-4 py-2 text-gray-600 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 hover:bg-white dark:hover:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 transition-all duration-200 shadow-sm hover:shadow-md"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        </motion.div>

        <div className="text-center">
          <motion.div
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mx-auto h-16 w-16 bg-primary-600 rounded-full flex items-center justify-center mb-6"
          >
            <Stethoscope className="h-8 w-8 text-white" />
          </motion.div>
          
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            {localStorage.getItem('isNewUserSignUp') ? 'Welcome to CLARA!' : 'Welcome back to CLARA!'}
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-300 mb-8">
            {localStorage.getItem('isNewUserSignUp')
              ? 'Thank you for signing up! How would you like to use the platform?'
              : 'How would you like to use the platform today?'
            }
          </p>
        </div>

        <div className="space-y-4">
          {roles.map((role, index) => (
            <motion.button
              key={role.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.2 + index * 0.1 }}
              onClick={() => handleRoleSelection(role.id)}
              className={`
                w-full p-6 border-2 ${role.borderColor} ${role.hoverBorderColor} 
                rounded-xl text-left transition-all duration-200 
                hover:shadow-lg hover:scale-105 bg-white dark:bg-gray-800
                focus:outline-none focus:ring-4 focus:ring-primary-500 focus:ring-opacity-50
              `}
            >
              <div className="flex items-start space-x-4">
                <div className={`
                  p-3 rounded-lg ${role.color} ${role.hoverColor} 
                  transition-colors duration-200
                `}>
                  <role.icon className="h-6 w-6 text-white" />
                </div>
                
                <div className="flex-1">
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                    {role.name}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                    {role.description}
                  </p>
                </div>
                
                <div className="flex-shrink-0">
                  <div className="h-8 w-8 rounded-full border-2 border-gray-300 dark:border-gray-600 flex items-center justify-center">
                    <div className="h-3 w-3 rounded-full bg-transparent group-hover:bg-primary-500 transition-colors duration-200"></div>
                  </div>
                </div>
              </div>
            </motion.button>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.6 }}
          className="text-center"
        >
          <p className="text-sm text-gray-500 dark:text-gray-400">
            You can change your role anytime from your profile settings
          </p>
        </motion.div>
      </motion.div>
    </div>
  );
}
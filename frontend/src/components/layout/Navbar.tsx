import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  Search,
  Users,
  GitMerge,
  BarChart3,
  Info,
  Menu,
  X,
  Stethoscope,
  Brain,
  Home,
  Sun,
  Moon,
  UserCircle,
  LogOut,
  Network,
  TrendingUp
} from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { SignInButton, SignUpButton, SignOutButton, UserButton, useUser } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';

const navigation = [
  { name: 'Home', href: '/', icon: Home, authRequired: false, roles: ['all'] },
  { name: 'Dashboard', href: '/dashboard', icon: Activity, authRequired: true, roles: ['doctor', 'admin'] },
  { name: 'Patient Dashboard', href: '/patient-dashboard', icon: Activity, authRequired: true, roles: ['patient'] },
  { name: 'Trials', href: '/trials', icon: Search, authRequired: false, roles: ['all'] },
  { name: 'Analytics', href: '/analytics', icon: TrendingUp, authRequired: false, roles: ['public'] },
  { name: 'Patients', href: '/patients', icon: Users, authRequired: true, roles: ['doctor', 'admin'] },
  { name: 'Matching', href: '/matching', icon: GitMerge, authRequired: true, roles: ['doctor', 'admin'] },
  { name: 'About', href: '/about', icon: Info, authRequired: false, roles: ['all'] },
];

// Check if Clerk is available and properly configured
function isClerkAvailable(): boolean {
  return Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
}


// Auth section component with role-based authentication
function AuthSection() {
  const { isSignedIn, user, isLoaded } = useUser();
  const navigate = useNavigate();
  const [showLoginError, setShowLoginError] = useState(false);

  if (!isClerkAvailable()) {
    return (
      <button className="px-4 py-2 bg-gray-300 text-gray-500 rounded-lg cursor-not-allowed" disabled>
        Authentication Disabled
      </button>
    );
  }

  if (!isLoaded) {
    return (
      <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
    );
  }

  if (isSignedIn) {
    return (
      <div className="flex items-center space-x-3">
        {/* User role badge */}
        {user?.unsafeMetadata?.role && (
          <span className="px-2 py-1 text-xs font-medium bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300 rounded-full">
            {user.unsafeMetadata.role === 'patient' && 'Patient'}
            {user.unsafeMetadata.role === 'doctor' && 'Doctor'}
            {user.unsafeMetadata.role === 'admin' && 'Admin'}
          </span>
        )}

        {/* User button */}
        <UserButton
          afterSignOutUrl="/"
          appearance={{
            elements: {
              avatarBox: "h-8 w-8",
              userButtonPopoverCard: "shadow-xl border border-gray-200 dark:border-gray-700"
            }
          }}
          userProfileProps={{
            appearance: {
              elements: {
                card: "shadow-xl border border-gray-200 dark:border-gray-700"
              }
            }
          }}
        />
      </div>
    );
  }

  const handleSignUpFlow = () => {
    // Set flag for new user sign-up flow
    localStorage.setItem('isNewUserSignUp', 'true');
  };

  const handleLoginFlow = () => {
    // Clear any new user flags
    localStorage.removeItem('isNewUserSignUp');
  };

  return (
    <div className="flex items-center space-x-3">
      {showLoginError && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="absolute top-full right-0 mt-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg shadow-lg z-50 min-w-64"
        >
          <p className="text-sm text-red-700 dark:text-red-300">
            Account not found. Please sign up first if you're a new user.
          </p>
          <button
            onClick={() => setShowLoginError(false)}
            className="mt-2 text-xs text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200"
          >
            Dismiss
          </button>
        </motion.div>
      )}

      {/* Login Button */}
      <SignInButton
        mode="modal"
        afterSignInUrl="/select-role"
        beforeSignIn={handleLoginFlow}
      >
        <button className="px-4 py-2 border border-primary-600 text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-lg font-medium transition-colors duration-200 shadow-sm">
          Login
        </button>
      </SignInButton>

      {/* Sign Up Button */}
      <SignUpButton
        mode="modal"
        afterSignUpUrl="/select-role"
        beforeSignUp={handleSignUpFlow}
      >
        <button className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-medium transition-colors duration-200 shadow-sm">
          Sign Up
        </button>
      </SignUpButton>
    </div>
  );
}

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { isSignedIn, user } = useUser();
  const { theme, toggleTheme } = useTheme();

  const userRole = user?.unsafeMetadata?.role as string;

  const visibleNavigation = navigation.filter(item => {
    // Check if authentication is required
    if (item.authRequired && !isSignedIn) return false;

    // Show 'public' role items only when user is not signed in (main website only)
    if (item.roles.includes('public')) return !isSignedIn;

    // Check role permissions
    if (item.roles.includes('all')) return true;
    if (!isSignedIn || !userRole) return !item.authRequired;

    return item.roles.includes(userRole);
  });

  return (
    <>
      <nav className="fixed top-0 z-50 w-full backdrop-blur-md border-b shadow-sm transition-colors duration-300" 
           style={{ 
             backgroundColor: 'var(--card)', 
             borderColor: 'var(--border)',
             color: 'var(--card-foreground)'
           }}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* Logo and brand */}
            <div className="flex items-center">
              <Link to="/" className="flex items-center space-x-2">
                <div className="relative">
                  <Stethoscope className="h-8 w-8 text-primary-600" />
                  <div className="absolute -top-1 -right-1 h-3 w-3 bg-clarity-500 rounded-full animate-pulse"></div>
                </div>
                <div className="flex flex-col">
                  <span className="text-xl font-bold gradient-text">CLARA</span>
                  <span className="text-xs opacity-70 -mt-1">Clinical AI</span>
                </div>
              </Link>
            </div>

            {/* Desktop navigation */}
            <div className="hidden md:block">
              <div className="ml-10 flex items-baseline space-x-4">
                {visibleNavigation.map((item) => {
                  const isActive = location.pathname === item.href;
                  return (
                    <Link
                      key={item.name}
                      to={item.href}
                      className={`
                        flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200
                        ${isActive
                          ? 'bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300 shadow-sm'
                          : 'text-gray-600 dark:text-gray-300 hover:text-primary-700 dark:hover:text-primary-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }
                      `}
                    >
                      <item.icon className="h-4 w-4" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* User authentication and controls */}
            <div className="flex items-center space-x-4">
              {/* Health status indicator */}
              <div className="hidden sm:flex items-center space-x-2 px-3 py-1 rounded-full transition-colors duration-200"
                   style={{ backgroundColor: 'var(--secondary)' }}>
                <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-xs font-medium" style={{ color: 'var(--secondary-foreground)' }}>System Healthy</span>
              </div>

              {/* Dark mode toggle */}
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg transition-all duration-200 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
                title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              >
                {theme === 'light' ? (
                  <Moon className="h-5 w-5" />
                ) : (
                  <Sun className="h-5 w-5" />
                )}
              </button>

              {/* Authentication */}
              <AuthSection />

              {/* Mobile menu button */}
              <div className="md:hidden">
                <button
                  type="button"
                  className="inline-flex items-center justify-center p-2 rounded-md text-gray-400 dark:text-gray-300 hover:text-gray-500 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500 transition-colors duration-200"
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                >
                  <span className="sr-only">Open main menu</span>
                  {mobileMenuOpen ? (
                    <X className="block h-6 w-6" />
                  ) : (
                    <Menu className="block h-6 w-6" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden overflow-hidden"
            >
              <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3 border-t transition-colors duration-200"
                   style={{ 
                     backgroundColor: 'var(--card)', 
                     borderColor: 'var(--border)'
                   }}>
                {visibleNavigation.map((item) => {
                  const isActive = location.pathname === item.href;
                  return (
                    <Link
                      key={item.name}
                      to={item.href}
                      className={`
                        flex items-center space-x-2 px-3 py-2 rounded-md text-base font-medium transition-all duration-200
                        ${isActive
                          ? 'bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300'
                          : 'text-gray-600 dark:text-gray-300 hover:text-primary-700 dark:hover:text-primary-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }
                      `}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <item.icon className="h-5 w-5" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
                
                {/* Mobile auth section */}
                <div className="border-t pt-4 pb-3 transition-colors duration-200"
                     style={{ borderColor: 'var(--border)' }}>
                  <div className="px-3">
                    <AuthSection />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Backdrop for mobile menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black bg-opacity-25 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
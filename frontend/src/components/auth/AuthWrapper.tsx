import React, { useEffect, useState } from 'react';
import { useUser } from '@clerk/clerk-react';
import { useLocation } from 'react-router-dom';
import RoleSelection from './RoleSelection';

interface AuthWrapperProps {
  children: React.ReactNode;
}

export default function AuthWrapper({ children }: AuthWrapperProps) {
  const { isLoaded, isSignedIn, user } = useUser();
  const location = useLocation();
  const [showRoleSelection, setShowRoleSelection] = useState(false);

  // Define public routes that don't require role selection
  const publicRoutes = ['/', '/trials', '/knowledge-graph', '/analytics', '/about'];
  const isPublicRoute = publicRoutes.includes(location.pathname);

  useEffect(() => {
    // Only check if user is loaded and signed in
    if (isLoaded && isSignedIn && user) {
      // Check if user has a role set
      const hasRole = user.unsafeMetadata?.role;

      // Check if there's a stored role from the sign-up flow
      const storedRole = localStorage.getItem('selectedRole');

      // Check if user has chosen to bypass role selection
      const bypassRoleSelection = localStorage.getItem('bypassRoleSelection');

      // Check if this is a new user sign-up flow
      const isNewUserSignUp = localStorage.getItem('isNewUserSignUp');

      // For new users or users without roles, show role selection
      if ((!hasRole || isNewUserSignUp) && !showRoleSelection && !isPublicRoute && !bypassRoleSelection) {
        // Show role selection if no role is set, it's a new user, and not on a public route
        setShowRoleSelection(true);
        // Clear the new user flag as we're now showing role selection
        localStorage.removeItem('isNewUserSignUp');
      } else if (storedRole && !hasRole) {
        // If there's a stored role, apply it automatically
        handleRoleSelection(storedRole);
      }
    } else if (isLoaded && !isSignedIn) {
      // Hide role selection if user signs out
      setShowRoleSelection(false);
      // Clean up localStorage on sign out
      localStorage.removeItem('isNewUserSignUp');
      localStorage.removeItem('selectedRole');
      localStorage.removeItem('bypassRoleSelection');
    }
  }, [isLoaded, isSignedIn, user, showRoleSelection, isPublicRoute]);

  const handleRoleSelection = async (roleId: string) => {
    if (user) {
      try {
        await user.update({
          unsafeMetadata: {
            ...user.unsafeMetadata,
            role: roleId,
            roleSetAt: new Date().toISOString()
          }
        });
        
        setShowRoleSelection(false);
        localStorage.removeItem('selectedRole');
        localStorage.removeItem('bypassRoleSelection');
      } catch (error) {
        console.error('Error setting user role:', error);
      }
    }
  };

  // Show loading while Clerk is loading
  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  // Show role selection if user is signed in but hasn't selected a role
  if (isSignedIn && showRoleSelection) {
    return <RoleSelection onRoleSelect={handleRoleSelection} />;
  }

  // Show normal app content
  return <>{children}</>;
}
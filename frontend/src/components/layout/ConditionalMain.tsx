import React from 'react';
import { useUser } from '@clerk/clerk-react';
import { useLocation } from 'react-router-dom';

interface ConditionalMainProps {
  children: React.ReactNode;
}

export default function ConditionalMain({ children }: ConditionalMainProps) {
  const { user, isSignedIn } = useUser();
  const location = useLocation();

  // No top padding for patients on patient dashboard (since no navbar)
  const shouldHavePadding = !(isSignedIn && user?.unsafeMetadata?.role === 'patient' && location.pathname === '/patient-dashboard');

  return (
    <main className={shouldHavePadding ? "pt-16" : ""}>
      {children}
    </main>
  );
}
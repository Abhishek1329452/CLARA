import React from 'react';
import { useUser } from '@clerk/clerk-react';
import { useLocation } from 'react-router-dom';
import AIAssistantBot from './AIAssistantBot';

export default function ConditionalAIBot() {
  const { isSignedIn } = useUser();
  const location = useLocation();

  // Show AI bot only on main website (when user is not signed in)
  // and not on dashboard pages
  const isMainWebsite = !isSignedIn &&
    !location.pathname.includes('/dashboard') &&
    !location.pathname.includes('/patients') &&
    !location.pathname.includes('/matching') &&
    !location.pathname.includes('/select-role');

  if (!isMainWebsite) {
    return null;
  }

  return <AIAssistantBot />;
}
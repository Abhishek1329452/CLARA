import React from 'react';
import { useUser } from '@clerk/clerk-react';
import { useLocation } from 'react-router-dom';
import Navbar from './Navbar';

export default function ConditionalNavbar() {
  const { user, isSignedIn } = useUser();
  const location = useLocation();

  // Always show navbar
  return <Navbar />;
}
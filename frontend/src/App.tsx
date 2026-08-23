import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ClerkProvider } from '@clerk/clerk-react';
import ErrorBoundary from './components/ErrorBoundary';
import { ThemeProvider } from './contexts/ThemeContext';

// Components
import ConditionalNavbar from './components/layout/ConditionalNavbar';
import ConditionalMain from './components/layout/ConditionalMain';
import ConditionalAIBot from './components/ConditionalAIBot';
import AuthWrapper from './components/auth/AuthWrapper';
import RoleSelection from './components/auth/RoleSelection';
import HomePage from './pages/HomePage';
import DashboardPage from './pages/DashboardPage';
import PatientDashboard from './pages/PatientDashboard';
import TrialsPage from './pages/TrialsPage';
import PatientsPage from './pages/PatientsPage';
import MatchingPage from './pages/MatchingPage';
import KnowledgeGraphPage from './pages/KnowledgeGraphPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AboutPage from './pages/AboutPage';
import TrialDetailsPage from './pages/TrialDetailsPage';

// Initialize React Query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 3,
      staleTime: 5 * 60 * 1000, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

// Get Clerk publishable key from environment
const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <div className="min-h-screen transition-colors duration-300">
          {clerkPubKey ? (
            <ClerkProvider
              publishableKey={clerkPubKey}
              afterSignOutUrl="/"
            >
              <QueryClientProvider client={queryClient}>
                <Router>
                  <AuthWrapper>
                    <ConditionalNavbar />
                    <ConditionalMain>
                      <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/patient-dashboard" element={<PatientDashboard />} />
                        <Route path="/trials" element={<TrialsPage />} />
                        <Route path="/trials/:nctId" element={<TrialDetailsPage />} />
                        <Route path="/patients" element={<PatientsPage />} />
                        <Route path="/matching" element={<MatchingPage />} />
                        <Route path="/knowledge-graph" element={<KnowledgeGraphPage />} />
                        <Route path="/analytics" element={<AnalyticsPage />} />
                        <Route path="/about" element={<AboutPage />} />
                        <Route path="/select-role" element={<RoleSelection />} />
                      </Routes>
                    </ConditionalMain>
                    <ConditionalAIBot />
                  </AuthWrapper>
                </Router>
              </QueryClientProvider>
            </ClerkProvider>
          ) : (
            <QueryClientProvider client={queryClient}>
              <Router>
                <ConditionalNavbar />
                <main className="pt-16">
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/trials" element={<TrialsPage />} />
                    <Route path="/trials/:nctId" element={<TrialDetailsPage />} />
                    <Route path="/knowledge-graph" element={<KnowledgeGraphPage />} />
                    <Route path="/analytics" element={<AnalyticsPage />} />
                    <Route path="/about" element={<AboutPage />} />
                  </Routes>
                  <ConditionalAIBot />
                </main>
              </Router>
            </QueryClientProvider>
          )}
        </div>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

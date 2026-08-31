import React, { useState } from 'react';
import { useAuth } from './context/AuthContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { PlannerPage } from './pages/PlannerPage';
import { FocusRoomPage } from './pages/FocusRoomPage';
import { TasksPage } from './pages/TasksPage';
import { NotesPage } from './pages/NotesPage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { PracticeTestsPage } from './pages/PracticeTestsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { SecuritySettingsPage } from './pages/SecuritySettingsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuthorConsolePage } from './pages/AuthorConsolePage';
import { RefreshCw } from 'lucide-react';

export function App() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [currentPage, setCurrentPage] = useState<string>('dashboard');
  const [pageParams, setPageParams] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleNavigate = (page: string, params?: any) => {
    setCurrentPage(page);
    setPageParams(params || null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
          <p className="text-sm font-bold text-slate-300 font-outfit">Loading Mento...</p>
        </div>
      </div>
    );
  }

  // Auth Gate
  if (!isAuthenticated) {
    return <AuthPage />;
  }

  // Onboarding Gate
  if (user && !user.onboardingCompleted) {
    return <OnboardingPage onComplete={() => setCurrentPage('dashboard')} />;
  }

  // Focus Room has a special distraction-free full viewport layout
  if (currentPage === 'focus') {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col font-sans">
        <Navbar onMenuToggle={() => setSidebarOpen(!sidebarOpen)} onNavigate={handleNavigate} />
        <main className="flex-1 overflow-x-hidden">
          <FocusRoomPage initialSession={pageParams?.session} onNavigate={handleNavigate} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900 antialiased selection:bg-indigo-500 selection:text-white">
      {/* Top Navigation */}
      <Navbar onMenuToggle={() => setSidebarOpen(!sidebarOpen)} onNavigate={handleNavigate} />

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          currentPage={currentPage}
          onNavigate={handleNavigate}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden min-h-[calc(100vh-4rem)]">
          {currentPage === 'dashboard' && <DashboardPage onNavigate={handleNavigate} />}
          {currentPage === 'planner' && <PlannerPage onNavigate={handleNavigate} />}
          {currentPage === 'tasks' && <TasksPage />}
          {currentPage === 'notes' && <NotesPage onNavigate={handleNavigate} />}
          {currentPage === 'flashcards' && <FlashcardsPage />}
          {currentPage === 'tests' && (
            <PracticeTestsPage autoTopic={pageParams?.autoTopic} onNavigate={handleNavigate} />
          )}
          {currentPage === 'analytics' && <AnalyticsPage onNavigate={handleNavigate} />}
          {currentPage === 'assistant' && (
            <AIAssistantPage initialQuestion={pageParams?.initialQuestion} />
          )}
          {currentPage === 'security' && <SecuritySettingsPage />}
          {currentPage === 'profile' && <ProfilePage />}
          {currentPage === 'author' && <AuthorConsolePage />}
        </main>
      </div>
    </div>
  );
}

export default App;

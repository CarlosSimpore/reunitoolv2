import React, { useState, useEffect } from 'react';
import { Sidebar, NavigationTab } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ExtensionNotificationBanner } from './components/layout/ExtensionNotificationBanner';
import { DashboardView } from './components/views/DashboardView';
import { MeetingsListView } from './components/views/MeetingsListView';
import { MeetingDetailView } from './components/views/MeetingDetailView';
import { MyActionsView } from './components/views/MyActionsView';
import { DocumentsView } from './components/views/DocumentsView';
import { SettingsView } from './components/views/SettingsView';
import { LoginView } from './components/views/LoginView';
import { LandingPageView } from './components/views/LandingPageView';
import { RegisterView } from './components/views/RegisterView';
import { CommandPalette } from './components/modals/CommandPalette';
import { UploadMeetingModal } from './components/modals/UploadMeetingModal';
import { RecordMeetingModal } from './components/modals/RecordMeetingModal';
import { GoogleDocPreviewModal } from './components/modals/GoogleDocPreviewModal';
import { ShareMeetingModal } from './components/modals/ShareMeetingModal';
import { Brand } from './components/public/Brand';
import { meetingRepository } from './services/meeting-repository';
import { Meeting } from './types/meeting';
import { UPCOMING_MEETINGS } from './services/demo-data';

const isDemoMode = typeof import.meta !== 'undefined' && import.meta.env?.VITE_DATA_MODE === 'demo';
type PublicView = 'landing' | 'login' | 'register';
const publicViewFromLocation = (): PublicView => window.location.hash === '#connexion' ? 'login' : window.location.hash === '#inscription' ? 'register' : 'landing';

export default function App() {
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [unauthView, setUnauthView] = useState<PublicView>(publicViewFromLocation);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [currentTab, setCurrentTab] = useState<NavigationTab>('home');
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('reunitool_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const navigatePublic = (view: PublicView) => {
    const hash = view === 'login' ? '#connexion' : view === 'register' ? '#inscription' : '';
    if (window.location.hash !== hash) window.history.pushState(null, '', `${window.location.pathname}${window.location.search}${hash}`);
    setUnauthView(view);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const syncPublicView = () => setUnauthView(publicViewFromLocation());
    window.addEventListener('popstate', syncPublicView);
    window.addEventListener('hashchange', syncPublicView);
    return () => {
      window.removeEventListener('popstate', syncPublicView);
      window.removeEventListener('hashchange', syncPublicView);
    };
  }, []);

  useEffect(() => {
    document.title = currentUser ? 'REUNItool — Espace de travail' : unauthView === 'login' ? 'Connexion — REUNItool' : unauthView === 'register' ? 'Créer une organisation — REUNItool' : 'REUNItool — De la séance aux décisions suivies';
    if (currentUser || isAuthLoading) return;
    const frame = requestAnimationFrame(() => {
      const title = document.querySelector<HTMLElement>('.auth-form-content h1');
      if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
    });
    return () => cancelAnimationFrame(frame);
  }, [unauthView, currentUser, isAuthLoading]);

  // Check authenticated session
  const checkAuth = async () => {
    setIsAuthLoading(true);
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
      } else {
        setCurrentUser(null);
      }
    } catch {
      setCurrentUser(null);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch (e) {
      console.error(e);
    } finally {
      setCurrentUser(null);
      navigatePublic('landing');
    }
  };

  useEffect(() => {
    checkAuth();

    // Global 401 fetch interceptor for expired sessions
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      if (response.status === 401) {
        const url = typeof args[0] === 'string' ? args[0] : (args[0] as Request).url;
        // Do not loop on /api/auth/me or login
        if (!url.includes('/api/auth/login') && !url.includes('/api/auth/me')) {
          setCurrentUser(null);
        }
      }
      return response;
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  // Modal triggers
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const [isGoogleDocOpen, setIsGoogleDocOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  // Load meetings
  const loadMeetings = async () => {
    const list = await meetingRepository.list();
    setMeetings(list);
  };

  useEffect(() => {
    if (currentUser) {
      loadMeetings();
    }
  }, [currentUser]);

  // Sync dark class on <html>
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('reunitool_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('reunitool_theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => {
    setIsDark(prev => !prev);
  };

  const handleSelectMeeting = (id: string) => {
    setSelectedMeetingId(id);
    setCurrentTab('meetings');
  };

  const handleBackToMeetings = () => {
    setSelectedMeetingId(null);
  };

  const handleToggleActionStatus = async (meetingId: string, actionId: string) => {
    const meeting = meetings.find(m => m.id === meetingId);
    if (!meeting) return;

    const updatedRecommendations = meeting.recommendations.map(rec => {
      if (rec.id === actionId) {
        return {
          ...rec,
          status: (rec.status === 'done' ? 'todo' : 'done') as 'todo' | 'done'
        };
      }
      return rec;
    });

    await meetingRepository.update(meetingId, {
      recommendations: updatedRecommendations
    });

    loadMeetings();
  };

  const handleMeetingProcessed = (newMeetingId: string) => {
    loadMeetings();
    setSelectedMeetingId(newMeetingId);
    setCurrentTab('meetings');
  };

  const handleResetData = () => {
    (meetingRepository as any).resetToDefaults();
    loadMeetings();
    setSelectedMeetingId(null);
  };

  const selectedMeeting = selectedMeetingId
    ? meetings.find(m => m.id === selectedMeetingId) || null
    : null;

  const pendingActionsCount = meetings.reduce(
    (acc, m) => acc + m.recommendations.filter(r => r.status !== 'done').length,
    0
  );

  // Compute title for top bar
  const getTabTitle = () => {
    if (selectedMeeting) return selectedMeeting.title;
    switch (currentTab) {
      case 'home':
        return 'Accueil';
      case 'meetings':
        return 'Réunions';
      case 'actions':
        return 'Mes actions';
      case 'documents':
        return 'Documents';
      case 'settings':
        return 'Paramètres';
      default:
        return 'REUNItool';
    }
  };

  if (isAuthLoading) {
    return (
      <div className="public-site public-loading" role="status">
        <Brand />
        <span>Préparation de votre espace…</span>
      </div>
    );
  }

  if (!currentUser) {
    if (unauthView === 'login') {
      return (
        <LoginView
          onLoginSuccess={user => setCurrentUser(user)}
          onNavigateToRegister={() => navigatePublic('register')}
          onNavigateToHome={() => navigatePublic('landing')}
        />
      );
    }

    if (unauthView === 'register') {
      return (
        <RegisterView
          onRegisterSuccess={user => setCurrentUser(user)}
          onNavigateToLogin={() => navigatePublic('login')}
          onNavigateToHome={() => navigatePublic('landing')}
        />
      );
    }

    return (
      <LandingPageView
        onNavigateToLogin={() => navigatePublic('login')}
        onNavigateToRegister={() => navigatePublic('register')}
      />
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 font-sans selection:bg-indigo-500/20 selection:text-indigo-600">
      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={selectedMeetingId ? ('meetings' as NavigationTab) : currentTab}
        onSelectTab={tab => {
          setSelectedMeetingId(null);
          setCurrentTab(tab);
        }}
        pendingActionsCount={pendingActionsCount}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        user={currentUser}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Header */}
        <TopBar
          currentTitle={getTabTitle()}
          onOpenSearch={() => setIsCommandOpen(true)}
          onStartRecord={() => setIsRecordOpen(true)}
          onOpenUpload={() => setIsUploadOpen(true)}
        />

        {/* Chrome Extension Auto-Pairing & Install Notification */}
        <ExtensionNotificationBanner />

        {/* Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto">
          {selectedMeeting ? (
            <MeetingDetailView
              meeting={selectedMeeting}
              onBack={handleBackToMeetings}
              onOpenGoogleDoc={() => setIsGoogleDocOpen(true)}
              onShare={() => setIsShareOpen(true)}
              onToggleActionStatus={handleToggleActionStatus}
            />
          ) : (
            <>
              {currentTab === 'home' && (
                <DashboardView
                  meetings={meetings}
                  upcomingMeetings={isDemoMode ? UPCOMING_MEETINGS : []}
                  onSelectMeeting={handleSelectMeeting}
                  onStartRecord={() => setIsRecordOpen(true)}
                  onNavigateToMeetings={() => setCurrentTab('meetings')}
                  onNavigateToActions={() => setCurrentTab('actions')}
                  onNavigateToDocuments={() => setCurrentTab('documents')}
                />
              )}

              {currentTab === 'meetings' && (
                <MeetingsListView
                  meetings={meetings}
                  onSelectMeeting={handleSelectMeeting}
                />
              )}

              {currentTab === 'actions' && (
                <MyActionsView
                  meetings={meetings}
                  onSelectMeeting={handleSelectMeeting}
                  onToggleActionStatus={handleToggleActionStatus}
                />
              )}

              {currentTab === 'documents' && (
                <DocumentsView
                  meetings={meetings}
                  onOpenPreview={m => {
                    setSelectedMeetingId(m.id);
                    setIsGoogleDocOpen(true);
                  }}
                />
              )}

              {currentTab === 'settings' && (
                <SettingsView
                  user={currentUser}
                  onResetData={handleResetData}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Global Modals */}
      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        meetings={meetings}
        onSelectMeeting={handleSelectMeeting}
        onStartRecord={() => setIsRecordOpen(true)}
        onOpenUpload={() => setIsUploadOpen(true)}
        onNavigateTab={tab => {
          setSelectedMeetingId(null);
          setCurrentTab(tab);
        }}
      />

      <UploadMeetingModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onMeetingUploaded={handleMeetingProcessed}
      />

      <RecordMeetingModal
        isOpen={isRecordOpen}
        onClose={() => setIsRecordOpen(false)}
        onMeetingRecorded={handleMeetingProcessed}
        onNavigateToExtension={() => {
          setSelectedMeetingId(null);
          setCurrentTab('settings');
        }}
      />

      <GoogleDocPreviewModal
        isOpen={isGoogleDocOpen}
        onClose={() => setIsGoogleDocOpen(false)}
        meeting={selectedMeeting}
      />

      <ShareMeetingModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        meeting={selectedMeeting}
      />
    </div>
  );
}

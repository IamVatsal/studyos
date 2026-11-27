import React, { useEffect, useState } from 'react';
import { User, Lecture, Subject, RecentActivity } from './types';
import LandingPage from './components/LandingPage';
import { AuthPages } from './components/AuthPages';
import { Sidebar } from './components/Sidebar';
import DashboardView from './components/DashboardView';
import LecturesView from './components/LecturesView';
import LectureDetailsView from './components/LectureDetailsView';
import AIChatView from './components/AIChatView';
import SemanticSearchView from './components/SemanticSearchView';
import StudyGuidesView from './components/StudyGuidesView';
import QuizzesView from './components/QuizzesView';
import ConceptMapsView from './components/ConceptMapsView';
import AnalyticsView from './components/AnalyticsView';
import SettingsView from './components/SettingsView';
import NotesView from './components/NotesView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { MOCK_USERS, store } from './lib/mockData';
import { mockServices } from './lib/mockServices';

function isUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) return false;
  const user = value as Partial<User>;
  return typeof user.id === 'string'
    && typeof user.name === 'string'
    && typeof user.email === 'string'
    && (user.role === 'Student' || user.role === 'Admin')
    && (user.tier === 'Free' || user.tier === 'Pro' || user.tier === 'Enterprise')
    && (user.status === 'Active' || user.status === 'Suspended')
    && typeof user.joinedDate === 'string'
    && typeof user.storageUsedGB === 'number'
    && typeof user.lecturesCount === 'number';
}

function readStoredUser(): User | null {
  const saved = localStorage.getItem('studyos_user');
  if (!saved) return null;

  try {
    const user: unknown = JSON.parse(saved);
    if (isUser(user)) return user;
    console.error('Stored StudyOS user data is invalid; clearing it.');
  } catch (error) {
    console.error('Could not parse stored StudyOS user data; clearing it.', error);
  }

  localStorage.removeItem('studyos_user');
  return null;
}

export function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(readStoredUser);
  const [showAuth, setShowAuth] = useState(false);
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [activeView, setActiveView] = useState('dashboard');
  const [selectedLectureId, setSelectedLectureId] = useState<string | null>(null);
  const [lectures, setLectures] = useState<Lecture[]>(() => store.getLectures());
  const [subjects, setSubjects] = useState<Subject[]>(() => store.getSubjects());
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>(() => store.getRecentActivities());
  const [activityData, setActivityData] = useState(() => store.getStudyActivities());
  const [globalStats, setGlobalStats] = useState(() => store.getGlobalStats());

  useEffect(() => {
    const refreshData = () => {
      setLectures(store.getLectures());
      setSubjects(store.getSubjects());
      setRecentActivities(store.getRecentActivities());
      setActivityData(store.getStudyActivities());
      setGlobalStats(store.getGlobalStats());
    };

    return store.subscribe(refreshData);
  }, []);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('studyos_user', JSON.stringify(currentUser));
      setActiveView(currentUser.role === 'Admin' ? 'admin-overview' : 'dashboard');
      setSelectedLectureId(null);
    } else {
      localStorage.removeItem('studyos_user');
    }
  }, [currentUser]);

  const handleLoginSuccess = (user: User) => {
    store.updateUser(user);
    setCurrentUser(user);
    setShowAuth(false);
  };

  const handleOpenLecture = (lectureId: string) => {
    setSelectedLectureId(lectureId);
  };

  if (!currentUser) {
    if (showAuth) {
      return (
        <AuthPages
          initialView={authView}
          onLoginSuccess={handleLoginSuccess}
          onBackToLanding={() => setShowAuth(false)}
        />
      );
    }
    return (
      <LandingPage
        onGetStarted={() => {
          setAuthView('register');
          setShowAuth(true);
        }}
        onViewDemo={() => {
          const demoUser = MOCK_USERS.find((user) => user.role === 'Student');
          if (demoUser) handleLoginSuccess(demoUser);
        }}
        onNavigateAuth={(view) => {
          setAuthView(view);
          setShowAuth(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] flex">
      <Sidebar
        user={currentUser}
        activeView={selectedLectureId ? 'details' : activeView}
        onSelectView={(view) => {
          setSelectedLectureId(null);
          setActiveView(view);
        }}
        onLogout={() => {
          setCurrentUser(null);
          setShowAuth(false);
        }}
      />
      <main className="flex-1 overflow-y-auto p-4 text-white">
        {currentUser.role === 'Admin' ? (
          <AdminDashboardView currentUser={currentUser} activeTab={activeView} />
        ) : selectedLectureId ? (
          <LectureDetailsView
            lectureId={selectedLectureId}
            onBack={() => setSelectedLectureId(null)}
            onNavigateTab={setActiveView}
          />
        ) : (
          <>
            {activeView === 'dashboard' && (
              <DashboardView
                stats={globalStats}
                subjects={subjects}
                recentActivities={recentActivities}
                lectures={lectures}
                onUploadClick={() => setActiveView('lectures')}
                onNavigateTab={setActiveView}
                onSelectLecture={handleOpenLecture}
                activityData={activityData}
              />
            )}
            {activeView === 'lectures' && (
              <LecturesView
                lectures={lectures}
                subjects={subjects}
                onUploadLecture={(title, subjectId, duration, professor) =>
                  mockServices.uploadLecture(title, subjectId, duration, professor)
                }
                onSelectLecture={handleOpenLecture}
              />
            )}
            {activeView === 'notes' && <NotesView />}
            {activeView === 'chat' && <AIChatView />}
            {activeView === 'guides' && (
              <StudyGuidesView onOpenGuide={handleOpenLecture} />
            )}
            {activeView === 'quizzes' && (
              <QuizzesView onOpenQuiz={handleOpenLecture} />
            )}
            {activeView === 'maps' && (
              <ConceptMapsView onOpenMap={handleOpenLecture} />
            )}
            {activeView === 'search' && (
              <SemanticSearchView onSelectLecture={handleOpenLecture} />
            )}
            {activeView === 'analytics' && <AnalyticsView />}
            {activeView === 'settings' && (
              <SettingsView
                userProfile={{ ...currentUser, plan: currentUser.tier }}
                onUpdateProfile={(profile) => {
                  setCurrentUser((user) => user && {
                    ...user,
                    name: profile.name,
                    email: profile.email,
                    tier: profile.plan,
                  });
                }}
                onResetDatabase={() => {
                  store.resetAll();
                  setCurrentUser(null);
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;

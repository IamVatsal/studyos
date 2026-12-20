import React, { useCallback, useEffect, useState } from 'react';
import { User, Lecture, Subject, RecentActivity, StudyActivity } from './types';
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
import { apiClient, clearAuthSession, getAuthToken } from './lib/apiClient';

function isUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) return false;
  const user = value as Partial<User>;
  return (
    typeof user.id === 'string' &&
    typeof user.name === 'string' &&
    typeof user.email === 'string' &&
    (user.role === 'Student' || user.role === 'Admin') &&
    (user.tier === 'Free' || user.tier === 'Pro' || user.tier === 'Enterprise') &&
    (user.status === 'Active' || user.status === 'Suspended') &&
    typeof user.joinedDate === 'string' &&
    typeof user.storageUsedGB === 'number' &&
    typeof user.lecturesCount === 'number'
  );
}

function readStoredUser(): User | null {
  if (!getAuthToken()) return null;
  const saved = localStorage.getItem('studyos_user');
  if (!saved) return null;

  try {
    const user: unknown = JSON.parse(saved);
    if (isUser(user)) return user;
  } catch {
    // ignore corrupt cache
  }

  clearAuthSession();
  return null;
}

export function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(readStoredUser);
  const [showAuth, setShowAuth] = useState(false);
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [activeView, setActiveView] = useState('dashboard');
  const [selectedLectureId, setSelectedLectureId] = useState<string | null>(null);

  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [activityData, setActivityData] = useState<StudyActivity[]>([]);
  const [globalStats, setGlobalStats] = useState({
    totalLectures: 0,
    readyLectures: 0,
    studyHours: 0,
    aiQuestions: 0,
    subjectsCount: 0,
  });

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [lecList, subList, analytics] = await Promise.all([
        apiClient.lectures.list(),
        apiClient.subjects.list(),
        apiClient.analytics.overview(),
      ]);

      setLectures(lecList);
      setSubjects(subList);
      setRecentActivities(analytics.recent);
      setActivityData(analytics.activities);
      setGlobalStats({
        totalLectures: lecList.length,
        readyLectures: lecList.filter((l) => l.status === 'Ready').length,
        studyHours: analytics.stats.studyHours,
        aiQuestions: analytics.stats.aiQuestions,
        subjectsCount: subList.length,
      });
    } catch (err) {
      console.error('Failed to load workspace data:', err);
    }
  }, []);

  // Poll the workspace while any lecture upload is still being ingested.
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'Student') return;
    if (!lectures.some((lecture) => lecture.status === 'Processing')) return;
    const timer = window.setInterval(() => {
      void loadWorkspaceData();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [currentUser, lectures, loadWorkspaceData]);

  // Re-validate stored JWT on initial mount
  useEffect(() => {
    if (!getAuthToken()) return;
    apiClient.auth
      .me()
      .then(({ user }) => {
        setCurrentUser(user);
        localStorage.setItem('studyos_user', JSON.stringify(user));
      })
      .catch(() => {
        clearAuthSession();
        setCurrentUser(null);
      });
  }, []);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('studyos_user', JSON.stringify(currentUser));
      setActiveView(currentUser.role === 'Admin' ? 'admin-overview' : 'dashboard');
      setSelectedLectureId(null);
      if (currentUser.role === 'Student') {
        loadWorkspaceData();
      }
    } else {
      clearAuthSession();
    }
  }, [currentUser, loadWorkspaceData]);

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    setShowAuth(false);
  };

  const handleOpenLecture = (lectureId: string) => {
    setSelectedLectureId(lectureId);
  };

  const handleUploadLecture = async (
    title: string,
    subjectId: string,
    duration: string,
    professor: string,
    file?: File | null
  ) => {
    const created = await apiClient.lectures.upload({ title, subjectId, duration, professor, file });
    await loadWorkspaceData();
    return created;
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
          setAuthView('login');
          setShowAuth(true);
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
          apiClient.auth.logout();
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
                onUploadLecture={handleUploadLecture}
                onSelectLecture={handleOpenLecture}
              />
            )}
            {activeView === 'notes' && <NotesView />}
            {activeView === 'chat' && <AIChatView />}
            {activeView === 'guides' && <StudyGuidesView onOpenGuide={handleOpenLecture} />}
            {activeView === 'quizzes' && <QuizzesView onOpenQuiz={handleOpenLecture} />}
            {activeView === 'maps' && <ConceptMapsView onOpenMap={handleOpenLecture} />}
            {activeView === 'search' && <SemanticSearchView onSelectLecture={handleOpenLecture} />}
            {activeView === 'analytics' && <AnalyticsView />}
            {activeView === 'settings' && (
              <SettingsView
                userProfile={{ ...currentUser, plan: currentUser.tier }}
                onUpdateProfile={async (profile) => {
                  const updated = await apiClient.users.updateProfile({
                    name: profile.name,
                    email: profile.email,
                    tier: profile.plan,
                  });
                  setCurrentUser(updated);
                }}
                onResetDatabase={() => {
                  apiClient.auth.logout();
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

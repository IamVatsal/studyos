import React, { useCallback, useEffect, useRef, useState } from 'react';
import { User, Lecture, Subject, RecentActivity, StudyActivity } from './types';
import LandingPage from './components/LandingPage';
import { AuthPages } from './components/AuthPages';
import { Sidebar } from './components/Sidebar';
import DashboardView from './components/DashboardView';
import LecturesView from './components/LecturesView';
import LectureDetailsView, { type LectureDetailTab } from './components/LectureDetailsView';
import AIChatView from './components/AIChatView';
import SemanticSearchView from './components/SemanticSearchView';
import StudyGuidesView from './components/StudyGuidesView';
import QuizzesView from './components/QuizzesView';
import ConceptMapsView from './components/ConceptMapsView';
import AnalyticsView from './components/AnalyticsView';
import SettingsView from './components/SettingsView';
import NotesView from './components/NotesView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ApiError, apiClient, clearAuthSession, getAuthToken } from './lib/apiClient';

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

const EMPTY_STATS = {
  totalLectures: 0,
  readyLectures: 0,
  studyHours: 0,
  aiQuestions: 0,
  subjectsCount: 0,
};

export function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(readStoredUser);
  const [showAuth, setShowAuth] = useState(false);
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [activeView, setActiveView] = useState(() =>
    currentUser?.role === 'Admin' ? 'admin-overview' : 'dashboard'
  );
  const [selectedLectureId, setSelectedLectureId] = useState<string | null>(null);
  const [selectedLectureTab, setSelectedLectureTab] = useState<LectureDetailTab>('overview');
  const [workspaceError, setWorkspaceError] = useState('');

  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [activityData, setActivityData] = useState<StudyActivity[]>([]);
  const [globalStats, setGlobalStats] = useState(EMPTY_STATS);
  const lastUserIdRef = useRef<string | null>(currentUser?.id ?? null);

  const resetWorkspaceState = useCallback(() => {
    setLectures([]);
    setSubjects([]);
    setRecentActivities([]);
    setActivityData([]);
    setGlobalStats(EMPTY_STATS);
    setSelectedLectureId(null);
    setSelectedLectureTab('overview');
    setWorkspaceError('');
  }, []);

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
      setWorkspaceError('');
      setGlobalStats({
        totalLectures: lecList.length,
        readyLectures: lecList.filter((l) => l.status === 'Ready').length,
        studyHours: analytics.stats.studyHours,
        aiQuestions: analytics.stats.aiQuestions,
        subjectsCount: subList.length,
      });
    } catch (err) {
      console.error('Failed to load workspace data:', err);
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load workspace data. Check backend connectivity.'
      );
    }
  }, []);

  // Poll only lecture status while any lecture upload is still being ingested.
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'Student') return;
    const processingIds = lectures.filter((l) => l.status === 'Processing').map((l) => l.id);
    if (processingIds.length === 0) return;

    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const statuses = await Promise.all(processingIds.map((id) => apiClient.lectures.status(id)));
        if (cancelled) return;
        const completed = statuses.some((s) => s.status !== 'Processing');
        if (completed) {
          void loadWorkspaceData();
        } else {
          setLectures((prev) =>
            prev.map((lec) => {
              const updated = statuses.find((s) => s.id === lec.id);
              return updated ? { ...lec, progress: updated.progress } : lec;
            })
          );
        }
      } catch (err) {
        console.error('Failed to poll lecture statuses:', err);
      }
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [currentUser, lectures, loadWorkspaceData]);

  // Re-validate stored JWT on initial mount; only log out on 401/403.
  useEffect(() => {
    if (!getAuthToken()) return;
    apiClient.auth
      .me()
      .then(({ user }) => {
        setCurrentUser(user);
        localStorage.setItem('studyos_user', JSON.stringify(user));
      })
      .catch((err) => {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          clearAuthSession();
          resetWorkspaceState();
          setCurrentUser(null);
        } else {
          console.warn('Could not re-validate session:', err);
        }
      });
  }, [resetWorkspaceState]);

  // Sync user cache & only reset active view when switching accounts / logging in.
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('studyos_user', JSON.stringify(currentUser));
      if (lastUserIdRef.current !== currentUser.id) {
        lastUserIdRef.current = currentUser.id;
        setActiveView(currentUser.role === 'Admin' ? 'admin-overview' : 'dashboard');
        setSelectedLectureId(null);
        setSelectedLectureTab('overview');
        if (currentUser.role === 'Student') {
          void loadWorkspaceData();
        }
      }
    } else {
      lastUserIdRef.current = null;
      clearAuthSession();
    }
  }, [currentUser, loadWorkspaceData]);

  // Initial workspace load if user was already stored in localStorage on mount.
  useEffect(() => {
    if (currentUser?.role === 'Student') {
      void loadWorkspaceData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    setShowAuth(false);
  };

  const handleLogout = () => {
    apiClient.auth.logout();
    resetWorkspaceState();
    setCurrentUser(null);
    setShowAuth(false);
  };

  const handleOpenLecture = (lectureId: string, tab: LectureDetailTab = 'overview') => {
    setSelectedLectureTab(tab);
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

  const handleDeleteLecture = async (lectureId: string) => {
    await apiClient.lectures.delete(lectureId);
    if (selectedLectureId === lectureId) {
      setSelectedLectureId(null);
    }
    await loadWorkspaceData();
  };

  const handleCreateSubject = async (name: string) => {
    await apiClient.subjects.create({ name });
    await loadWorkspaceData();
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
    <div className="min-h-screen bg-[#09090b] flex flex-col md:flex-row">
      <Sidebar
        user={currentUser}
        activeView={selectedLectureId ? 'details' : activeView}
        onSelectView={(view) => {
          setSelectedLectureId(null);
          setActiveView(view);
        }}
        onLogout={handleLogout}
      />
      <main className="flex-1 overflow-y-auto p-4 text-white">
        {workspaceError && currentUser.role === 'Student' && (
          <div className="mb-4 p-3 rounded-xl bg-red-950/30 border border-red-500/30 text-xs text-red-300 flex items-center justify-between gap-3">
            <span>{workspaceError}</span>
            <button
              onClick={() => void loadWorkspaceData()}
              className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 font-semibold shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
        {currentUser.role === 'Admin' ? (
          <AdminDashboardView currentUser={currentUser} activeTab={activeView} />
        ) : selectedLectureId ? (
          <LectureDetailsView
            lectureId={selectedLectureId}
            initialTab={selectedLectureTab}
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
                onSelectLecture={(id) => handleOpenLecture(id, 'overview')}
                activityData={activityData}
              />
            )}
            {activeView === 'lectures' && (
              <LecturesView
                lectures={lectures}
                subjects={subjects}
                onUploadLecture={handleUploadLecture}
                onDeleteLecture={handleDeleteLecture}
                onCreateSubject={handleCreateSubject}
                onSelectLecture={(id) => handleOpenLecture(id, 'overview')}
              />
            )}
            {activeView === 'notes' && <NotesView />}
            {activeView === 'chat' && <AIChatView />}
            {activeView === 'guides' && (
              <StudyGuidesView onOpenGuide={(lectureId) => handleOpenLecture(lectureId, 'guide')} />
            )}
            {activeView === 'quizzes' && (
              <QuizzesView onOpenQuiz={(lectureId) => handleOpenLecture(lectureId, 'quiz')} />
            )}
            {activeView === 'maps' && (
              <ConceptMapsView onOpenMap={(lectureId) => handleOpenLecture(lectureId, 'map')} />
            )}
            {activeView === 'search' && (
              <SemanticSearchView onSelectLecture={(id) => handleOpenLecture(id, 'overview')} />
            )}
            {activeView === 'analytics' && <AnalyticsView />}
            {activeView === 'settings' && (
              <SettingsView
                userProfile={currentUser}
                onUpdateProfile={async (profile) => {
                  const updated = await apiClient.users.updateProfile({
                    name: profile.name,
                    email: profile.email,
                  });
                  setCurrentUser(updated);
                }}
                onResetDatabase={handleLogout}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;

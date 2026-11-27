/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import LandingPage from "./components/LandingPage";
import AuthPages from "./components/AuthPages";
import Sidebar from "./components/Sidebar";
import DashboardView from "./components/DashboardView";
import LecturesView from "./components/LecturesView";
import LectureDetailsView from "./components/LectureDetailsView";
import AIChatView from "./components/AIChatView";
import SemanticSearchView from "./components/SemanticSearchView";
import StudyGuidesView from "./components/StudyGuidesView";
import QuizzesView from "./components/QuizzesView";
import ConceptMapsView from "./components/ConceptMapsView";
import AnalyticsView from "./components/AnalyticsView";
import SettingsView from "./components/SettingsView";
import NotesView from "./components/NotesView";

import { User, AppNotification, Lecture, Subject, RecentActivity } from "./types";
import { store } from "./lib/mockData";
import { mockServices } from "./lib/mockServices";

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authView, setAuthView] = useState<"login" | "register">("login");
  const [showAuth, setShowAuth] = useState(false);

  // Main navigation tab
  const [activeTab, setActiveTab] = useState("dashboard");

  // Deep details room selection
  const [selectedLectureId, setSelectedLectureId] = useState<string | null>(null);
  const [detailsTabActive, setDetailsTabActive] = useState<string>("overview");

  // Reactive state values
  const [userProfile, setUserProfile] = useState<User>({
    id: "u-1",
    name: "Elena Rostova",
    email: "elena@stanford.edu",
    avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80",
    plan: "Pro",
    joinedDate: "Sept 2025"
  });
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Dashboard & Lecture props state
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [activityData, setActivityData] = useState<any[]>([]);
  const [globalStats, setGlobalStats] = useState<any>({
    totalLectures: 0,
    readyLectures: 0,
    studyHours: 0,
    aiQuestions: 0,
    subjectsCount: 0
  });

  // Load from local storage reactively
  useEffect(() => {
    // Check if user is logged in
    const checkLogin = localStorage.getItem("studyos_logged_in");
    if (checkLogin === "true") {
      setIsLoggedIn(true);
    }

    const loadAllData = () => {
      const profile = store.getUser();
      setUserProfile(profile);

      const notifs = store.getNotifications();
      setNotifications(notifs);
      setUnreadCount(notifs.filter(n => !n.read).length);

      setLectures(store.getLectures());
      setSubjects(store.getSubjects());
      setRecentActivities(store.getRecentActivities());
      setGlobalStats(store.getGlobalStats());
      setActivityData(store.getStudyActivities());
    };

    loadAllData();

    // Subscribe to reactive database changes
    const unsubscribe = store.subscribe(() => {
      loadAllData();
    });

    return unsubscribe;
  }, []);

  const handleGetStarted = () => {
    setAuthView("register");
    setShowAuth(true);
  };

  const handleViewDemo = () => {
    // Log in instantly with default profile
    localStorage.setItem("studyos_logged_in", "true");
    setIsLoggedIn(true);
    setActiveTab("dashboard");
    setSelectedLectureId(null);
  };

  const handleAuthSuccess = (newProfile: any) => {
    localStorage.setItem("studyos_logged_in", "true");
    // Update local profile
    store.updateUser(newProfile);
    setIsLoggedIn(true);
    setShowAuth(false);
    setActiveTab("dashboard");
    setSelectedLectureId(null);
  };

  const handleLogout = () => {
    localStorage.removeItem("studyos_logged_in");
    setIsLoggedIn(false);
    setShowAuth(false);
  };

  const handleResetDatabase = () => {
    store.resetAll();
    localStorage.removeItem("studyos_logged_in");
    setIsLoggedIn(false);
    setShowAuth(false);
    window.location.reload();
  };

  // Notification methods
  const handleMarkRead = (id: string) => {
    store.markNotificationRead(id);
  };

  const handleClearNotifications = () => {
    store.clearAllNotifications();
  };

  // Central deep linking route handler
  const handleDeepLink = (lectureId: string, tab: string) => {
    setSelectedLectureId(lectureId);
    setDetailsTabActive(tab);
    setActiveTab("details");
  };

  // If not logged in, choose between Landing and Auth forms
  if (!isLoggedIn) {
    if (showAuth) {
      return (
        <AuthPages
          initialView={authView}
          onAuthSuccess={handleAuthSuccess}
          onNavigateLanding={() => setShowAuth(false)}
        />
      );
    }
    return (
      <LandingPage
        onGetStarted={handleGetStarted}
        onViewDemo={handleViewDemo}
        onNavigateAuth={(v) => {
          setAuthView(v);
          setShowAuth(true);
        }}
      />
    );
  }

  return (
    <div className="flex bg-[#09090b] text-[#fafafa] min-h-screen font-sans selection:bg-indigo-500/25 overflow-x-hidden md:flex-row flex-col p-4 gap-4">
      {/* Sidebar Controller */}
      <Sidebar
        activeTab={selectedLectureId ? "details" : activeTab}
        onSelectTab={(tab) => {
          setSelectedLectureId(null);
          setActiveTab(tab);
        }}
        user={userProfile}
        onLogout={handleLogout}
        unreadCount={unreadCount}
        notifications={notifications}
        onMarkRead={handleMarkRead}
        onClearNotifications={handleClearNotifications}
      />

      {/* Main Study Workspace stage */}
      <main className="flex-1 flex flex-col gap-4 max-w-7xl mx-auto w-full overflow-y-auto">
        {selectedLectureId ? (
          <LectureDetailsView
            lectureId={selectedLectureId}
            onBack={() => setSelectedLectureId(null)}
            onNavigateTab={(tab) => setDetailsTabActive(tab)}
          />
        ) : (
          <>
            {activeTab === "dashboard" && (
              <DashboardView
                stats={globalStats}
                subjects={subjects}
                recentActivities={recentActivities}
                lectures={lectures}
                onUploadClick={() => setActiveTab("lectures")}
                onNavigateTab={(tab) => setActiveTab(tab)}
                onSelectLecture={(id) => handleDeepLink(id, "overview")}
                activityData={activityData}
              />
            )}

            {activeTab === "lectures" && (
              <LecturesView
                lectures={lectures}
                subjects={subjects}
                onUploadLecture={(title, subjectId, duration, professor) =>
                  mockServices.uploadLecture(title, subjectId, duration, professor)
                }
                onSelectLecture={(id) => handleDeepLink(id, "overview")}
              />
            )}

            {activeTab === "notes" && <NotesView />}

            {activeTab === "ai-chat" && <AIChatView />}

            {activeTab === "study-guides" && (
              <StudyGuidesView
                onOpenGuide={(lectureId, tab) => handleDeepLink(lectureId, tab)}
              />
            )}

            {activeTab === "quizzes" && (
              <QuizzesView
                onOpenQuiz={(lectureId, tab) => handleDeepLink(lectureId, tab)}
              />
            )}

            {activeTab === "concept-maps" && (
              <ConceptMapsView
                onOpenMap={(lectureId, tab) => handleDeepLink(lectureId, tab)}
              />
            )}

            {activeTab === "search" && (
              <SemanticSearchView
                onSelectLecture={(id) => handleDeepLink(id, "overview")}
              />
            )}

            {activeTab === "analytics" && <AnalyticsView />}

            {activeTab === "settings" && (
              <SettingsView
                userProfile={userProfile}
                onUpdateProfile={(p) => store.updateUser(p)}
                onResetDatabase={handleResetDatabase}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

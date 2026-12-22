import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, Video, FileText, MessageSquare, BookOpen,
  HelpCircle, Network, Search, BarChart3, Settings, LogOut,
  Sparkles, Users, ShieldCheck, FolderKanban, Bell, Menu, X, Check
} from 'lucide-react';
import { AppNotification, User } from '../types';
import { apiClient } from '../lib/apiClient';

interface SidebarProps {
  user: User;
  activeView: string;
  onSelectView: (view: string) => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ user, activeView, onSelectView, onLogout }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (user.role !== 'Student') return;
    apiClient.notifications
      .list()
      .then(setNotifications)
      .catch((err) => console.warn('Could not load notifications:', err));
  }, [user.id, user.role]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkRead = async (id: string) => {
    try {
      await apiClient.notifications.markRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (err) {
      console.error('Failed to mark notification read:', err);
    }
  };

  const handleClearNotifications = async () => {
    try {
      await apiClient.notifications.clearAll();
      setNotifications([]);
    } catch (err) {
      console.error('Failed to clear notifications:', err);
    }
  };

  const studentNav = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'lectures', label: 'Lectures', icon: Video },
    { id: 'notes', label: 'Notes', icon: FileText },
    { id: 'chat', label: 'AI Chat', icon: MessageSquare },
    { id: 'guides', label: 'Study Guides', icon: BookOpen },
    { id: 'quizzes', label: 'Quizzes', icon: HelpCircle },
    { id: 'maps', label: 'Concept Maps', icon: Network },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const adminNav = [
    { id: 'admin-overview', label: 'Admin Overview', icon: ShieldCheck },
    { id: 'admin-users', label: 'Manage Users', icon: Users },
    { id: 'admin-materials', label: 'Study Materials', icon: FolderKanban },
    { id: 'admin-settings', label: 'AI & System Config', icon: Settings },
  ];

  const navItems = user.role === 'Admin' ? adminNav : studentNav;

  const sidebarContent = (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 px-2 py-3">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${user.role === 'Admin' ? 'bg-emerald-600' : 'bg-indigo-600'}`}>
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-bold text-sm leading-tight">StudyOS</div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                {user.role === 'Admin' ? 'Admin Control' : 'Intelligence Hub'}
              </div>
            </div>
          </div>
          {user.role === 'Student' && (
            <button
              type="button"
              onClick={() => setShowNotifications((prev) => !prev)}
              title="Notifications"
              className="relative p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-indigo-500 text-[9px] font-bold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          )}
        </div>

        {showNotifications && user.role === 'Student' && (
          <div className="mx-1 p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2 max-h-60 overflow-y-auto">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase text-zinc-400">
              <span>Notifications</span>
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearNotifications}
                  className="text-red-400 hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="text-[11px] text-zinc-500 py-2">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-2 rounded-lg border text-[11px] space-y-1 ${
                    n.read ? 'bg-zinc-950/50 border-zinc-800/60 text-zinc-500' : 'bg-indigo-500/10 border-indigo-500/20 text-zinc-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold">{n.title}</span>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        title="Mark read"
                        className="text-indigo-400 hover:text-indigo-300 cursor-pointer shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-zinc-400">{n.message}</p>
                </div>
              ))
            )}
          </div>
        )}

        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 px-3 mb-2">
          {user.role === 'Admin' ? 'Administration' : 'Main Menu'}
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectView(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                  isActive
                    ? user.role === 'Admin'
                      ? 'bg-emerald-600/15 text-emerald-400 border border-emerald-500/20'
                      : 'bg-indigo-600/15 text-indigo-400 border border-indigo-500/20'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* User Footer & Logout */}
      <div className="pt-4 border-t border-zinc-800/80 flex items-center justify-between px-2">
        <div className="truncate">
          <div className="text-xs font-semibold truncate">{user.name}</div>
          <div className="text-[10px] uppercase text-zinc-400">
            {user.role} • {user.tier}
          </div>
        </div>
        <button
          onClick={onLogout}
          title="Sign Out"
          className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-900 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </>
  );

  return (
    <>
      <div className="md:hidden flex items-center justify-between bg-[#0d0d10] border-b border-zinc-800/80 px-4 py-3 text-white sticky top-0 z-40">
        <div className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${user.role === 'Admin' ? 'bg-emerald-600' : 'bg-indigo-600'}`}>
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-sm">StudyOS</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="p-2 rounded-lg text-zinc-300 hover:bg-zinc-900 cursor-pointer"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/70 flex">
          <aside className="w-64 bg-[#0d0d10] border-r border-zinc-800/80 flex flex-col justify-between h-full p-4 text-white overflow-y-auto">
            {sidebarContent}
          </aside>
          <div className="flex-1" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <aside className="hidden md:flex w-64 bg-[#0d0d10] border-r border-zinc-800/80 flex-col justify-between h-screen sticky top-0 p-4 text-white shrink-0">
        {sidebarContent}
      </aside>
    </>
  );
};
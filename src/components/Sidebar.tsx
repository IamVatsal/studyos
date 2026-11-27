import React from 'react';
import {
  LayoutDashboard, Video, FileText, MessageSquare, BookOpen,
  HelpCircle, Network, Search, BarChart3, Settings, LogOut,
  Sparkles, Users, ShieldCheck, FolderKanban
} from 'lucide-react';
import { User } from '../types';

interface SidebarProps {
  user: User;
  activeView: string;
  onSelectView: (view: string) => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ user, activeView, onSelectView, onLogout }) => {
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
    // { id: 'admin-materials', label: 'Study Materials', icon: FolderKanban },
    { id: 'admin-settings', label: 'AI & System Config', icon: Settings },
  ];

  const navItems = user.role === 'Admin' ? adminNav : studentNav;

  return (
    <aside className="w-64 bg-[#0d0d10] border-r border-zinc-800/80 flex flex-col justify-between h-screen sticky top-0 p-4 text-white">
      <div>
        <div className="flex items-center gap-3 px-2 py-3 mb-4">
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
                onClick={() => onSelectView(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition ${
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
          className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-900 transition"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
};
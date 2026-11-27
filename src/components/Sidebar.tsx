/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  Cpu,
  Database,
  Brain,
  Globe,
  LayoutDashboard,
  Video,
  FileText,
  MessageSquare,
  BookOpen,
  HelpCircle,
  Map,
  Search,
  BarChart2,
  Settings,
  LogOut,
  Sparkles,
  Bell,
  Menu,
  X,
  Trash2
} from "lucide-react";
import { User, AppNotification } from "../types";
import { mockServices } from "../lib/mockServices";

interface SidebarProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  user: User;
  onLogout: () => void;
  unreadCount: number;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onClearNotifications: () => void;
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  user,
  onLogout,
  unreadCount,
  notifications,
  onMarkRead,
  onClearNotifications
}: SidebarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "lectures", label: "Lectures", icon: Video },
    { id: "notes", label: "Notes", icon: FileText },
    { id: "ai-chat", label: "AI Chat", icon: MessageSquare },
    { id: "study-guides", label: "Study Guides", icon: BookOpen },
    { id: "quizzes", label: "Quizzes", icon: HelpCircle },
    { id: "concept-maps", label: "Concept Maps", icon: Map },
    { id: "search", label: "Search", icon: Search },
    { id: "analytics", label: "Analytics", icon: BarChart2 },
    { id: "settings", label: "Settings", icon: Settings }
  ];

  // Helper to map icons dynamically
  const getSubjectIcon = (iconName: string) => {
    switch (iconName) {
      case "Cpu": return Cpu;
      case "Database": return Database;
      case "Brain": return Brain;
      case "Globe": return Globe;
      default: return Sparkles;
    }
  };

  return (
    <>
      {/* Mobile Topbar */}
      <div className="md:hidden flex items-center justify-between bg-[#18181b] px-4 py-3 border border-[#27272a] rounded-2xl sticky top-0 z-30 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="text-base font-bold text-[#fafafa] tracking-tight font-display">StudyOS</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Mobile Notification bell */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 text-[#a1a1aa] hover:text-white rounded-lg bg-[#27272a]/50 border border-[#27272a]"
            >
              <Bell className="w-4.5 h-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-indigo-500 rounded-full text-[9px] font-extrabold text-white flex items-center justify-center animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-2 text-[#a1a1aa] hover:text-white rounded-lg bg-[#27272a]/50 border border-[#27272a]"
          >
            {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Sidebar Container */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#18181b] rounded-2xl border border-[#27272a] p-5 shrink-0 flex flex-col justify-between transition-transform duration-300 md:translate-x-0 md:sticky md:top-4 md:h-[calc(100vh-2rem)] ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Header Branding */}
        <div className="pb-5 border-b border-[#27272a]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-[#fafafa] font-display">
                StudyOS
              </span>
              <div className="text-[9px] text-[#71717a] font-mono tracking-wider uppercase">Intelligence Hub</div>
            </div>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto py-5 space-y-1 scrollbar-none">
          <span className="block px-2 text-[10px] font-bold text-[#71717a] uppercase tracking-widest mb-3">Main Menu</span>
          {navItems.map((item) => {
            const IconComponent = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  setIsOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-3 transition-all cursor-pointer group ${
                  isActive
                    ? "bg-indigo-500/10 text-indigo-400 font-semibold"
                    : "text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#27272a]/40"
                }`}
              >
                <IconComponent className={`w-4 h-4 transition-colors ${isActive ? "text-indigo-400" : "text-[#71717a] group-hover:text-[#a1a1aa]"}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Pro Plan container */}
        <div className="mt-auto mb-4">
          <div className="p-4 bg-[#27272a]/50 rounded-xl border border-[#27272a] relative overflow-hidden">
            <div className="absolute -top-4 -right-4 w-16 h-16 bg-indigo-500/20 blur-2xl"></div>
            <p className="text-[10px] font-semibold text-indigo-400 uppercase tracking-widest mb-1 font-display">Pro Plan Active</p>
            <p className="text-[11px] text-[#a1a1aa] leading-relaxed mb-3">Unlock 50GB storage and advanced AI summarization.</p>
            <div className="w-full h-1 bg-[#18181b] rounded-full overflow-hidden mb-2">
              <div className="w-3/4 h-full bg-indigo-500"></div>
            </div>
            <p className="text-[9px] text-[#71717a]">Usage: 12.4 GB / 50 GB used</p>
          </div>
        </div>

        {/* Profile Footer Panel */}
        <div className="pt-4 border-t border-[#27272a] flex flex-col gap-3">
          {/* Notifications Trigger for Desktop */}
          <div className="hidden md:flex justify-between items-center px-1">
            <span className="text-[10px] text-[#71717a] font-bold uppercase tracking-wider">Alerts</span>
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-1.5 text-[#a1a1aa] hover:text-white rounded-lg bg-[#27272a]/30 border border-[#27272a] cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-indigo-500 rounded-full text-[8px] font-black text-white flex items-center justify-center animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-3 p-2 rounded-xl bg-[#27272a]/20 border border-[#27272a] relative group">
            <img
              src={user.avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"}
              alt={user.name}
              className="w-8 h-8 rounded-lg object-cover border border-[#27272a]"
            />
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-bold text-[#fafafa] truncate">{user.name}</h4>
              <div className="flex items-center gap-1">
                <span className="px-1 py-0.2 rounded bg-indigo-500/10 text-indigo-400 text-[8px] font-bold uppercase">
                  {user.plan}
                </span>
              </div>
            </div>
            <button
              onClick={onLogout}
              className="p-1 text-[#71717a] hover:text-red-400 rounded transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Notifications Drawer overlay popover */}
      {showNotifications && (
        <div className="fixed top-18 md:top-auto md:bottom-20 right-4 z-50 w-80 max-h-[400px] overflow-y-auto bg-[#18181b] border border-[#27272a] rounded-2xl p-4 shadow-2xl flex flex-col gap-3 animate-fade-in">
          <div className="flex justify-between items-center pb-2 border-b border-[#27272a]">
            <h3 className="text-xs font-bold text-[#fafafa] flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-indigo-400" /> Notifications ({unreadCount} new)
            </h3>
            {notifications.length > 0 && (
              <button
                onClick={onClearNotifications}
                className="text-[10px] text-[#71717a] hover:text-red-400 flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" /> Clear All
              </button>
            )}
          </div>

          <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
            {notifications.length === 0 ? (
              <div className="text-center text-xs text-[#71717a] py-6">No new notifications.</div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => onMarkRead(notif.id)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                    notif.read
                      ? "bg-transparent border-[#27272a] opacity-50"
                      : "bg-indigo-500/10 border-indigo-500/30 hover:border-indigo-500/50"
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <h4 className="text-xs font-bold text-[#fafafa]">{notif.title}</h4>
                    {!notif.read && <div className="w-2 h-2 rounded-full bg-indigo-500 shrink-0 mt-0.5" />}
                  </div>
                  <p className="text-[11px] text-[#a1a1aa] mt-1 leading-relaxed">{notif.message}</p>
                  <div className="text-[9px] text-[#71717a] mt-1.5 font-mono">{notif.timestamp}</div>
                </div>
              ))
            )}
          </div>
          <button
            onClick={() => setShowNotifications(false)}
            className="w-full text-center py-1.5 rounded-lg bg-[#27272a]/50 hover:bg-[#27272a] text-[10px] font-bold text-[#a1a1aa] transition-colors border border-[#27272a]"
          >
            Close Panel
          </button>
        </div>
      )}
    </>
  );
}

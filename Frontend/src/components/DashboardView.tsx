/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import {
  Video,
  FileText,
  Clock,
  MessageSquare,
  ArrowUpRight,
  BookOpen,
  Plus,
  Sparkles,
  Award,
  ChevronRight,
  CheckCircle,
  HelpCircle
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell
} from "recharts";
import { Lecture, Subject, RecentActivity } from "../types";

interface DashboardViewProps {
  stats: {
    totalLectures: number;
    readyLectures: number;
    studyHours: number;
    aiQuestions: number;
    subjectsCount: number;
  };
  subjects: Subject[];
  recentActivities: RecentActivity[];
  lectures: Lecture[];
  onUploadClick: () => void;
  onNavigateTab: (tab: string) => void;
  onSelectLecture: (id: string) => void;
  activityData: any[];
}

export default function DashboardView({
  stats,
  subjects,
  recentActivities,
  lectures,
  onUploadClick,
  onNavigateTab,
  onSelectLecture,
  activityData
}: DashboardViewProps) {
  // Colors for Recharts pie cells (Bento palette)
  const COLORS = ["#6366f1", "#a855f7", "#3b82f6", "#10b981"];

  // Prepare data for subject workloads chart
  const pieData = subjects.map((sub, i) => ({
    name: sub.name,
    value: sub.lectureCount,
    color: COLORS[i % COLORS.length]
  }));

  // Format activity data for area chart (parse YYYY-MM-DD in local time)
  const chartData = activityData.slice(-7).map(act => {
    const [y, m, d] = String(act.date).split("-").map(Number);
    const dt = y && m && d ? new Date(y, m - 1, d) : new Date(act.date);
    const day = dt.toLocaleDateString([], { weekday: "short" });
    return {
      day,
      "Study Mins": act.studyMinutes,
      "AI Queries": act.questionsAsked
    };
  });

  return (
    <div className="space-y-6 p-1 sm:p-2">
      {/* Dashboard Top Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#18181b] p-6 rounded-2xl border border-[#27272a] relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 blur-3xl pointer-events-none" />
        <div>
          <div className="flex items-center gap-2 text-indigo-400 text-xs font-semibold mb-1 uppercase tracking-wider font-mono">
            <Sparkles className="w-3.5 h-3.5" /> StudyOS Intelligence Dashboard
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#fafafa] font-display">Welcome back, Scholar</h1>
          <p className="text-sm text-[#a1a1aa] mt-1">Your AI study companion has organized your files and generated new materials.</p>
        </div>
        <button
          onClick={onUploadClick}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm px-5 py-3 rounded-xl transition-all shadow-md shadow-indigo-500/15 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4.5 h-4.5" /> Upload Lecture
        </button>
      </div>

      {/* Grid of Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          {
            title: "Total Lectures",
            val: stats.totalLectures,
            desc: `${stats.readyLectures} fully transcribed`,
            badge: "Transcribed",
            color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20"
          },
          {
            title: "Study Volume",
            val: `${stats.studyHours} hrs`,
            desc: "Weekly total active study",
            badge: "Weekly Avg",
            color: "text-purple-400 bg-purple-500/10 border-purple-500/20"
          },
          {
            title: "AI Inquiries",
            val: stats.aiQuestions,
            desc: "Conceptual intelligence requests",
            badge: "Spark AI",
            color: "text-yellow-400 bg-yellow-400/10 border-yellow-500/20"
          },
          {
            title: "Active Subjects",
            val: stats.subjectsCount,
            desc: "Spanning core curricula",
            badge: "Curricula",
            color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
          }
        ].map((card, i) => (
          <div key={i} className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl flex flex-col justify-between shadow-sm relative group hover:border-[#3f3f46] transition-colors h-32">
            <div className="flex justify-between items-start">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#71717a]">{card.title}</span>
              <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-extrabold uppercase tracking-widest ${card.color}`}>
                {card.badge}
              </span>
            </div>
            <div className="mt-2">
              <h3 className="text-2xl font-extrabold text-[#fafafa] tracking-tight">{card.val}</h3>
              <p className="text-[11px] text-[#a1a1aa] font-medium mt-0.5">{card.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weekly Activity Line/Area Chart */}
        <div className="lg:col-span-8 bg-[#18181b] border border-[#27272a] p-6 rounded-2xl flex flex-col justify-between shadow-sm hover:border-[#3f3f46] transition-colors">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-base font-bold text-[#fafafa] font-display">Weekly Learning Activity</h3>
              <p className="text-xs text-[#a1a1aa]">Study minutes compared with AI Questions asked</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Study Minutes</div>
              <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-purple-500" /> AI Queries</div>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorMins" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorQueries" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a", borderRadius: "12px", fontSize: "12px" }}
                  labelClassName="text-[#a1a1aa] font-bold"
                />
                <Area type="monotone" dataKey="Study Mins" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorMins)" />
                <Area type="monotone" dataKey="AI Queries" stroke="#a855f7" strokeWidth={2} fillOpacity={1} fill="url(#colorQueries)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Workload Distribution Pie Chart */}
        <div className="lg:col-span-4 bg-[#18181b] border border-[#27272a] p-6 rounded-2xl flex flex-col justify-between shadow-sm hover:border-[#3f3f46] transition-colors">
          <div>
            <h3 className="text-base font-bold text-[#fafafa] font-display">Subject Distribution</h3>
            <p className="text-xs text-[#a1a1aa]">Distribution of materials across subject tags</p>
          </div>
          <div className="h-44 w-full relative my-3">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={70}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a", borderRadius: "12px", fontSize: "11px" }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-black text-[#fafafa]">{stats.totalLectures}</span>
              <span className="text-[9px] text-[#71717a] font-bold uppercase tracking-widest">Materials</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px] text-[#a1a1aa] mt-2 font-medium">
            {pieData.map((item, i) => (
              <div key={i} className="flex items-center gap-1.5 truncate">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                <span className="truncate">{item.name} ({item.value})</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Grid: Subjects list & Upload Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Uploads Queue & Progressive trackers */}
        <div className="lg:col-span-7 bg-[#18181b] border border-[#27272a] p-6 rounded-2xl shadow-sm flex flex-col hover:border-[#3f3f46] transition-colors">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-base font-bold text-[#fafafa] font-display">Current Material Queue</h3>
              <p className="text-xs text-[#a1a1aa]">Audio files and documents ready or processing</p>
            </div>
            <button
              onClick={() => onNavigateTab("lectures")}
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 group"
            >
              Library <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </button>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-[300px] pr-1 scrollbar-none">
            {lectures.map((lec) => (
              <div
                key={lec.id}
                onClick={() => lec.status === "Ready" && onSelectLecture(lec.id)}
                className={`p-3.5 rounded-xl border text-left flex items-center justify-between gap-4 transition-all ${
                  lec.status === "Ready"
                    ? "bg-[#27272a]/20 border-[#27272a] hover:bg-[#27272a]/40 hover:border-[#3f3f46] cursor-pointer"
                    : lec.status === "Failed"
                      ? "bg-red-500/5 border-red-500/20"
                      : "bg-indigo-500/5 border-indigo-500/20"
                }`}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#27272a]/50 border border-[#27272a] flex items-center justify-center shrink-0">
                    <Video className={`w-5 h-5 ${lec.status === "Ready" ? "text-indigo-400" : lec.status === "Failed" ? "text-red-400" : "text-indigo-500 animate-pulse"}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-[#fafafa] truncate">{lec.title}</h4>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#18181b] border border-[#27272a] text-[#a1a1aa] font-mono">
                        {lec.duration}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#a1a1aa] mt-0.5">{lec.professor} · <span className="text-indigo-400 font-medium">{lec.subjectName}</span></p>

                    {/* Progress tracking if Processing */}
                    {lec.status === "Processing" && (
                      <div className="mt-2 space-y-1">
                        <div className="flex justify-between text-[8px] font-bold text-indigo-400">
                          <span>Transcription Pipeline</span>
                          <span>{lec.progress || 0}%</span>
                        </div>
                        <div className="h-1 w-full bg-[#27272a] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-500 transition-all duration-300"
                            style={{ width: `${lec.progress || 0}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {lec.status === "Ready" ? (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-400 group-hover:text-indigo-300">
                      <span>Study Room</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                  ) : lec.status === "Failed" ? (
                    <div className="px-2 py-0.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-[9px] font-extrabold uppercase">
                      Failed
                    </div>
                  ) : (
                    <div className="px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[9px] font-extrabold uppercase animate-pulse">
                      Processing
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Subjects Grid Quick stats */}
        <div className="lg:col-span-5 bg-[#18181b] border border-[#27272a] p-6 rounded-2xl shadow-sm flex flex-col justify-between hover:border-[#3f3f46] transition-colors">
          <div>
            <h3 className="text-base font-bold text-[#fafafa] font-display mb-1">Your Curricula</h3>
            <p className="text-xs text-[#a1a1aa] mb-4">Academic materials organized by subject</p>
          </div>

          <div className="space-y-3 flex-1">
            {subjects.map((sub, idx) => (
              <div key={sub.id} className="p-3 bg-[#27272a]/20 rounded-xl border border-[#27272a] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                    sub.color === "purple" ? "bg-purple-500/10 text-purple-400 border border-purple-500/20" :
                    sub.color === "blue" ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                    sub.color === "indigo" ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20" :
                    "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  }`}>
                    {idx + 1}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#fafafa]">{sub.name}</h4>
                    <span className="text-[10px] text-[#71717a]">{sub.lectureCount} dynamic resources compiled</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-extrabold text-[#a1a1aa]">{sub.lectureCount} files</span>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#27272a] mt-4 flex justify-between text-xs text-[#71717a] font-semibold">
            <span>{stats.readyLectures} / {stats.totalLectures} ready</span>
            <span>{recentActivities.length} recent events</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area
} from "recharts";
import { Clock, BookOpen, MessageSquare, Award, Sparkles, HelpCircle } from "lucide-react";
import { apiClient } from "../lib/apiClient";
import { StudyActivity, RecentActivity } from "../types";

function parseLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (y && m && d) return new Date(y, m - 1, d);
  return new Date(isoDate);
}

export default function AnalyticsView() {
  const [activities, setActivities] = useState<StudyActivity[]>([]);
  const [recent, setRecent] = useState<RecentActivity[]>([]);
  const [stats, setStats] = useState<{
    totalLectures: number;
    studyHours: number;
    quizzesCompleted: number;
    avgQuizScore: number;
    studyGuidesCount: number;
    aiQuestions: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError("");
      try {
        const data = await apiClient.analytics.overview();
        setActivities(data.activities);
        setRecent(data.recent);
        setStats(data.stats);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to load analytics.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Format daily bar chart
  const barData = activities.slice(-7).map((act) => {
    const day = parseLocalDate(act.date).toLocaleDateString([], { weekday: "short" });
    return { day, Minutes: act.studyMinutes };
  });

  // Format area chart for AI queries
  const aiData = activities.slice(-7).map((act) => {
    const day = parseLocalDate(act.date).toLocaleDateString([], { weekday: "short" });
    return { day, Inquiries: act.questionsAsked };
  });

  // Deterministic 28-day heatmap built from real study_activities records
  const activityByDate = new Map<string, number>(activities.map((a) => [a.date, a.studyMinutes]));
  const today = new Date();
  const heatmapWeeks = Array.from({ length: 4 }).map((_, weekIdx) =>
    Array.from({ length: 7 }).map((_, dayIdx) => {
      const daysAgo = 27 - (weekIdx * 7 + dayIdx);
      const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      const mins = activityByDate.get(key) ?? 0;
      const intensity =
        mins === 0 ? "bg-[#27272a]" :
        mins < 30 ? "bg-indigo-500/15 border border-indigo-500/20" :
        mins < 60 ? "bg-indigo-500/35 border border-indigo-500/25" :
        "bg-indigo-600/70 border border-indigo-400/35 shadow-sm";
      return { date: key, mins, intensity };
    })
  );

  if (loading) {
    return (
      <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
        <Sparkles className="w-8 h-8 text-indigo-500 animate-pulse" />
        <p className="text-xs text-[#71717a] font-bold font-mono">Compiling learning logs and analytics metrics...</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="p-6 bg-[#18181b] border border-red-500/30 rounded-2xl text-center text-xs text-red-300">
        {error || "Analytics data unavailable."}
      </div>
    );
  }

  return (
    <div className="space-y-6 text-left">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#fafafa] tracking-tight font-display">Academic Analytics</h1>
        <p className="text-sm text-[#a1a1aa]">Review detailed charts tracking your study minutes, uploaded slides, and AI tutoring engagement.</p>
      </div>

      {/* Stats Widgets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { title: "Study guides", val: `${stats.studyGuidesCount}`, desc: "Generated from lectures", icon: Award, color: "text-indigo-400 bg-indigo-500/10" },
          { title: "Total study hours", val: `${stats.studyHours} Hrs`, desc: "Logged in last 30 days", icon: Clock, color: "text-blue-400 bg-blue-500/10" },
          { title: "Total lectures", val: `${stats.totalLectures}`, desc: `${stats.aiQuestions} AI questions asked`, icon: BookOpen, color: "text-indigo-400 bg-indigo-500/10" },
          { title: "Quiz success average", val: stats.quizzesCompleted > 0 ? `${stats.avgQuizScore}%` : "—", desc: `${stats.quizzesCompleted} quizzes completed`, icon: HelpCircle, color: "text-emerald-400 bg-emerald-500/10" }
        ].map((stat, i) => (
          <div key={i} className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[9px] uppercase font-bold text-[#71717a] tracking-wider block font-mono">{stat.title}</span>
              <h3 className="text-xl font-black text-[#fafafa] font-display">{stat.val}</h3>
              <p className="text-xs text-[#a1a1aa]">{stat.desc}</p>
            </div>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.color}`}>
              <stat.icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Heatmap Section */}
      <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[#fafafa] font-display">Study Consistency Streak</h3>
          <p className="text-xs text-[#71717a] font-mono">Learning streaks modeled as daily contribution charts</p>
        </div>

        <div className="flex flex-col items-start gap-4">
          <div className="flex gap-2">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1.5">
                {week.map((day, dIdx) => (
                  <div
                    key={dIdx}
                    className={`w-6 h-6 rounded-md cursor-pointer transition-colors hover:scale-105 ${day.intensity}`}
                    title={`${day.date}: ${day.mins} minutes studied`}
                  />
                ))}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 text-[10px] text-[#71717a] font-bold font-mono">
            <span>Less study</span>
            <div className="w-3 h-3 rounded bg-[#27272a]" />
            <div className="w-3 h-3 rounded bg-indigo-500/10 border border-indigo-500/15" />
            <div className="w-3 h-3 rounded bg-indigo-500/35 border border-indigo-500/25" />
            <div className="w-3 h-3 rounded bg-indigo-600/70 border border-indigo-400/35" />
            <span>More study</span>
          </div>
        </div>
      </div>

      {/* Analytics Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Study time Bar Chart */}
        <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl space-y-4">
          <div>
            <h3 className="text-xs font-bold text-[#fafafa] font-display">Daily Study Volume</h3>
            <span className="text-[10px] text-[#71717a] font-mono">Study minutes spent reading generated review guides</span>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 0, right: 10, left: -25, bottom: 0 }}>
                <XAxis dataKey="day" stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a", fontSize: "11px", borderRadius: "12px" }} />
                <Bar dataKey="Minutes" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI inquiries Rate Chart */}
        <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl space-y-4">
          <div>
            <h3 className="text-xs font-bold text-[#fafafa] font-display">AI Inquiries Rate</h3>
            <span className="text-[10px] text-[#71717a] font-mono">Questions submitted to Standalone or Classroom AI Tutors</span>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={aiData} margin={{ top: 0, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorInquiries" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a", fontSize: "11px", borderRadius: "12px" }} />
                <Area type="monotone" dataKey="Inquiries" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorInquiries)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Activity Logs Row */}
      <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[#fafafa] font-display">System Activity Audit Log</h3>
          <p className="text-xs text-[#71717a] font-mono">Chronological list of all study room operations</p>
        </div>

        <div className="space-y-3">
          {recent.map((ra) => (
            <div key={ra.id} className="p-3 bg-[#27272a]/20 border border-[#27272a] rounded-xl flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
                <div className={`w-2.5 h-2.5 rounded-full ${
                  ra.type === "upload" ? "bg-indigo-500" :
                  ra.type === "quiz" ? "bg-emerald-500" :
                  ra.type === "chat" ? "bg-blue-500" :
                  "bg-indigo-400"
                }`} />
                <div>
                  <h4 className="font-bold text-[#fafafa] font-display">{ra.title}</h4>
                  <p className="text-[11px] text-[#71717a] mt-0.5 font-mono">{ra.detail}</p>
                </div>
              </div>
              <span className="text-[10px] text-[#71717a] font-mono shrink-0">
                {new Date(ra.timestamp).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

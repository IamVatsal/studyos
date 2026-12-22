/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { BookOpen, Calendar, Clock, Award, Sparkles, ChevronRight, CheckCircle } from "lucide-react";
import { StudyGuide } from "../types";
import { apiClient } from "../lib/apiClient";

interface StudyGuidesViewProps {
  onOpenGuide: (lectureId: string, tab: string) => void;
}

export default function StudyGuidesView({ onOpenGuide }: StudyGuidesViewProps) {
  const [guides, setGuides] = useState<StudyGuide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadGuides() {
      setLoading(true);
      setError("");
      try {
        const res = await apiClient.studyGuides.list();
        setGuides(res);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to load study guides.");
      } finally {
        setLoading(false);
      }
    }
    loadGuides();
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
        <Sparkles className="w-8 h-8 text-purple-500 animate-pulse" />
        <p className="text-xs text-gray-500 font-semibold">Compiling your comprehensive study library...</p>
      </div>
    );
  }

  const avgProgress =
    guides.length > 0
      ? Math.round(guides.reduce((sum, g) => sum + (g.progress || 0), 0) / guides.length)
      : 0;
  const totalGlossary = guides.reduce(
    (total, g) => total + g.chapters.reduce((s, ch) => s + (ch.definitions?.length || 0), 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#fafafa] tracking-tight font-display">AI Study Guides</h1>
        <p className="text-sm text-[#a1a1aa]">Read structured conceptual review manuals generated automatically from your materials.</p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/30 text-xs text-red-300 text-left">
          {error}
        </div>
      )}

      {/* Guide performance widget */}
      <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
        <div>
          <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-widest block font-mono">Total Compiled Volumes</span>
          <h3 className="text-2xl font-black text-[#fafafa] mt-1 font-display">{guides.length} Guides</h3>
        </div>
        <div>
          <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-widest block font-mono">Average Completion Progress</span>
          <h3 className="text-2xl font-black text-indigo-400 mt-1 font-display">{avgProgress}% Read</h3>
        </div>
        <div>
          <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-widest block font-mono">Extracted Glossary Terms</span>
          <h3 className="text-2xl font-black text-emerald-400 mt-1 font-display">{totalGlossary} Terms</h3>
        </div>
      </div>

      {/* Grid listing */}
      {guides.length === 0 ? (
        <div className="bg-[#18181b] border border-dashed border-[#27272a] rounded-2xl p-12 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-[#71717a] mx-auto" />
          <h3 className="text-sm font-bold text-[#fafafa]">No study guides yet</h3>
          <p className="text-xs text-[#a1a1aa]">Open any ready lecture and click "Generate Study Guide" to create one.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {guides.map((guide) => {
            const glossaryCount = guide.chapters.reduce((s, ch) => s + (ch.definitions?.length || 0), 0);
            const clickable = Boolean(guide.lectureId);
            return (
              <div
                key={guide.id}
                onClick={() => guide.lectureId && onOpenGuide(guide.lectureId, "guide")}
                className={`group bg-[#18181b] border border-[#27272a] p-5 rounded-2xl text-left transition-all flex flex-col justify-between shadow-sm ${
                  clickable ? "hover:border-indigo-500/30 hover:bg-[#27272a]/30 cursor-pointer" : "opacity-75 cursor-default"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-4">
                    <span className="px-2 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/15 text-[9px] font-extrabold text-indigo-400 uppercase font-mono">
                      {guide.subjectName}
                    </span>
                    <span className="text-[10px] text-[#71717a] font-bold flex items-center gap-1.5 font-mono">
                      <Calendar className="w-3.5 h-3.5 shrink-0" /> {guide.lastUpdated}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-[#fafafa] group-hover:text-indigo-400 transition-all leading-snug font-display">
                    {guide.title}
                  </h3>

                  <div className="flex items-center gap-4 text-xs text-[#a1a1aa] font-semibold font-mono">
                    <span>{guide.chapters.length} Chapters</span>
                    <span>·</span>
                    <span>{glossaryCount} Glossary Terms</span>
                  </div>

                  <div className="pt-2">
                    <div className="flex justify-between text-[10px] font-bold text-indigo-400 mb-1 font-mono">
                      <span>Reading Progress</span>
                      <span>{guide.progress}%</span>
                    </div>
                    <div className="h-1 w-full bg-[#27272a]/60 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300"
                        style={{ width: `${guide.progress}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#27272a] mt-4 flex justify-between items-center text-xs">
                  <span className="text-[#71717a] font-semibold">
                    {clickable ? "Ready for active study session" : "Source lecture removed"}
                  </span>
                  {clickable && (
                    <span className="text-indigo-400 font-bold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform font-mono">
                      Read Guide <ChevronRight className="w-4 h-4" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

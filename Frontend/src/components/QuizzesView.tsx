/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { HelpCircle, Calendar, Sparkles, ChevronRight, Award, Trophy } from "lucide-react";
import { Quiz } from "../types";
import { apiClient } from "../lib/apiClient";

interface QuizzesViewProps {
  onOpenQuiz: (lectureId: string, tab: string) => void;
}

export default function QuizzesView({ onOpenQuiz }: QuizzesViewProps) {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadQuizzes() {
      setLoading(true);
      setError("");
      try {
        const res = await apiClient.quizzes.list();
        setQuizzes(res);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to load quizzes.");
      } finally {
        setLoading(false);
      }
    }
    loadQuizzes();
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
        <Sparkles className="w-8 h-8 text-purple-500 animate-pulse" />
        <p className="text-xs text-gray-500 font-semibold">Generating adaptive exam sheets...</p>
      </div>
    );
  }

  const attempted = quizzes.filter((q) => q.highScore !== undefined);
  const avgHighScore =
    attempted.length > 0
      ? Math.round(attempted.reduce((sum, q) => sum + (q.highScore ?? 0), 0) / attempted.length)
      : null;
  const totalQuestions = quizzes.reduce((sum, q) => sum + q.questions.length, 0);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#fafafa] tracking-tight font-display">Active Quiz Center</h1>
        <p className="text-sm text-[#a1a1aa]">Validate your learning with custom multiple-choice quizzes designed directly from class lectures.</p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/30 text-xs text-red-300 text-left">
          {error}
        </div>
      )}

      {/* Stats Box */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-left">
        <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider block font-mono">Average Best Score</span>
            <h3 className="text-xl font-black text-[#fafafa] mt-0.5 font-display">{avgHighScore !== null ? `${avgHighScore}%` : "—"}</h3>
          </div>
        </div>

        <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
            <HelpCircle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider block font-mono">Total Exam Questions</span>
            <h3 className="text-xl font-black text-[#fafafa] mt-0.5 font-display">{totalQuestions} MCQs</h3>
          </div>
        </div>

        <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider block font-mono">Quizzes Attempted</span>
            <h3 className="text-xl font-black text-emerald-400 mt-0.5 font-display">{attempted.length} / {quizzes.length}</h3>
          </div>
        </div>
      </div>

      {/* Grid listing */}
      {quizzes.length === 0 ? (
        <div className="bg-[#18181b] border border-dashed border-[#27272a] rounded-2xl p-12 text-center space-y-2">
          <HelpCircle className="w-8 h-8 text-[#71717a] mx-auto" />
          <h3 className="text-sm font-bold text-[#fafafa]">No quizzes yet</h3>
          <p className="text-xs text-[#a1a1aa]">Open any ready lecture and click "Generate Quiz" to create one.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {quizzes.map((quiz) => {
            const clickable = Boolean(quiz.lectureId);
            return (
              <div
                key={quiz.id}
                onClick={() => quiz.lectureId && onOpenQuiz(quiz.lectureId, "quiz")}
                className={`group bg-[#18181b] border border-[#27272a] p-5 rounded-2xl text-left transition-all flex flex-col justify-between shadow-sm ${
                  clickable ? "hover:border-indigo-500/30 hover:bg-[#27272a]/30 cursor-pointer" : "opacity-75 cursor-default"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <span className="px-2 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/15 text-[9px] font-extrabold text-indigo-400 uppercase font-mono">
                      {quiz.subjectName}
                    </span>
                    <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
                      {quiz.highScore !== undefined ? `High Score: ${quiz.highScore}%` : "No attempts yet"}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-[#fafafa] group-hover:text-indigo-400 transition-all leading-snug font-display">
                    {quiz.title}
                  </h3>

                  <div className="flex items-center gap-4 text-xs text-[#71717a] font-bold font-mono">
                    <span>{quiz.questions.length} MCQs</span>
                    <span>·</span>
                    <span>{Math.max(1, Math.round(quiz.timeLimit / 60))} Mins Limit</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#27272a] mt-4 flex justify-between items-center text-xs">
                  <span className="text-[#71717a] font-semibold">
                    {clickable ? "Server-graded timed MCQ attempt" : "Source lecture removed"}
                  </span>
                  {clickable && (
                    <span className="text-indigo-400 font-bold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform font-mono">
                      Take Exam <ChevronRight className="w-4 h-4" />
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

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { HelpCircle, Calendar, Sparkles, ChevronRight, Award, Trophy } from "lucide-react";
import { Quiz } from "../types";
import { mockServices } from "../lib/mockServices";

interface QuizzesViewProps {
  onOpenQuiz: (lectureId: string, tab: string) => void;
}

export default function QuizzesView({ onOpenQuiz }: QuizzesViewProps) {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadQuizzes() {
      setLoading(true);
      try {
        const res = await mockServices.getQuizzes();
        setQuizzes(res);
      } catch (err) {
        console.error(err);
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

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#fafafa] tracking-tight font-display">Active Quiz Center</h1>
        <p className="text-sm text-[#a1a1aa]">Validate your learning with custom multiple-choice quizzes designed directly from class lectures.</p>
      </div>

      {/* Stats Box */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-left">
        <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider block font-mono">Average Accuracy</span>
            <h3 className="text-xl font-black text-[#fafafa] mt-0.5 font-display">90% Score</h3>
          </div>
        </div>

        <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
            <HelpCircle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider block font-mono">Total Exam Questions</span>
            <h3 className="text-xl font-black text-[#fafafa] mt-0.5 font-display">12 Solved</h3>
          </div>
        </div>

        <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider block font-mono">Spaced Repetition</span>
            <h3 className="text-xl font-black text-emerald-400 mt-0.5 font-display">Active</h3>
          </div>
        </div>
      </div>

      {/* Grid listing */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {quizzes.map((quiz) => (
          <div
            key={quiz.id}
            onClick={() => quiz.lectureId && onOpenQuiz(quiz.lectureId, "quiz")}
            className="group bg-[#18181b] border border-[#27272a] hover:border-indigo-500/30 hover:bg-[#27272a]/30 p-5 rounded-2xl text-left transition-all flex flex-col justify-between shadow-sm cursor-pointer"
          >
            <div className="space-y-3">
              <div className="flex justify-between items-start">
                <span className="px-2 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/15 text-[9px] font-extrabold text-indigo-400 uppercase font-mono">
                  {quiz.subjectName}
                </span>
                <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
                  {quiz.highScore ? `HighScore: ${quiz.highScore}%` : "No attempts yet"}
                </span>
              </div>

              <h3 className="text-sm font-bold text-[#fafafa] group-hover:text-indigo-400 transition-all leading-snug font-display">
                {quiz.title}
              </h3>

              <div className="flex items-center gap-4 text-xs text-[#71717a] font-bold font-mono">
                <span>{quiz.questions.length} MCQs</span>
                <span>·</span>
                <span>{Math.round(quiz.timeLimit / 60)} Mins Limit</span>
              </div>
            </div>

            <div className="pt-4 border-t border-[#27272a] mt-4 flex justify-between items-center text-xs">
              <span className="text-[#71717a] font-semibold">Supports mock spaced revision logs</span>
              <span className="text-indigo-400 font-bold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform font-mono">
                Take Exam <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

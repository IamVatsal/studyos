/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Sparkles,
  BookOpen,
  FileText,
  HelpCircle,
  Map,
  MessageSquare,
  Clock,
  User,
  CheckCircle,
  XCircle,
  ChevronRight,
  Send,
  Loader2,
  Trash2,
  Edit3,
  Video
} from "lucide-react";
import { Lecture, Quiz, StudyGuide, ConceptMap, ChatMessage } from "../types";
import Markdown from 'react-markdown'
import { apiClient } from "../lib/apiClient";
import {
  clientPointToConceptCanvas,
  formatQuizTimeLimit,
} from "../lib/uiLogic";

export type LectureDetailTab = "overview" | "transcript" | "guide" | "quiz" | "map" | "chat";

interface LectureDetailsViewProps {
  lectureId: string;
  initialTab?: LectureDetailTab;
  onBack: () => void;
  onNavigateTab: (tab: string) => void;
}

const DEFAULT_WELCOME_MSG: ChatMessage = {
  id: "lc-1",
  sender: "ai",
  text: "Hello! I'm your AI tutor. Ask me anything about this lecture, its definitions, or exam topics!",
  timestamp: "Just now",
};

export default function LectureDetailsView({
  lectureId,
  initialTab = "overview",
  onBack,
  onNavigateTab
}: LectureDetailsViewProps) {
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<LectureDetailTab>(initialTab);

  // Sub-services states
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [guide, setGuide] = useState<StudyGuide | null>(null);
  const [conceptMap, setConceptMap] = useState<ConceptMap | null>(null);
  const [generatingAsset, setGeneratingAsset] = useState<"guide" | "quiz" | "map" | null>(null);
  const [assetError, setAssetError] = useState<string | null>(null);

  // Active timed Quiz Engine states
  const [activeQuizStarted, setActiveQuizStarted] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswerIndex, setSelectedAnswerIndex] = useState<number | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [userAnswers, setUserAnswers] = useState<number[]>([]);
  const [quizTimer, setQuizTimer] = useState(300); // 5 mins
  const [isQuizFinished, setIsQuizFinished] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const quizSubmittedRef = useRef(false);
  const quizStartTimeRef = useRef<number | null>(null);

  // Concept Map Drag & Drop state (SVG Based)
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isEditingNode, setIsEditingNode] = useState(false);
  const [editNodeLabel, setEditNodeLabel] = useState("");
  const [editNodeDesc, setEditNodeDesc] = useState("");
  const canvasRef = useRef<SVGSVGElement | null>(null);

  // Lecture AI Chat specific states
  const [lectureThreadId, setLectureThreadId] = useState<string | null>(null);
  const [lectureChat, setLectureChat] = useState<ChatMessage[]>([DEFAULT_WELCOME_MSG]);
  const [chatInput, setChatInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Sync tab if caller changes initialTab or switches lecture
  useEffect(() => {
    setActiveTab(initialTab);
  }, [lectureId, initialTab]);

  // Load lecture assets and reset per-lecture state on lectureId switch
  useEffect(() => {
    let cancelled = false;

    async function loadAllAssets() {
      setLoading(true);
      setLoadError(null);
      setAssetError(null);
      setLecture(null);
      setQuiz(null);
      setGuide(null);
      setConceptMap(null);
      setActiveQuizStarted(false);
      setIsQuizFinished(false);
      setQuizScore(0);
      setUserAnswers([]);
      setSelectedNodeId(null);
      setIsEditingNode(false);
      setLectureThreadId(null);
      setLectureChat([DEFAULT_WELCOME_MSG]);
      quizSubmittedRef.current = false;

      try {
        const lecData = await apiClient.lectures.get(lectureId);
        if (cancelled) return;
        if (lecData) {
          setLecture(lecData);

          // Concurrent fetch of associated AI items and existing lecture chat thread
          const [quizzes, guides, maps, threads] = await Promise.all([
            apiClient.quizzes.list(),
            apiClient.studyGuides.list(),
            apiClient.conceptMaps.list(),
            apiClient.chat.listThreads(lectureId).catch(() => []),
          ]);

          if (cancelled) return;
          const byLectureThenId = <T extends { id: string; lectureId?: string }>(
            items: T[],
            id?: string
          ): T | undefined =>
            (id ? items.find((item) => item.id === id) : undefined) ??
            items.find((item) => item.lectureId === lectureId);

          setQuiz(byLectureThenId(quizzes, lecData.quizId) ?? null);
          setGuide(byLectureThenId(guides, lecData.studyGuideId) ?? null);
          setConceptMap(byLectureThenId(maps, lecData.conceptMapId) ?? null);

          if (threads.length > 0) {
            const existingThreadId = threads[0].id;
            setLectureThreadId(existingThreadId);
            const history = await apiClient.chat.getMessages(existingThreadId).catch(() => []);
            if (!cancelled && history.length > 0) {
              setLectureChat(history);
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Error loading lecture detail assets", err);
          setLoadError(err instanceof Error ? err.message : "Failed to load lecture details.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadAllAssets();
    return () => {
      cancelled = true;
    };
  }, [lectureId]);

  // Poll lecture status while a background ingestion is still running
  useEffect(() => {
    if (!lecture || lecture.status !== "Processing") return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const status = await apiClient.lectures.status(lectureId);
        if (cancelled) return;
        if (status.status !== "Processing") {
          const fullLecture = await apiClient.lectures.get(lectureId);
          if (cancelled) return;
          setLecture(fullLecture);
        } else {
          setLecture((prev) =>
            prev ? { ...prev, status: "Processing", progress: status.progress } : prev
          );
        }
      } catch (err) {
        console.error("Failed to poll lecture status:", err);
      }
    }, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [lecture?.id, lecture?.status, lectureId]);

  const handleGenerateAsset = async (asset: "guide" | "quiz" | "map") => {
    if (generatingAsset) return;
    setGeneratingAsset(asset);
    setAssetError(null);
    try {
      if (asset === "guide") {
        const generated = await apiClient.studyGuides.generate(lectureId);
        setGuide(generated);
      } else if (asset === "quiz") {
        const generated = await apiClient.quizzes.generate(lectureId, 5);
        setQuiz(generated);
        setActiveQuizStarted(false);
        setIsQuizFinished(false);
        setQuizScore(0);
      } else {
        const generated = await apiClient.conceptMaps.generate(lectureId);
        setConceptMap(generated);
        setSelectedNodeId(null);
        setIsEditingNode(false);
      }
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : "AI generation failed. Please try again.");
    } finally {
      setGeneratingAsset(null);
    }
  };

  // Quiz Timer countdown (no state setter inside updater)
  useEffect(() => {
    if (!activeQuizStarted || isQuizFinished) return;
    if (quizTimer <= 0) {
      setIsQuizFinished(true);
      return;
    }
    const timer = window.setInterval(() => {
      setQuizTimer((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuizStarted, isQuizFinished, quizTimer]);

  // Persist the score once when the quiz ends (including timer expiry).
  useEffect(() => {
    if (!isQuizFinished || !quiz || quizSubmittedRef.current) return;
    quizSubmittedRef.current = true;
    calculateQuizScore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isQuizFinished, quiz?.id]);

  // Chat scroll anchor
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lectureChat, isTyping]);

  const handleStartQuiz = () => {
    if (!quiz) return;
    quizSubmittedRef.current = false;
    quizStartTimeRef.current = Date.now();
    setActiveQuizStarted(true);
    setCurrentQuestionIndex(0);
    setSelectedAnswerIndex(null);
    setIsAnswerSubmitted(false);
    setUserAnswers([]);
    setQuizTimer(quiz.timeLimit);
    setIsQuizFinished(false);
    setQuizScore(0);
  };

  const handleSelectAnswer = (idx: number) => {
    if (isAnswerSubmitted) return;
    setSelectedAnswerIndex(idx);
  };

  const handleSubmitAnswer = () => {
    if (selectedAnswerIndex === null || !quiz) return;
    setIsAnswerSubmitted(true);
    const updatedAnswers = [...userAnswers, selectedAnswerIndex];
    setUserAnswers(updatedAnswers);
  };

  const handleNextQuestion = () => {
    if (!quiz) return;
    if (currentQuestionIndex + 1 < quiz.questions.length) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setSelectedAnswerIndex(null);
      setIsAnswerSubmitted(false);
    } else {
      // Calculate final score via the finish effect
      setIsQuizFinished(true);
    }
  };

  const calculateQuizScore = (answers = userAnswers) => {
    if (!quiz || quiz.questions.length === 0) return;
    const paddedAnswers = quiz.questions.map((_, idx) => answers[idx] ?? -1);
    let correct = 0;
    quiz.questions.forEach((q, idx) => {
      if (paddedAnswers[idx] === q.correctAnswerIndex) {
        correct += 1;
      }
    });
    const percentage = Math.round((correct / quiz.questions.length) * 100);
    setQuizScore(percentage);

    const timeTakenSeconds = quizStartTimeRef.current
      ? Math.max(0, Math.round((Date.now() - quizStartTimeRef.current) / 1000))
      : 0;

    // Save attempt to backend (server grades from answers)
    apiClient.quizzes
      .submitAttempt(quiz.id, { answers: paddedAnswers, timeTakenSeconds })
      .then((res) => {
        setQuizScore(res.score);
        setQuiz((prev) => (prev ? { ...prev, highScore: res.highScore } : prev));
      })
      .catch((err) => {
        setAssetError(err instanceof Error ? err.message : "Could not save quiz attempt.");
      });
  };

  // Lecture-scoped RAG chat wired to backend /api/chat/threads
  const handleSendLectureChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isTyping) return;

    const query = chatInput;
    setChatInput("");

    const optimisticId = `lc-user-${Date.now()}`;
    setLectureChat(prev => [...prev, {
      id: optimisticId,
      sender: "user",
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }]);

    setIsTyping(true);
    try {
      let threadId = lectureThreadId;
      if (!threadId) {
        const existing = await apiClient.chat.listThreads(lectureId);
        if (existing.length > 0) {
          threadId = existing[0].id;
        } else {
          const created = await apiClient.chat.createThread({
            lectureId,
            title: lecture?.title || "Lecture Chat",
          });
          threadId = created.id;
        }
        setLectureThreadId(threadId);
      }

      const { userMsg, aiMsg } = await apiClient.chat.sendMessage(threadId, query);
      setLectureChat(prev => [...prev.filter(m => m.id !== optimisticId), userMsg, aiMsg]);
    } catch (err) {
      console.error(err);
      setLectureChat(prev => [...prev, {
        id: `lc-err-${Date.now()}`,
        sender: "ai",
        text: "Could not reach the AI Tutor.", //  Ensure both backend/ and ai-api/ are running with a valid GEMINI_API_KEY.
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  // SVG Concept Map Node Dragging utilities
  const handleNodeMouseDown = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    setDraggedNodeId(id);
    setSelectedNodeId(id);

    // Load into edit fields
    if (conceptMap) {
      const node = conceptMap.nodes.find(n => n.id === id);
      if (node) {
        setEditNodeLabel(node.label);
        setEditNodeDesc(node.description);
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!draggedNodeId || !conceptMap || !canvasRef.current) return;

    const svgRect = canvasRef.current.getBoundingClientRect();
    const position = clientPointToConceptCanvas(
      e.clientX,
      e.clientY,
      svgRect
    );
    const x = position.x;
    const y = position.y;

    // Update node coordinate
    const updatedNodes = conceptMap.nodes.map(n =>
      n.id === draggedNodeId ? { ...n, x, y } : n
    );

    setConceptMap({ ...conceptMap, nodes: updatedNodes });
  };

  const handleCanvasMouseUp = () => {
    if (draggedNodeId && conceptMap) {
      const moved = conceptMap.nodes.find(n => n.id === draggedNodeId);
      if (moved) {
        apiClient.conceptMaps.updateNode(conceptMap.id, moved.id, { x: moved.x, y: moved.y }).catch(console.error);
      }
    }
    setDraggedNodeId(null);
  };

  const handleSaveEditedNode = () => {
    if (!selectedNodeId || !conceptMap) return;

    const updatedNodes = conceptMap.nodes.map(n =>
      n.id === selectedNodeId ? { ...n, label: editNodeLabel, description: editNodeDesc } : n
    );

    setConceptMap({ ...conceptMap, nodes: updatedNodes });
    apiClient.conceptMaps
      .updateNode(conceptMap.id, selectedNodeId, { label: editNodeLabel, description: editNodeDesc })
      .catch(console.error);
    setIsEditingNode(false);
  };

  if (loading) {
    return (
      <div className="py-24 text-center flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-8 h-8 text-purple-500 animate-spin" />
        <p className="text-sm text-gray-500 font-semibold">Synthesizing classroom materials...</p>
      </div>
    );
  }

  if (!lecture) {
    return (
      <div className="py-12 text-center text-gray-400 space-y-2">
        <p>{loadError || "Lecture not found."}</p>
        <button onClick={onBack} className="text-purple-400 font-bold underline cursor-pointer">
          Back to list
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Navigation Row */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-[#27272a]/40">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" /> Back to Library
        </button>

        <div className="flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 px-3.5 py-1.5 rounded-full text-xs font-semibold text-indigo-400">
          <Sparkles className="w-3.5 h-3.5" /> AI Synthesis Active
        </div>
      </div>

      {/* Hero Banner with subject meta */}
      <div className="bg-[#18181b] border border-[#27272a] p-6 rounded-2xl relative overflow-hidden text-left flex flex-col md:flex-row justify-between gap-6">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/5 blur-3xl pointer-events-none" />
        <div className="space-y-3">
          <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-[10px] font-extrabold text-indigo-400 uppercase tracking-wider font-mono">
            {lecture.subjectName}
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#fafafa] tracking-tight font-display">{lecture.title}</h1>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#a1a1aa] font-semibold">
            <span className="flex items-center gap-1.5"><User className="w-4 h-4 text-[#71717a]" /> {lecture.professor}</span>
            <span className="flex items-center gap-1.5"><Clock className="w-4 h-4 text-[#71717a]" /> {lecture.duration}</span>
            <span className="flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-[#71717a]" /> {lecture.transcript?.length || lecture.keyTopics?.length || 0} Study Sections</span>
          </div>
          {lecture.status === "Failed" && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-red-500/25 bg-red-950/30 px-3 py-2 text-xs font-semibold text-red-300">
              <XCircle className="w-4 h-4" />
              Processing failed. Re-upload this lecture to retry AI ingestion.
            </div>
          )}
          {lecture.status === "Processing" && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-indigo-500/25 bg-indigo-950/30 px-3 py-2 text-xs font-semibold text-indigo-300">
              <Loader2 className="w-4 h-4 animate-spin" />
              AI ingestion in progress ({lecture.progress || 0}%). The study room unlocks automatically when completed.
            </div>
          )}
        </div>

        <div className="flex items-end gap-2 text-xs font-bold text-[#71717a] font-mono shrink-0">
          <span>ID: {lecture.id}</span>
        </div>
      </div>

      {/* TAB SELECTOR RAIL */}
      <div className="flex items-center bg-[#18181b] border border-[#27272a] rounded-2xl p-1.5 overflow-x-auto scrollbar-none gap-1">
        {[
          { id: "overview", label: "Overview", icon: FileText },
          { id: "transcript", label: "Transcript", icon: Video },
          { id: "guide", label: "Study Guide", icon: BookOpen },
          { id: "quiz", label: "Interactive Quiz", icon: HelpCircle },
          { id: "map", label: "Concept Map", icon: Map },
          { id: "chat", label: "AI Tutor Chat", icon: MessageSquare }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                setIsEditingNode(false);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
                isActive
                  ? "bg-indigo-500/10 border border-indigo-500/30 text-indigo-400"
                  : "text-[#a1a1aa] hover:text-[#fafafa] border border-transparent hover:bg-[#27272a]/30"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB CONTENTS BOX */}
      <div className="bg-[#18181b] border border-[#27272a] rounded-2xl p-6 min-h-[400px]">
        {assetError && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300 text-left">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{assetError}</span>
          </div>
        )}

        {/* 1. OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="space-y-6 text-left">
            <div>
              <h2 className="text-base font-bold text-[#fafafa] border-b border-[#27272a] pb-2 flex items-center gap-2 font-display">
                <Sparkles className="w-4.5 h-4.5 text-indigo-400 animate-pulse" /> AI-Synthesized Summary
              </h2>
              <p className="text-sm text-[#a1a1aa] leading-relaxed mt-3 whitespace-pre-line">
                {lecture.summary || "No summary available."}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* Key Topics */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#fafafa] border-b border-[#27272a]/60 pb-1.5 flex items-center gap-2 font-display">
                  <CheckCircle className="w-4 h-4 text-indigo-400" /> Core Lecture Topics
                </h3>
                <ul className="space-y-2">
                  {lecture.keyTopics?.map((topic, i) => (
                    <li key={i} className="text-xs text-[#a1a1aa] flex items-start gap-2 leading-relaxed">
                      <span className="w-4 h-4 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-bold text-[9px] flex items-center justify-center shrink-0 mt-0.5 font-mono">{i+1}</span>
                      <span>{topic}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Terms Glossary */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#fafafa] border-b border-[#27272a]/60 pb-1.5 flex items-center gap-2 font-display">
                  <BookOpen className="w-4 h-4 text-indigo-400" /> Key Glossary Terminology
                </h3>
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1 scrollbar-none">
                  {lecture.definitions?.map((def, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-[#27272a]/20 border border-[#27272a]">
                      <span className="text-xs font-bold text-indigo-400">{def.term}</span>
                      <p className="text-[11px] text-[#a1a1aa] mt-0.5 leading-relaxed">{def.definition}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. TRANSCRIPT TAB */}
        {activeTab === "transcript" && (
          <div className="space-y-4 text-left">
            <div className="flex justify-between items-center pb-2 border-b border-gray-800">
              <h2 className="text-sm font-bold text-gray-200">Lecture Transcript</h2>
              <span className="text-[10px] text-gray-500 font-mono">TIMESTAMPS INDEXED BY AI</span>
            </div>

            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
              {lecture.transcript && lecture.transcript.length > 0 ? (
                lecture.transcript.map((line, i) => (
                  <div key={i} className="flex gap-4 p-3 rounded-2xl hover:bg-gray-900/30 transition-colors">
                    <div className="w-14 text-xs font-mono font-bold text-purple-400 shrink-0 select-none bg-purple-950/25 border border-purple-500/15 h-6 rounded flex items-center justify-center">
                      {line.time}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-gray-200 flex items-center gap-1.5 mb-1">
                        {line.speaker}
                      </div>
                      <p className="text-xs text-gray-400 leading-relaxed">{line.text}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-gray-500 py-12">No transcript recorded for this lecture.</div>
              )}
            </div>
          </div>
        )}

        {/* 3. STUDY GUIDE TAB */}
        {activeTab === "guide" && (
          <div className="space-y-6 text-left">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-gray-200">AI Study Guide</h2>
              <button
                type="button"
                onClick={() => handleGenerateAsset("guide")}
                disabled={generatingAsset !== null || lecture.status !== "Ready"}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-bold text-indigo-300 hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {generatingAsset === "guide" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {guide ? "Regenerate Study Guide" : "Generate Study Guide"}
              </button>
            </div>
            {lecture.status !== "Ready" && (
              <div className="text-xs text-[#a1a1aa] font-semibold">
                {lecture.status === "Failed"
                  ? "AI ingestion failed for this lecture. Generate buttons are disabled until the material is re-uploaded."
                  : "AI ingestion is still running. Generate buttons will unlock when processing completes."}
              </div>
            )}
            {!guide ? (
              <div className="text-center text-gray-500 py-12">No study guide generated for this topic yet.</div>
            ) : (
              <div className="space-y-6">
                <div className="pb-3 border-b border-gray-800 flex justify-between items-center">
                  <h2 className="text-base font-black text-purple-300">{guide.title}</h2>
                  <span className="text-xs font-mono text-gray-500">Last updated: {guide.lastUpdated}</span>
                </div>

                {guide.chapters.map((ch) => (
                  <div key={ch.id} className="space-y-4 bg-gray-950/10 p-5 rounded-2xl border border-gray-850">
                    <h3 className="text-sm font-bold text-gray-100 border-b border-gray-800 pb-1.5">{ch.title}</h3>
                    <p className="text-xs text-gray-400 leading-relaxed">{ch.content}</p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      <div className="space-y-2">
                        <span className="text-[10px] uppercase font-bold text-purple-300 tracking-wider">Chapter Key Points</span>
                        <ul className="space-y-1.5 list-disc list-inside text-xs text-gray-400">
                          {ch.keyPoints.map((kp, idx) => <li key={idx}>{kp}</li>)}
                        </ul>
                      </div>

                      <div className="space-y-2">
                        <span className="text-[10px] uppercase font-bold text-purple-300 tracking-wider">Illustrative Examples</span>
                        <div className="space-y-2">
                          {ch.examples.length > 0 ? ch.examples.map((ex, idx) => (
                            <div key={idx} className="p-3 bg-gray-900/60 border border-gray-850 rounded-xl text-xs text-gray-400 italic">
                              {ex}
                            </div>
                          )) : (
                            <div className="p-3 bg-gray-900/60 border border-gray-850 rounded-xl text-xs text-gray-500 italic">No examples provided.</div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-gray-900">
                      <div className="space-y-2">
                        <span className="text-[10px] uppercase font-bold text-red-400 tracking-wider">Common Student Mistakes</span>
                        <div className="space-y-2">
                          {ch.commonMistakes.length > 0 ? ch.commonMistakes.map((mistake, idx) => (
                            <div key={idx} className="p-3 bg-red-950/10 border border-red-500/10 rounded-xl text-xs text-red-300 leading-relaxed">
                              {mistake}
                            </div>
                          )) : (
                            <div className="p-3 bg-red-950/10 border border-red-500/10 rounded-xl text-xs text-gray-500">None listed.</div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">Mock Viva/Oral Exam Questions</span>
                        <div className="space-y-2">
                          {ch.vivaQuestions.length > 0 ? ch.vivaQuestions.map((viva, idx) => (
                            <div key={idx} className="p-3 bg-emerald-950/10 border border-emerald-500/10 rounded-xl space-y-1">
                              <div className="text-xs font-bold text-emerald-300">Q: {viva.question}</div>
                              <div className="text-[11px] text-gray-400">A: {viva.answer}</div>
                            </div>
                          )) : (
                            <div className="p-3 bg-emerald-950/10 border border-emerald-500/10 rounded-xl text-xs text-gray-500">None listed.</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. INTERACTIVE QUIZ TAB */}
        {activeTab === "quiz" && (
          <div className="text-left space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-gray-200">AI Practice Quiz</h2>
              <button
                type="button"
                onClick={() => handleGenerateAsset("quiz")}
                disabled={generatingAsset !== null || lecture.status !== "Ready"}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-bold text-indigo-300 hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {generatingAsset === "quiz" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {quiz ? "Regenerate Quiz" : "Generate Quiz"}
              </button>
            </div>
            {!quiz ? (
              <div className="text-center text-gray-500 py-12">No quiz compiled for this lecture.</div>
            ) : !activeQuizStarted ? (
              /* START SCREEN */
              <div className="max-w-md mx-auto text-center py-10 space-y-6 flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-purple-950/40 border border-purple-500/20 text-purple-400 flex items-center justify-center animate-bounce">
                  <HelpCircle className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-200">Prepare for Exam: {quiz.title}</h3>
                  <p className="text-xs text-gray-500 max-w-xs mx-auto mt-1">This quiz contains {quiz.questions.length} high-density MCQ questions generated directly from transcribed slides. There is a {formatQuizTimeLimit(quiz.timeLimit).toLowerCase()} timer.</p>
                </div>

                <div className="grid grid-cols-2 gap-4 w-full text-left bg-gray-900/40 p-4 border border-gray-850 rounded-2xl">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-500">Time Limit</span>
                    <h4 className="text-sm font-bold text-gray-200 mt-0.5">{formatQuizTimeLimit(quiz.timeLimit)}</h4>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-500">Record Score</span>
                    <h4 className="text-sm font-bold text-gray-200 mt-0.5">{quiz.highScore !== undefined ? `${quiz.highScore}% High` : "No attempts"}</h4>
                  </div>
                </div>

                <button
                  onClick={handleStartQuiz}
                  className="w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold text-sm rounded-xl transition-all shadow-md cursor-pointer"
                >
                  Start Practice Exam
                </button>
              </div>
            ) : isQuizFinished ? (
              /* SCORE CARD SCREEN */
              <div className="max-w-md mx-auto text-center py-8 space-y-6 flex flex-col items-center">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center text-white font-black text-2xl shadow-xl ${
                  quizScore >= 80 ? "bg-emerald-600 shadow-emerald-500/10" : "bg-purple-600 shadow-purple-500/10"
                }`}>
                  {quizScore}%
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-200">
                    {quizScore === 100 ? "Flawless Performance!" : quizScore >= 80 ? "Excellent Comprehension!" : "Good Try, Review Concepts!"}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1">
                    You answered {Math.round((quizScore / 100) * quiz.questions.length)} out of {quiz.questions.length} questions correctly. Your score is compiled to analytics dashboards.
                  </p>
                </div>

                {/* Attempt summary card */}
                <div className="w-full bg-gray-900/40 border border-gray-850 rounded-2xl p-4 grid grid-cols-2 gap-3 text-left">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-500 block">This Attempt</span>
                    <span className="text-sm font-bold text-purple-300 font-mono">{quizScore}%</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-500 block">Best Score</span>
                    <span className="text-sm font-bold text-emerald-400 font-mono">
                      {quiz.highScore !== undefined ? `${Math.max(quiz.highScore, quizScore)}%` : `${quizScore}%`}
                    </span>
                  </div>
                </div>

                <div className="flex gap-3 w-full">
                  <button
                    onClick={handleStartQuiz}
                    className="flex-1 py-3 bg-gray-900 border border-gray-800 hover:bg-gray-800 rounded-xl text-xs font-bold text-gray-300 cursor-pointer"
                  >
                    Retake Quiz
                  </button>
                  <button
                    onClick={() => setActiveQuizStarted(false)}
                    className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:from-blue-500 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Return to Lobby
                  </button>
                </div>
              </div>
            ) : (
              /* ACTIVE QUIZ QUESTIONS VIEW */
              <div className="space-y-6">
                <div className="flex justify-between items-center pb-3 border-b border-gray-850">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-purple-300 uppercase font-mono bg-purple-950/45 px-2.5 py-1 rounded-lg border border-purple-500/10">
                      Question {currentQuestionIndex + 1} of {quiz.questions.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-red-400 bg-red-950/20 border border-red-500/10 px-2.5 py-1 rounded-lg">
                    <Clock className="w-3.5 h-3.5 animate-pulse" />
                    <span>{Math.floor(quizTimer / 60)}:{(quizTimer % 60).toString().padStart(2, "0")}</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="h-1.5 w-full bg-gray-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-300"
                    style={{ width: `${((currentQuestionIndex + 1) / quiz.questions.length) * 100}%` }}
                  />
                </div>

                {/* Question Text */}
                <div className="p-4 bg-gray-950/15 border border-gray-850 rounded-2xl">
                  <h3 className="text-sm font-bold text-gray-100">{quiz.questions[currentQuestionIndex].question}</h3>
                </div>

                {/* MCQ Choices */}
                <div className="grid grid-cols-1 gap-3">
                  {quiz.questions[currentQuestionIndex].options.map((option, idx) => {
                    const isSelected = selectedAnswerIndex === idx;
                    const correctAnswerIdx = quiz.questions[currentQuestionIndex].correctAnswerIndex;

                    let optionStyle = "border-gray-800 bg-gray-900/40 hover:bg-gray-900/80 text-gray-300";
                    if (isSelected && !isAnswerSubmitted) {
                      optionStyle = "border-purple-500/50 bg-purple-950/25 text-purple-300 font-bold";
                    } else if (isAnswerSubmitted) {
                      if (idx === correctAnswerIdx) {
                        optionStyle = "border-emerald-500/60 bg-emerald-950/25 text-emerald-300 font-bold";
                      } else if (isSelected) {
                        optionStyle = "border-red-500/60 bg-red-950/25 text-red-300 font-bold";
                      } else {
                        optionStyle = "border-gray-850 bg-gray-950/10 text-gray-500 opacity-60";
                      }
                    }

                    return (
                      <button
                        key={idx}
                        onClick={() => handleSelectAnswer(idx)}
                        className={`w-full text-left p-3.5 rounded-2xl border text-xs transition-all flex items-center justify-between gap-3 cursor-pointer ${optionStyle}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-5 h-5 rounded-full bg-gray-950/40 text-[10px] font-bold flex items-center justify-center shrink-0 border border-gray-850">
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span>{option}</span>
                        </div>

                        {isAnswerSubmitted && idx === correctAnswerIdx && (
                          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                        {isAnswerSubmitted && isSelected && idx !== correctAnswerIdx && (
                          <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation block */}
                {isAnswerSubmitted && (
                  <div className="p-4 bg-[#11141e]/55 border border-purple-950/50 rounded-2xl space-y-1 animate-fade-in text-left">
                    <span className="text-[10px] uppercase font-bold text-purple-400">AI Explanation Box</span>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      {quiz.questions[currentQuestionIndex].explanation}
                    </p>
                  </div>
                )}

                {/* Footer nav buttons */}
                <div className="flex justify-end pt-2 border-t border-gray-800/40">
                  {!isAnswerSubmitted ? (
                    <button
                      onClick={handleSubmitAnswer}
                      disabled={selectedAnswerIndex === null}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold text-xs shadow-md disabled:opacity-40 cursor-pointer"
                    >
                      Lock Answer
                    </button>
                  ) : (
                    <button
                      onClick={handleNextQuestion}
                      className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md cursor-pointer flex items-center gap-1"
                    >
                      {currentQuestionIndex + 1 === quiz.questions.length ? "Finish Exam" : "Next Question"} <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. CONCEPT MAP TAB */}
        {activeTab === "map" && (
          <div className="space-y-6 text-left">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-gray-200">AI Concept Map</h2>
              <button
                type="button"
                onClick={() => handleGenerateAsset("map")}
                disabled={generatingAsset !== null || lecture.status !== "Ready"}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-bold text-indigo-300 hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {generatingAsset === "map" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {conceptMap ? "Regenerate Concept Map" : "Generate Concept Map"}
              </button>
            </div>
            {!conceptMap ? (
              <div className="text-center text-gray-500 py-12">No concept map cataloged.</div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* SVG Interactive Area */}
                <div className="lg:col-span-8 flex flex-col gap-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-gray-300">Interactive SVG Node Canvas</span>
                    <span className="text-[10px] text-gray-500">DRAG NODES TO ORGANIZE ARCHITECTURES</span>
                  </div>

                  <div className="border border-gray-800 rounded-3xl bg-[#07090e] p-2 relative overflow-hidden select-none">
                    <svg
                      ref={canvasRef}
                      width="100%"
                      height="460"
                      viewBox="0 0 540 460"
                      onMouseMove={handleCanvasMouseMove}
                      onMouseUp={handleCanvasMouseUp}
                      onMouseLeave={handleCanvasMouseUp}
                      className="cursor-crosshair"
                    >
                      {/* Draw connect lines */}
                      {conceptMap.edges.map((edge) => {
                        const srcNode = conceptMap.nodes.find(n => n.id === edge.source);
                        const tgtNode = conceptMap.nodes.find(n => n.id === edge.target);
                        if (!srcNode || !tgtNode) return null;

                        return (
                          <g key={edge.id}>
                            <line
                              x1={srcNode.x}
                              y1={srcNode.y}
                              x2={tgtNode.x}
                              y2={tgtNode.y}
                              stroke={selectedNodeId === edge.source || selectedNodeId === edge.target ? "#a855f7" : "#1e293b"}
                              strokeWidth={selectedNodeId === edge.source || selectedNodeId === edge.target ? 2.5 : 1.5}
                              strokeDasharray={edge.label ? "4" : "0"}
                            />
                            {edge.label && (
                              <text
                                x={(srcNode.x + tgtNode.x) / 2}
                                y={(srcNode.y + tgtNode.y) / 2 - 4}
                                fill="#64748b"
                                fontSize="9"
                                textAnchor="middle"
                                className="font-mono bg-black"
                              >
                                {edge.label}
                              </text>
                            )}
                          </g>
                        );
                      })}

                      {/* Draw node dots */}
                      {conceptMap.nodes.map((node) => {
                        const isSelected = selectedNodeId === node.id;
                        let dotColor = "fill-purple-600 stroke-purple-400";
                        if (node.type === "root") dotColor = "fill-indigo-600 stroke-indigo-400";
                        if (node.type === "category") dotColor = "fill-blue-600 stroke-blue-400";
                        if (node.type === "detail") dotColor = "fill-emerald-600 stroke-emerald-400";

                        return (
                          <g
                            key={node.id}
                            transform={`translate(${node.x}, ${node.y})`}
                            onMouseDown={(e) => handleNodeMouseDown(node.id, e)}
                            className="cursor-pointer group"
                          >
                            <circle
                              r={isSelected ? "18" : "14"}
                              className={`${dotColor} stroke-2 transition-all group-hover:scale-110 shadow-lg`}
                            />
                            <text
                              y="-22"
                              fill="#f3f4f6"
                              fontSize="10"
                              fontWeight="bold"
                              textAnchor="middle"
                              className="font-sans pointer-events-none drop-shadow"
                            >
                              {node.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>

                    <div className="absolute bottom-4 left-4 flex gap-3 text-[9px] text-gray-500 font-bold bg-gray-950/80 px-3 py-1.5 border border-gray-850 rounded-xl">
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-indigo-500" /> Root</span>
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-500" /> Category</span>
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-purple-500" /> Concept</span>
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500" /> Detail</span>
                    </div>
                  </div>
                </div>

                {/* Inspect Sidebar */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="p-4 bg-[#11141e]/40 border border-gray-850 rounded-2xl flex flex-col justify-between h-full min-h-[300px]">
                    {selectedNodeId ? (
                      (() => {
                        const node = conceptMap.nodes.find(n => n.id === selectedNodeId);
                        if (!node) return null;

                        return (
                          <div className="space-y-4">
                            <div className="flex justify-between items-center border-b border-gray-800 pb-2">
                              <span className="text-[9px] uppercase font-bold text-purple-400 font-mono tracking-widest">{node.type} node inspect</span>
                              <button
                                onClick={() => {
                                  setIsEditingNode(true);
                                }}
                                className="text-gray-500 hover:text-white"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            </div>

                            {isEditingNode ? (
                              <div className="space-y-3">
                                <div>
                                  <label className="text-[10px] uppercase font-bold text-gray-500 block mb-1">Edit Title</label>
                                  <input
                                    type="text"
                                    value={editNodeLabel}
                                    onChange={(e) => setEditNodeLabel(e.target.value)}
                                    className="w-full pl-3 pr-3 py-1.5 bg-gray-900 border border-gray-800 rounded-lg text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] uppercase font-bold text-gray-500 block mb-1">Edit Description</label>
                                  <textarea
                                    value={editNodeDesc}
                                    onChange={(e) => setEditNodeDesc(e.target.value)}
                                    rows={3}
                                    className="w-full p-2.5 bg-gray-900 border border-gray-800 rounded-lg text-xs resize-none"
                                  />
                                </div>
                                <div className="flex gap-2 justify-end">
                                  <button
                                    onClick={() => setIsEditingNode(false)}
                                    className="px-2 py-1 bg-gray-850 text-[10px] text-gray-400 font-bold rounded-lg"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={handleSaveEditedNode}
                                    className="px-3 py-1 bg-purple-600 text-[10px] text-white font-bold rounded-lg"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-3 text-left">
                                <h4 className="text-sm font-bold text-gray-100">{node.label}</h4>
                                <p className="text-xs text-gray-400 leading-relaxed bg-[#07090e]/40 p-3 rounded-xl border border-gray-850/60">{node.description}</p>
                              </div>
                            )}

                            {/* Node connections info */}
                            <div className="pt-2 border-t border-gray-800/40 text-[11px] text-gray-500 space-y-1 text-left">
                              <span className="font-bold uppercase tracking-wider block text-[10px] text-gray-600 mb-1">System Links</span>
                              {conceptMap.edges
                                .filter(e => e.source === selectedNodeId || e.target === selectedNodeId)
                                .map((edge, i) => {
                                  const linkedNode = conceptMap.nodes.find(n => n.id === (edge.source === selectedNodeId ? edge.target : edge.source));
                                  return (
                                    <div key={i} className="flex justify-between items-center py-1">
                                      <span className="text-purple-400">↔ {linkedNode?.label}</span>
                                      <span className="text-[9px] uppercase tracking-wide bg-gray-900 px-1.5 rounded font-mono">{edge.label || "Connected"}</span>
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <div className="my-auto text-center text-gray-500 py-12 flex flex-col items-center gap-2">
                        <Map className="w-8 h-8 text-gray-700 animate-pulse" />
                        <span className="text-xs">No Node Selected</span>
                        <p className="text-[10px] max-w-[180px] mx-auto mt-1 leading-relaxed">Click any node on the coordinate canvas to inspect definitions and change structural links.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 6. AI TUTOR CHAT TAB */}
        {activeTab === "chat" && (
          <div className="space-y-4 text-left">
            <div className="flex justify-between items-center pb-2 border-b border-gray-800">
              <div>
                <h2 className="text-sm font-bold text-gray-200">StudyOS AI Classroom Assistant</h2>
                <p className="text-[10px] text-gray-500 mt-0.5">Targeted explaining and exam review for: {lecture.title}</p>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/40 border border-emerald-500/20 text-emerald-400 font-extrabold uppercase animate-pulse">
                Online
              </span>
            </div>

            {/* Simulated Chat Bubble Area */}
            <div className="h-[300px] overflow-y-auto space-y-3.5 pr-2 scrollbar-thin">
              {lectureChat.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 max-w-4/5 ${msg.sender === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
                >
                  <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center font-bold text-xs ${
                    msg.sender === "user"
                      ? "bg-purple-600 text-white"
                      : "bg-gray-900 border border-gray-850 text-purple-400"
                  }`}>
                    {msg.sender === "user" ? "U" : "AI"}
                  </div>
                  <div className={`p-3.5 rounded-2xl text-xs space-y-2 leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-purple-950/20 border border-purple-500/30 text-purple-200 rounded-tr-none text-left"
                      : "bg-[#111422]/65 border border-purple-950/50 text-gray-300 rounded-tl-none text-left"
                  }`}>
                    <p className=" "><Markdown>{msg.text}</Markdown></p>
                    {msg.sender === "ai" && msg.citations && msg.citations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {msg.citations.map((citation, idx) => (
                          <span
                            key={idx}
                            className="rounded-md border border-purple-500/20 bg-purple-950/30 px-1.5 py-0.5 text-[9px] font-mono text-purple-300"
                          >
                            [{idx + 1}] {citation}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="text-[8px] text-gray-500 text-right mt-1.5 font-mono">{msg.timestamp}</div>
                  </div>
                </div>
              ))}

              {/* Typing indicator */}
              {isTyping && (
                <div className="flex gap-3 mr-auto items-center">
                  <div className="w-8 h-8 rounded-lg bg-gray-900 border border-gray-850 text-purple-400 flex items-center justify-center font-bold text-xs">
                    AI
                  </div>
                  <div className="p-3 bg-gray-900/60 rounded-xl text-xs text-gray-500 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 text-purple-400 animate-spin" />
                    <span>AI is reading slides...</span>
                  </div>
                </div>
              )}

              <div ref={chatBottomRef} />
            </div>

            {/* Chat Input form */}
            <form onSubmit={handleSendLectureChat} className="flex gap-2 pt-3 border-t border-gray-800/40">
              <input
                type="text"
                placeholder="Ask about threading rules, SQL performance, or gradients..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                className="flex-1 px-3.5 py-2.5 bg-gray-900 border border-gray-850 focus:border-purple-500 rounded-xl text-xs focus:outline-none placeholder:text-gray-600 transition-all"
              />
              <button
                type="submit"
                className="p-2.5 bg-gradient-to-tr from-blue-600 to-purple-600 text-white hover:from-blue-500 rounded-xl cursor-pointer"
              >
                <Send className="w-4.5 h-4.5" />
              </button>
            </form>

            {/* Suggested prompts row */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none text-[10px] text-gray-400 font-bold">
              <span className="shrink-0 mt-1">Try asking:</span>
              {[
                "What is the Banker's Algorithm limitation?",
                "Explain Coffman conditions simple",
                "How do B-Tree indexes speed queries?",
                "Explain learning rate gradients"
              ].map((sug, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setChatInput(sug)}
                  className="px-2 py-1 bg-gray-900 hover:bg-gray-800 border border-gray-850 rounded-lg shrink-0 text-[10px] text-purple-300 font-medium cursor-pointer"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

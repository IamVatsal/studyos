/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import {
  Video,
  Search,
  Filter,
  Grid,
  List,
  Plus,
  Sparkles,
  Upload,
  Calendar,
  Clock,
  User,
  ChevronRight,
  FolderPlus,
  ArrowRight,
  AlertCircle,
  Trash2
} from "lucide-react";
import { Lecture, Subject } from "../types";

const ACCEPTED_EXTS = [".mp3", ".mp4", ".wav", ".m4a", ".pdf", ".txt", ".md"];

interface LecturesViewProps {
  lectures: Lecture[];
  subjects: Subject[];
  onUploadLecture: (title: string, subjectId: string, duration: string, professor: string, file?: File | null) => Promise<any>;
  onDeleteLecture?: (id: string) => Promise<void>;
  onCreateSubject?: (name: string) => Promise<void>;
  onSelectLecture: (id: string) => void;
}

export default function LecturesView({
  lectures,
  subjects,
  onUploadLecture,
  onDeleteLecture,
  onCreateSubject,
  onSelectLecture
}: LecturesViewProps) {
  const [search, setSearch] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [showNewSubject, setShowNewSubject] = useState(false);
  const [actionError, setActionError] = useState("");

  // Upload state
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadSubject, setUploadSubject] = useState(subjects[0]?.id || "");
  const [uploadProfessor, setUploadProfessor] = useState("");
  const [uploadDuration, setUploadDuration] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingProgress, setUploadingProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync default subject once subjects load from backend
  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s) => s.id === uploadSubject)) {
      setUploadSubject(subjects[0].id);
    }
  }, [subjects, uploadSubject]);

  const handleStartUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError("");

    if (!uploadTitle.trim()) {
      setUploadError("Please enter a lecture title.");
      return;
    }

    const targetSubjectId = uploadSubject || subjects[0]?.id;
    if (!targetSubjectId) {
      setUploadError("No subject available. Run prisma:seed or create a subject first.");
      return;
    }

    setUploadingProgress(25);
    try {
      const generatedDuration = uploadDuration || "40:00";
      const generatedProfessor = uploadProfessor.trim() || "Guest Lecturer";

      await onUploadLecture(
        uploadTitle.trim(),
        targetSubjectId,
        generatedDuration,
        generatedProfessor,
        selectedFile
      );

      setUploadingProgress(100);
      setUploadTitle("");
      setUploadProfessor("");
      setUploadDuration("");
      setSelectedFile(null);
      setUploadingProgress(null);
      setShowUploadModal(false);
    } catch (err: any) {
      setUploadError(err instanceof Error ? err.message : "Error saving file. Please try again.");
      setUploadingProgress(null);
    }
  };

  // Pre-configured templates mapped to real loaded subject UUIDs
  const uploadTemplates = [
    { title: "Virtual Memory & Paging Mechanics", prof: "Dr. Aris Thorne", dur: "50:15", subIdx: 0 },
    { title: "Relational Database Indexing with B-Trees", prof: "Prof. Sarah Jenkins", dur: "45:30", subIdx: 1 },
    { title: "Deep Learning Backpropagation & Math", prof: "Dr. Alan Turing", dur: "55:00", subIdx: 2 }
  ];

  const applyTemplate = (tpl: { title: string; prof: string; dur: string; subIdx: number }) => {
    setUploadTitle(tpl.title);
    setUploadProfessor(tpl.prof);
    setUploadDuration(tpl.dur);
    const matchedSubject = subjects[tpl.subIdx] || subjects[0];
    if (matchedSubject) setUploadSubject(matchedSubject.id);
  };

  // Filter lectures
  const filteredLectures = lectures.filter((l) => {
    const matchesSearch = l.title.toLowerCase().includes(search.toLowerCase()) ||
                          l.professor.toLowerCase().includes(search.toLowerCase());
    const matchesSubject = selectedSubject === "all" || l.subjectId === selectedSubject;
    const matchesStatus = selectedStatus === "all" ||
                          (selectedStatus === "ready" && l.status === "Ready") ||
                          (selectedStatus === "processing" && l.status === "Processing") ||
                          (selectedStatus === "failed" && l.status === "Failed");

    return matchesSearch && matchesSubject && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#fafafa] tracking-tight font-display">Lecture Library</h1>
          <p className="text-sm text-[#a1a1aa]">Search and manage your raw video recordings, audio lectures, and PDFs.</p>
        </div>
        <button
          onClick={() => setShowUploadModal(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm px-4.5 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Upload Material
        </button>
      </div>

      {/* Filter and Tool Bar */}
      <div className="bg-[#18181b] border border-[#27272a] p-4 rounded-2xl space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search lectures, professors, topics..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500 rounded-xl text-sm placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
            />
          </div>

          {/* Selector options */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="appearance-none bg-[#27272a]/30 border border-[#27272a] text-xs font-semibold text-[#a1a1aa] rounded-xl px-4 py-2.5 pr-8 focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All Statuses</option>
                <option value="ready">AI Ready</option>
                <option value="processing">Processing</option>
                <option value="failed">Failed</option>
              </select>
              <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#71717a] pointer-events-none" />
            </div>

            {/* Toggle grid/list */}
            <div className="flex items-center bg-[#27272a]/20 border border-[#27272a] rounded-xl p-1 shrink-0">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-lg transition-all ${viewMode === "grid" ? "bg-[#27272a] text-indigo-400 font-bold" : "text-[#71717a] hover:text-[#a1a1aa]"}`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-lg transition-all ${viewMode === "list" ? "bg-[#27272a] text-indigo-400 font-bold" : "text-[#71717a] hover:text-[#a1a1aa]"}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Subject Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
          <span className="text-[10px] uppercase font-bold text-[#71717a] shrink-0 mr-2 font-mono">Subject:</span>
          <button
            onClick={() => setSelectedSubject("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
              selectedSubject === "all"
                ? "bg-indigo-500/10 border border-indigo-500/30 text-indigo-400"
                : "bg-[#27272a]/20 border border-[#27272a] text-[#a1a1aa] hover:text-white"
            }`}
          >
            All Subjects
          </button>
          {subjects.map((sub) => (
            <button
              key={sub.id}
              onClick={() => setSelectedSubject(sub.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                selectedSubject === sub.id
                  ? "bg-indigo-500/10 border border-indigo-500/30 text-indigo-400"
                  : "bg-[#27272a]/20 border border-[#27272a] text-[#a1a1aa] hover:text-white"
              }`}
            >
              {sub.name}
            </button>
          ))}
          {onCreateSubject && (
            showNewSubject ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const trimmed = newSubjectName.trim();
                  if (!trimmed) return;
                  setActionError("");
                  try {
                    await onCreateSubject(trimmed);
                    setNewSubjectName("");
                    setShowNewSubject(false);
                  } catch (err) {
                    setActionError(err instanceof Error ? err.message : "Could not create subject.");
                  }
                }}
                className="flex items-center gap-1.5 shrink-0"
              >
                <input
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="Subject name"
                  className="px-2.5 py-1 rounded-lg bg-[#27272a]/50 border border-[#27272a] text-xs text-white focus:outline-none focus:border-indigo-500"
                />
                <button type="submit" className="px-2.5 py-1 rounded-lg bg-indigo-600 text-xs font-bold text-white cursor-pointer">
                  Add
                </button>
                <button type="button" onClick={() => setShowNewSubject(false)} className="px-2 py-1 text-xs text-[#71717a] cursor-pointer">
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setShowNewSubject(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 border border-dashed border-[#3f3f46] text-[#a1a1aa] hover:text-white hover:border-indigo-500/50 cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> New Subject
              </button>
            )
          )}
        </div>
        {actionError && (
          <div className="p-2.5 rounded-xl bg-red-950/30 border border-red-500/30 text-xs text-red-300">
            {actionError}
          </div>
        )}
      </div>

      {/* Main Lectures Listing */}
      {filteredLectures.length === 0 ? (
        <div className="bg-[#18181b] border border-dashed border-[#27272a] rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#27272a]/40 border border-[#27272a] text-[#71717a] flex items-center justify-center">
            <Video className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#fafafa] font-display">No lectures found</h3>
            <p className="text-xs text-[#a1a1aa] max-w-sm mt-1 mx-auto">No materials match your filter query. Create a new lecture, or clear your search to browse all available items.</p>
          </div>
          <button
            onClick={() => setShowUploadModal(true)}
            className="text-xs font-bold bg-[#27272a] hover:bg-[#27272a]/80 text-[#fafafa] px-4 py-2 border border-[#27272a] rounded-xl transition-all font-mono"
          >
            Upload First Material
          </button>
        </div>
      ) : viewMode === "grid" ? (
        /* GRID LAYOUT */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredLectures.map((lec) => (
            <div
              key={lec.id}
              onClick={() => lec.status === "Ready" && onSelectLecture(lec.id)}
              className={`group bg-[#18181b] border rounded-2xl overflow-hidden flex flex-col justify-between shadow-sm transition-all ${
                lec.status === "Ready"
                  ? "border-[#27272a] hover:border-indigo-500/30 hover:bg-[#27272a]/30 cursor-pointer"
                  : lec.status === "Failed"
                    ? "border-red-500/25 bg-red-500/5 cursor-default"
                    : "border-indigo-500/25 bg-indigo-500/5 cursor-default"
              }`}
            >
              <div className="relative aspect-[16/10] bg-[#27272a]/50 border-b border-[#27272a] overflow-hidden">
                <img
                  src={lec.thumbnail || "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&auto=format&fit=crop&q=80"}
                  alt={lec.title}
                  className="w-full h-full object-cover opacity-60 group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute top-3 left-3 bg-[#18181b]/80 backdrop-blur-sm px-2.5 py-1 rounded-lg border border-[#27272a] text-[10px] font-extrabold text-indigo-400 uppercase font-mono">
                  {lec.subjectName}
                </div>
                <div className="absolute bottom-3 right-3 bg-[#18181b]/80 backdrop-blur-sm px-2 py-0.5 rounded-lg border border-[#27272a] text-[10px] font-mono font-bold text-[#a1a1aa]">
                  {lec.duration}
                </div>
              </div>

              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between text-left">
                <div>
                  <h3 className="text-sm font-bold text-[#fafafa] line-clamp-2 group-hover:text-indigo-400 transition-colors font-display">
                    {lec.title}
                  </h3>
                  <div className="flex flex-col gap-1 mt-2 text-[11px] text-[#a1a1aa] font-medium">
                    <span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-[#71717a] shrink-0" /> {lec.professor}</span>
                    <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-[#71717a] shrink-0" /> {lec.date}</span>
                  </div>
                </div>

                {lec.status === "Processing" ? (
                  <div className="pt-2 border-t border-indigo-500/10 space-y-1">
                    <div className="flex justify-between text-[9px] font-extrabold text-indigo-400">
                      <span>TRANSCRIPTION COMPILING</span>
                      <span>{lec.progress || 0}%</span>
                    </div>
                    <div className="h-1 w-full bg-[#27272a] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 transition-all duration-300"
                        style={{ width: `${lec.progress || 0}%` }}
                      />
                    </div>
                  </div>
                ) : lec.status === "Failed" ? (
                  <div className="pt-2 border-t border-red-500/10 flex justify-between items-center text-xs">
                    <span className="flex items-center gap-1 text-red-400 font-semibold">
                      <AlertCircle className="w-3.5 h-3.5" /> Processing failed
                    </span>
                    {onDeleteLecture ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteLecture(lec.id).catch((err) =>
                            setActionError(err instanceof Error ? err.message : "Could not delete lecture.")
                          );
                        }}
                        className="text-[10px] text-red-300 hover:text-red-200 flex items-center gap-1 font-mono cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    ) : (
                      <span className="text-[10px] text-red-300/80 font-mono">Re-upload to retry</span>
                    )}
                  </div>
                ) : (
                  <div className="pt-2 border-t border-[#27272a] flex justify-between items-center text-xs">
                    <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                      <Sparkles className="w-3.5 h-3.5" /> AI Ready
                    </span>
                    <div className="flex items-center gap-2">
                      {onDeleteLecture && (
                        <button
                          type="button"
                          title="Delete lecture"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteLecture(lec.id).catch((err) =>
                              setActionError(err instanceof Error ? err.message : "Could not delete lecture.")
                            );
                          }}
                          className="p-1 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span className="text-indigo-400 font-bold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform font-mono">
                        Study Room <ChevronRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* LIST LAYOUT */
        <div className="space-y-3">
          {filteredLectures.map((lec) => (
            <div
              key={lec.id}
              onClick={() => lec.status === "Ready" && onSelectLecture(lec.id)}
              className={`p-3.5 rounded-xl border text-left flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all ${
                lec.status === "Ready"
                  ? "bg-[#18181b] border-[#27272a] hover:border-indigo-500/30 hover:bg-[#27272a]/30 cursor-pointer"
                  : lec.status === "Failed"
                    ? "bg-red-500/5 border-red-500/25"
                    : "bg-indigo-500/5 border-indigo-500/25"
              }`}
            >
              <div className="flex items-center gap-3.5 flex-1 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#27272a]/40 border border-[#27272a] flex items-center justify-center shrink-0">
                  <Video className={`w-5 h-5 ${lec.status === "Ready" ? "text-indigo-400" : lec.status === "Failed" ? "text-red-400" : "text-indigo-500 animate-pulse"}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                    <h3 className="text-xs font-bold text-[#fafafa] truncate">{lec.title}</h3>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#27272a] hidden sm:block" />
                    <span className="text-[10px] text-indigo-400 font-semibold">{lec.subjectName}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] text-[#71717a] font-medium mt-0.5">
                    <span>{lec.professor}</span>
                    <span>·</span>
                    <span>{lec.date}</span>
                    <span>·</span>
                    <span>{lec.duration}</span>
                  </div>
                </div>
              </div>

              <div className="w-full sm:w-auto shrink-0 flex items-center justify-between sm:justify-end gap-3">
                {lec.status === "Processing" ? (
                  <div className="w-32 space-y-1">
                    <div className="flex justify-between text-[8px] font-bold text-indigo-400">
                      <span>Transcribing</span>
                      <span>{lec.progress || 0}%</span>
                    </div>
                    <div className="h-1 w-full bg-[#27272a] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 transition-all duration-300"
                        style={{ width: `${lec.progress || 0}%` }}
                      />
                    </div>
                  </div>
                ) : lec.status === "Failed" ? (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-red-400">
                    <AlertCircle className="w-4 h-4" />
                    <span>Processing failed</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 text-xs font-bold text-indigo-400">
                      <span>Study Room</span>
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>
                )}
                {onDeleteLecture && (
                  <button
                    type="button"
                    title="Delete lecture"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteLecture(lec.id).catch((err) =>
                        setActionError(err instanceof Error ? err.message : "Could not delete lecture.")
                      );
                    }}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* UPLOAD POPUP MODAL */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#18181b] border border-[#27272a] rounded-2xl p-6 shadow-2xl relative flex flex-col">
            <div className="flex justify-between items-center pb-4 border-b border-[#27272a]">
              <h2 className="text-base font-bold text-[#fafafa] flex items-center gap-2 font-display">
                <FolderPlus className="w-5 h-5 text-indigo-400" /> Upload Learning Material
              </h2>
              <button
                onClick={() => !uploadingProgress && setShowUploadModal(false)}
                className="p-1 text-[#71717a] hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            {uploadError && (
              <div className="mt-4 p-3 rounded-xl bg-red-950/20 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <span>{uploadError}</span>
              </div>
            )}

            {uploadingProgress !== null ? (
              /* PROGRESS VIEW */
              <div className="py-12 flex flex-col items-center justify-center gap-4 text-center">
                <div className="w-12 h-12 rounded-full bg-indigo-500/10 border border-dashed border-indigo-500 flex items-center justify-center text-indigo-400 animate-spin">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#fafafa]">Uploading Material...</h3>
                  <p className="text-xs text-[#a1a1aa] mt-1">Please wait while files transfer to secure cloud vaults.</p>
                </div>
                <div className="w-64">
                  <div className="flex justify-between text-[10px] font-mono text-indigo-400 mb-1">
                    <span>UPLOADING</span>
                    <span>{uploadingProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#27272a] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 transition-all duration-300"
                      style={{ width: `${uploadingProgress}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* INPUT FORM */
              <form onSubmit={handleStartUpload} className="space-y-4 mt-4 text-left">
                {/* Templates row */}
                <div>
                  <label className="block text-[10px] font-bold text-[#71717a] uppercase tracking-wider mb-2 font-mono">
                    Quick Sandbox Templates (Recommended)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {uploadTemplates.map((tpl, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => applyTemplate(tpl)}
                        className="p-2.5 rounded-xl bg-[#27272a]/30 hover:bg-[#27272a]/60 text-left border border-[#27272a] text-[10px] font-semibold transition-all hover:border-[#3f3f46]"
                      >
                        <div className="text-[#fafafa] line-clamp-1">{tpl.title}</div>
                        <div className="text-[#71717a] mt-0.5">{tpl.prof}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-[1px] bg-[#27272a] my-2" />

                <div>
                  <label className="block text-xs font-semibold text-[#a1a1aa] mb-1.5">Lecture or Document Title</label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g. Virtual Memory and Paging Algorithms"
                    className="w-full px-3.5 py-2.5 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500 rounded-xl text-sm placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#a1a1aa] mb-1.5">Curriculum Subject</label>
                    <select
                      value={uploadSubject}
                      onChange={(e) => setUploadSubject(e.target.value)}
                      className="w-full px-3 py-2.5 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500 rounded-xl text-xs font-medium text-[#a1a1aa]"
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#a1a1aa] mb-1.5">Professor Name</label>
                    <input
                      type="text"
                      value={uploadProfessor}
                      onChange={(e) => setUploadProfessor(e.target.value)}
                      placeholder="e.g. Dr. Thorne"
                      className="w-full px-3.5 py-2.5 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500 rounded-xl text-sm placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#a1a1aa] mb-1.5">Duration (MM:SS, optional)</label>
                  <input
                    type="text"
                    value={uploadDuration}
                    onChange={(e) => setUploadDuration(e.target.value)}
                    placeholder="e.g. 45:00"
                    className="w-full px-3.5 py-2.5 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500 rounded-xl text-sm placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
                  />
                </div>

                {/* Real File Picker & Drag-and-Drop Area */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped = e.dataTransfer.files?.[0];
                    if (dropped) {
                      const ext = dropped.name.includes(".") ? dropped.name.slice(dropped.name.lastIndexOf(".")).toLowerCase() : "";
                      if (!ACCEPTED_EXTS.includes(ext)) {
                        setUploadError(`Unsupported file type "${ext || "unknown"}". Allowed: ${ACCEPTED_EXTS.join(", ")}`);
                        return;
                      }
                      setUploadError("");
                      setSelectedFile(dropped);
                      if (!uploadTitle.trim()) {
                        setUploadTitle(dropped.name.replace(/\.[^.]+$/, ""));
                      }
                    }
                  }}
                  className="border border-dashed border-[#27272a] rounded-xl p-6 text-center bg-[#27272a]/10 hover:bg-[#27272a]/20 hover:border-indigo-500/50 transition-colors cursor-pointer"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp3,.mp4,.wav,.m4a,.pdf,.txt,.md"
                    className="hidden"
                    onChange={(e) => {
                      const picked = e.target.files?.[0] || null;
                      setSelectedFile(picked);
                      if (picked && !uploadTitle.trim()) {
                        setUploadTitle(picked.name.replace(/\.[^.]+$/, ""));
                      }
                    }}
                  />
                  <Upload className="w-6 h-6 text-indigo-400 mx-auto mb-2" />
                  {selectedFile ? (
                    <>
                      <span className="text-xs font-bold text-emerald-400 block">{selectedFile.name}</span>
                      <span className="text-[10px] text-[#a1a1aa] mt-0.5 block font-mono">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB — Click to change file
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-xs font-semibold text-[#a1a1aa] block">Click or drag & drop audio, video, PDF, or text notes</span>
                      <span className="text-[10px] text-[#71717a] mt-0.5 block font-mono">Accepts .mp3, .mp4, .wav, .m4a, .pdf, .txt, .md (optional)</span>
                    </>
                  )}
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(false)}
                    className="px-4 py-2 bg-[#27272a]/50 hover:bg-[#27272a] border border-[#27272a] rounded-xl text-xs font-bold text-[#a1a1aa] transition-colors font-mono"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-5 py-2 rounded-xl transition-all shadow-md flex items-center gap-1 font-mono cursor-pointer"
                  >
                    Process with AI <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

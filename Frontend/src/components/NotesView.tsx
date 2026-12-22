/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import { FileText, Sparkles, Loader2, CheckCircle, ListPlus, BookOpen, Trash2 } from "lucide-react";
import { apiClient, type SynthesizedNote } from "../lib/apiClient";

interface SavedNoteRow {
  id: string;
  rawContent?: string;
  compiledTitle?: string | null;
  compiledSummary?: string | null;
  title?: string;
  summary?: string;
  highlights?: string[];
  terms?: { term: string; definition: string }[];
  createdAt: string;
}

function normalizeNote(row: SavedNoteRow): SynthesizedNote {
  return {
    id: row.id,
    title: row.title ?? row.compiledTitle ?? "Synthesized Note",
    summary: row.summary ?? row.compiledSummary ?? "",
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    terms: Array.isArray(row.terms) ? row.terms : [],
    createdAt: row.createdAt,
  };
}

export default function NotesView() {
  const [roughNotes, setRoughNotes] = useState("");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [savedNotes, setSavedNotes] = useState<SynthesizedNote[]>([]);
  const [summarizedNote, setSummarizedNote] = useState<SynthesizedNote | null>(null);

  useEffect(() => {
    apiClient.notes
      .list()
      .then((rows) => {
        const normalized = (rows as unknown as SavedNoteRow[]).map(normalizeNote);
        setSavedNotes(normalized);
        if (normalized.length > 0) {
          setSummarizedNote(normalized[0]);
        }
      })
      .catch((err) => {
        console.error("Failed to load notes:", err);
        setError(err instanceof Error ? err.message : "Could not load saved notes.");
      });
  }, []);

  const handleSynthesizeNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roughNotes.trim() || processing) return;

    setProcessing(true);
    setError("");
    setSummarizedNote(null);

    try {
      const compiled = await apiClient.notes.synthesize(roughNotes);
      setSummarizedNote(compiled);
      setSavedNotes((prev) => [compiled, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to synthesize notes.");
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await apiClient.notes.delete(id);
      setSavedNotes((prev) => {
        const next = prev.filter((n) => n.id !== id);
        if (summarizedNote?.id === id) {
          setSummarizedNote(next[0] ?? null);
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete note.");
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Notes Area */}
        <div className="lg:col-span-6 bg-[#18181b] border border-[#27272a] p-5 rounded-2xl flex flex-col justify-between min-h-[450px]">
          <div className="space-y-4 flex-1 flex flex-col">
            <div className="flex justify-between items-center pb-2 border-b border-[#27272a]">
              <h2 className="text-sm font-bold text-[#fafafa] flex items-center gap-2 font-display">
                <FileText className="w-4.5 h-4.5 text-indigo-400" /> Write Rough Notes
              </h2>
              <span className="text-[10px] text-[#71717a] font-mono">WORKSPACE COGNITIVE SYNAPSE</span>
            </div>

            <span className="text-xs text-[#a1a1aa] block leading-relaxed">
              Write down rough notes, paste slides verbatim, or record scribbled annotations. Click 'Synthesize' to let StudyOS rewrite them into structured cards.
            </span>

            {error && (
              <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/30 text-red-300 text-xs">
                {error}
              </div>
            )}

            <textarea
              value={roughNotes}
              onChange={(e) => setRoughNotes(e.target.value)}
              placeholder="Type or paste your rough textbook logs or slide transcriptions..."
              className="w-full flex-1 p-4 bg-[#27272a]/30 border border-[#27272a] rounded-xl text-xs text-[#fafafa] placeholder:text-[#71717a] resize-none focus:outline-none focus:border-indigo-500 transition-colors mt-2"
            />
          </div>

          <div className="pt-4 border-t border-[#27272a]/40 mt-4 flex justify-end">
            <button
              onClick={handleSynthesizeNotes}
              disabled={processing || roughNotes.trim().length < 5}
              className="bg-gradient-to-tr from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-[#fafafa] font-bold text-xs px-5 py-3 rounded-xl transition-all shadow-md cursor-pointer flex items-center gap-1.5 disabled:opacity-40"
            >
              {processing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Synthesizing...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 animate-pulse" /> Synthesize Notes
                </>
              )}
            </button>
          </div>
        </div>

        {/* AI Output summaries */}
        <div className="lg:col-span-6 bg-[#18181b] border border-[#27272a] p-5 rounded-2xl min-h-[450px] flex flex-col justify-center">
          {processing ? (
            <div className="text-center space-y-4 flex flex-col items-center py-12">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
              <div>
                <h4 className="text-xs font-bold text-[#fafafa] font-display">AI Note Parser at work</h4>
                <p className="text-[10px] text-[#71717a] max-w-[180px] mx-auto mt-1 leading-relaxed font-mono">Parsing definitions, compiling lists, and sorting structural themes.</p>
              </div>
            </div>
          ) : summarizedNote ? (
            <div className="space-y-5 animate-fade-in flex-1">
              <div className="pb-2 border-b border-[#27272a] flex justify-between items-center">
                <span className="text-[10px] font-extrabold text-indigo-400 uppercase tracking-widest font-mono">Synthesized Study Log</span>
                <span className="text-[9px] text-emerald-400 font-bold flex items-center gap-1 font-mono">
                  <CheckCircle className="w-3.5 h-3.5" /> High Density compiled
                </span>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#fafafa] leading-snug font-display">{summarizedNote.title}</h3>
                <p className="text-xs text-[#a1a1aa] leading-relaxed bg-[#27272a]/20 p-3 rounded-xl border border-[#27272a]">{summarizedNote.summary}</p>

                <div className="space-y-2 text-xs">
                  <span className="text-[10px] uppercase font-bold text-indigo-400 flex items-center gap-1.5 font-mono">
                    <ListPlus className="w-4 h-4" /> Consolidated Highlights:
                  </span>
                  <ul className="space-y-1.5 pl-1.5 text-[11px] text-[#a1a1aa]">
                    {summarizedNote.highlights.map((h: string, i: number) => (
                      <li key={i} className="flex items-start gap-1.5 leading-relaxed">
                        <span className="text-indigo-400 mt-0.5 font-mono">•</span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {summarizedNote.terms.length > 0 && (
                  <div className="space-y-2 text-xs">
                    <span className="text-[10px] uppercase font-bold text-indigo-400 flex items-center gap-1.5 font-mono">
                      <BookOpen className="w-4 h-4" /> Core Extracted Glossary ({summarizedNote.terms.length}):
                    </span>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {summarizedNote.terms.map((t, idx) => (
                        <div key={idx} className="p-3 bg-[#27272a]/20 border border-[#27272a] rounded-xl">
                          <span className="text-xs font-bold text-indigo-400">{t.term}</span>
                          <p className="text-[11px] text-[#a1a1aa] mt-0.5 leading-relaxed">{t.definition}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-12 flex flex-col items-center gap-3">
              <Sparkles className="w-8 h-8 text-[#71717a] animate-pulse" />
              <h4 className="text-xs font-bold text-[#fafafa] font-display">Ready to synthesize notes</h4>
              <p className="text-[10px] text-[#71717a] max-w-[200px] mx-auto mt-0.5 leading-relaxed font-mono">
                Submit your rough draft notes in the left writing canvas, and our AI compiler will structure them here!
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Saved Notes History */}
      {savedNotes.length > 0 && (
        <div className="bg-[#18181b] border border-[#27272a] p-5 rounded-2xl space-y-3">
          <h3 className="text-sm font-bold text-[#fafafa] font-display">Saved Note Compilations ({savedNotes.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedNotes.map((note) => (
              <div
                key={note.id}
                onClick={() => setSummarizedNote(note)}
                className={`p-3 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-2 ${
                  summarizedNote?.id === note.id
                    ? "bg-indigo-500/10 border-indigo-500/30"
                    : "bg-[#27272a]/20 border-[#27272a] hover:border-[#3f3f46]"
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-[#fafafa] line-clamp-1">{note.title}</div>
                  <p className="text-[11px] text-[#a1a1aa] line-clamp-2 mt-1">{note.summary}</p>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#71717a] font-mono">
                  <span>{new Date(note.createdAt).toLocaleDateString()}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteNote(note.id);
                    }}
                    title="Delete note"
                    className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

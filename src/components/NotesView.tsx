/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { FileText, Sparkles, Plus, Loader2, CheckCircle, ListPlus, BookOpen } from "lucide-react";

export default function NotesView() {
  const [roughNotes, setRoughNotes] = useState(
    `- Deadlocks are super tricky. Dr. Thorne says circular wait is the worst condition to fix.
- Break circular wait by ordering locks globals. Like Thread A must lock 1 then 2.
- Mutual exclusion cannot be broken because some hardware resources just can't be shared (like writers).`
  );
  const [processing, setProcessing] = useState(false);
  const [summarizedNote, setSummarizedNote] = useState<any | null>(null);

  const handleSynthesizeNotes = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roughNotes.trim() || processing) return;

    setProcessing(true);
    setSummarizedNote(null);

    // Simulate AI compiling raw notes
    setTimeout(() => {
      setProcessing(false);
      setSummarizedNote({
        title: "AI Compiled: Process Coordination and Deadlocks",
        summary: "These notes review critical race prevention and deadlock mitigation tactics discussed in class. The primary mitigation covers breaking Coffman's Circular Wait condition.",
        highlights: [
          "Circular Wait occurs when processes hold resources in closed dependency loop cycles.",
          "Global Lock Ordering is the most practical mitigation: threads must request resources in strict ascending numerical IDs.",
          "Mutual Exclusion represents a physical or logical bottleneck that is often impossible to bypass."
        ],
        terms: [
          { term: "Global Lock Ordering", definition: "A preventative strategy forcing locks to be acquired in an immutable global sequence to prevent cyclic wait graphs." }
        ]
      });
    }, 1000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-left">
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
            disabled={processing || !roughNotes.trim()}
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
                    <BookOpen className="w-4 h-4" /> Core Extracted Glossary:
                  </span>
                  <div className="p-3 bg-[#27272a]/20 border border-[#27272a] rounded-xl">
                    <span className="text-xs font-bold text-indigo-400">{summarizedNote.terms[0].term}</span>
                    <p className="text-[11px] text-[#a1a1aa] mt-0.5 leading-relaxed">{summarizedNote.terms[0].definition}</p>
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
  );
}

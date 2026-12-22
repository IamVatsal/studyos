/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Search, Sparkles, BookOpen, Clock, Award, ChevronRight, CornerDownRight, ArrowRight } from "lucide-react";
import { SearchResult } from "../types";
import { apiClient } from "../lib/apiClient";
import { splitSearchExcerpt } from "../lib/uiLogic";

interface SemanticSearchViewProps {
  onSelectLecture: (id: string) => void;
}

export default function SemanticSearchView({ onSelectLecture }: SemanticSearchViewProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (val: string) => {
    setSearching(true);
    setError("");
    try {
      const searchRes = await apiClient.search.semantic(val);
      setResults(searchRes);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Semantic search failed.");
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    // Initial load of sample results
    handleSearch("");
  }, []);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(query);
  };

  const searchChips = [
    "Explain Deadlock",
    "SQL Joins",
    "B-Tree Indexes",
    "Neural Networks Calculus"
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#fafafa] tracking-tight font-display">AI Semantic Search</h1>
        <p className="text-sm text-[#a1a1aa]">Search conceptually across all lecture recordings, guides, and slide transcriptions.</p>
      </div>

      {/* Vector Search Console */}
      <div className="bg-[#18181b] border border-[#27272a] rounded-2xl p-6 shadow-sm">
        <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#71717a]" />
            <input
              type="text"
              placeholder="Ask a question (e.g. 'Explain Deadlock prevention conditions' or 'What is a LEFT JOIN?')"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500/80 rounded-xl text-xs placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-6 py-3 bg-gradient-to-tr from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl transition-all shadow-md shrink-0 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {searching ? "Searching Vectors..." : "Compute Query"} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Suggestion Chips */}
        <div className="flex flex-wrap gap-2 items-center text-xs text-[#71717a] mt-4 font-bold">
          <span>Frequently Searched:</span>
          {searchChips.map((chip, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setQuery(chip);
                handleSearch(chip);
              }}
              className="px-3 py-1 bg-[#27272a]/30 hover:bg-[#27272a]/80 text-indigo-400 font-bold border border-[#27272a] rounded-xl transition-colors cursor-pointer text-[10px] font-mono"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {/* SEARCH RESULTS FEED */}
      <div className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/30 text-xs text-red-300 text-left">
            {error}
          </div>
        )}
        <div className="flex justify-between items-center text-xs text-[#71717a] font-bold px-1 font-mono">
          <span>{searching ? "Searching cloud transcripts..." : `${results.length} SEMANTIC EXCERPTS FOUND`}</span>
          <span>QUERY CONVERGENCE RATINGS</span>
        </div>

        {searching ? (
          /* SEARCH SKELETONS */
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div key={n} className="p-5 bg-[#18181b] border border-[#27272a] rounded-2xl space-y-3 animate-pulse">
                <div className="flex justify-between">
                  <div className="h-4 w-40 rounded bg-[#27272a]" />
                  <div className="h-4 w-12 rounded bg-[#27272a]" />
                </div>
                <div className="h-3 w-full rounded bg-[#27272a]" />
                <div className="h-3 w-5/6 rounded bg-[#27272a]" />
              </div>
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="p-12 text-center bg-[#18181b] border border-[#27272a] rounded-2xl flex flex-col items-center justify-center gap-3">
            <Search className="w-7 h-7 text-[#71717a] animate-bounce" />
            <span className="text-sm text-[#a1a1aa] font-bold">No exact semantic matches</span>
            <p className="text-xs text-[#71717a] max-w-xs mt-0.5 leading-relaxed font-mono">
              We couldn't locate matching vectors. Ensure your query covers Operating Systems, Databases, AI, or Network guides!
            </p>
          </div>
        ) : (
          results.map((res) => (
            <div
              key={res.lectureId}
              className="group bg-[#18181b] border border-[#27272a] p-5 rounded-2xl text-left flex flex-col sm:flex-row gap-5 hover:border-indigo-500/30 transition-all shadow-sm"
            >
              {/* Left rating box */}
              <div className="flex flex-row sm:flex-col items-center justify-between sm:justify-center gap-3 bg-[#27272a]/20 p-4 border border-[#27272a] rounded-xl shrink-0">
                <div className="text-center">
                  <span className="text-[9px] uppercase font-bold text-[#71717a] block font-mono">AI Match</span>
                  <span className="text-xl font-black text-indigo-400 font-mono mt-0.5 block">{res.confidence}%</span>
                </div>
                <div className="w-[1px] h-4 sm:h-[1px] sm:w-8 bg-[#27272a]" />
                <span className="text-[10px] text-indigo-400 font-bold uppercase font-mono">{res.subjectName}</span>
              </div>

              {/* Detail section */}
              <div className="flex-1 space-y-3">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#fafafa] group-hover:text-indigo-400 transition-colors font-display">
                      {res.lectureTitle}
                    </h3>
                    <span className="text-[10px] text-[#71717a] font-bold font-mono">{res.professor} · Primary Source</span>
                  </div>
                  <button
                    onClick={() => onSelectLecture(res.lectureId)}
                    className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 group/btn cursor-pointer font-mono"
                  >
                    Study Room <ChevronRight className="w-4 h-4 group-hover/btn:translate-x-0.5 transition-transform" />
                  </button>
                </div>

                {/* Excerpt matches */}
                <div className="p-3.5 bg-[#27272a]/20 border border-[#27272a] rounded-xl space-y-1.5">
                  <span className="text-[9px] font-bold text-indigo-400 flex items-center gap-1 font-mono">
                    <CornerDownRight className="w-3.5 h-3.5" /> High-Density Excerpt Match:
                  </span>
                  <p className="text-xs text-[#a1a1aa] italic leading-relaxed">
                    {(() => {
                      const [before, match, after] = splitSearchExcerpt(res.matchSegment, res.highlightText);
                      return (
                        <>
                          {before}
                          {match && (
                            <span className="bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-1 py-0.5 rounded font-bold font-mono">
                              {match}
                            </span>
                          )}
                          {after}
                        </>
                      );
                    })()}
                  </p>
                </div>

                {/* Summary */}
                <p className="text-xs text-[#a1a1aa] leading-relaxed">
                  <span className="font-bold text-[#fafafa] font-display">Context Summary:</span> {res.summary}
                </p>

                {/* Related Concepts */}
                <div className="flex flex-wrap gap-1.5 items-center text-[10px] text-[#71717a] font-bold pt-1 font-mono">
                  <span>Related Nodes:</span>
                  {res.relatedConcepts.map((concept, idx) => (
                    <span key={idx} className="px-2 py-0.5 bg-[#27272a]/30 border border-[#27272a] rounded font-semibold text-[#a1a1aa]">
                      #{concept}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Map, Sparkles, ChevronRight, Compass } from "lucide-react";
import { ConceptMap } from "../types";
import { apiClient } from "../lib/apiClient";

interface ConceptMapsViewProps {
  onOpenMap: (lectureId: string, tab: string) => void;
}

export default function ConceptMapsView({ onOpenMap }: ConceptMapsViewProps) {
  const [maps, setMaps] = useState<ConceptMap[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadMaps() {
      setLoading(true);
      setError("");
      try {
        const res = await apiClient.conceptMaps.list();
        setMaps(res);
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : "Failed to load concept maps.");
      } finally {
        setLoading(false);
      }
    }
    loadMaps();
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
        <Compass className="w-8 h-8 text-purple-500 animate-spin" />
        <p className="text-xs text-gray-500 font-semibold">Drawing spatial relationship models...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#fafafa] tracking-tight font-display">Interactive Concept Maps</h1>
        <p className="text-sm text-[#a1a1aa]">Map spatial dependencies between operating system processes, relational nodes, and mathematical neural layers.</p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/30 text-xs text-red-300 text-left">
          {error}
        </div>
      )}

      {/* Grid listing */}
      {maps.length === 0 ? (
        <div className="bg-[#18181b] border border-dashed border-[#27272a] rounded-2xl p-12 text-center space-y-2">
          <Map className="w-8 h-8 text-[#71717a] mx-auto" />
          <h3 className="text-sm font-bold text-[#fafafa]">No concept maps yet</h3>
          <p className="text-xs text-[#a1a1aa]">Open any ready lecture and click "Generate Concept Map" to create one.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {maps.map((map) => {
            const clickable = Boolean(map.lectureId);
            return (
              <div
                key={map.id}
                onClick={() => map.lectureId && onOpenMap(map.lectureId, "map")}
                className={`group bg-[#18181b] border border-[#27272a] p-5 rounded-2xl text-left transition-all flex flex-col justify-between shadow-sm ${
                  clickable ? "hover:border-indigo-500/30 hover:bg-[#27272a]/30 cursor-pointer" : "opacity-75 cursor-default"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/15 text-[9px] font-extrabold text-indigo-400 uppercase font-mono">
                      {map.subjectName}
                    </span>
                    <span className="text-[10px] text-[#71717a] font-bold font-mono">VISUAL GRAPH MODEL</span>
                  </div>

                  <h3 className="text-sm font-bold text-[#fafafa] group-hover:text-indigo-400 transition-all leading-snug font-display">
                    {map.title}
                  </h3>

                  <div className="flex items-center gap-4 text-xs text-[#71717a] font-bold font-mono">
                    <span>{map.nodes.length} Draggable Nodes</span>
                    <span>·</span>
                    <span>{map.edges.length} Structural Links</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#27272a] mt-4 flex justify-between items-center text-xs">
                  <span className="text-[#71717a] font-semibold">
                    {clickable ? "Supports node edit coordinate tracking" : "Source lecture removed"}
                  </span>
                  {clickable && (
                    <span className="text-indigo-400 font-bold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform font-mono">
                      Open Canvas <ChevronRight className="w-4 h-4" />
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

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  MessageSquare,
  Send,
  Loader2,
  Sparkles,
  Trash2,
  Plus,
  Compass,
  Code,
  Layers,
  ChevronRight,
  Database
} from "lucide-react";
import { ChatMessage } from "../types";
import { apiClient, type ChatThread } from "../lib/apiClient";
import Markdown from "react-markdown";

export default function AIChatView() {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Load or initialize chat threads from backend
  useEffect(() => {
    async function initThreads() {
      try {
        const list = await apiClient.chat.listThreads();
        if (list.length > 0) {
          setThreads(list);
          setActiveThreadId(list[0].id);
        } else {
          const created = await apiClient.chat.createThread({ title: "General Study Chat" });
          setThreads([created]);
          setActiveThreadId(created.id);
        }
      } catch (err) {
        console.error("Failed to load chat threads:", err);
        setError(err instanceof Error ? err.message : "Could not load chat threads.");
      }
    }
    initThreads();
  }, []);

  // Load messages when active thread changes (guard against stale responses)
  useEffect(() => {
    if (!activeThreadId) return;
    let cancelled = false;
    apiClient.chat
      .getMessages(activeThreadId)
      .then((msgs) => {
        if (!cancelled) setMessages(msgs);
      })
      .catch((err) => {
        console.error("Failed to load messages:", err);
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load messages.");
      });
    return () => {
      cancelled = true;
    };
  }, [activeThreadId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isThinking) return;

    const text = input;
    setInput("");
    setError("");

    let threadId = activeThreadId;
    if (!threadId) {
      try {
        const created = await apiClient.chat.createThread({ title: text.slice(0, 48) });
        setThreads((prev) => [created, ...prev]);
        setActiveThreadId(created.id);
        threadId = created.id;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not create chat thread.");
        setInput(text);
        return;
      }
    }

    const optimisticId = `m-opt-user-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: optimisticId,
        sender: "user",
        text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);

    setIsThinking(true);

    try {
      const { userMsg, aiMsg } = await apiClient.chat.sendMessage(threadId, text);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticId),
        userMsg,
        aiMsg,
      ]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          id: `m-err-${Date.now()}`,
          sender: "ai",
          text: "Could not reach the StudyOS AI Tutor right now. Make sure both backend/ and ai-api/ are running.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleClearChatHistory = async () => {
    try {
      if (activeThreadId) {
        await apiClient.chat.deleteThread(activeThreadId);
      }
      const fresh = await apiClient.chat.createThread({ title: "New Study Chat" });
      setThreads((prev) => [fresh, ...prev.filter((t) => t.id !== activeThreadId)]);
      setActiveThreadId(fresh.id);
      setMessages([]);
    } catch (err) {
      console.error("Failed to reset thread:", err);
    }
  };

  const starterSuggestions = [
    { text: "Explain Deadlock prevention simply", icon: Compass, color: "text-indigo-400 border-indigo-500/10 bg-indigo-500/10" },
    { text: "How does a B-Tree Index speed up SQL queries?", icon: Database, color: "text-blue-400 border-blue-500/10 bg-blue-500/10" },
    { text: "What is the Backpropagation calculus formula?", icon: Code, color: "text-indigo-400 border-indigo-500/10 bg-indigo-500/10" },
    { text: "Explain Coffman hold and wait condition", icon: Layers, color: "text-emerald-400 border-emerald-500/10 bg-emerald-500/10" }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
      {/* LEFT SIDEBAR: Conversational logs */}
      <div className="lg:col-span-3 bg-[#18181b] border border-[#27272a] rounded-2xl p-4 flex flex-col justify-between h-full">
        <div className="space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-[#27272a]">
            <span className="text-xs font-bold text-[#fafafa] uppercase tracking-widest font-mono">Chat History</span>
            <div className="flex items-center gap-1">
              <button
                onClick={async () => {
                  try {
                    const created = await apiClient.chat.createThread({ title: `Study Chat ${threads.length + 1}` });
                    setThreads((prev) => [created, ...prev]);
                    setActiveThreadId(created.id);
                    setMessages([]);
                  } catch (err) {
                    console.error(err);
                  }
                }}
                className="p-1 text-[#71717a] hover:text-indigo-400 rounded transition-colors cursor-pointer"
                title="New Thread"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleClearChatHistory}
                className="p-1 text-[#71717a] hover:text-red-400 rounded transition-colors cursor-pointer"
                title="Clear Thread"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-2 overflow-y-auto max-h-[400px] pr-1">
            {threads.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveThreadId(t.id)}
                className={`w-full text-left p-3.5 rounded-xl text-xs font-bold flex items-center justify-between font-mono cursor-pointer transition-colors ${
                  t.id === activeThreadId
                    ? "bg-indigo-500/10 border border-indigo-500/30 text-indigo-400"
                    : "bg-transparent border border-transparent text-[#71717a] hover:text-[#a1a1aa]"
                }`}
              >
                <span className="truncate">{t.title}</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 bg-[#27272a]/30 border border-[#27272a]/60 rounded-xl flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] uppercase font-bold text-[#71717a] font-mono">StudyOS Tutor Core v1.2</span>
        </div>
      </div>

      {/* MAIN CHAT SCREEN */}
      <div className="lg:col-span-9 bg-[#18181b] border border-[#27272a] rounded-2xl p-5 flex flex-col justify-between h-full overflow-hidden">
        {/* Chat top header banner */}
        <div className="flex justify-between items-center pb-3 border-b border-[#27272a] shrink-0">
          <div className="flex items-center gap-2.5 text-left">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center">
              <Sparkles className="w-4.5 h-4.5 text-[#fafafa]" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#fafafa] font-display">StudyOS AI Workspace Tutor</h2>
              <span className="text-[10px] text-[#71717a] font-mono">Ask theoretical questions across uploaded curricula</span>
            </div>
          </div>
          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-extrabold uppercase font-mono">
            Deep-Thinking Mode
          </span>
        </div>

        {/* Chat Bubbles Container */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1 scrollbar-thin">
          {error && (
            <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/30 text-xs text-red-300 text-left">
              {error}
            </div>
          )}
          {messages.length === 0 ? (
            /* EMPTY CONVERSATION VIEW */
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto py-8">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6 animate-pulse" />
              </div>
              <h3 className="text-base font-bold text-[#fafafa] font-display">How can I help you study today?</h3>
              <p className="text-xs text-[#a1a1aa] mt-1 mb-8 leading-relaxed">
                I have transcribed your class recording waveforms and categorized your textbook notes. Ask me any question, write formula breakdowns, or request practice queries!
              </p>

              {/* Suggestions Grid */}
              <div className="grid grid-cols-2 gap-3 w-full">
                {starterSuggestions.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => setInput(item.text)}
                    className={`p-3.5 rounded-xl border text-left text-[11px] transition-all flex flex-col justify-between gap-3 hover:scale-[1.01] hover:border-indigo-500/40 cursor-pointer ${item.color}`}
                  >
                    <item.icon className="w-4.5 h-4.5 mb-1 shrink-0" />
                    <span className="font-bold text-[#fafafa] line-clamp-2 font-display">{item.text}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-4 max-w-[85%] ${msg.sender === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                  msg.sender === "user"
                    ? "bg-indigo-600 text-[#fafafa]"
                    : "bg-[#27272a] border border-[#27272a] text-indigo-400 shadow"
                }`}>
                  {msg.sender === "user" ? "U" : "AI"}
                </div>
                <div className={`p-4 rounded-2xl text-xs space-y-2 leading-relaxed ${
                  msg.sender === "user"
                    ? "bg-indigo-500/10 border border-indigo-500/30 text-indigo-200 rounded-tr-none text-left"
                    : "bg-[#27272a]/20 border border-[#27272a] text-[#fafafa] rounded-tl-none text-left shadow-sm"
                }`}>
                  <p className=" "><Markdown>{msg.text}</Markdown></p>
                  {msg.sender === "ai" && msg.citations && msg.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.citations.map((citation, idx) => (
                        <span
                          key={idx}
                          className="rounded-md border border-indigo-500/20 bg-indigo-500/10 px-1.5 py-0.5 text-[9px] font-mono text-indigo-300"
                        >
                          [{idx + 1}] {citation}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="text-[8px] text-[#71717a] text-right mt-1.5 font-mono">{msg.timestamp}</div>
                </div>
              </div>
            ))
          )}

          {/* Typing Indicator */}
          {isThinking && (
            <div className="flex gap-4 mr-auto items-center">
              <div className="w-8 h-8 rounded-lg bg-[#27272a] border border-[#27272a] text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0">
                AI
              </div>
              <div className="p-3 bg-[#27272a]/40 rounded-xl text-xs text-[#71717a] flex items-center gap-2 border border-[#27272a]/60">
                <Loader2 className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
                <span>Thinking... Analyzing study slides</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Text Form */}
        <form onSubmit={handleSendChat} className="flex gap-2 pt-3 border-t border-[#27272a]/40 shrink-0">
          <input
            type="text"
            placeholder="Type your academic question here (e.g., 'What are the 4 conditions for a deadlock?')"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 px-4 py-3 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500/80 rounded-xl text-xs focus:outline-none placeholder:text-[#71717a] text-[#fafafa] transition-all"
          />
          <button
            type="submit"
            disabled={isThinking || !input.trim()}
            className="p-3 bg-gradient-to-tr from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl cursor-pointer disabled:opacity-40 transition-colors shrink-0"
          >
            <Send className="w-4.5 h-4.5" />
          </button>
        </form>
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Cpu, Brain, CheckCircle, ArrowRight, Play, Sparkles, BookOpen, Layers, Award, Users, ChevronRight } from "lucide-react";

interface LandingPageProps {
  onGetStarted: () => void;
  onViewDemo: () => void;
  onNavigateAuth: (view: "login" | "register") => void;
}

export default function LandingPage({ onGetStarted, onViewDemo, onNavigateAuth }: LandingPageProps) {
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    {
      title: "Upload Materials",
      description: "Drop lecture recordings (audio/video), textbooks, PDFs, or handwritten notes into your secure digital locker.",
      icon: "UploadCloud",
      color: "from-blue-500 to-indigo-500"
    },
    {
      title: "AI Synthesis Engine",
      description: "Our proprietary AI models transcribe verbal speech, extract equations, compile definitions, and structure topics.",
      icon: "Sparkles",
      color: "from-purple-500 to-indigo-500"
    },
    {
      title: "Interactive Classrooms",
      description: "Study with dynamically generated interactive maps, custom spaced-repetition quizzes, and 24/7 AI tutor chat.",
      icon: "Cpu",
      color: "from-indigo-500 to-purple-500"
    }
  ];

  return (
    <div className="min-h-screen bg-[#09090b] text-[#fafafa] font-sans selection:bg-indigo-500/30 overflow-x-hidden">
      {/* Decorative background glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[600px] bg-gradient-to-b from-indigo-900/10 via-indigo-950/5 to-transparent blur-3xl pointer-events-none" />
      <div className="absolute top-[800px] right-0 w-[400px] h-[400px] bg-indigo-900/5 blur-3xl pointer-events-none" />
      <div className="absolute top-[1800px] left-0 w-[450px] h-[450px] bg-indigo-900/5 blur-3xl pointer-events-none" />

      {/* Landing Header / Navbar */}
      <header className="sticky top-0 z-40 bg-[#09090b]/80 backdrop-blur-md border-b border-[#27272a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-white via-gray-200 to-[#fafafa] bg-clip-text text-transparent font-display">
              Study<span className="text-indigo-400 font-extrabold">OS</span>
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#71717a] font-mono">
            <a href="#features" className="hover:text-[#fafafa] transition-colors">Features</a>
            <a href="#workflow" className="hover:text-[#fafafa] transition-colors">How it Works</a>
            <a href="#testimonials" className="hover:text-[#fafafa] transition-colors">Testimonials</a>
          </nav>

          <div className="flex items-center gap-4">
            <button
              onClick={() => onNavigateAuth("login")}
              className="text-sm font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors px-3 py-1.5 font-mono cursor-pointer"
            >
              Sign In
            </button>
            <button
              onClick={onGetStarted}
              className="text-sm font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-4 py-2 rounded-xl transition-all shadow-md shadow-indigo-500/10 hover:shadow-indigo-500/25 flex items-center gap-1.5 cursor-pointer font-mono"
            >
              Get Started <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#18181b] border border-[#27272a] backdrop-blur-sm text-xs font-semibold text-indigo-400 mb-6 animate-pulse font-mono">
          <Sparkles className="w-3.5 h-3.5" /> Next-Gen AI Learning Assistant
        </div>

        <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#fafafa] mb-6 leading-[1.1] font-display">
          Learn <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-indigo-400 bg-clip-text text-transparent">Smarter</span>,<br className="sm:hidden" /> Not Harder
        </h1>

        <p className="max-w-2xl mx-auto text-base sm:text-lg md:text-xl text-[#a1a1aa] mb-10 leading-relaxed font-sans">
          Upload lectures, PDF textbook chapters, and sparse notes. StudyOS compiles beautiful active study guides, custom quizzes, and draggable concept maps in seconds.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto mb-16">
          <button
            onClick={onGetStarted}
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold shadow-xl shadow-indigo-500/15 hover:shadow-indigo-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer group font-mono"
          >
            Get Started Free
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>
          <button
            onClick={onViewDemo}
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-[#18181b] hover:bg-[#27272a]/60 border border-[#27272a] text-[#fafafa] font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer font-mono"
          >
            <Play className="w-4 h-4 fill-current text-indigo-400" />
            View Demo Workspace
          </button>
        </div>

        {/* Dashboard Mockup Showcase */}
        <div className="relative mt-8 max-w-5xl mx-auto p-1.5 rounded-2xl border border-[#27272a] bg-[#18181b]/30 backdrop-blur-sm shadow-2xl shadow-indigo-500/5">
          <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500/20 to-indigo-500/20 rounded-2xl blur opacity-30 pointer-events-none" />
          <div className="relative rounded-xl overflow-hidden border border-[#27272a] bg-[#09090b] aspect-[16/9]">
            {/* Mock Dashboard Topbar */}
            <div className="bg-[#18181b] px-4 py-3 border-b border-[#27272a] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500/50" />
                <div className="w-3 h-3 rounded-full bg-yellow-500/50" />
                <div className="w-3 h-3 rounded-full bg-green-500/50" />
                <div className="h-4 w-40 rounded bg-[#27272a]/80 ml-4 animate-pulse" />
              </div>
              <div className="flex items-center gap-3">
                <div className="h-5 w-16 rounded bg-[#27272a]" />
                <div className="h-6 w-6 rounded-full bg-[#27272a]/80" />
              </div>
            </div>

            {/* Dashboard Inner Grid */}
            <div className="p-6 grid grid-cols-12 gap-4 h-full text-left">
              {/* Sidebar Rail */}
              <div className="col-span-3 border-r border-[#27272a] pr-4 flex flex-col gap-3">
                {[
                  { label: "Dashboard", active: true },
                  { label: "Lecture Library", active: false },
                  { label: "Interactive Quizzes", active: false },
                  { label: "Concept Mapping", active: false },
                  { label: "AI Study Hub", active: false }
                ].map((item, i) => (
                  <div
                    key={i}
                    className={`h-9 px-3 rounded-xl flex items-center gap-2 border text-xs font-semibold font-mono ${
                      item.active
                        ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
                        : "bg-transparent border-transparent text-[#71717a]"
                    }`}
                  >
                    <div className={`w-2 h-2 rounded-full ${item.active ? "bg-indigo-400" : "bg-[#27272a]"}`} />
                    {item.label}
                  </div>
                ))}
              </div>

              {/* Main Content Area Mock */}
              <div className="col-span-9 pl-2 flex flex-col gap-4">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="h-6 w-48 rounded bg-[#27272a] mb-2" />
                    <div className="h-4 w-72 rounded bg-[#27272a]/40" />
                  </div>
                  <div className="h-8 w-24 rounded bg-indigo-500/10 border border-indigo-500/20" />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { title: "Total Lectures", val: "12", desc: "+3 uploaded today" },
                    { title: "Active Study Streaks", val: "8 Days", desc: "Top 5% of users" },
                    { title: "AI Questions Solved", val: "148", desc: "98% accuracy" }
                  ].map((stat, i) => (
                    <div key={i} className="bg-[#18181b] p-4 rounded-xl border border-[#27272a] flex flex-col justify-between">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-[#71717a] font-mono">{stat.title}</span>
                      <span className="text-xl font-bold text-[#fafafa] my-1 font-display">{stat.val}</span>
                      <span className="text-[10px] text-emerald-400 font-mono">{stat.desc}</span>
                    </div>
                  ))}
                </div>

                <div className="bg-[#18181b]/40 border border-[#27272a] rounded-xl p-4 flex-1 flex flex-col gap-2">
                  <div className="flex justify-between items-center pb-2 border-b border-[#27272a]">
                    <div className="h-4 w-32 rounded bg-[#27272a]" />
                    <div className="h-4 w-12 rounded bg-[#27272a]/50" />
                  </div>
                  <div className="h-3 w-full rounded bg-[#27272a]/60" />
                  <div className="h-3 w-5/6 rounded bg-[#27272a]/50" />
                  <div className="h-3 w-4/6 rounded bg-[#27272a]/40" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value Proposition / Features Grid */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 border-t border-[#27272a]">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#fafafa] mb-4 font-display">
            Supercharged Learning Features
          </h2>
          <p className="text-lg text-[#a1a1aa] font-sans">
            StudyOS transforms passive lectures into a dynamic suite of active retention tools.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[
            {
              icon: Sparkles,
              title: "AI Audio Transcription",
              desc: "Upload Zoom records or phone voice memos. Our high-fidelity model filters noise, tags professors, and isolates topics."
            },
            {
              icon: BookOpen,
              title: "Beautiful Study Guides",
              desc: "Skip writing summaries. StudyOS writes high-density notes featuring key equations, examples, and common quiz errors."
            },
            {
              icon: Layers,
              title: "Draggable Concept Maps",
              desc: "Visually link relational databases, threading rules, or biology pathways. Nodes are fully editable and draggable."
            },
            {
              icon: Brain,
              title: "Adaptive Spaced Quizzes",
              desc: "Take custom multiple-choice quizzes that prioritize concepts you missed. Includes detailed textual explanations."
            },
            {
              icon: Cpu,
              title: "24/7 AI Classroom Tutor",
              desc: "Stuck on a slide? Highlight any transcript excerpt or guide paragraph and chat with your AI study assistant immediately."
            },
            {
              icon: Award,
              title: "High-Performance Analytics",
              desc: "Track study minutes, upload frequencies, and subject distribution graphs. Watch your mastery level grow over time."
            }
          ].map((feat, i) => (
            <div
              key={i}
              className="group bg-[#18181b] border border-[#27272a] p-6 rounded-2xl hover:border-indigo-500/40 hover:bg-[#27272a]/20 transition-all duration-300 shadow-md flex flex-col gap-4 text-left"
            >
              <div className="w-11 h-11 rounded-xl bg-indigo-950/40 border border-indigo-500/20 text-indigo-400 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-all duration-300 shadow-lg shadow-indigo-500/5">
                <feat.icon className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#fafafa] group-hover:text-white transition-colors font-display">{feat.title}</h3>
              <p className="text-sm text-[#a1a1aa] leading-relaxed font-sans">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive How It Works section */}
      <section id="workflow" className="bg-[#09090b] border-t border-b border-[#27272a] py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column Text */}
            <div className="lg:col-span-5 text-left">
              <span className="text-xs uppercase tracking-wider font-extrabold text-indigo-400 font-mono">Zero Effort Setup</span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#fafafa] mt-2 mb-6 font-display">
                From Raw Recording to Exam-Ready in 3 Steps
              </h2>
              <p className="text-[#a1a1aa] mb-8 leading-relaxed font-sans">
                Our pipeline does the heavy lifting so you can focus on comprehension. Just supply the raw inputs, and our platform builds the studying system.
              </p>

              <div className="flex flex-col gap-4">
                {steps.map((step, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveStep(idx)}
                    className={`w-full text-left p-4 rounded-xl border transition-all duration-300 flex items-start gap-4 cursor-pointer ${
                      activeStep === idx
                        ? "bg-[#18181b] border-[#27272a] shadow-lg"
                        : "bg-transparent border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg bg-gradient-to-tr ${step.color} flex items-center justify-center text-white font-bold text-sm shrink-0 font-mono`}>
                      {idx + 1}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#fafafa] font-display">{step.title}</h4>
                      <p className="text-xs text-[#a1a1aa] mt-1 leading-relaxed font-sans">{step.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right Column Interactive Visual */}
            <div className="lg:col-span-7 flex justify-center">
              <div className="relative w-full max-w-lg aspect-[4/3] bg-[#18181b] rounded-2xl border border-[#27272a] p-6 flex flex-col justify-between shadow-2xl text-left">
                {/* Step Content Wrapper */}
                <div className="flex items-center justify-between pb-4 border-b border-[#27272a]">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span className="text-xs font-semibold text-[#71717a] uppercase tracking-wider font-mono">Active State: Step {activeStep + 1}</span>
                  </div>
                  <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
                </div>

                {activeStep === 0 && (
                  <div className="my-auto text-center flex flex-col items-center gap-4 py-8 animate-fade-in">
                    <div className="w-16 h-16 rounded-full bg-indigo-950/40 border border-dashed border-indigo-500/50 flex items-center justify-center text-indigo-400 animate-bounce">
                      <Sparkles className="w-8 h-8" />
                    </div>
                    <h3 className="text-lg font-bold text-[#fafafa] font-display">Drop files here to synthesize</h3>
                    <p className="text-xs text-[#71717a] max-w-sm leading-relaxed font-mono">
                      Supports .mp3, .mp4, .pdf, .docx, and .png note logs. Max file allocation size 2GB.
                    </p>
                    <div className="h-1.5 w-40 bg-[#27272a] rounded-full overflow-hidden">
                      <div className="h-full w-2/3 bg-indigo-500 rounded-full" />
                    </div>
                  </div>
                )}

                {activeStep === 1 && (
                  <div className="my-auto flex flex-col gap-3 py-6 animate-fade-in">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-semibold text-indigo-400 font-mono">AI Transcription Pipeline</span>
                      <span className="text-xs text-[#71717a] font-mono">89% complete</span>
                    </div>
                    <div className="h-2 w-full bg-[#27272a] rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full w-[89%]" />
                    </div>
                    <div className="bg-[#09090b] p-3 rounded-lg border border-[#27272a] text-[11px] text-indigo-300 font-mono leading-relaxed mt-2">
                      [00:15:30] Dr. Thorne: "Circular wait occurs when P0 holds Resource A and needs B..."
                      <br />
                      [00:15:45] AI Extraction: Detected Core Definition: "Circular Wait" (99.8% confidence)
                    </div>
                  </div>
                )}

                {activeStep === 2 && (
                  <div className="my-auto flex flex-col gap-4 py-6 animate-fade-in">
                    <h3 className="text-sm font-bold text-[#fafafa] font-display">Interactive Suite Ready!</h3>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { label: "Study Guide", count: "12 Pages", sub: "Formulas cataloged" },
                        { label: "Practice Quiz", count: "15 MCQs", sub: "Spaced learning" },
                        { label: "Concept Map", count: "8 Key Nodes", sub: "Visual graph" },
                        { label: "Audio Cards", count: "3 Sections", sub: "Key quotes" }
                      ].map((card, idx) => (
                        <div key={idx} className="bg-[#27272a]/20 p-3 rounded-xl border border-[#27272a]">
                          <div className="text-xs font-bold text-[#fafafa] font-display">{card.count}</div>
                          <div className="text-[10px] text-[#a1a1aa] font-mono">{card.label}</div>
                          <div className="text-[9px] text-emerald-400 mt-1 font-mono">{card.sub}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-between text-[11px] text-[#71717a] font-mono">
                  <span>StudyOS Core API v2.6</span>
                  <span>Click left panel tabs to toggle</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section id="testimonials" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#fafafa] mb-4 font-display">
            Endorsed by Top Scholars
          </h2>
          <p className="text-lg text-[#a1a1aa] font-sans">
            See how students are saving dozens of hours per week preparing for core curriculum exams.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              quote: "The visual Concept Map feature is a lifesaver for Operating Systems. Draggable nodes made circular wait and Banker's algorithm click for me in 10 minutes before my midterm.",
              author: "Elena Rostova",
              school: "Stanford University",
              major: "Computer Science Junior"
            },
            {
              quote: "Our database professor Jenkins speaks incredibly fast. StudyOS cleanly transcribed her slides, parsed every nested SQL query, and made custom revision cards that saved my final grade.",
              author: "Marcus Vance",
              school: "UC Berkeley",
              major: "Data Science Major"
            },
            {
              quote: "The ability to ask the AI Chat specific questions about any timestamped paragraph in our neural networks lecture is remarkable. It is like having Dr. Alan Turing as a personal tutor 24/7.",
              author: "Serena Patel",
              school: "MIT",
              major: "Artificial Intelligence Sophomore"
            }
          ].map((test, i) => (
            <div
              key={i}
              className="bg-[#18181b] border border-[#27272a] p-6 rounded-2xl flex flex-col justify-between text-left"
            >
              <div className="flex gap-1 text-yellow-500/70 mb-4">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <span key={idx} className="text-base">★</span>
                ))}
              </div>
              <p className="text-sm text-[#a1a1aa] italic leading-relaxed mb-6">"{test.quote}"</p>
              <div className="flex items-center gap-3 border-t border-[#27272a] pt-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-500 flex items-center justify-center font-bold text-sm text-white shadow-md">
                  {test.author.charAt(0)}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#fafafa] font-display">{test.author}</h4>
                  <p className="text-xs text-[#71717a] font-mono">{test.school} · <span className="text-indigo-400 font-mono">{test.major}</span></p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
        <div className="relative rounded-2xl bg-gradient-to-r from-indigo-950/20 to-purple-950/20 border border-[#27272a] p-8 sm:p-12 lg:p-16 text-center overflow-hidden">
          <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/3 w-96 h-96 bg-indigo-500/10 blur-3xl rounded-full pointer-events-none" />
          <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/3 w-96 h-96 bg-indigo-600/5 blur-3xl rounded-full pointer-events-none" />

          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#fafafa] mb-4 font-display">
            Ready to Accelerate Your Academic Study?
          </h2>
          <p className="max-w-xl mx-auto text-sm sm:text-base text-[#a1a1aa] mb-8 leading-relaxed font-sans">
            Join thousands of students and study smarter. Get access to AI transcriptions, automatic quizzes, concept maps, and unlimited study guides today.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-sm mx-auto">
            <button
              onClick={onGetStarted}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold transition-all shadow-lg shadow-indigo-500/10 flex items-center justify-center gap-2 group cursor-pointer font-mono"
            >
              Get Started for Free
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
            <button
              onClick={onViewDemo}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#18181b] hover:bg-[#27272a]/80 border border-[#27272a] text-[#fafafa] transition-all flex items-center justify-center gap-2 cursor-pointer font-mono"
            >
              Take Virtual Tour
            </button>
          </div>

          <div className="mt-8 flex items-center justify-center gap-6 text-xs text-[#71717a] font-mono">
            <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Free Tier Available</span>
            <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Cancel Anytime</span>
            <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> High-Fidelity Outputs</span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#27272a] bg-[#09090b] text-[#71717a] text-xs py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-sm font-semibold text-[#fafafa] font-display">StudyOS</span>
          </div>
          <p className="font-mono">© 2026 StudyOS, Inc. Powered by local simulated reactive data services.</p>
          <div className="flex gap-6 font-mono">
            <a href="#" className="hover:text-[#fafafa] transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-[#fafafa] transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-[#fafafa] transition-colors">Documentation</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

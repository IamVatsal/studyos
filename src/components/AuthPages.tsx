/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Sparkles, Mail, Lock, User, ShieldCheck, ArrowLeft, Eye, EyeOff, AlertCircle } from "lucide-react";

interface AuthPagesProps {
  initialView: "login" | "register" | "forgot";
  onAuthSuccess: (userProfile: any) => void;
  onNavigateLanding: () => void;
}

export default function AuthPages({ initialView, onAuthSuccess, onNavigateLanding }: AuthPagesProps) {
  const [view, setView] = useState<"login" | "register" | "forgot">(initialView);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<"Free" | "Pro" | "Enterprise">("Pro");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }

    setIsLoading(true);
    // Simulate delay
    setTimeout(() => {
      setIsLoading(false);
      onAuthSuccess({
        id: "u-custom",
        name: email.split("@")[0].toUpperCase() || "Scholar User",
        email: email,
        joinedDate: "July 2026",
        plan: "Pro"
      });
    }, 800);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!email || !password || !name) {
      setError("Please fill in all fields.");
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      onAuthSuccess({
        id: "u-custom-reg",
        name: name,
        email: email,
        joinedDate: "July 2026",
        plan: selectedPlan
      });
    }, 1000);
  };

  const handleForgot = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!email) {
      setError("Please provide your email address.");
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      setSuccess("If that account exists, we have sent a simulated password recovery link to your inbox.");
    }, 700);
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-[#fafafa] flex flex-col justify-center items-center px-4 relative overflow-hidden font-sans">
      {/* Absolute backgrounds */}
      <div className="absolute top-1/4 left-1/4 w-80 h-80 bg-indigo-600/5 blur-3xl rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-indigo-500/5 blur-3xl rounded-full pointer-events-none" />

      {/* Back button */}
      <button
        onClick={onNavigateLanding}
        className="absolute top-6 left-6 flex items-center gap-2 text-sm text-[#71717a] hover:text-[#fafafa] transition-colors cursor-pointer group font-mono"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" /> Back to Home
      </button>

      {/* Main card */}
      <div className="w-full max-w-md bg-[#18181b] border border-[#27272a] rounded-2xl p-8 shadow-2xl relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-[1px] bg-gradient-to-r from-transparent via-indigo-500 to-transparent" />

        {/* Brand logo */}
        <div className="flex flex-col items-center gap-1.5 mb-8 text-center">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/15">
            <Sparkles className="w-5.5 h-5.5 text-white" />
          </div>
          <span className="text-lg font-bold text-[#fafafa] mt-2 font-display">StudyOS Platform</span>
          <p className="text-xs text-[#71717a] font-mono">AI-Powered Learning Intelligence Workspace</p>
        </div>

        {/* Error / Success boxes */}
        {error && (
          <div className="mb-5 p-3 rounded-xl bg-red-950/45 border border-red-500/30 text-red-300 text-xs flex items-center gap-2 font-mono">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-5 p-3 rounded-xl bg-emerald-950/45 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 font-mono">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* LOGIN FORM */}
        {view === "login" && (
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider mb-2 font-mono">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717a]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@university.edu"
                  className="w-full pl-10 pr-4 py-3 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500/80 rounded-xl text-sm placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider font-mono">Password</label>
                <button
                  type="button"
                  onClick={() => setView("forgot")}
                  className="text-xs font-bold text-indigo-400 hover:text-indigo-300 font-mono cursor-pointer"
                >
                  Forgot?
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717a]" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-3 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500/80 rounded-xl text-sm placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#71717a] hover:text-[#a1a1aa] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 mt-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-sm transition-all shadow-md shadow-indigo-500/10 hover:shadow-indigo-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 font-mono"
            >
              {isLoading ? "Signing In..." : "Sign In"}
            </button>

            <div className="text-center text-xs text-[#a1a1aa] mt-4 font-mono">
              Don't have an account?{" "}
              <button
                type="button"
                onClick={() => setView("register")}
                className="font-bold text-indigo-400 hover:text-indigo-300 ml-0.5 cursor-pointer"
              >
                Create Free Account
              </button>
            </div>
          </form>
        )}

        {/* REGISTER FORM */}
        {view === "register" && (
          <form onSubmit={handleRegister} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider mb-2 font-mono">Your Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717a]" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Vatsal Patel"
                  className="w-full pl-10 pr-4 py-3 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500/80 rounded-xl text-sm placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider mb-2 font-mono">Academic Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717a]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vatsal@university.edu"
                  className="w-full pl-10 pr-4 py-3 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500/80 rounded-xl text-sm placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider mb-2 font-mono">Create Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717a]" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-3 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500/80 rounded-xl text-sm placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#71717a] hover:text-[#a1a1aa] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider mb-2 font-mono">Select Tier</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "Free", price: "$0" },
                  { id: "Pro", price: "$9/mo" },
                  { id: "Enterprise", price: "$19" }
                ].map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlan(plan.id as any)}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      selectedPlan === plan.id
                        ? "bg-indigo-500/10 border-indigo-500/60 text-indigo-400 font-mono"
                        : "bg-[#27272a]/30 border border-[#27272a] text-[#71717a] hover:border-[#27272a]/80 font-mono"
                    }`}
                  >
                    <div className="text-xs font-bold">{plan.id}</div>
                    <div className="text-[10px] text-[#71717a]">{plan.price}</div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 mt-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-sm transition-all shadow-md shadow-indigo-500/10 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 font-mono"
            >
              {isLoading ? "Creating Account..." : "Create Account"}
            </button>

            <div className="text-center text-xs text-[#a1a1aa] mt-4 font-mono font-bold">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => setView("login")}
                className="text-indigo-400 hover:text-indigo-300 ml-0.5 cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </form>
        )}

        {/* FORGOT PASSWORD FORM */}
        {view === "forgot" && (
          <form onSubmit={handleForgot} className="flex flex-col gap-4">
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              Enter your email address below, and we will simulate sending a password reset verification link to recover your account.
            </p>

            <div>
              <label className="block text-xs font-semibold text-[#a1a1aa] uppercase tracking-wider mb-2 font-mono">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717a]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vatsal@university.edu"
                  className="w-full pl-10 pr-4 py-3 bg-[#27272a]/30 border border-[#27272a] focus:border-indigo-500/80 rounded-xl text-sm placeholder:text-[#71717a] text-[#fafafa] focus:outline-none transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 mt-1 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-sm transition-all shadow-md shadow-indigo-500/10 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 font-mono"
            >
              {isLoading ? "Requesting Recovery..." : "Send Reset Link"}
            </button>

            <button
              type="button"
              onClick={() => setView("login")}
              className="text-xs text-center font-bold text-indigo-400 hover:text-indigo-300 cursor-pointer font-mono"
            >
              Back to Sign In
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import { User, Bell, Sparkles, HardDrive, LogOut } from "lucide-react";
import { apiClient } from "../lib/apiClient";
import type { User as UserType } from "../types";

interface SettingsViewProps {
  userProfile: UserType;
  onUpdateProfile: (p: { name: string; email: string }) => Promise<void> | void;
  onResetDatabase: () => void;
}

export default function SettingsView({ userProfile, onUpdateProfile, onResetDatabase }: SettingsViewProps) {
  const [name, setName] = useState(userProfile.name);
  const [email, setEmail] = useState(userProfile.email);

  const [emailNotif, setEmailNotif] = useState(true);
  const [weeklyReport, setWeeklyReport] = useState(true);
  const [aiCreativity, setAiCreativity] = useState<"concise" | "elaborate" | "interactive">("concise");
  const [storageUsedGB, setStorageUsedGB] = useState<number>(userProfile.storageUsedGB ?? 0);
  const [storageLimitGB, setStorageLimitGB] = useState<number>(userProfile.storageLimitGB ?? 15);

  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    setName(userProfile.name);
    setEmail(userProfile.email);
  }, [userProfile.name, userProfile.email]);

  useEffect(() => {
    apiClient.users
      .getProfile()
      .then((profile) => {
        setStorageUsedGB(profile.storageUsedGB);
        setStorageLimitGB(profile.storageLimitGB);
        if (profile.settings) {
          setEmailNotif(profile.settings.emailNotifications);
          setWeeklyReport(profile.settings.weeklyReport);
          setAiCreativity(profile.settings.aiCreativity);
        }
      })
      .catch((err) => {
        console.error(err);
        setErrorMsg(err instanceof Error ? err.message : "Could not load account settings.");
      });
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg("");
    setErrorMsg("");

    try {
      await onUpdateProfile({ name: name.trim(), email: email.trim() });
      await apiClient.users.updateSettings({
        emailNotifications: emailNotif,
        weeklyReport,
        aiCreativity,
      });
      setSuccessMsg("Settings updated successfully!");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update settings.");
    } finally {
      setSaving(false);
    }
  };

  const storagePercent = storageLimitGB > 0 ? Math.min(100, Math.round((storageUsedGB / storageLimitGB) * 100)) : 0;

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-left">
      {/* Top Title */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#fafafa] tracking-tight font-display">System Settings</h1>
        <p className="text-sm text-[#a1a1aa]">Manage your workspace account preferences, notification scopes, and AI engines.</p>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-950/45 border border-emerald-500/30 text-emerald-300 text-xs rounded-xl flex items-center gap-2 font-mono">
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 bg-red-950/45 border border-red-500/30 text-red-300 text-xs rounded-xl flex items-center gap-2 font-mono">
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Profile Form */}
      <div className="bg-[#18181b] border border-[#27272a] rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-[#fafafa] border-b border-[#27272a] pb-2 flex items-center gap-2 font-display">
          <User className="w-4 h-4 text-indigo-400" /> Account Identity Profile
        </h3>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#a1a1aa] mb-1.5 font-mono">User Handle Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 bg-[#27272a]/30 border border-[#27272a] rounded-xl text-xs focus:outline-none focus:border-indigo-500 text-[#fafafa] font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#a1a1aa] mb-1.5 font-mono">Primary Scholar Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 bg-[#27272a]/30 border border-[#27272a] rounded-xl text-xs focus:outline-none focus:border-indigo-500 text-[#fafafa] font-medium"
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-[#27272a]/20 border border-[#27272a] text-xs">
            <span className="text-[#a1a1aa] font-mono">Subscription Tier</span>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 font-bold">
              {userProfile.tier} (Managed by Admin)
            </span>
          </div>

          <div className="pt-2 space-y-2 border-t border-[#27272a]/60">
            <h4 className="text-xs font-bold text-[#fafafa] flex items-center gap-1.5 font-mono">
              <Bell className="w-3.5 h-3.5 text-indigo-400" /> Notification Preferences
            </h4>
            <label className="flex items-center justify-between text-xs text-[#a1a1aa] cursor-pointer">
              <span>Email Notifications</span>
              <input
                type="checkbox"
                checked={emailNotif}
                onChange={(e) => setEmailNotif(e.target.checked)}
                className="accent-indigo-500 w-4 h-4"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-[#a1a1aa] cursor-pointer">
              <span>Weekly Study Report</span>
              <input
                type="checkbox"
                checked={weeklyReport}
                onChange={(e) => setWeeklyReport(e.target.checked)}
                className="accent-indigo-500 w-4 h-4"
              />
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition-all shadow-md cursor-pointer font-mono disabled:opacity-50"
            >
              {saving ? "Saving Changes..." : "Save Profile Details"}
            </button>
          </div>
        </form>
      </div>

      {/* AI Customization */}
      <div className="bg-[#18181b] border border-[#27272a] rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-[#fafafa] border-b border-[#27272a] pb-2 flex items-center gap-2 font-display">
          <Sparkles className="w-4 h-4 text-indigo-400" /> AI Tutor Tuning Preferences
        </h3>

        <div className="space-y-3">
          <span className="text-xs text-[#a1a1aa] block mb-1">Set the detail density and formatting layout for your custom study room tutor replies:</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { id: "concise", label: "Concise Summarized", desc: "Short review cards" },
              { id: "elaborate", label: "Heavy Academic", desc: "Formulas and math steps" },
              { id: "interactive", label: "Interactive Socratic", desc: "Asks follow-up tests" }
            ].map((pref) => (
              <button
                key={pref.id}
                type="button"
                onClick={async () => {
                  const prev = aiCreativity;
                  const next = pref.id as "concise" | "elaborate" | "interactive";
                  setAiCreativity(next);
                  setErrorMsg("");
                  setSuccessMsg("");
                  try {
                    await apiClient.users.updateSettings({ aiCreativity: next });
                    setSuccessMsg(`AI tutor style updated to ${pref.label}.`);
                  } catch (err) {
                    setAiCreativity(prev);
                    setErrorMsg(err instanceof Error ? err.message : "Failed to update AI tutor style.");
                  }
                }}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  aiCreativity === pref.id
                    ? "bg-indigo-500/10 border-indigo-500/40 text-indigo-400"
                    : "bg-[#27272a]/30 border border-[#27272a] text-[#71717a] hover:border-[#27272a]/80"
                }`}
              >
                <div className="text-xs font-bold font-display">{pref.label}</div>
                <p className="text-[10px] text-[#71717a] mt-0.5 leading-snug font-mono">{pref.desc}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Storage Limit Info */}
      <div className="bg-[#18181b] border border-[#27272a] rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-[#fafafa] border-b border-[#27272a] pb-2 flex items-center gap-2 font-display">
          <HardDrive className="w-4 h-4 text-indigo-400" /> Workspace Locker Storage Limit
        </h3>

        <div className="space-y-3">
          <div className="flex justify-between items-center text-xs">
            <span className="text-[#a1a1aa] font-semibold">Study Locker Allocation</span>
            <span className="text-[#fafafa] font-bold font-mono">{storageUsedGB.toFixed(2)} GB / {storageLimitGB} GB Used</span>
          </div>
          <div className="h-2 w-full bg-[#27272a] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all"
              style={{ width: `${storagePercent}%` }}
            />
          </div>
          <p className="text-[10px] text-[#71717a] leading-relaxed font-mono">
            Your uploaded materials occupy {storagePercent}% of your {userProfile.tier} tier allocation ({storageLimitGB} GB).
          </p>
        </div>
      </div>

      {/* Session Sign Out */}
      <div className="bg-red-950/10 border border-red-500/25 rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-red-400 border-b border-red-500/20 pb-2 flex items-center gap-2 font-display">
          <LogOut className="w-4 h-4" /> Session Controls
        </h3>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs">
          <div>
            <h4 className="font-bold text-[#fafafa] font-display">Sign Out of StudyOS</h4>
            <p className="text-[#a1a1aa] mt-1 leading-relaxed">
              Clears your local session token from this browser. Your database records remain safely preserved.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetDatabase}
            className="px-4 py-2.5 bg-red-950/30 hover:bg-red-950/50 text-red-400 border border-red-500/20 rounded-xl font-bold flex items-center gap-2 transition-colors cursor-pointer font-mono shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

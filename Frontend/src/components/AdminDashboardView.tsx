import React, { useEffect, useState } from 'react';
import {
  Users, FileText, Cpu, Bell, CreditCard, ShieldCheck, Search,
  Trash2, CheckCircle2, Ban, Send, Activity, Sliders
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { AdminLog, User, SystemNotification } from '../types';
import { PLATFORM_GROWTH_DATA } from '../lib/mockData';
import { apiClient, type AdminMaterial } from '../lib/apiClient';

interface AdminDashboardViewProps {
  currentUser: User;
  activeTab: string;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({ currentUser, activeTab }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminLog[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [aiModel, setAiModel] = useState('gemini-3.8-flash');
  const [maxUploadMB, setMaxUploadMB] = useState(2048);
  const [ragEnabled, setRagEnabled] = useState(true);

  // Notification Broadcast State
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifAudience, setNotifAudience] = useState<'All' | 'Free' | 'Pro' | 'Enterprise'>('All');
  const [sentNotifications, setSentNotifications] = useState<SystemNotification[]>([]);

  // Study Materials Moderation State
  const [materials, setMaterials] = useState<AdminMaterial[]>([]);
  const [adminError, setAdminError] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');

  useEffect(() => {
    Promise.all([
      apiClient.admin.listUsers(),
      apiClient.admin.listMaterials(),
      apiClient.admin.getConfig(),
      apiClient.admin.listAuditLogs(),
    ])
      .then(([userList, matList, cfg, logs]) => {
        setUsers(userList);
        setMaterials(matList);
        setAiModel(cfg.aiModel);
        setRagEnabled(cfg.ragEnabled);
        setMaxUploadMB(cfg.maxUploadMB);
        setAuditLogs(logs);
      })
      .catch((err) => {
        console.error('Failed to load admin console data:', err);
        setAdminError(err instanceof Error ? err.message : 'Failed to load admin console data.');
      });
  }, []);

  const toggleUserStatus = async (id: string) => {
    const target = users.find((u) => u.id === id);
    if (!target) return;
    const nextStatus = target.status === 'Active' ? 'Suspended' : 'Active';
    setAdminError('');
    try {
      await apiClient.admin.setUserStatus(id, nextStatus);
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, status: nextStatus } : u)));
    } catch (err) {
      console.error(err);
      setAdminError(err instanceof Error ? err.message : 'Failed to update user status.');
    }
  };

  const changeUserTier = async (id: string, tier: 'Free' | 'Pro' | 'Enterprise') => {
    setAdminError('');
    try {
      await apiClient.admin.setUserTier(id, tier);
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, tier } : u)));
    } catch (err) {
      console.error(err);
      setAdminError(err instanceof Error ? err.message : 'Failed to update user tier.');
    }
  };

  const deleteMaterial = async (id: string) => {
    setAdminError('');
    try {
      await apiClient.admin.deleteMaterial(id);
      setMaterials((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      console.error(err);
      setAdminError(err instanceof Error ? err.message : 'Failed to delete material.');
    }
  };

  const updateConfig = async (patch: { aiModel?: string; ragEnabled?: boolean; maxUploadMB?: number }) => {
    const prevModel = aiModel;
    const prevRag = ragEnabled;
    const prevMax = maxUploadMB;
    if (patch.aiModel !== undefined) setAiModel(patch.aiModel);
    if (patch.ragEnabled !== undefined) setRagEnabled(patch.ragEnabled);
    if (patch.maxUploadMB !== undefined) setMaxUploadMB(patch.maxUploadMB);
    setAdminError('');
    setAdminSuccess('');
    try {
      const saved = await apiClient.admin.updateConfig(patch);
      setAiModel(saved.aiModel);
      setRagEnabled(saved.ragEnabled);
      setMaxUploadMB(saved.maxUploadMB);
      setAdminSuccess('System configuration saved.');
    } catch (err) {
      console.error(err);
      setAiModel(prevModel);
      setRagEnabled(prevRag);
      setMaxUploadMB(prevMax);
      setAdminError(err instanceof Error ? err.message : 'Failed to update system configuration.');
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMessage.trim()) return;
    setAdminError('');
    setAdminSuccess('');
    try {
      const created = await apiClient.admin.broadcastNotification({
        title: notifTitle,
        message: notifMessage,
        type: 'System',
        targetAudience: notifAudience,
      });
      setSentNotifications((prev) => [created, ...prev]);
      setNotifTitle('');
      setNotifMessage('');
      setAdminSuccess(`Broadcast sent to ${created.recipientsCount} users.`);
    } catch (err) {
      console.error(err);
      setAdminError(err instanceof Error ? err.message : 'Failed to broadcast notification.');
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const studentCount = users.filter((u) => u.role === 'Student').length;
  const activeCount = users.filter((u) => u.status === 'Active').length;
  const proEnterpriseCount = users.filter((u) => u.tier !== 'Free' && u.role === 'Student').length;

  return (
    <div className="p-6 lg:p-8 space-y-6 text-white max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-semibold uppercase tracking-wider mb-2">
            <ShieldCheck className="w-3.5 h-3.5" /> Role-Based Admin Console
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold">Welcome back, {currentUser.name}</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Monitor platform health, manage student accounts, moderate study resources, and configure AI pipelines.
          </p>
        </div>
      </div>

      {adminError && (
        <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/30 text-xs text-red-300">
          {adminError}
        </div>
      )}
      {adminSuccess && (
        <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-300">
          {adminSuccess}
        </div>
      )}

      {/* KPI Cards (Always visible on overview, or summarized) */}
      {(activeTab === 'admin-overview' || activeTab === 'dashboard') && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#111114] border border-zinc-800/80 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                <span>TOTAL STUDENTS</span>
                <Users className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="text-3xl font-bold">{studentCount}</div>
              <div className="text-xs text-emerald-400 mt-1">{activeCount} active accounts</div>
            </div>

            <div className="bg-[#111114] border border-zinc-800/80 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                <span>STUDY RESOURCES</span>
                <FileText className="w-4 h-4 text-purple-400" />
              </div>
              <div className="text-3xl font-bold">{materials.length}</div>
              <div className="text-xs text-zinc-400 mt-1">Indexed in Vector DB</div>
            </div>

            <div className="bg-[#111114] border border-zinc-800/80 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                <span>PAID SUBSCRIPTIONS</span>
                <CreditCard className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-3xl font-bold">{proEnterpriseCount}</div>
              <div className="text-xs text-emerald-400 mt-1">Pro & Enterprise Tiers</div>
            </div>

            <div className="bg-[#111114] border border-zinc-800/80 rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                <span>AI ENGINE CONFIG</span>
                <Cpu className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-bold text-emerald-400">{ragEnabled ? 'RAG Active' : 'RAG Off'}</div>
              <div className="text-xs text-zinc-400 mt-1">Model: {aiModel}</div>
            </div>
          </div>

          {/* Platform Growth Chart + System Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-[#111114] border border-zinc-800/80 rounded-2xl p-6">
              <h2 className="text-base font-semibold mb-1">Platform Usage & AI Inquiry Volume</h2>
              <p className="text-xs text-zinc-400 mb-4">Monthly student growth vs. LLM processing requests</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={PLATFORM_GROWTH_DATA}>
                    <defs>
                      <linearGradient id="adminChart" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis dataKey="month" stroke="#71717a" fontSize={12} />
                    <YAxis stroke="#71717a" fontSize={12} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '12px' }}
                    />
                    <Area type="monotone" dataKey="aiQueries" stroke="#10b981" fill="url(#adminChart)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#111114] border border-zinc-800/80 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold">System Audit Logs</h2>
                <Activity className="w-4 h-4 text-zinc-400" />
              </div>
              <div className="space-y-3">
                {auditLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800/60 text-xs">
                    <div className="flex items-center justify-between font-medium">
                      <span className="text-zinc-200">{log.action}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] ${
                          log.status === 'Success'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : log.status === 'Warning'
                            ? 'bg-amber-500/10 text-amber-400'
                            : 'bg-red-500/10 text-red-400'
                        }`}
                      >
                        {log.status}
                      </span>
                    </div>
                    <div className="text-zinc-400 mt-1">Target: {log.target}</div>
                    <div className="text-zinc-500 text-[10px] mt-1">{log.actor} • {log.timestamp}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* User & Subscription Management Section */}
      {(activeTab === 'admin-overview' || activeTab === 'admin-users' || activeTab === 'dashboard') && (
        <div className="bg-[#111114] border border-zinc-800/80 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold">User & Subscription Management</h2>
              <p className="text-xs text-zinc-400">Manage student roles, subscription tiers, and account access</p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400 uppercase text-[11px]">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Subscription</th>
                  <th className="py-3 px-4">Storage</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-zinc-900/40">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-zinc-100">{u.name}</div>
                      <div className="text-zinc-500">{u.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-md font-medium ${
                          u.role === 'Admin'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={u.tier}
                        disabled={u.role === 'Admin'}
                        onChange={(e) => changeUserTier(u.id, e.target.value as 'Free' | 'Pro' | 'Enterprise')}
                        className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-zinc-200"
                      >
                        <option value="Free">Free</option>
                        <option value="Pro">Pro</option>
                        <option value="Enterprise">Enterprise</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-300">{u.storageUsedGB} GB</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] ${
                          u.status === 'Active'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-red-500/10 text-red-400'
                        }`}
                      >
                        {u.status === 'Active' ? <CheckCircle2 className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {u.role !== 'Admin' && (
                        <button
                          onClick={() => toggleUserStatus(u.id)}
                          className={`px-3 py-1.5 rounded-lg font-medium transition ${
                            u.status === 'Active'
                              ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20'
                              : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                          }`}
                        >
                          {u.status === 'Active' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Study Material Moderation + AI Configuration & Notifications */}
      {(activeTab === 'admin-materials' || activeTab === 'admin-settings' || activeTab === 'admin-overview' || activeTab === 'dashboard') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Content Moderation */}
          <div className="bg-[#111114] border border-zinc-800/80 rounded-2xl p-6">
            <h2 className="text-base font-semibold mb-1">Uploaded Study Materials</h2>
            <p className="text-xs text-zinc-400 mb-4">Audit and remove copyrighted or invalid uploads</p>
            <div className="space-y-3">
              {materials.map((m) => (
                <div key={m.id} className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800">
                  <div>
                    <div className="text-sm font-medium text-zinc-100">{m.title}</div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      {m.subject} • Uploaded by {m.owner} ({m.size})
                    </div>
                  </div>
                  <button
                    onClick={() => deleteMaterial(m.id)}
                    title="Delete Material"
                    className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* AI Configuration & System Notifications */}
          <div className="space-y-6">
            <div className="bg-[#111114] border border-zinc-800/80 rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <Sliders className="w-4 h-4 text-emerald-400" />
                <h2 className="text-base font-semibold">AI Model & System Parameters</h2>
              </div>
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1">Active LLM Provider</label>
                  <select
                    value={aiModel}
                    onChange={(e) => updateConfig({ aiModel: e.target.value })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200"
                  >
                    <option value="gemini-3.8-flash">Google Gemini 3.8 Flash (Recommended)</option>
                    <option value="gemini-3.5-flash-lite">Google Gemini 3.5 Flash Lite (Fast)</option>
                    <option value="gemini-3.1-pro-preview">Google Gemini 3.1 Pro (Preview)</option>
                    <option value="gemini-2.5-flash">Google Gemini 2.5 Flash (Legacy)</option>
                  </select>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-300">Vector RAG Semantic Indexing</span>
                  <input
                    type="checkbox"
                    checked={ragEnabled}
                    onChange={(e) => updateConfig({ ragEnabled: e.target.checked })}
                    className="accent-emerald-500 w-4 h-4"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Max Upload File Size: {maxUploadMB} MB</label>
                  <input
                    type="range"
                    min={256}
                    max={5120}
                    step={256}
                    value={maxUploadMB}
                    onChange={(e) => setMaxUploadMB(Number(e.target.value))}
                    onMouseUp={(e) => updateConfig({ maxUploadMB: Number((e.target as HTMLInputElement).value) })}
                    onTouchEnd={(e) => updateConfig({ maxUploadMB: Number((e.target as HTMLInputElement).value) })}
                    onKeyUp={(e) => updateConfig({ maxUploadMB: Number((e.target as HTMLInputElement).value) })}
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* Broadcast Notification */}
            <div className="bg-[#111114] border border-zinc-800/80 rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-3">
                <Bell className="w-4 h-4 text-indigo-400" />
                <h2 className="text-base font-semibold">Broadcast System Notification</h2>
              </div>
              <form onSubmit={handleBroadcast} className="space-y-3 text-xs">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Notification Heading"
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2"
                  />
                  <select
                    value={notifAudience}
                    onChange={(e) => setNotifAudience(e.target.value as any)}
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2"
                  >
                    <option value="All">All Users</option>
                    <option value="Free">Free Tier</option>
                    <option value="Pro">Pro Tier</option>
                    <option value="Enterprise">Enterprise</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  placeholder="Write announcement or maintenance alert..."
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-medium text-white transition"
                >
                  <Send className="w-3.5 h-3.5" /> Send Notification
                </button>
              </form>
              {sentNotifications.length > 0 && (
                <div className="mt-4 pt-3 border-t border-zinc-800 space-y-2">
                  {sentNotifications.slice(0, 2).map((n) => (
                    <div key={n.id} className="text-[11px] bg-zinc-900/60 p-2.5 rounded-lg">
                      <span className="font-semibold text-zinc-200">{n.title}</span>{' '}
                      <span className="text-zinc-500">({n.targetAudience} • {n.sentAt})</span>
                      <p className="text-zinc-400 mt-0.5">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
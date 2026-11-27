import React, { useState } from 'react';
import { Sparkles, Mail, Lock, User as UserIcon, ShieldCheck, GraduationCap } from 'lucide-react';
import { User, UserRole } from '../types';
import { MOCK_USERS } from '../lib/mockData';

interface AuthPagesProps {
  initialView?: 'login' | 'register';
  onLoginSuccess: (user: User) => void;
  onBackToLanding: () => void;
}

export const AuthPages: React.FC<AuthPagesProps> = ({ initialView = 'login', onLoginSuccess, onBackToLanding }) => {
  const [isLogin, setIsLogin] = useState(initialView === 'login');
  const [selectedRole, setSelectedRole] = useState<UserRole>('Student');
  const [email, setEmail] = useState('vatsal@university.edu');
  const [password, setPassword] = useState('••••••••');
  const [name, setName] = useState('');
  const [tier, setTier] = useState<'Free' | 'Pro' | 'Enterprise'>('Pro');
  const [error, setError] = useState('');

  const handleRoleSwitch = (role: UserRole) => {
    setSelectedRole(role);
    setError('');
    if (role === 'Admin') {
      setEmail('admin@studyos.edu');
      setPassword('admin123');
    } else {
      setEmail('vatsal@university.edu');
      setPassword('student123');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isLogin) {
      // Role-based verification
      const matchedUser = MOCK_USERS.find(
        (u) => u.email.toLowerCase() === email.toLowerCase() && u.role === selectedRole
      );

      if (!matchedUser) {
        setError(`No ${selectedRole} account found with this email. Try the demo credentials above.`);
        return;
      }

      if (matchedUser.status === 'Suspended') {
        setError('This account has been suspended by an Administrator.');
        return;
      }

      onLoginSuccess(matchedUser);
    } else {
      // Registration defaults to Student role (Admins cannot self-register publicly)
      const newUser: User = {
        id: `usr-${Date.now()}`,
        name: name || 'New Scholar',
        email,
        role: 'Student',
        tier,
        status: 'Active',
        joinedDate: new Date().toISOString().split('T')[0],
        storageUsedGB: 0,
        lecturesCount: 0,
      };
      onLoginSuccess(newUser);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#111114] border border-zinc-800/80 rounded-2xl p-8 shadow-2xl">
        <div className="flex flex-col items-center mb-6">
          <button onClick={onBackToLanding} className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center mb-4 hover:bg-indigo-500 transition">
            <Sparkles className="w-6 h-6 text-white" />
          </button>
          <h1 className="text-2xl font-bold tracking-tight">StudyOS Platform</h1>
          <p className="text-xs text-zinc-400 mt-1">AI-Powered Learning Intelligence Workspace</p>
        </div>

        {/* Role-Based Login Toggle */}
        {isLogin && (
          <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-900 rounded-xl border border-zinc-800 mb-6">
            <button
              type="button"
              onClick={() => handleRoleSwitch('Student')}
              className={`flex items-center justify-center gap-2 py-2.5 text-xs font-medium rounded-lg transition ${
                selectedRole === 'Student'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Student Login
            </button>
            <button
              type="button"
              onClick={() => handleRoleSwitch('Admin')}
              className={`flex items-center justify-center gap-2 py-2.5 text-xs font-medium rounded-lg transition ${
                selectedRole === 'Admin'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Portal
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Vatsal Patel"
                  className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              {selectedRole === 'Admin' && isLogin ? 'Administrator Email' : 'Academic Email'}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={selectedRole === 'Admin' ? 'admin@studyos.edu' : 'name@university.edu'}
                className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {!isLogin && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Select Tier
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['Free', 'Pro', 'Enterprise'] as const).map((plan) => (
                  <button
                    key={plan}
                    type="button"
                    onClick={() => setTier(plan)}
                    className={`py-2 px-3 rounded-xl border text-xs font-medium transition ${
                      tier === plan
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {plan}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            className={`w-full py-2.5 rounded-xl font-medium text-sm transition shadow-lg ${
              selectedRole === 'Admin' && isLogin
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
            }`}
          >
            {isLogin ? `Sign In as ${selectedRole}` : 'Create Student Account'}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-zinc-400">
          {isLogin ? (
            <>
              Don't have a student account?{' '}
              <button onClick={() => { setIsLogin(false); setSelectedRole('Student'); }} className="text-indigo-400 hover:underline">
                Create Free Account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button onClick={() => setIsLogin(true)} className="text-indigo-400 hover:underline">
                Sign In
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
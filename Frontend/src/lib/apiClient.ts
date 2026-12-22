/**
 * StudyOS Frontend API Client
 * Connects React components to backend/ (Express + Prisma) on VITE_API_URL or http://localhost:4000/api
 */

import type {
  AdminLog,
  AppNotification,
  ChatMessage,
  ConceptMap,
  ConceptNode,
  Lecture,
  Quiz,
  RecentActivity,
  SearchResult,
  StudyActivity,
  StudyGuide,
  Subject,
  SystemNotification,
  User,
  UserRole,
} from '../types';

const API_BASE =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL ||
  'http://localhost:4000/api';

const TOKEN_KEY = 'studyos_token';
const USER_KEY = 'studyos_user';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const REQUEST_TIMEOUT_MS = 120_000;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(init.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  // Only set JSON content-type when body is not FormData
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    signal: init.signal ?? (typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(REQUEST_TIMEOUT_MS) : undefined),
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const message = (data as { error?: string })?.error || `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }

  return data as T;
}

export interface ChatThread {
  id: string;
  userId: string;
  lectureId: string | null;
  title: string;
  createdAt: string;
  updatedAt: string;
  _count?: { messages: number };
}

export interface UserSettings {
  emailNotifications: boolean;
  weeklyReport: boolean;
  aiCreativity: 'concise' | 'elaborate' | 'interactive';
}

export interface SynthesizedNote {
  id: string;
  title: string;
  summary: string;
  highlights: string[];
  terms: { term: string; definition: string }[];
  createdAt: string;
}

export interface AdminMaterial {
  id: string;
  title: string;
  owner: string;
  ownerEmail: string;
  subject: string;
  size: string;
  status: string;
}

export interface SystemConfig {
  id: number;
  aiModel: string;
  ragEnabled: boolean;
  maxUploadMB: number;
}

export const apiClient = {
  // ==========================================
  // Auth
  // ==========================================
  auth: {
    async login(payload: { email: string; password: string; role?: UserRole }): Promise<{ token: string; user: User }> {
      const res = await request<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      return res;
    },

    async register(payload: {
      name: string;
      email: string;
      password: string;
    }): Promise<{ token: string; user: User }> {
      const res = await request<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      return res;
    },

    me(): Promise<{ user: User; settings: UserSettings | null }> {
      return request('/auth/me');
    },

    logout(): void {
      clearAuthSession();
    },
  },

  // ==========================================
  // Users & Settings
  // ==========================================
  users: {
    getProfile(): Promise<User & { storageLimitGB: number; settings: UserSettings | null }> {
      return request('/users/me');
    },

    updateProfile(payload: { name?: string; email?: string }): Promise<User> {
      return request('/users/me', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },

    updateSettings(payload: Partial<UserSettings>): Promise<UserSettings> {
      return request('/users/me/settings', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
  },

  // ==========================================
  // Subjects
  // ==========================================
  subjects: {
    list(): Promise<Subject[]> {
      return request('/subjects');
    },

    create(payload: { name: string; color?: string; icon?: string }): Promise<Subject> {
      return request('/subjects', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    delete(id: string): Promise<void> {
      return request(`/subjects/${id}`, { method: 'DELETE' });
    },
  },

  // ==========================================
  // Lectures
  // ==========================================
  lectures: {
    list(params?: { subjectId?: string; status?: string }): Promise<Lecture[]> {
      const qs = new URLSearchParams();
      if (params?.subjectId) qs.set('subjectId', params.subjectId);
      if (params?.status) qs.set('status', params.status);
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request(`/lectures${suffix}`);
    },

    get(id: string): Promise<Lecture> {
      return request(`/lectures/${id}`);
    },

    status(id: string): Promise<{ id: string; status: string; progress: number }> {
      return request(`/lectures/${id}/status`);
    },

    upload(payload: {
      title: string;
      subjectId: string;
      duration: string;
      professor: string;
      file?: File | null;
    }): Promise<Lecture> {
      if (payload.file) {
        const form = new FormData();
        form.append('title', payload.title);
        form.append('subjectId', payload.subjectId);
        form.append('duration', payload.duration);
        form.append('professor', payload.professor);
        form.append('file', payload.file);
        return request('/lectures/upload', { method: 'POST', body: form });
      }
      return request('/lectures/upload', {
        method: 'POST',
        body: JSON.stringify({
          title: payload.title,
          subjectId: payload.subjectId,
          duration: payload.duration,
          professor: payload.professor,
        }),
      });
    },

    delete(id: string): Promise<void> {
      return request(`/lectures/${id}`, { method: 'DELETE' });
    },
  },

  // ==========================================
  // Notes
  // ==========================================
  notes: {
    list(): Promise<SynthesizedNote[]> {
      return request('/notes');
    },

    synthesize(rawContent: string, subjectId?: string): Promise<SynthesizedNote> {
      return request('/notes/synthesize', {
        method: 'POST',
        body: JSON.stringify({ rawContent, subjectId }),
      });
    },

    delete(id: string): Promise<void> {
      return request(`/notes/${id}`, { method: 'DELETE' });
    },
  },

  // ==========================================
  // Study Guides
  // ==========================================
  studyGuides: {
    list(): Promise<StudyGuide[]> {
      return request('/study-guides');
    },

    get(id: string): Promise<StudyGuide> {
      return request(`/study-guides/${id}`);
    },

    updateProgress(id: string, progress: number): Promise<{ id: string; progress: number }> {
      return request(`/study-guides/${id}/progress`, {
        method: 'PATCH',
        body: JSON.stringify({ progress }),
      });
    },

    generate(lectureId: string): Promise<StudyGuide> {
      return request(`/study-guides/generate/${lectureId}`, { method: 'POST' });
    },
  },

  // ==========================================
  // Quizzes
  // ==========================================
  quizzes: {
    list(): Promise<Quiz[]> {
      return request('/quizzes');
    },

    get(id: string): Promise<Quiz> {
      return request(`/quizzes/${id}`);
    },

    submitAttempt(
      quizId: string,
      payload: { answers: number[]; timeTakenSeconds?: number }
    ): Promise<{ attemptId: string; score: number; highScore: number }> {
      return request(`/quizzes/${quizId}/attempts`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    generate(lectureId: string, numQuestions = 5): Promise<Quiz> {
      return request(`/quizzes/generate/${lectureId}`, {
        method: 'POST',
        body: JSON.stringify({ numQuestions }),
      });
    },
  },

  // ==========================================
  // Concept Maps
  // ==========================================
  conceptMaps: {
    list(): Promise<ConceptMap[]> {
      return request('/concept-maps');
    },

    get(id: string): Promise<ConceptMap> {
      return request(`/concept-maps/${id}`);
    },

    updateNode(
      mapId: string,
      nodeId: string,
      payload: Partial<Pick<ConceptNode, 'label' | 'description' | 'x' | 'y'>>
    ): Promise<ConceptNode> {
      return request(`/concept-maps/${mapId}/nodes/${nodeId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },

    generate(lectureId: string): Promise<ConceptMap> {
      return request(`/concept-maps/generate/${lectureId}`, { method: 'POST' });
    },
  },

  // ==========================================
  // AI Chat
  // ==========================================
  chat: {
    listThreads(lectureId?: string): Promise<ChatThread[]> {
      const qs = lectureId ? `?lectureId=${encodeURIComponent(lectureId)}` : '';
      return request(`/chat/threads${qs}`);
    },

    createThread(payload?: { title?: string; lectureId?: string }): Promise<ChatThread> {
      return request('/chat/threads', {
        method: 'POST',
        body: JSON.stringify(payload ?? {}),
      });
    },

    getMessages(threadId: string): Promise<ChatMessage[]> {
      return request(`/chat/threads/${threadId}/messages`);
    },

    sendMessage(threadId: string, text: string): Promise<{ userMsg: ChatMessage; aiMsg: ChatMessage }> {
      return request(`/chat/threads/${threadId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
    },

    deleteThread(threadId: string): Promise<void> {
      return request(`/chat/threads/${threadId}`, { method: 'DELETE' });
    },
  },

  // ==========================================
  // Semantic Search
  // ==========================================
  search: {
    semantic(query: string, topK = 5): Promise<SearchResult[]> {
      return request('/search/semantic', {
        method: 'POST',
        body: JSON.stringify({ query, topK }),
      });
    },
  },

  // ==========================================
  // Analytics & Notifications
  // ==========================================
  analytics: {
    async overview() {
      const res = await request<{
        activities: StudyActivity[];
        recent: RecentActivity[];
        stats: {
          totalLectures: number;
          totalStudyHours: number;
          quizzesCompleted: number;
          avgQuizScore: number;
          studyGuidesCount: number;
          questionsAsked: number;
        };
      }>('/analytics/overview');

      return {
        activities: res.activities,
        recent: res.recent,
        stats: {
          ...res.stats,
          studyHours: res.stats.totalStudyHours,
          aiQuestions: res.stats.questionsAsked,
        },
      };
    },
  },

  notifications: {
    list(): Promise<AppNotification[]> {
      return request('/notifications');
    },

    markRead(id: string): Promise<void> {
      return request(`/notifications/${id}/read`, { method: 'PATCH' });
    },

    clearAll(): Promise<void> {
      return request('/notifications', { method: 'DELETE' });
    },
  },

  // ==========================================
  // Admin Console
  // ==========================================
  admin: {
    overview(): Promise<{
      kpis: {
        totalStudents: number;
        activeUsers: number;
        paidSubscriptions: number;
        totalMaterials: number;
        totalAiQueries: number;
        aiModel: string;
      };
    }> {
      return request('/admin/overview');
    },

    listUsers(q?: string): Promise<User[]> {
      const qs = q ? `?q=${encodeURIComponent(q)}` : '';
      return request(`/admin/users${qs}`);
    },

    setUserStatus(id: string, status: 'Active' | 'Suspended'): Promise<{ id: string; status: string }> {
      return request(`/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },

    setUserTier(id: string, tier: 'Free' | 'Pro' | 'Enterprise'): Promise<{ id: string; tier: string }> {
      return request(`/admin/users/${id}/tier`, {
        method: 'PATCH',
        body: JSON.stringify({ tier }),
      });
    },

    listMaterials(): Promise<AdminMaterial[]> {
      return request('/admin/materials');
    },

    deleteMaterial(id: string): Promise<void> {
      return request(`/admin/materials/${id}`, { method: 'DELETE' });
    },

    getConfig(): Promise<SystemConfig> {
      return request('/admin/config');
    },

    updateConfig(payload: Partial<Pick<SystemConfig, 'aiModel' | 'ragEnabled' | 'maxUploadMB'>>): Promise<SystemConfig> {
      return request('/admin/config', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },

    broadcastNotification(payload: {
      title: string;
      message: string;
      type?: 'System' | 'Billing' | 'Study' | 'Alert';
      targetAudience: 'All' | 'Free' | 'Pro' | 'Enterprise';
    }): Promise<SystemNotification & { recipientsCount: number }> {
      return request('/admin/notifications/broadcast', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },

    listAuditLogs(): Promise<AdminLog[]> {
      return request('/admin/audit-logs');
    },
  },
};

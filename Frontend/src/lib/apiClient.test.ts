import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiClient,
  clearAuthSession,
  getAuthToken,
  setAuthToken,
} from './apiClient.js';

const fetchMock = vi.fn();

function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
  });
}

function lastRequest() {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { url, init, headers: new Headers(init.headers) };
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  localStorage.clear();
});

describe('auth session storage', () => {
  it('stores, reads and clears the JWT and cached user', () => {
    expect(getAuthToken()).toBeNull();
    setAuthToken('abc123');
    localStorage.setItem('studyos_user', JSON.stringify({ id: 'u1' }));
    expect(getAuthToken()).toBe('abc123');
    clearAuthSession();
    expect(getAuthToken()).toBeNull();
    expect(localStorage.getItem('studyos_user')).toBeNull();
  });
});

describe('request plumbing', () => {
  it('adds a Bearer token only when one is stored', async () => {
    respond({ ok: true });
    await apiClient.auth.me();
    expect(lastRequest().headers.has('Authorization')).toBe(false);

    setAuthToken('jwt-token');
    respond({ ok: true });
    await apiClient.auth.me();
    expect(lastRequest().headers.get('Authorization')).toBe('Bearer jwt-token');
  });

  it('uses JSON content type for object bodies but not FormData', async () => {
    respond({ ok: true });
    await apiClient.auth.login({ email: 'a@b.cc', password: 'student123' });
    expect(lastRequest().headers.get('Content-Type')).toBe('application/json');

    respond({ ok: true });
    await apiClient.lectures.upload({
      title: 'Lecture',
      subjectId: 's1',
      duration: '40:00',
      professor: 'Dr. X',
      file: new File(['data'], 'lecture.txt', { type: 'text/plain' }),
    });
    expect(lastRequest().headers.has('Content-Type')).toBe(false);
    expect(lastRequest().init.body).toBeInstanceOf(FormData);
  });

  it('treats 204 as an empty response and surfaces API errors', async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, status: 204, json: vi.fn() });
    await expect(apiClient.notifications.clearAll()).resolves.toBeUndefined();

    respond({ error: 'Subject not found' }, 404);
    await expect(apiClient.subjects.delete('missing')).rejects.toThrow('Subject not found');

    respond({}, 500);
    await expect(apiClient.subjects.delete('missing')).rejects.toThrow('Request failed (500)');
  });
});

describe('typed API endpoints', () => {
  it('stores the JWT on login and normalizes the analytics stats', async () => {
    respond({
      token: 'jwt-from-server',
      user: { id: 'u1', role: 'Student' },
    });
    const login = await apiClient.auth.login({ email: 'student@test.edu', password: 'student123' });
    expect(login.token).toBe('jwt-from-server');
    expect(getAuthToken()).toBe('jwt-from-server');
    expect(lastRequest().url).toBe('http://localhost:4000/api/auth/login');

    respond({
      activities: [],
      recent: [],
      stats: {
        totalLectures: 3,
        totalStudyHours: 4.5,
        quizzesCompleted: 2,
        avgQuizScore: 80,
        studyGuidesCount: 1,
        questionsAsked: 7,
      },
    });
    const analytics = await apiClient.analytics.overview();
    expect(analytics.stats).toMatchObject({ studyHours: 4.5, aiQuestions: 7 });
  });

  it('sends the expected payloads for chat, search and admin broadcasts', async () => {
    respond([{ lectureId: 'l1' }]);
    await apiClient.search.semantic('backprop', 3);
    expect(lastRequest().url).toBe('http://localhost:4000/api/search/semantic');
    expect(JSON.parse(String(lastRequest().init.body))).toEqual({ query: 'backprop', topK: 3 });

    respond({ userMsg: { id: 'm1' }, aiMsg: { id: 'm2' } });
    await apiClient.chat.sendMessage('t1', 'Explain backprop');
    expect(lastRequest().url).toBe('http://localhost:4000/api/chat/threads/t1/messages');
    expect(JSON.parse(String(lastRequest().init.body))).toEqual({ text: 'Explain backprop' });

    respond({ id: 'n1', recipientsCount: 2 });
    await apiClient.admin.broadcastNotification({
      title: 'Maintenance',
      message: 'Back soon',
      targetAudience: 'Pro',
    });
    expect(lastRequest().url).toBe('http://localhost:4000/api/admin/notifications/broadcast');
    expect(JSON.parse(String(lastRequest().init.body))).toMatchObject({
      title: 'Maintenance',
      targetAudience: 'Pro',
    });
  });

  it('uses the default topK for semantic search', async () => {
    respond([]);
    await apiClient.search.semantic('deadlock');
    expect(JSON.parse(String(lastRequest().init.body))).toEqual({ query: 'deadlock', topK: 5 });
  });
});

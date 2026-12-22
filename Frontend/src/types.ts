/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'Student' | 'Admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  tier: 'Free' | 'Pro' | 'Enterprise';
  status: 'Active' | 'Suspended';
  joinedDate: string;
  storageUsedGB: number;
  storageLimitGB?: number;
  lecturesCount: number;
}

export interface SystemNotification {
  id: string;
  title: string;
  message: string;
  type: 'System' | 'Billing' | 'Study' | 'Alert';
  targetAudience: 'All' | 'Free' | 'Pro' | 'Enterprise';
  sentAt: string;
}

export interface AdminLog {
  id: string;
  action: string;
  actor: string;
  target: string;
  timestamp: string;
  status: 'Success' | 'Warning' | 'Error';
}

export interface Subject {
  id: string;
  name: string;
  color: string; // e.g. "purple", "blue", "indigo", "emerald"
  icon: string;  // lucide icon name
  lectureCount: number;
}

export type LectureStatus = "Processing" | "Ready" | "Failed";

export interface Lecture {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  professor: string;
  date: string;
  duration: string; // e.g. "45:12"
  status: LectureStatus;
  progress?: number; // upload progress if processing
  thumbnail?: string;
  summary?: string;
  keyTopics?: string[];
  definitions?: { term: string; definition: string }[];
  transcript?: { speaker: string; time: string; text: string }[];
  studyGuideId?: string;
  quizId?: string;
  conceptMapId?: string;
}

export interface MCQ {
  id: string;
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  lectureId?: string;
  questionsCount: number;
  timeLimit: number; // in seconds, e.g. 600 (10 mins)
  questions: MCQ[];
  highScore?: number;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: string;
  citations?: string[];
}

export interface StudyGuide {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  lectureId?: string;
  lastUpdated: string;
  progress: number; // percentage completed
  chapters: {
    id: string;
    title: string;
    content: string;
    keyPoints: string[];
    definitions: { term: string; definition: string }[];
    examples: string[];
    commonMistakes: string[];
    vivaQuestions: { question: string; answer: string }[];
  }[];
}

export interface ConceptNode {
  id: string;
  label: string;
  description: string;
  type: "root" | "category" | "concept" | "detail";
  x: number;
  y: number;
}

export interface ConceptEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface ConceptMap {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  lectureId?: string;
  nodes: ConceptNode[];
  edges: ConceptEdge[];
}

export interface StudyActivity {
  id: string;
  date: string; // YYYY-MM-DD
  studyMinutes: number;
  lecturesUploaded: number;
  questionsAsked: number;
  quizzesCompleted: number;
}

export interface RecentActivity {
  id: string;
  type: "upload" | "chat" | "quiz" | "guide";
  title: string;
  timestamp: string;
  detail: string;
  status?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: "success" | "info" | "warning";
}

export interface SearchResult {
  lectureId: string;
  lectureTitle: string;
  subjectName: string;
  professor: string;
  confidence: number; // e.g. 96
  matchSegment: string;
  highlightText: string;
  summary: string;
  relatedConcepts: string[];
}

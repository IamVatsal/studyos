/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { store } from "./mockData";
import {
  Lecture,
  Quiz,
  StudyGuide,
  ConceptMap,
  SearchResult,
  User,
  Subject,
  AppNotification
} from "../types";

// Helper delay utility
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const mockServices = {
  // ==========================================
  // User Profile Service
  // ==========================================
  async getUserProfile(): Promise<User> {
    await delay(600);
    return store.getUser();
  },

  async updateUserProfile(profile: Partial<User>): Promise<User> {
    await delay(800);
    store.updateUser(profile);
    return store.getUser();
  },

  // ==========================================
  // Subjects Service
  // ==========================================
  async getSubjects(): Promise<Subject[]> {
    await delay(500);
    return store.getSubjects();
  },

  // ==========================================
  // Lecture Library Service
  // ==========================================
  async getLectures(): Promise<Lecture[]> {
    await delay(700);
    return store.getLectures();
  },

  async getLecture(id: string): Promise<Lecture | undefined> {
    await delay(600);
    return store.getLectures().find(l => l.id === id);
  },

  async uploadLecture(title: string, subjectId: string, duration: string, professor: string): Promise<Lecture> {
    await delay(1000); // realistic network upload lag

    const subjects = store.getSubjects();
    const sub = subjects.find(s => s.id === subjectId) || subjects[0];

    const lecture = store.addLecture({
      title,
      subjectId: sub.id,
      subjectName: sub.name,
      professor: professor || "Guest Lecturer",
      duration: duration || "40:00",
      thumbnail: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&auto=format&fit=crop&q=80"
    });

    return lecture;
  },

  // ==========================================
  // Quizzes Service
  // ==========================================
  async getQuizzes(): Promise<Quiz[]> {
    await delay(650);
    return store.getQuizzes();
  },

  async getQuiz(id: string): Promise<Quiz | undefined> {
    await delay(500);
    return store.getQuizzes().find(q => q.id === id);
  },

  async submitQuizScore(quizId: string, score: number): Promise<void> {
    await delay(750);
    store.completeQuiz(quizId, score);
  },

  async generateQuiz(lectureId: string): Promise<Quiz> {
    await delay(1200); // generating quiz takes longer

    const lectures = store.getLectures();
    const lec = lectures.find(l => l.id === lectureId);
    if (!lec) {
      throw new Error("Lecture not found");
    }

    const quizzes = store.getQuizzes();
    const existing = quizzes.find(q => q.lectureId === lectureId);
    if (existing) {
      return existing;
    }

    // fallback, if none existed we create a random one
    const newQuiz: Quiz = {
      id: `q-gen-${Date.now()}`,
      title: `AI Quiz: ${lec.title}`,
      subjectId: lec.subjectId,
      subjectName: lec.subjectName,
      lectureId: lec.id,
      questionsCount: 3,
      timeLimit: 180,
      questions: [
        {
          id: `q-g1-${Date.now()}`,
          question: `Which principal component was highlighted in "${lec.title}"?`,
          options: ["Core Optimization Layers", "Network Handshake Procedures", "Database Key Restructuring", "None of the above"],
          correctAnswerIndex: 0,
          explanation: "The AI parsing engine emphasizes Core Optimization Layers as the foundational concept."
        }
      ]
    };

    // add to store list
    // (normally done internally in mock store, but we append here)
    const storeObj = (store as any).data;
    storeObj.quizzes.push(newQuiz);
    store.saveToLocalStorage();

    return newQuiz;
  },

  // ==========================================
  // Study Guides Service
  // ==========================================
  async getStudyGuides(): Promise<StudyGuide[]> {
    await delay(700);
    return store.getStudyGuides();
  },

  async getStudyGuide(id: string): Promise<StudyGuide | undefined> {
    await delay(500);
    return store.getStudyGuides().find(g => g.id === id);
  },

  async updateStudyGuideProgress(id: string, progress: number): Promise<void> {
    await delay(400);
    store.updateGuideProgress(id, progress);
  },

  // ==========================================
  // Concept Maps Service
  // ==========================================
  async getConceptMaps(): Promise<ConceptMap[]> {
    await delay(600);
    return store.getConceptMaps();
  },

  async getConceptMap(id: string): Promise<ConceptMap | undefined> {
    await delay(500);
    return store.getConceptMaps().find(cm => cm.id === id);
  },

  // ==========================================
  // Semantic Search Service
  // ==========================================
  async searchConcept(query: string): Promise<SearchResult[]> {
    await delay(800); // semantic lookup feels smart with brief delay

    const lower = query.toLowerCase();

    // Setup realistic search results with matching segments
    const allResults: SearchResult[] = [
      {
        lectureId: "lec-1",
        lectureTitle: "Process Synchronization & Deadlock Prevention",
        subjectName: "Operating Systems",
        professor: "Dr. Aris Thorne",
        confidence: 98,
        matchSegment: "...a state where a set of processes are blocked because each process is holding a resource and waiting for another resource held by some other process. This condition represents a Deadlock...",
        highlightText: "holding a resource and waiting for another resource held by some other process",
        summary: "Detailed overview of Resource Allocation Graphs, Coffman criteria (Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait), and Banker's Algorithm.",
        relatedConcepts: ["Circular Wait", "Mutual Exclusion", "Banker's Algorithm", "Resource Allocation Graph"]
      },
      {
        lectureId: "lec-2",
        lectureTitle: "SQL Joins, Indexing & Query Tuning",
        subjectName: "Database Systems",
        professor: "Prof. Sarah Jenkins",
        confidence: 84,
        matchSegment: "...without indexes, tables perform a nested loop join that scans all rows. B-Tree structures allow us to optimize queries and avoid costly table locks or deadlock blockages during heavy operations...",
        highlightText: "optimize queries and avoid costly table locks or deadlock blockages",
        summary: "Explains how query plans leverage primary key indexes to perform O(log N) lookups, preventing database page locks.",
        relatedConcepts: ["B-Tree Index", "Query Optimizer", "Inner Join", "Table Lock"]
      },
      {
        lectureId: "lec-3",
        lectureTitle: "Neural Networks: Backpropagation Math",
        subjectName: "Artificial Intelligence",
        professor: "Dr. Alan Turing",
        confidence: 42,
        matchSegment: "...calculating gradients backwards from output to input. If updating weights is stalled in a localized mathematical sink, optimization can freeze, resembling logical wait deadlocks...",
        highlightText: "optimization can freeze, resembling logical wait deadlocks",
        summary: "Formulates activation gradients, chain rule computations, and learning rate impact on local minima.",
        relatedConcepts: ["Gradient Descent", "Loss Function", "Chain Rule", "Activation Function"]
      }
    ];

    if (!query) {
      return allResults;
    }

    // Filter results if user searched for specific keywords
    if (lower.includes("deadlock") || lower.includes("explain deadlock") || lower.includes("process") || lower.includes("synchronization")) {
      return [allResults[0], allResults[1]];
    }

    if (lower.includes("sql") || lower.includes("join") || lower.includes("index")) {
      return [allResults[1]];
    }

    if (lower.includes("neural") || lower.includes("math") || lower.includes("gradient") || lower.includes("backprop")) {
      return [allResults[2]];
    }

    // default returns sorted list based on relevance matching
    return allResults.filter(r =>
      r.lectureTitle.toLowerCase().includes(lower) ||
      r.summary.toLowerCase().includes(lower) ||
      r.matchSegment.toLowerCase().includes(lower) ||
      r.relatedConcepts.some(c => c.toLowerCase().includes(lower))
    );
  },

  // ==========================================
  // AI Chat Service
  // ==========================================
  async sendChatMessage(messageText: string): Promise<{ userMsg: any; aiMsg: any }> {
    await delay(1000); // simulate thinking and streaming

    const userMsg = store.addChatMessage("user", messageText);

    // Create realistic smart responses depending on query content
    let responseText = "That's an interesting question! Based on your uploaded materials, this touches on foundational topics. Could you clarify if you'd like a code example, an explanation of the underlying math, or a conceptual breakdown?";

    const lower = messageText.toLowerCase();
    if (lower.includes("deadlock") || lower.includes("coffman") || lower.includes("circular wait")) {
      responseText = `**Deadlock** occurs when processes are stuck waiting for resources held by each other. 

Under the **Coffman formulation**, all 4 conditions must be met:
1. **Mutual Exclusion**: Resources cannot be shared.
2. **Hold and Wait**: A process holds resource A while waiting for B.
3. **No Preemption**: Resources cannot be snatched forcibly.
4. **Circular Wait**: A waiting chain $P_0 \\rightarrow P_1 \\rightarrow P_2 \\rightarrow P_0$ exists.

**How to prevent this:** 
You can break **Circular Wait** by enforcing a global ordering on all locks. If threads must acquire Lock #1 *before* acquiring Lock #2, a cycle is mathematically impossible!`;
    } else if (lower.includes("join") || lower.includes("sql") || lower.includes("index")) {
      responseText = `In relational database engines:
- **Inner Join**: Returns rows where keys match in *both* tables.
- **Left Join**: Returns *all* rows from the left table, padding missing right table columns with \`NULL\`.

To speed these joins up, you should create a **B-Tree Index** on the join key columns. This converts an $O(N \\times M)$ table scan into an efficient $O(N \\log M)$ index lookup! You can verify this by prepending your query with \`EXPLAIN SELECT ...\``;
    } else if (lower.includes("neural") || lower.includes("backprop") || lower.includes("activation")) {
      responseText = `**Backpropagation** is the algorithm neural networks use to learn. It works by:
1. Running a **forward pass** to calculate prediction outputs and error loss.
2. Walking **backward** through the layers, applying the mathematical **Chain Rule** of calculus to find the partial derivative of the loss with respect to each weight:
   $$\\frac{\\partial L}{\\partial w} = \\frac{\\partial L}{\\partial y} \\cdot \\frac{\\partial y}{\\partial z} \\cdot \\frac{\\partial z}{\\partial w}$$
3. Updating weights using **Gradient Descent**: $w \\leftarrow w - \\eta \\frac{\\partial L}{\\partial w}$, where $\\eta$ is the learning rate.`;
    } else if (lower.includes("hello") || lower.includes("hi ") || lower.includes("hey")) {
      responseText = "Hello! I'm your StudyOS AI tutor. I have fully parsed your lecture recordings, transcripts, and textbook notes. What concepts can I explain or quiz you on today?";
    }

    const aiMsg = store.addChatMessage("ai", responseText);

    return { userMsg, aiMsg };
  },

  // ==========================================
  // Analytics Service
  // ==========================================
  async getAnalyticsData() {
    await delay(500);
    return {
      activities: store.getStudyActivities(),
      recent: store.getRecentActivities(),
      stats: store.getGlobalStats()
    };
  },

  // ==========================================
  // Notifications Service
  // ==========================================
  async getNotifications(): Promise<AppNotification[]> {
    await delay(300);
    return store.getNotifications();
  },

  async markNotificationRead(id: string): Promise<void> {
    store.markNotificationRead(id);
  },

  async clearNotifications(): Promise<void> {
    store.clearAllNotifications();
  }
};

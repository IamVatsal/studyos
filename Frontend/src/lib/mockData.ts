/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  User,
  Subject,
  Lecture,
  Quiz,
  StudyGuide,
  ConceptMap,
  StudyActivity,
  RecentActivity,
  AppNotification,
  ChatMessage,
  SystemNotification,
  AdminLog
} from "../types";

// ==========================================
// 1. Initial Mock Datasets
// ==========================================

export const MOCK_USERS: User[] = [
  {
    id: 'usr-admin-01',
    name: 'System Administrator',
    email: 'admin@studyos.edu',
    role: 'Admin',
    tier: 'Enterprise',
    status: 'Active',
    joinedDate: '2026-01-10',
    storageUsedGB: 2.1,
    lecturesCount: 0,
  },
  {
    id: 'usr-stu-01',
    name: 'Vatsal Patel',
    email: 'vatsal@university.edu',
    role: 'Student',
    tier: 'Pro',
    status: 'Active',
    joinedDate: '2026-02-14',
    storageUsedGB: 12.4,
    lecturesCount: 4,
  },
  {
    id: 'usr-stu-02',
    name: 'Kashish Samanta',
    email: 'kashish@university.edu',
    role: 'Student',
    tier: 'Enterprise',
    status: 'Active',
    joinedDate: '2026-02-18',
    storageUsedGB: 18.7,
    lecturesCount: 7,
  },
  {
    id: 'usr-stu-03',
    name: 'Prachi Vaishnav',
    email: 'prachi@university.edu',
    role: 'Student',
    tier: 'Free',
    status: 'Active',
    joinedDate: '2026-03-02',
    storageUsedGB: 1.8,
    lecturesCount: 2,
  },
  {
    id: 'usr-stu-04',
    name: 'Nihal Shah',
    email: 'nihal@university.edu',
    role: 'Student',
    tier: 'Pro',
    status: 'Suspended',
    joinedDate: '2026-03-15',
    storageUsedGB: 9.2,
    lecturesCount: 3,
  },
];

export const MOCK_ADMIN_LOGS: AdminLog[] = [
  { id: 'log-1', action: 'AI Preprocessing Completed', actor: 'Gemini Engine', target: 'Process Synchronization.mp4', timestamp: '8 mins ago', status: 'Success' },
  { id: 'log-2', action: 'Subscription Upgraded (Pro)', actor: 'Vatsal Patel', target: 'Stripe/Razorpay Webhook', timestamp: '1 hour ago', status: 'Success' },
  { id: 'log-3', action: 'Storage Quota Warning (90%)', actor: 'System Monitor', target: 'kashish@university.edu', timestamp: '3 hours ago', status: 'Warning' },
  { id: 'log-4', action: 'Account Suspended', actor: 'admin@studyos.edu', target: 'nihal@university.edu', timestamp: '1 day ago', status: 'Error' },
];

export const PLATFORM_GROWTH_DATA = [
  { month: 'Jun', activeStudents: 120, aiQueries: 1450, revenue: 420 },
  { month: 'Jul', activeStudents: 195, aiQueries: 2380, revenue: 690 },
  { month: 'Aug', activeStudents: 310, aiQueries: 4120, revenue: 1140 },
  { month: 'Sep', activeStudents: 460, aiQueries: 6290, revenue: 1780 },
  { month: 'Oct', activeStudents: 640, aiQueries: 8940, revenue: 2450 },
  { month: 'Nov', activeStudents: 890, aiQueries: 12400, revenue: 3390 },
];





export const INITIAL_USER: User = {
  id: "u-1",
  name: "Vatsal Patel",
  email: "vatsalpatel0609@gmail.com",
  role: "Student",
  tier: "Pro",
  status: "Active",
  joinedDate: "July 2026",
  storageUsedGB: 0,
  lecturesCount: 0,
};

export const INITIAL_SUBJECTS: Subject[] = [
  { id: "sub-1", name: "Operating Systems", color: "purple", icon: "Cpu", lectureCount: 4 },
  { id: "sub-2", name: "Database Systems", color: "blue", icon: "Database", lectureCount: 3 },
  { id: "sub-3", name: "Artificial Intelligence", color: "indigo", icon: "Brain", lectureCount: 2 },
  { id: "sub-4", name: "Computer Networks", color: "emerald", icon: "Globe", lectureCount: 2 }
];

export const INITIAL_LECTURES: Lecture[] = [
  {
    id: "lec-1",
    title: "Process Synchronization & Deadlock Prevention",
    subjectId: "sub-1",
    subjectName: "Operating Systems",
    professor: "Dr. Aris Thorne",
    date: "2026-06-28",
    duration: "52:14",
    status: "Ready",
    thumbnail: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=400&auto=format&fit=crop&q=80",
    summary: "This lecture covers the fundamental problems of process synchronization, resource allocation, and the critical criteria required for deadlock occurrence (Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait). It also introduces the Banker's Algorithm for deadlock avoidance.",
    keyTopics: [
      "The Critical Section Problem & Semaphores",
      "Coffman Deadlock Conditions",
      "Resource Allocation Graphs (RAG)",
      "Banker's Algorithm & Safe States"
    ],
    definitions: [
      { term: "Deadlock", definition: "A state where a set of processes are blocked because each process is holding a resource and waiting for another resource held by some other process." },
      { term: "Mutual Exclusion", definition: "Only one process can use a resource at any given time. If another process requests that resource, it must be delayed." },
      { term: "Circular Wait", definition: "A closed chain of processes exists such that each process holds one or more resources needed by the next process in the chain." },
      { term: "Safe State", definition: "A state in resource allocation where the system can allocate resources to each process in some order and still avoid deadlock." }
    ],
    transcript: [
      { speaker: "Dr. Aris Thorne", time: "00:00", text: "Welcome back, class. Today we are deep diving into one of the trickiest parts of operating systems design: Process Synchronization and the dreaded Deadlocks." },
      { speaker: "Dr. Aris Thorne", time: "05:12", text: "Consider what happens when Process A holds Resource 1 and wants Resource 2, while Process B holds Resource 2 and wants Resource 1. Neither can proceed. They are stuck forever. This is a classic Deadlock." },
      { speaker: "Dr. Aris Thorne", time: "12:34", text: "Now, the four conditions laid out by Edward Coffman in 1971 must ALL hold true for a deadlock to exist: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. If we can break even ONE of these, we prevent deadlocks." },
      { speaker: "Dr. Aris Thorne", time: "22:45", text: "Semaphores are integer variables used for signaling. We use them to solve the critical section problem. A mutex is just a binary semaphore with an owner." },
      { speaker: "Dr. Aris Thorne", time: "38:50", text: "Let's review the Banker's Algorithm. It's a resource allocation and deadlock avoidance algorithm that tests for safety by simulating the allocation of predetermined maximum possible amounts of all resources." }
    ],
    studyGuideId: "sg-1",
    quizId: "q-1",
    conceptMapId: "cm-1"
  },
  {
    id: "lec-2",
    title: "SQL Joins, Indexing & Query Tuning",
    subjectId: "sub-2",
    subjectName: "Database Systems",
    professor: "Prof. Sarah Jenkins",
    date: "2026-06-30",
    duration: "48:05",
    status: "Ready",
    thumbnail: "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?w=400&auto=format&fit=crop&q=80",
    summary: "This lecture details relational database joins (Inner, Left, Right, Full Outer), the internal mechanics of B-Tree indexing, and query plan execution strategies to optimize sluggish SQL queries.",
    keyTopics: [
      "Visualizing relational join types",
      "B-Tree and Hash Indexing structures",
      "EXPLAIN query execution plans",
      "Reducing full table scans"
    ],
    definitions: [
      { term: "B-Tree Index", definition: "A self-balancing tree data structure that maintains sorted data and allows searches, sequential access, insertions, and deletions in logarithmic time." },
      { term: "Inner Join", definition: "A join that returns records that have matching values in both tables." },
      { term: "Full Table Scan", definition: "An execution path where the database reads every single row of a table to find the requested rows, which is highly inefficient for large datasets." }
    ],
    transcript: [
      { speaker: "Prof. Sarah Jenkins", time: "00:01", text: "Good morning. Today, we're discussing how to make queries fast. Writing SQL is easy, but writing high-performance SQL is an art." },
      { speaker: "Prof. Sarah Jenkins", time: "10:15", text: "When you run an Inner Join, the query planner compares rows based on the join predicate. Without indexes, it has to perform a nested loop or hash join which scans everything." },
      { speaker: "Prof. Sarah Jenkins", time: "25:40", text: "This is where B-Trees come in. By navigating a balanced search tree, we can locate any key in O(log N) operations instead of O(N) linear scan time." }
    ],
    studyGuideId: "sg-2",
    quizId: "q-2",
    conceptMapId: "cm-2"
  },
  {
    id: "lec-3",
    title: "Neural Networks: Backpropagation Math",
    subjectId: "sub-3",
    subjectName: "Artificial Intelligence",
    professor: "Dr. Alan Turing",
    date: "2026-07-01",
    duration: "61:40",
    status: "Ready",
    thumbnail: "https://images.unsplash.com/photo-1507668077129-56e32842fceb?w=400&auto=format&fit=crop&q=80",
    summary: "An intensive math-focused session on how artificial neural networks learn via forward passes, cost calculation, and backpropagation of errors using the multivariable chain rule of calculus.",
    keyTopics: [
      "Forward Propagation & Activation Functions",
      "Mean Squared Error vs Cross-Entropy Loss",
      "Gradient Descent & Partial Derivatives",
      "Backpropagating gradients across hidden layers"
    ],
    definitions: [
      { term: "Backpropagation", definition: "The algorithm for calculating the gradient of the loss function with respect to the weights of the neural network, working backwards from output to input." },
      { term: "Gradient Descent", definition: "An optimization algorithm used to minimize a loss function by iteratively moving in the direction of steepest descent." }
    ],
    transcript: [
      { speaker: "Dr. Alan Turing", time: "00:10", text: "Hello everyone. Don't let the calculus scare you today. Backpropagation is simply the partial derivative chain rule from high school applied repeatedly." },
      { speaker: "Dr. Alan Turing", time: "20:30", text: "We compute the loss at the output layer. To understand how changing a weight in the first layer affects that loss, we trace the gradient back through each neuron connection." }
    ],
    studyGuideId: "sg-3",
    quizId: "q-3",
    conceptMapId: "cm-3"
  },
  {
    id: "lec-4",
    title: "IP Addressing & Subnetting Demystified",
    subjectId: "sub-4",
    subjectName: "Computer Networks",
    professor: "Prof. Linus Benson",
    date: "2026-07-02",
    duration: "39:55",
    status: "Ready",
    thumbnail: "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=400&auto=format&fit=crop&q=80",
    summary: "A practical guide to IP routing, CIDR notation, and the step-by-step math to split a network address block into multiple logical subnets with minimum host waste.",
    keyTopics: [
      "IPv4 Headers and Address structures",
      "CIDR Slash Notation (e.g., /24, /27)",
      "Calculating Network IDs and Broadcast IDs",
      "Creating variable length subnet masks (VLSM)"
    ],
    definitions: [
      { term: "CIDR", definition: "Classless Inter-Domain Routing, a method for allocating IP addresses and routing IP packets that replaced older class-based structures." },
      { term: "Subnet Mask", definition: "A 32-bit number that masks an IP address, dividing the IP address into network address and host address parts." }
    ],
    transcript: [
      { speaker: "Prof. Linus Benson", time: "00:05", text: "Let's make subnetting painless today. It's just binary operations of AND gates." },
      { speaker: "Prof. Linus Benson", time: "15:40", text: "When you see an IP with /26, it means the first 26 bits are locked for the network. The remaining 6 bits are yours to assign to hosts. That gives you 2^6, or 64 addresses, minus 2 for network and broadcast." }
    ],
    studyGuideId: "sg-4",
    quizId: "q-4",
    conceptMapId: "cm-4"
  }
];

export const INITIAL_QUIZZES: Quiz[] = [
  {
    id: "q-1",
    title: "Operating Systems: Deadlock Prevention & Semaphores",
    subjectId: "sub-1",
    subjectName: "Operating Systems",
    lectureId: "lec-1",
    questionsCount: 5,
    timeLimit: 300,
    highScore: 80,
    questions: [
      {
        id: "q1-1",
        question: "Which of the following is NOT one of the four Coffman conditions necessary for deadlock to occur?",
        options: [
          "Mutual Exclusion",
          "Hold and Wait",
          "Preemption",
          "Circular Wait"
        ],
        correctAnswerIndex: 2,
        explanation: "Preemption is actually the *opposite* of a deadlock condition. The deadlock condition is 'No Preemption', meaning resources cannot be forcibly snatched from a process."
      },
      {
        id: "q1-2",
        question: "The Banker's Algorithm is primarily used in operating systems for which strategy?",
        options: [
          "Deadlock Detection",
          "Deadlock Avoidance",
          "Deadlock Prevention",
          "Deadlock Recovery"
        ],
        correctAnswerIndex: 1,
        explanation: "The Banker's Algorithm dynamically models resource requests to ensure allocating a resource will keep the system in a safe state, which is a Deadlock Avoidance technique."
      },
      {
        id: "q1-3",
        question: "If a system is in an 'Unsafe State', what does this guarantee?",
        options: [
          "A deadlock will occur immediately",
          "A deadlock is guaranteed to occur at some point",
          "A deadlock is possible, but not guaranteed",
          "The system is currently deadlocked"
        ],
        correctAnswerIndex: 2,
        explanation: "An unsafe state is not necessarily deadlocked. It simply means that if processes request their maximum declared resources in an unfortunate sequence, the system has no guarantee of avoiding a deadlock."
      },
      {
        id: "q1-4",
        question: "What is the primary difference between a Semaphore and a Mutex?",
        options: [
          "Semaphores only support integers, mutexes use strings",
          "Mutexes have an concept of 'ownership' (only the locker can unlock), whereas semaphores do not",
          "Mutexes are hardware-level, semaphores are software-only",
          "Mutexes are slower than semaphores"
        ],
        correctAnswerIndex: 1,
        explanation: "A Mutex (mutual exclusion lock) has an ownership mechanism. Only the process/thread that successfully locked the mutex can release it. A Semaphore has no ownership and can be incremented/decremented by any thread."
      },
      {
        id: "q1-5",
        question: "To prevent deadlocks by breaking the 'Circular Wait' condition, what is a standard architectural approach?",
        options: [
          "Abolishing mutual exclusion entirely",
          "Ordering all resource types globally and requiring processes to request them in strictly increasing order of enumeration",
          "Terminating any process that waits more than 10 seconds",
          "Forcing all resources to be shareable read-only"
        ],
        correctAnswerIndex: 1,
        explanation: "Imposing a strict global ordering on all resources and enforcing that processes request them in ascending order mathematically prevents any circular dependency chain from forming."
      }
    ]
  },
  {
    id: "q-2",
    title: "SQL Joins & Indexing Mechanics",
    subjectId: "sub-2",
    subjectName: "Database Systems",
    lectureId: "lec-2",
    questionsCount: 4,
    timeLimit: 240,
    highScore: 100,
    questions: [
      {
        id: "q2-1",
        question: "Which index type is ideal for exact equality matches (e.g. WHERE id = 100) but useless for range searches (e.g. WHERE price > 50)?",
        options: [
          "B-Tree Index",
          "Hash Index",
          "Bitmap Index",
          "Clustered Index"
        ],
        correctAnswerIndex: 1,
        explanation: "A Hash index uses a hash table, offering constant time O(1) lookups for point queries. However, because hashes are not sorted, it cannot assist with range operators like >, <, or BETWEEN."
      },
      {
        id: "q2-2",
        question: "What does the 'EXPLAIN' statement do when prefixed to a SQL query?",
        options: [
          "It prints an educational definition of the SQL keywords used",
          "It analyzes the query grammar and flags syntax typos",
          "It returns the query optimizer's execution plan (showing join paths, scan types, and estimated cost)",
          "It automatically optimizes the query and speeds up execution"
        ],
        correctAnswerIndex: 2,
        explanation: "EXPLAIN outputs the query planner's roadmap, telling you whether it is performing costly full-table scans, using index lookups, and how it is joining tables together."
      },
      {
        id: "q2-3",
        question: "If Table A has 10 rows and Table B has 15 rows, what is the maximum possible row count of a LEFT JOIN?",
        options: [
          "10 rows",
          "15 rows",
          "150 rows",
          "Depends entirely on the join condition matching rows"
        ],
        correctAnswerIndex: 2,
        explanation: "If there are duplicate values on the join key, a join can multiply matching rows, up to a Cartesian product (10 * 15 = 150 rows)."
      },
      {
        id: "q2-4",
        question: "What is a major trade-off of adding too many indexes to a single SQL table?",
        options: [
          "Query read speeds will become slower",
          "Disk space remains unaffected but queries get locked",
          "Insert, Update, and Delete operations become slower because the database must rewrite index trees",
          "Indexes automatically delete old rows"
        ],
        correctAnswerIndex: 2,
        explanation: "While indexes accelerate SELECT queries, every INSERT, UPDATE, and DELETE statement now has the overhead of rewriting the relevant B-Trees, increasing write latency."
      }
    ]
  },
  {
    id: "q-3",
    title: "AI & Neural Networks Fundamentals",
    subjectId: "sub-3",
    subjectName: "Artificial Intelligence",
    lectureId: "lec-3",
    questionsCount: 3,
    timeLimit: 180,
    questions: [
      {
        id: "q3-1",
        question: "Which activation function outputs values in the range (-1, 1)?",
        options: ["Sigmoid", "ReLU", "Tanh", "Softmax"],
        correctAnswerIndex: 2,
        explanation: "The hyperbolic tangent (tanh) activation function outputs values between -1 and 1, whereas Sigmoid outputs in the range (0, 1)."
      },
      {
        id: "q3-2",
        question: "In training a neural network, what does the 'learning rate' control?",
        options: [
          "The speed at which data loads into RAM",
          "The step size taken towards a local minimum during gradient descent",
          "The total number of hidden layers created",
          "The accuracy score threshold"
        ],
        correctAnswerIndex: 1,
        explanation: "The learning rate is a scalar coefficient that dictates the size of the updates applied to weights along the negative gradient vector."
      },
      {
        id: "q3-3",
        question: "What is the primary benefit of the ReLU activation function compared to Sigmoid?",
        options: [
          "ReLU is mathematically smoother",
          "ReLU avoids the 'vanishing gradient' problem for active neurons and is computationally very cheap",
          "ReLU always returns positive values",
          "ReLU prevents overfitting completely"
        ],
        correctAnswerIndex: 1,
        explanation: "ReLU (f(x) = max(0, x)) has a constant gradient of 1 for positive inputs, which avoids saturating and vanishing gradients during backpropagation. It is also a simple threshold, making it fast to calculate."
      }
    ]
  }
];

export const INITIAL_STUDY_GUIDES: StudyGuide[] = [
  {
    id: "sg-1",
    title: "Process Coordination, Synchronization, & Deadlocks",
    subjectId: "sub-1",
    subjectName: "Operating Systems",
    lectureId: "lec-1",
    lastUpdated: "2026-06-29",
    progress: 75,
    chapters: [
      {
        id: "sg-1-c1",
        title: "Chapter 1: The Critical Section Problem",
        content: "When multiple processes execute concurrently and share a common data space, they can create race conditions where the outcome depends on the precise order of execution. To protect shared data, we define 'Critical Sections' in code. A valid solution to the critical section problem must satisfy three core criteria: Mutual Exclusion, Progress, and Bounded Waiting.",
        keyPoints: [
          "Race conditions occur when data integrity is lost due to interleaved asynchronous writes.",
          "Critical sections represent segments of code that access shared mutable resources.",
          "Semaphores (introduced by Edsger Dijkstra) solve this using wait() and signal() atomic routines."
        ],
        definitions: [
          { term: "Race Condition", definition: "A scenario where multiple threads access and manipulate the same data concurrently, and the outcome depends on the order of execution." },
          { term: "Critical Section", definition: "A block of code where shared resources are written or read, which must be executed mutually exclusively." }
        ],
        examples: [
          "Two threads executing counter++ concurrently on a shared integer variable: CPU reads the value into register, adds one, then writes back. Interleaving causes one increment to be completely overwritten and lost."
        ],
        commonMistakes: [
          "Using a simple flag boolean without hardware-level atomic instructions (like Test-And-Set or Compare-And-Swap), which leads to race conditions on the lock check itself."
        ],
        vivaQuestions: [
          { question: "What is Bounded Waiting?", answer: "A guarantee that there is a limit on the number of times other processes can enter their critical sections after a process has requested to enter, preventing starvation." }
        ]
      },
      {
        id: "sg-1-c2",
        title: "Chapter 2: Coffman Conditions & Deadlock Avoidance",
        content: "Deadlocks are a fatal state where progress is impossible. Under Edward Coffman's formulation, four specific criteria must occur simultaneously: 1. Mutual Exclusion, 2. Hold & Wait, 3. No Preemption, and 4. Circular Wait. Eliminating any single criteria eliminates deadlock risk. In practice, systems either employ strict prevention (e.g. ordered locking), avoidance (e.g. Banker's Algorithm), detection and recovery, or simply ignore the problem (the 'Ostrich Algorithm' used by general consumer OS).",
        keyPoints: [
          "Banker's Algorithm operates on vectors of Available, Allocation, Max, and Need resources to evaluate system Safety.",
          "A state is classified as 'Safe' if there exists at least one schedule order where all processes can obtain their declared maximum allocations and terminate.",
          "Modern systems often prefer recovery (aborting deadlocked processes or rolling back) over heavy static prevention."
        ],
        definitions: [
          { term: "Circular Wait", definition: "A chain of processes {P0, P1, ..., Pn} such that P0 waits for a resource held by P1, P1 waits for P2, and Pn waits for P0." },
          { term: "Ostrich Algorithm", definition: "The strategy of ignoring potential deadlocks, assuming they occur rarely enough that the prevention costs outweigh the occasional reboot." }
        ],
        examples: [
          "A classic deadlock scenario is dining philosophers sitting around a table with only one chopstick between each pair. If all philosophers pick up their left chopstick simultaneously, no right chopsticks are available, and they starve in mutual silence."
        ],
        commonMistakes: [
          "Confusing Deadlock with Starvation. Deadlock is a state where processes are permanently blocked waiting for each other. Starvation is a scheduling issue where a runnable process is infinitely postponed due to other processes having higher priority."
        ],
        vivaQuestions: [
          { question: "Why is the Banker's Algorithm rarely used in real commercial OS?", answer: "Because it requires processes to declare their maximum resource requirements in advance, and the number of devices/threads changes dynamically, making static declarations impractical." }
        ]
      }
    ]
  },
  {
    id: "sg-2",
    title: "SQL Query Optimization, Join Trees & B-Tree Mechanics",
    subjectId: "sub-2",
    subjectName: "Database Systems",
    lectureId: "lec-2",
    lastUpdated: "2026-06-30",
    progress: 40,
    chapters: [
      {
        id: "sg-2-c1",
        title: "Chapter 1: relational Joins Visualized",
        content: "A JOIN operation links rows across multiple tables. An Inner Join returns only matching keys. A Left Join returns all rows from the left table and matched rows from the right, filling mismatched right columns with NULL. Right Joins are mirror images. Full Outer Joins return all records from both tables, filling mismatches on either side with NULL.",
        keyPoints: [
          "On massive datasets, Outer Joins can be highly expensive.",
          "Join ordering is determined automatically by the query optimizer using cardinality estimations."
        ],
        definitions: [
          { term: "Cardinality", definition: "An estimate of the number of unique or total rows matching a query predicate, used to evaluate execution plans." }
        ],
        examples: [
          "SELECT users.name, orders.id FROM users LEFT JOIN orders ON users.id = orders.user_id; This returns ALL users, including those who have placed zero orders."
        ],
        commonMistakes: [
          "Performing joins on columns that lack index keys, resulting in nested-loop table scans of O(M * N) complexity."
        ],
        vivaQuestions: [
          { question: "What is a Cross Join?", answer: "A join that produces a Cartesian product, combining every row of the first table with every row of the second table." }
        ]
      }
    ]
  }
];

export const INITIAL_CONCEPT_MAPS: ConceptMap[] = [
  {
    id: "cm-1",
    title: "Operating Systems Core Architecture",
    subjectId: "sub-1",
    subjectName: "Operating Systems",
    lectureId: "lec-1",
    nodes: [
      { id: "n-1", label: "Operating System", description: "The system software that manages hardware and shares resources.", type: "root", x: 250, y: 30 },
      { id: "n-2", label: "Process Management", description: "Controls execution of programs, memory states, and resources.", type: "category", x: 100, y: 130 },
      { id: "n-3", label: "Memory Management", description: "Coordinates virtual memory, paging, and address mapping.", type: "category", x: 400, y: 130 },
      { id: "n-4", label: "Process", description: "An active instance of a running program with its own address space.", type: "concept", x: 60, y: 250 },
      { id: "n-5", label: "Thread", description: "The smallest sequence of programmed instructions that can be managed independently.", type: "concept", x: 200, y: 250 },
      { id: "n-6", label: "Deadlocks", description: "State where processes are permanently blocked waiting for resources.", type: "concept", x: 130, y: 370 },
      { id: "n-7", label: "Coffman Conditions", description: "Four conditions required for deadlock: Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait.", type: "detail", x: 50, y: 480 },
      { id: "n-8", label: "Banker's Algorithm", description: "Deadlock avoidance algorithm evaluating resource safety levels.", type: "detail", x: 250, y: 480 }
    ],
    edges: [
      { id: "e-1", source: "n-1", target: "n-2" },
      { id: "e-2", source: "n-1", target: "n-3" },
      { id: "e-3", source: "n-2", target: "n-4" },
      { id: "e-4", source: "n-2", target: "n-5" },
      { id: "e-5", source: "n-4", target: "n-6", label: "can enter" },
      { id: "e-6", source: "n-5", target: "n-6", label: "causes" },
      { id: "e-7", source: "n-6", target: "n-7", label: "governed by" },
      { id: "e-8", source: "n-6", target: "n-8", label: "avoided by" }
    ]
  },
  {
    id: "cm-2",
    title: "Relational Database Performance",
    subjectId: "sub-2",
    subjectName: "Database Systems",
    lectureId: "lec-2",
    nodes: [
      { id: "n2-1", label: "Database Engine", description: "The core service for storing, processing, and securing data.", type: "root", x: 250, y: 40 },
      { id: "n2-2", label: "SQL Queries", description: "Declarative statements to fetch and write records.", type: "category", x: 120, y: 150 },
      { id: "n2-3", label: "Indices", description: "Structures used to rapidly retrieve records without scanning full tables.", type: "category", x: 380, y: 150 },
      { id: "n2-4", label: "Joins", description: "Relating rows across tables based on common keys.", type: "concept", x: 60, y: 270 },
      { id: "n2-5", label: "B-Tree Index", description: "Balanced search tree for efficient sorted indexing.", type: "concept", x: 300, y: 270 },
      { id: "n2-6", label: "Hash Index", description: "Key-value hash array for instant point query lookups.", type: "concept", x: 440, y: 270 }
    ],
    edges: [
      { id: "e2-1", source: "n2-1", target: "n2-2" },
      { id: "e2-2", source: "n2-1", target: "n2-3" },
      { id: "e2-3", source: "n2-2", target: "n2-4" },
      { id: "e2-3a", source: "n2-3", target: "n2-5" },
      { id: "e2-3b", source: "n2-3", target: "n2-6" }
    ]
  }
];

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  { id: "m-1", sender: "ai", text: "Hello! I am your StudyOS learning companion. I've analyzed your Operating Systems lectures. Ask me anything about synchronization, semaphores, or the Coffman deadlock conditions!", timestamp: "6:30 PM" },
  { id: "m-2", sender: "user", text: "Can you explain Circular Wait simply?", timestamp: "6:31 PM" },
  { id: "m-3", sender: "ai", text: "Imagine you and your friend are holding hands in a closed ring. Person A has a pen and needs a paper to write. Person B has a paper and needs a pen. Both refuse to let go. \n\nMathematically, Process 1 holds Resource A and waits for B. Process 2 holds Resource B and waits for A. Neither can progress, creating a circular dependency loop. To break it, we order all resources globally so a process can never wait in a circle.", timestamp: "6:32 PM" }
];

export const INITIAL_ACTIVITIES: StudyActivity[] = [
  { id: "act-1", date: "2026-06-20", studyMinutes: 45, lecturesUploaded: 0, questionsAsked: 2, quizzesCompleted: 0 },
  { id: "act-2", date: "2026-06-21", studyMinutes: 90, lecturesUploaded: 1, questionsAsked: 5, quizzesCompleted: 1 },
  { id: "act-3", date: "2026-06-22", studyMinutes: 120, lecturesUploaded: 0, questionsAsked: 10, quizzesCompleted: 2 },
  { id: "act-4", date: "2026-06-23", studyMinutes: 30, lecturesUploaded: 0, questionsAsked: 1, quizzesCompleted: 0 },
  { id: "act-5", date: "2026-06-24", studyMinutes: 0, lecturesUploaded: 0, questionsAsked: 0, quizzesCompleted: 0 },
  { id: "act-6", date: "2026-06-25", studyMinutes: 60, lecturesUploaded: 1, questionsAsked: 4, quizzesCompleted: 0 },
  { id: "act-7", date: "2026-06-26", studyMinutes: 150, lecturesUploaded: 0, questionsAsked: 12, quizzesCompleted: 3 },
  { id: "act-8", date: "2026-06-27", studyMinutes: 75, lecturesUploaded: 1, questionsAsked: 3, quizzesCompleted: 1 },
  { id: "act-9", date: "2026-06-28", studyMinutes: 110, lecturesUploaded: 1, questionsAsked: 14, quizzesCompleted: 2 },
  { id: "act-10", date: "2026-06-29", studyMinutes: 180, lecturesUploaded: 0, questionsAsked: 25, quizzesCompleted: 4 },
  { id: "act-11", date: "2026-06-30", studyMinutes: 95, lecturesUploaded: 1, questionsAsked: 8, quizzesCompleted: 1 },
  { id: "act-12", date: "2026-07-01", studyMinutes: 130, lecturesUploaded: 1, questionsAsked: 18, quizzesCompleted: 3 },
  { id: "act-13", date: "2026-07-02", studyMinutes: 145, lecturesUploaded: 1, questionsAsked: 22, quizzesCompleted: 2 },
  { id: "act-14", date: "2026-07-03", studyMinutes: 60, lecturesUploaded: 0, questionsAsked: 6, quizzesCompleted: 1 }
];

export const INITIAL_RECENT_ACTIVITIES: RecentActivity[] = [
  { id: "ra-1", type: "upload", title: "New Lecture Uploaded", timestamp: "10 mins ago", detail: "IP Addressing & Subnetting Demystified", status: "Processed" },
  { id: "ra-2", type: "quiz", title: "Quiz Completed", timestamp: "2 hours ago", detail: "Scored 100% on SQL Indexing mechanics", status: "Perfect" },
  { id: "ra-3", type: "chat", title: "AI Tutor Conversation", timestamp: "Yesterday", detail: "Asked 3 questions about Coffman Deadlock Conditions" },
  { id: "ra-4", type: "guide", title: "Study Guide Generated", timestamp: "3 days ago", detail: "Process Coordination, Synchronization & Deadlocks" }
];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  { id: "n-notif-1", title: "Processing Complete", message: "Your lecture 'IP Addressing & Subnetting Demystified' has been successfully transcribed and organized into study resources.", timestamp: "10 mins ago", read: false, type: "success" },
  { id: "n-notif-2", title: "Weekly Progress Report", message: "Incredible job! You studied for 9.5 hours this week, a 25% increase from last week.", timestamp: "Yesterday", read: false, type: "info" },
  { id: "n-notif-3", title: "Study Goal Alert", message: "Keep the streak alive! You are only 15 minutes away from your daily learning goal.", timestamp: "2 days ago", read: true, type: "warning" }
];

// ==========================================
// 2. Stateful LocalStorage Mock Store
// ==========================================

export class MockDataStore {
  private static STORAGE_KEY = "studyos_store_v1";

  private data: {
    user: User;
    subjects: Subject[];
    lectures: Lecture[];
    quizzes: Quiz[];
    studyGuides: StudyGuide[];
    conceptMaps: ConceptMap[];
    chatHistory: ChatMessage[];
    studyActivities: StudyActivity[];
    recentActivities: RecentActivity[];
    notifications: AppNotification[];
  };

  private listeners: (() => void)[] = [];

  constructor() {
    this.data = this.loadFromLocalStorage() || this.getInitialState();
    if (!this.loadFromLocalStorage()) {
      this.saveToLocalStorage();
    }
  }

  private getInitialState() {
    return {
      user: { ...INITIAL_USER },
      subjects: [...INITIAL_SUBJECTS],
      lectures: [...INITIAL_LECTURES],
      quizzes: [...INITIAL_QUIZZES],
      studyGuides: [...INITIAL_STUDY_GUIDES],
      conceptMaps: [...INITIAL_CONCEPT_MAPS],
      chatHistory: [...INITIAL_CHAT_MESSAGES],
      studyActivities: [...INITIAL_ACTIVITIES],
      recentActivities: [...INITIAL_RECENT_ACTIVITIES],
      notifications: [...INITIAL_NOTIFICATIONS]
    };
  }

  private loadFromLocalStorage() {
    try {
      const stored = localStorage.getItem(MockDataStore.STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      console.error("Error reading from localStorage", e);
      return null;
    }
  }

  public saveToLocalStorage() {
    try {
      localStorage.setItem(MockDataStore.STORAGE_KEY, JSON.stringify(this.data));
      this.notifyListeners();
    } catch (e) {
      console.error("Error saving to localStorage", e);
    }
  }

  public subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach(l => l());
  }

  // ==========================================
  // Store Mutators (Core business operations)
  // ==========================================

  public getUser(): User {
    return this.data.user;
  }

  public updateUser(profile: Partial<User>) {
    this.data.user = { ...this.data.user, ...profile };
    this.saveToLocalStorage();
  }

  public getSubjects(): Subject[] {
    return this.data.subjects;
  }

  public getLectures(): Lecture[] {
    return this.data.lectures;
  }

  public getQuizzes(): Quiz[] {
    return this.data.quizzes;
  }

  public getStudyGuides(): StudyGuide[] {
    return this.data.studyGuides;
  }

  public getConceptMaps(): ConceptMap[] {
    return this.data.conceptMaps;
  }

  public getChatHistory(): ChatMessage[] {
    return this.data.chatHistory;
  }

  public getStudyActivities(): StudyActivity[] {
    return this.data.studyActivities;
  }

  public getRecentActivities(): RecentActivity[] {
    return this.data.recentActivities;
  }

  public getNotifications(): AppNotification[] {
    return this.data.notifications;
  }

  public markNotificationRead(id: string) {
    this.data.notifications = this.data.notifications.map(n =>
      n.id === id ? { ...n, read: true } : n
    );
    this.saveToLocalStorage();
  }

  public clearAllNotifications() {
    this.data.notifications = [];
    this.saveToLocalStorage();
  }

  public addLecture(lecture: Omit<Lecture, "id" | "status" | "date"> & { id?: string }) {
    const newLec: Lecture = {
      ...lecture,
      id: lecture.id || `lec-${Date.now()}`,
      status: "Processing",
      date: new Date().toISOString().split('T')[0],
      progress: 0
    };

    this.data.lectures = [newLec, ...this.data.lectures];

    // Update subject counter
    this.data.subjects = this.data.subjects.map(s =>
      s.id === lecture.subjectId ? { ...s, lectureCount: s.lectureCount + 1 } : s
    );

    // Add to recent activity
    const newAct: RecentActivity = {
      id: `ra-${Date.now()}`,
      type: "upload",
      title: "Lecture Upload Started",
      timestamp: "Just now",
      detail: `${lecture.title} in ${lecture.subjectName}`,
      status: "Uploading"
    };
    this.data.recentActivities = [newAct, ...this.data.recentActivities];
    this.saveToLocalStorage();

    // Simulate progress and completed AI transcription
    let progress = 0;
    const interval = setInterval(() => {
      progress += 20;
      this.data.lectures = this.data.lectures.map(l =>
        l.id === newLec.id ? { ...l, progress } : l
      );
      this.saveToLocalStorage();

      if (progress >= 100) {
        clearInterval(interval);
        this.completeLectureProcessing(newLec.id);
      }
    }, 1000);

    return newLec;
  }

  private completeLectureProcessing(id: string) {
    const lecture = this.data.lectures.find(l => l.id === id);
    if (!lecture) return;

    // Generate AI resources
    const guideId = `sg-${id}`;
    const quizId = `q-${id}`;
    const mapId = `cm-${id}`;

    // Update lecture status
    this.data.lectures = this.data.lectures.map(l =>
      l.id === id
        ? {
            ...l,
            status: "Ready",
            progress: undefined,
            studyGuideId: guideId,
            quizId,
            conceptMapId: mapId,
            summary: `This is a comprehensive AI-synthesized summary of the uploaded lecture "${l.title}". It features parsed core formulas, theoretical highlights, and structured questions designed to test your critical understanding of ${l.subjectName}.`,
            keyTopics: [
              "Advanced Lecture Overviews",
              "Critical Synthesized Terminology",
              "Key Practical Implementations",
              "Edge Cases & Common Misunderstandings"
            ],
            definitions: [
              { term: "AI Synthesized Core", definition: "High-density conceptual representation generated from speech-to-text waveforms." },
              { term: "Subject Mastery Indicator", definition: "A metrics gauge representing your confidence rating inside the study space." }
            ],
            transcript: [
              { speaker: "AI Presenter", time: "00:00", text: `Welcome to the study overview of ${l.title}. In this parsed content, we highlight crucial structures and exam topics.` },
              { speaker: "AI Presenter", time: "05:30", text: "Pay close attention to key definitions and MCQs generated inside the sidebar panels." }
            ]
          }
        : l
    );

    // Create a new matching Study Guide
    const newGuide: StudyGuide = {
      id: guideId,
      title: `AI Study Guide: ${lecture.title}`,
      subjectId: lecture.subjectId,
      subjectName: lecture.subjectName,
      lectureId: id,
      lastUpdated: new Date().toISOString().split('T')[0],
      progress: 0,
      chapters: [
        {
          id: `ch-${id}-1`,
          title: "Synthesized Chapter 1: Foundations",
          content: `This AI guide organizes core concepts from "${lecture.title}" into simplified pathways. The lecture discusses foundations, structural requirements, and core academic themes.`,
          keyPoints: [
            "Synthesized core topic 1: Primary academic focus.",
            "Synthesized core topic 2: Algorithmic or physical structures.",
            "Crucial takeaways: Review this before solving quizzes."
          ],
          definitions: [
            { term: "Conceptual Node", definition: "An educational anchor used to visualize topics on the Concept Map page." }
          ],
          examples: ["Real-world application case of these concepts in everyday computing architectures."],
          commonMistakes: ["Overcomplicating the structural rules; keep standard criteria separated."],
          vivaQuestions: [
            { question: "What is the key takeaway?", answer: "Understanding structural relationships rather than memorizing individual equations." }
          ]
        }
      ]
    };
    this.data.studyGuides = [newGuide, ...this.data.studyGuides];

    // Create a new matching Quiz
    const newQuiz: Quiz = {
      id: quizId,
      title: `AI Review: ${lecture.title}`,
      subjectId: lecture.subjectId,
      subjectName: lecture.subjectName,
      lectureId: id,
      questionsCount: 3,
      timeLimit: 180,
      questions: [
        {
          id: `q-${id}-1`,
          question: `What is the primary academic emphasis of ${lecture.title}?`,
          options: [
            "Theoretical baseline analysis",
            "Hardware-only compilation rules",
            "Relational graph optimization",
            "General background details"
          ],
          correctAnswerIndex: 0,
          explanation: "The core overview of this AI synthesized lecture targets baseline theoretical frameworks."
        },
        {
          id: `q-${id}-2`,
          question: "How can students test their knowledge on this material?",
          options: [
            "By doing the study guides and quizzes",
            "By memorizing without review",
            "By asking the AI Chat to do exams",
            "None of the above"
          ],
          correctAnswerIndex: 0,
          explanation: "Interactive study guides paired with generated quizzes offer the optimal pathway for cognitive retention."
        },
        {
          id: `q-${id}-3`,
          question: "Which view displays the relationships between topics?",
          options: [
            "The Concept Map visualizer",
            "The Transcript page",
            "The Settings menu",
            "The Upload popup"
          ],
          correctAnswerIndex: 0,
          explanation: "The interactive Concept Map visually maps out relationships using draggable nodes and edges."
        }
      ]
    };
    this.data.quizzes = [newQuiz, ...this.data.quizzes];

    // Create a new matching Concept Map
    const newMap: ConceptMap = {
      id: mapId,
      title: `${lecture.title} Concept Map`,
      subjectId: lecture.subjectId,
      subjectName: lecture.subjectName,
      lectureId: id,
      nodes: [
        { id: `nm-${id}-1`, label: lecture.title, description: `The main lecture hub for ${lecture.subjectName}`, type: "root", x: 250, y: 50 },
        { id: `nm-${id}-2`, label: "Primary Concept", description: "First core synthesized theme from materials", type: "category", x: 100, y: 180 },
        { id: `nm-${id}-3`, label: "Secondary Concept", description: "Secondary structural elements from transcribing", type: "concept", x: 400, y: 180 }
      ],
      edges: [
        { id: `em-${id}-1`, source: `nm-${id}-1`, target: `nm-${id}-2` },
        { id: `em-${id}-2`, source: `nm-${id}-1`, target: `nm-${id}-3` }
      ]
    };
    this.data.conceptMaps = [newMap, ...this.data.conceptMaps];

    // Add a Notification
    const newNotif: AppNotification = {
      id: `notif-${Date.now()}`,
      title: "AI Synthesis Complete",
      message: `Your lecture '${lecture.title}' is ready! Study guide, quiz, and concept maps are generated.`,
      timestamp: "Just now",
      read: false,
      type: "success"
    };
    this.data.notifications = [newNotif, ...this.data.notifications];

    // Update recent activities
    this.data.recentActivities = this.data.recentActivities.map(ra =>
      ra.type === "upload" && ra.detail.includes(lecture.title)
        ? { ...ra, title: "Lecture AI Processed", status: "Ready" }
        : ra
    );

    this.saveToLocalStorage();
  }

  public addChatMessage(sender: "user" | "ai", text: string) {
    const message: ChatMessage = {
      id: `m-${Date.now()}`,
      sender,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    this.data.chatHistory = [...this.data.chatHistory, message];

    // Track AI activity if user sent
    if (sender === "user") {
      this.incrementActivityStat("questionsAsked");
    }

    this.saveToLocalStorage();
    return message;
  }

  public completeQuiz(quizId: string, score: number) {
    this.data.quizzes = this.data.quizzes.map(q =>
      q.id === quizId ? { ...q, highScore: Math.max(q.highScore || 0, score) } : q
    );

    const quiz = this.data.quizzes.find(q => q.id === quizId);
    if (quiz) {
      // Add to recent activity
      const newAct: RecentActivity = {
        id: `ra-${Date.now()}`,
        type: "quiz",
        title: "Quiz Completed",
        timestamp: "Just now",
        detail: `Scored ${score}% on '${quiz.title}'`,
        status: score === 100 ? "Perfect" : "Completed"
      };
      this.data.recentActivities = [newAct, ...this.data.recentActivities];

      // Increment activities count
      this.incrementActivityStat("quizzesCompleted");
      this.incrementActivityStat("studyMinutes", 15); // assume 15 mins spent studying
    }

    this.saveToLocalStorage();
  }

  public updateGuideProgress(guideId: string, progress: number) {
    this.data.studyGuides = this.data.studyGuides.map(sg =>
      sg.id === guideId ? { ...sg, progress } : sg
    );
    this.saveToLocalStorage();
  }

  private incrementActivityStat(field: "studyMinutes" | "lecturesUploaded" | "questionsAsked" | "quizzesCompleted", amount = 1) {
    const todayStr = new Date().toISOString().split('T')[0];
    this.data.studyActivities = this.data.studyActivities.map(act => {
      if (act.date === todayStr) {
        return { ...act, [field]: act[field] + amount };
      }
      return act;
    });
    this.saveToLocalStorage();
  }

  public getGlobalStats() {
    const lectures = this.data.lectures;
    const studyActivities = this.data.studyActivities;
    const quizzes = this.data.quizzes;

    const totalLectures = lectures.length;
    const readyLectures = lectures.filter(l => l.status === "Ready").length;
    const aiQuestions = studyActivities.reduce((acc, curr) => acc + curr.questionsAsked, 0);
    const totalStudyMinutes = studyActivities.reduce((acc, curr) => acc + curr.studyMinutes, 0);
    const studyHours = parseFloat((totalStudyMinutes / 60).toFixed(1));

    return {
      totalLectures,
      readyLectures,
      studyHours,
      aiQuestions,
      subjectsCount: this.data.subjects.length
    };
  }

  public resetAll() {
    this.data = this.getInitialState();
    this.saveToLocalStorage();
  }
}

// Export a single instance
export const store = new MockDataStore();

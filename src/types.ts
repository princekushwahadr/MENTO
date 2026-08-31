export type AcademicLevel = 
  | 'high_school'
  | 'undergraduate'
  | 'postgraduate'
  | 'competitive_exams'
  | 'medical'
  | 'engineering'
  | 'law'
  | 'professional_cert';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  isAuthor?: boolean;
  onboardingCompleted?: boolean;
  academicLevel?: AcademicLevel;
  examName?: string;
  targetExamName?: string;
  examDate?: string;
  targetExamDate?: string;
  targetDailyMinutes: number;
  targetDailyStudyMinutes?: number;
  preferredStudyHours?: string;
  preferredSessionLength: number;
  confidenceLevel: number; // 1-5
  strongSubjects: string[];
  weakSubjects: string[];
  timezone: string;
  studyStreak: number;
  lastStudiedDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Exam {
  id: string;
  userId: string;
  name: string;
  date: string;
  targetScore?: string;
  syllabusPercentage: number;
  totalTopics: number;
  masteredTopics: number;
  createdAt: string;
}

export interface Subject {
  id: string;
  userId: string;
  examId?: string;
  name: string;
  color: string;
  icon?: string;
  targetHours: number;
  completedHours: number;
  confidence: number; // 1-5
}

export type TopicStatus = 'not_started' | 'in_progress' | 'mastered' | 'weak';
export type PriorityLevel = 'low' | 'medium' | 'high';

export interface Topic {
  id: string;
  userId: string;
  subjectId?: string;
  subjectName?: string;
  subject?: string;
  examId?: string;
  name: string;
  chapter?: string;
  confidence?: number; // 1-5
  confidenceRating?: number;
  masteryScore?: number;
  status?: TopicStatus;
  priority?: PriorityLevel;
  lastStudiedAt?: string;
  timesRevised?: number;
  testAccuracy?: number;
  notesCount?: number;
}

export type SessionType = 'reading' | 'numerical' | 'mcq' | 'revision' | 'summary' | 'practice_test';

export interface StudySession {
  id: string;
  userId: string;
  planId?: string;
  dayNumber?: number;
  scheduledDate: string;
  scheduledTime?: string;
  title: string;
  subject: string;
  topic: string;
  durationMinutes: number;
  type: SessionType;
  completed: boolean;
  confidenceRating?: number; // 1-5
  completedAt?: string;
  notes?: string;
}

export interface StudyPlanDay {
  dayNumber: number;
  date: string;
  totalMinutes: number;
  isRestDay: boolean;
  focusTheme: string;
  sessions: StudySession[];
}

export interface StudyPlan {
  id: string;
  userId: string;
  title: string;
  examName: string;
  examDate: string;
  dailyStudyMinutes: number;
  totalDays: number;
  generatedAt: string;
  summary: string;
  days: StudyPlanDay[];
  adaptationLog?: string[];
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description?: string;
  subject: string;
  topic?: string;
  priority: PriorityLevel;
  estimatedMinutes: number;
  dueDate: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface Note {
  id: string;
  userId: string;
  title: string;
  subject: string;
  topic?: string;
  content: string;
  summary?: string;
  formulas?: string[];
  keyConcepts?: string[];
  flashcardsCreated?: boolean;
  documentName?: string;
  documentSize?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Flashcard {
  id: string;
  userId: string;
  subject: string;
  topic?: string;
  front: string;
  back: string;
  difficulty: 'easy' | 'medium' | 'hard';
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewDate: string;
  lastReviewedAt?: string;
  state: 'new' | 'learning' | 'review' | 'mastered';
}

export type QuestionType = 'mcq' | 'true_false' | 'short_answer' | 'numerical' | 'conceptual';

export interface TestQuestion {
  id: string;
  type?: QuestionType;
  question?: string;
  questionText?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  subject?: string;
  topic?: string;
  userAnswer?: string;
  isMarkedForReview?: boolean;
}

export interface PracticeTest {
  id: string;
  userId: string;
  title: string;
  subject: string;
  topic?: string;
  durationMinutes?: number;
  difficulty?: 'easy' | 'medium' | 'hard' | 'mixed' | string;
  questions: TestQuestion[];
  createdAt?: string;
}

export interface TestAttempt {
  id: string;
  userId: string;
  testId: string;
  testTitle?: string;
  subject?: string;
  score?: number; // percentage 0-100
  scorePercentage?: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount?: number;
  skippedCount?: number;
  timeSpentSeconds?: number;
  timeTakenSeconds?: number;
  answers?: Record<string, string>;
  completedAt?: string;
  topicBreakdown?: Record<string, { total: number; correct: number }>;
  weakTopicsIdentified?: string[];
}

export type TestResult = TestAttempt;
export type Question = TestQuestion;
export type StudyTopic = Topic;

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
  createdAt?: string;
  userId?: string;
}

export interface AIConversation {
  id: string;
  userId: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'exam' | 'session' | 'task' | 'streak' | 'revision';
  read: boolean;
  createdAt: string;
  actionUrl?: string;
}

export interface SecuritySession {
  id: string;
  userId: string;
  tokenHash: string;
  deviceName: string;
  ipAddress: string;
  userAgent: string;
  lastActive: string;
  createdAt: string;
  isCurrent?: boolean;
}

export interface SecurityEvent {
  id: string;
  userId: string;
  type: 'login' | '2fa_enable' | '2fa_disable' | 'password_change' | 'recovery_code_used' | 'logout_all' | 'data_export' | 'account_created';
  ipAddress: string;
  userAgent: string;
  timestamp: string;
  status: 'success' | 'failure';
  details?: string;
}

export interface DashboardSummary {
  greeting: string;
  user: UserProfile;
  studyStreak: number;
  todayMinutesStudied: number;
  targetDailyMinutes: number;
  overallProgress: number;
  daysUntilExam: number;
  examName: string;
  weakTopics: string[];
  strongTopics: string[];
  todaysSessions: StudySession[];
  aiRecommendation: string;
  recentTestAccuracy: number;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  isAuthor?: boolean;
  academicLevel?: AcademicLevel;
  examName?: string;
  examDate?: string;
  targetDailyMinutes: number;
  confidenceLevel: number;
  studyStreak: number;
  twoFactorEnabled: boolean;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  lastLogin?: {
    timestamp: string;
    ipAddress: string;
    userAgent: string;
    status: 'success' | 'failure';
  };
  stats: {
    tasksCount: number;
    completedTasksCount: number;
    notesCount: number;
    topicsCount: number;
    masteredTopicsCount: number;
    plansCount: number;
    attemptsCount: number;
    activeSessionsCount: number;
  };
}

export interface AdminLoginEvent {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  type: 'login' | '2fa_enable' | '2fa_disable' | 'password_change' | 'recovery_code_used' | 'logout_all' | 'data_export' | 'account_created' | 'admin_modification' | string;
  ipAddress: string;
  userAgent: string;
  timestamp: string;
  status: 'success' | 'failure';
  details?: string;
}

export interface AdminActiveSession {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  deviceName: string;
  ipAddress: string;
  userAgent: string;
  lastActive: string;
  createdAt: string;
}

export interface AdminFullUserData {
  user: UserProfile;
  exams: Exam[];
  subjects: Subject[];
  topics: Topic[];
  studyPlans: StudyPlan[];
  studySessions: StudySession[];
  tasks: Task[];
  notes: Note[];
  flashcards: Flashcard[];
  practiceTests: PracticeTest[];
  testAttempts: TestAttempt[];
  securityEvents: SecurityEvent[];
  securitySessions: SecuritySession[];
  hasTotpConfigured: boolean;
}

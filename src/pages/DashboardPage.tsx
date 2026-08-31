import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Flame,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Play,
  ArrowRight,
  BookOpen,
  Layers,
  FileQuestion,
  Bot,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { api } from '../services/api';
import { DashboardSummary, StudySession } from '../types';
import { ConfidenceRatingModal } from '../components/common/ConfidenceRatingModal';

interface DashboardPageProps {
  onNavigate: (page: string, params?: any) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Confidence Rating Modal State
  const [ratingSession, setRatingSession] = useState<StudySession | null>(null);

  const fetchSummary = async () => {
    try {
      setIsLoading(true);
      const res = await api.get<DashboardSummary>('/dashboard/summary');
      setSummary(res);
    } catch (e) {
      console.error('Failed to load dashboard summary:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const handleSessionCompleteToggle = (session: StudySession) => {
    if (!session.completed) {
      // Open confidence rating modal
      setRatingSession(session);
    } else {
      // Toggle back to incomplete
      api.put(`/sessions/${session.id}`, { completed: false }).then(() => fetchSummary());
    }
  };

  const handleRatingSubmit = async (rating: number, notes?: string) => {
    if (!ratingSession) return;
    try {
      await api.put(`/sessions/${ratingSession.id}`, {
        completed: true,
        confidenceRating: rating,
        notes,
      });
      await fetchSummary();
    } catch (e) {
      console.error('Failed to submit session rating:', e);
    }
  };

  if (isLoading && !summary) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
          <p className="text-sm font-semibold text-slate-500">Loading your study cockpit...</p>
        </div>
      </div>
    );
  }

  const studyProgressPercentage = summary?.targetDailyMinutes
    ? Math.min(100, Math.round(((summary.todayMinutesStudied || 0) / summary.targetDailyMinutes) * 100))
    : 0;

  return (
    <div className="p-4 sm:p-5 max-w-7xl mx-auto space-y-4">
      {/* Top Header / Greeting Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-outfit tracking-tight">
              {summary?.greeting || 'Good day, Scholar'}
            </h1>
            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold border border-indigo-200">
              High-Yield Mode
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
            {' '}— Target Exam: <strong className="text-slate-800">{summary?.examName || 'Upcoming Exam'}</strong> ({summary?.daysUntilExam ?? 14} days left)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="quick-focus-room-btn"
            onClick={() => onNavigate('focus')}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
          >
            <Play className="w-3 h-3 fill-white text-white" />
            <span>Focus Room</span>
          </button>
          <button
            id="quick-ask-ai-btn"
            onClick={() => onNavigate('assistant')}
            className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Tutor</span>
          </button>
        </div>
      </div>

      {/* Top 3 High Density Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Metric 1: Syllabus Mastery */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex justify-between items-start mb-1">
            <span className="text-[10px] uppercase font-bold text-slate-400">Syllabus Completion</span>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
              +{summary?.studyStreak || 1}% vs target
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 font-mono">
              {summary?.overallProgress || 38}%
            </span>
            <span className="text-xs text-slate-400">mastered</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 mt-2.5 rounded-full overflow-hidden">
            <div
              className="bg-indigo-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${summary?.overallProgress || 38}%` }}
            />
          </div>
        </div>

        {/* Metric 2: Study Velocity */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex justify-between items-start mb-1">
            <span className="text-[10px] uppercase font-bold text-slate-400">Daily Study Velocity</span>
            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-200">
              {studyProgressPercentage}% done
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 font-mono">
              {((summary?.todayMinutesStudied || 0) / 60).toFixed(1)}
            </span>
            <span className="text-xs text-slate-400">/ {((summary?.targetDailyMinutes || 120) / 60).toFixed(1)} hrs target</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 mt-2.5 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${studyProgressPercentage}%` }}
            />
          </div>
        </div>

        {/* Metric 3: Retention & Test Accuracy */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex justify-between items-start mb-1">
            <span className="text-[10px] uppercase font-bold text-slate-400">Cognitive Retention</span>
            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-200">
              SM-2 Active
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 font-mono">
              {summary?.recentTestAccuracy || 82}%
            </span>
            <span className="text-xs text-slate-400">accuracy index</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 mt-2.5 rounded-full overflow-hidden">
            <div
              className="bg-amber-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${summary?.recentTestAccuracy || 82}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Grid: Adaptive Plan Timeline & Right Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left 2 Cols: Adaptive Plan Timeline & AI Recommendation */}
        <div className="lg:col-span-2 space-y-4">
          {/* Today's Adaptive Plan Timeline */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 sm:p-5">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                  Today's Adaptive Plan
                </h2>
              </div>
              <button
                onClick={() => onNavigate('planner')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
              >
                Full Roadmap <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2.5">
              {(!summary?.todaysSessions || summary.todaysSessions.length === 0) ? (
                <div className="p-6 text-center bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-xs text-slate-500 font-medium">No study sessions scheduled for today.</p>
                  <button
                    onClick={() => onNavigate('planner')}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                  >
                    Generate Study Schedule
                  </button>
                </div>
              ) : (
                summary.todaysSessions.map((session, idx) => {
                  const borderColors = [
                    'border-indigo-500 bg-indigo-50/40',
                    'border-emerald-500 bg-emerald-50/40',
                    'border-amber-500 bg-amber-50/40',
                    'border-purple-500 bg-purple-50/40',
                  ];
                  const colorClass = borderColors[idx % borderColors.length];

                  return (
                    <div
                      key={session.id}
                      className={`flex gap-3 items-center p-3 rounded-lg border-l-4 border transition-all ${
                        session.completed
                          ? 'border-l-emerald-600 border-slate-200 bg-emerald-50/20 opacity-75'
                          : `${colorClass} border-slate-200`
                      }`}
                    >
                      <div className="text-[10px] font-mono text-slate-500 w-12 shrink-0">
                        {String(9 + idx * 2).padStart(2, '0')}:00
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            {session.subject}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="text-[10px] font-semibold text-slate-500 capitalize">
                            {session.type} ({session.durationMinutes}m)
                          </span>
                        </div>
                        <div
                          className={`text-xs font-bold text-slate-900 truncate ${
                            session.completed ? 'line-through text-slate-400' : ''
                          }`}
                        >
                          {session.title || session.topic}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSessionCompleteToggle(session)}
                          className={`p-1 rounded-md border text-xs font-bold transition flex items-center gap-1 ${
                            session.completed
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 hover:border-indigo-600 bg-white text-slate-700'
                          }`}
                          aria-label="Mark completed"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        {!session.completed && (
                          <button
                            onClick={() => onNavigate('focus', { session })}
                            className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs transition"
                          >
                            <Play className="w-2.5 h-2.5 fill-white" /> Focus
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* AI Insight Strategic Callout Card */}
          <div className="bg-indigo-900 text-white rounded-xl p-4 flex flex-col sm:flex-row gap-3 sm:items-center justify-between shadow-xs">
            <div className="flex gap-3 items-start sm:items-center">
              <div className="w-8 h-8 rounded-lg bg-indigo-700 flex items-center justify-center text-amber-300 shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                  AI Cognitive Coach Insight
                </h3>
                <p className="text-xs text-indigo-100 mt-0.5 leading-relaxed font-medium">
                  {summary?.aiRecommendation ||
                    "Based on your recent tests, revising Faraday's Law today will boost your Physics score by an estimated +8%."}
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigate('assistant')}
              className="bg-white text-indigo-900 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-indigo-50 transition shrink-0 self-start sm:self-center"
            >
              Consult Coach
            </button>
          </div>
        </div>

        {/* Right Col: Knowledge Heatmap & Quick Tools */}
        <div className="space-y-4">
          {/* Knowledge Heatmap & Weak Spots Card */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-[10px] uppercase font-bold text-slate-400">Knowledge Heatmap</span>
              <button
                onClick={() => onNavigate('analytics')}
                className="text-[10px] font-bold text-indigo-600 hover:underline"
              >
                Matrix
              </button>
            </div>

            {/* Weak topics */}
            <div>
              <div className="text-[10px] font-bold text-rose-600 mb-1.5 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Priority Weak Topics
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(!summary?.weakTopics || summary.weakTopics.length === 0) ? (
                  <span className="text-xs text-slate-400">No weak topics logged.</span>
                ) : (
                  summary.weakTopics.map((topic) => (
                    <button
                      key={topic}
                      onClick={() => onNavigate('tests', { autoTopic: topic })}
                      className="px-2 py-1 bg-red-50 text-red-700 text-[10px] font-bold rounded border border-red-100 hover:bg-red-100 transition"
                      title="Click to generate quiz"
                    >
                      {topic} ⚡
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Mastered topics */}
            <div className="pt-2 border-t border-slate-100">
              <div className="text-[10px] font-bold text-emerald-600 mb-1.5 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Mastered Concepts
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="px-2 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded border border-emerald-100">
                  Calculus Derivatives
                </span>
                <span className="px-2 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded border border-emerald-100">
                  Lenz's Law
                </span>
                <span className="px-2 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded border border-emerald-100">
                  Organic Isomerism
                </span>
              </div>
            </div>
          </div>

          {/* Quick Learning Toolkit */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-2.5">
            <span className="text-[10px] uppercase font-bold text-slate-400">Study Toolkit</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onNavigate('notes')}
                className="p-2.5 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/20 text-left transition flex flex-col gap-1"
              >
                <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                <span className="text-xs font-bold text-slate-900">AI Notes</span>
                <span className="text-[9px] text-slate-400">Formulas & PDF</span>
              </button>

              <button
                onClick={() => onNavigate('flashcards')}
                className="p-2.5 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/20 text-left transition flex flex-col gap-1"
              >
                <Layers className="w-3.5 h-3.5 text-purple-600" />
                <span className="text-xs font-bold text-slate-900">Flashcards</span>
                <span className="text-[9px] text-slate-400">SM-2 Spaced</span>
              </button>

              <button
                onClick={() => onNavigate('tests')}
                className="p-2.5 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/20 text-left transition flex flex-col gap-1"
              >
                <FileQuestion className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-xs font-bold text-slate-900">Practice Tests</span>
                <span className="text-[9px] text-slate-400">Instant AI Quiz</span>
              </button>

              <button
                onClick={() => onNavigate('assistant')}
                className="p-2.5 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/20 text-left transition flex flex-col gap-1"
              >
                <Bot className="w-3.5 h-3.5 text-amber-600" />
                <span className="text-xs font-bold text-slate-900">AI Tutor</span>
                <span className="text-[9px] text-slate-400">24/7 Questions</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Confidence Rating Modal */}
      {ratingSession && (
        <ConfidenceRatingModal
          isOpen={Boolean(ratingSession)}
          onClose={() => setRatingSession(null)}
          topicTitle={ratingSession.title || ratingSession.topic}
          subjectName={ratingSession.subject}
          onRateSubmit={handleRatingSubmit}
        />
      )}
    </div>
  );
};

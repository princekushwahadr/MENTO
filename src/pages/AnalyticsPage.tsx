import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Flame,
  Clock,
  Award,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { StudyTopic, StudySession, TestResult } from '../types';

interface AnalyticsPageProps {
  onNavigate: (page: string, params?: any) => void;
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [topics, setTopics] = useState<StudyTopic[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        setIsLoading(true);
        const [topRes, sessRes, testRes] = await Promise.all([
          api.get<{ topics: StudyTopic[] }>('/topics'),
          api.get<{ sessions: StudySession[] }>('/sessions'),
          api.get<{ results: TestResult[] }>('/tests/results/history').catch(() => ({ results: [] })),
        ]);
        setTopics(topRes.topics || []);
        setSessions(sessRes.sessions || []);
        setTestResults(testRes.results || []);
      } catch (e) {
        console.error('Analytics load error:', e);
      } finally {
        setIsLoading(false);
      }
    };
    loadAnalytics();
  }, []);

  const totalMinutes = sessions
    .filter((s) => s.completed)
    .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);

  const averageAccuracy =
    testResults.length > 0
      ? Math.round(
          testResults.reduce((acc, r) => acc + r.scorePercentage, 0) / testResults.length
        )
      : 0;

  // Group topics by mastery
  const weakTopics = topics.filter((t) => (t.masteryScore ?? 50) < 60 || t.status === 'weak');
  const masteredTopics = topics.filter((t) => (t.masteryScore ?? 50) >= 80 || t.status === 'mastered');
  const primaryWeakTopic = weakTopics[0] || null;

  return (
    <div className="p-4 sm:p-5 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-outfit tracking-tight">
              Study Analytics & Mastery Matrix
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Detailed cognitive retention metrics, focus time distribution, and topic mastery ratings.
          </p>
        </div>
      </div>

      {/* Top High-Yield Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Focus Time</span>
            <p className="text-lg font-black text-slate-900 font-mono">
              {(totalMinutes / 60).toFixed(1)} hrs
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4 fill-amber-600" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Streak</span>
            <p className="text-lg font-black text-slate-900 font-mono">{user?.studyStreak || 0} Days</p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Test Accuracy</span>
            <p className="text-lg font-black text-slate-900 font-mono">
              {testResults.length > 0 ? `${averageAccuracy}%` : 'N/A'}
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Mastered Topics</span>
            <p className="text-lg font-black text-slate-900 font-mono">
              {masteredTopics.length} / {topics.length}
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Topic Mastery Matrix & Subject Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Topic Mastery Matrix (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 font-outfit uppercase tracking-wider">Syllabus Topic Mastery Matrix</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Continuously adjusted based on session reflections, quiz scores, and SM-2 retention.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {topics.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <p className="text-xs font-semibold text-slate-500">No topics added to your syllabus yet.</p>
                <button
                  onClick={() => onNavigate('planner')}
                  className="mt-2.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                >
                  Configure Study Plan in Planner
                </button>
              </div>
            ) : (
              topics.map((t, idx) => {
                const score = t.masteryScore || 50;
                const isWeak = score < 60;
                return (
                  <div
                    key={t.id || idx}
                    className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                          {t.subject}
                        </span>
                        {isWeak && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800">
                            Needs Work
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 mt-0.5 truncate">{t.name}</h4>

                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              score >= 80 ? 'bg-emerald-500' : score >= 60 ? 'bg-indigo-500' : 'bg-rose-500'
                            }`}
                            style={{ width: `${score}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-bold text-slate-700">{score}%</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                      <button
                        onClick={() => onNavigate('tests', { autoTopic: t.name })}
                        className="px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold transition"
                      >
                        Quiz
                      </button>
                      <button
                        onClick={() => onNavigate('focus', { session: { topic: t.name, subject: t.subject } })}
                        className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                      >
                        Study
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Priority Remediation & Advice Box */}
        <div className="space-y-4">
          {/* Weak Topics Callout */}
          <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <h3 className="text-xs font-bold text-rose-950 uppercase tracking-wider">Priority Remediation</h3>
            </div>
            {primaryWeakTopic ? (
              <>
                <p className="text-xs text-rose-800 leading-relaxed font-medium">
                  Your test accuracy and self-reflection ratings indicate high cognitive load on{' '}
                  <strong>{primaryWeakTopic.name}</strong> ({primaryWeakTopic.subject}).
                </p>
                <div className="pt-1">
                  <button
                    onClick={() =>
                      onNavigate('assistant', {
                        initialQuestion: `Explain ${primaryWeakTopic.name} in ${primaryWeakTopic.subject} step-by-step with intuitive analogies and practice derivations.`,
                      })
                    }
                    className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Ask AI Tutor for Analogy
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-rose-800 leading-relaxed font-medium">
                {topics.length === 0
                  ? 'Add syllabus topics in the Planner to track mastery and cognitive retention.'
                  : 'Great job! No weak topics detected yet. Keep testing and completing focus sessions.'}
              </p>
            )}
          </div>

          {/* Quick Learning Distribution */}
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Study Distribution
            </h3>
            <div className="space-y-2.5">
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>Deep Problem Solving</span>
                  <span className="font-mono text-indigo-600">45%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full" style={{ width: '45%' }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>Concept & Derivations</span>
                  <span className="font-mono text-indigo-600">35%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full" style={{ width: '35%' }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>Spaced Repetition Recall</span>
                  <span className="font-mono text-indigo-600">20%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-purple-500 rounded-full" style={{ width: '20%' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


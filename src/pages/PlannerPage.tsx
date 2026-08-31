import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Sparkles,
  RefreshCw,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Play,
  Layers,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  History,
} from 'lucide-react';
import { api } from '../services/api';
import { StudyPlan, StudySession } from '../types';
import { Modal } from '../components/common/Modal';
import { ConfidenceRatingModal } from '../components/common/ConfidenceRatingModal';

interface PlannerPageProps {
  onNavigate: (page: string, params?: any) => void;
}

export const PlannerPage: React.FC<PlannerPageProps> = ({ onNavigate }) => {
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRebalancing, setIsRebalancing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Generate Plan Modal State
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [examName, setExamName] = useState('Upcoming Exam');
  const [examDate, setExamDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 21);
    return d.toISOString().split('T')[0];
  });
  const [targetDailyMinutes, setTargetDailyMinutes] = useState(120);
  const [customGoal, setCustomGoal] = useState('');

  // Confidence Rating Modal State
  const [ratingSession, setRatingSession] = useState<StudySession | null>(null);

  // Expanded days state
  const [expandedDays, setExpandedDays] = useState<Record<number, boolean>>({ 1: true, 2: true });

  const fetchPlan = async () => {
    try {
      setIsLoading(true);
      const res = await api.get<{ plan: StudyPlan }>('/planner/active');
      setPlan(res.plan);
    } catch (e) {
      console.error('Failed to load study plan:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPlan();
  }, []);

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsGenerating(true);
      const res = await api.post<{ plan: StudyPlan }>('/planner/generate', {
        examName,
        examDate,
        targetDailyMinutes,
        customPrompt: customGoal,
      });
      setPlan(res.plan);
      setShowGenerateModal(false);
    } catch (e) {
      console.error('Failed to generate study plan:', e);
      alert('Failed to generate study plan. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAdaptiveRebalance = async () => {
    try {
      setIsRebalancing(true);
      const res = await api.post<{ plan: StudyPlan; summary: string }>('/planner/adaptive-rebalance');
      setPlan(res.plan);
      alert(`Plan Successfully Rebalanced!\n\n${res.summary}`);
    } catch (e: any) {
      console.error('Rebalance error:', e);
      alert(e.message || 'Failed to rebalance plan.');
    } finally {
      setIsRebalancing(false);
    }
  };

  const toggleSessionComplete = (session: StudySession) => {
    if (!session.completed) {
      setRatingSession(session);
    } else {
      api.put(`/sessions/${session.id}`, { completed: false }).then(() => fetchPlan());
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
      await fetchPlan();
    } catch (e) {
      console.error('Error submitting rating:', e);
    }
  };

  const toggleDayExpanded = (dayNumber: number) => {
    setExpandedDays((prev) => ({ ...prev, [dayNumber]: !prev[dayNumber] }));
  };

  return (
    <div className="p-4 sm:p-5 max-w-7xl mx-auto space-y-4">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-600" />
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-outfit tracking-tight">
              AI Study Planner & Roadmap
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Day-by-day active recall, spaced repetition, and adaptive syllabus milestones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="adaptive-rebalance-btn"
            onClick={handleAdaptiveRebalance}
            disabled={isRebalancing || !plan}
            className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isRebalancing ? 'Rebalancing...' : 'Adaptive Rebalance'}
          </button>

          <button
            id="new-ai-plan-btn"
            onClick={() => setShowGenerateModal(true)}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            New AI Plan
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-12 text-center flex flex-col items-center gap-3">
          <RefreshCw className="w-7 h-7 text-indigo-600 animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Retrieving active study plan...</p>
        </div>
      ) : !plan ? (
        <div className="p-8 bg-white rounded-xl border border-slate-200 text-center space-y-3 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <Calendar className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 font-outfit">No Active Study Plan Found</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Let the AI Cognitive Engine analyze your target exam date and syllabus to create your day-by-day roadmap.
          </p>
          <button
            onClick={() => setShowGenerateModal(true)}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
          >
            Generate AI Study Plan
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Plan Summary Banner */}
          <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold border border-indigo-200">
                  {plan.totalDays} Days Plan
                </span>
                <span className="text-[11px] font-semibold text-slate-400">
                  Target: {plan.dailyStudyMinutes} mins/day
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 font-outfit">{plan.title}</h2>
              <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">{plan.summary}</p>
            </div>

            {plan.adaptationLog && plan.adaptationLog.length > 0 && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs max-w-xs shrink-0">
                <div className="flex items-center gap-1.5 font-bold text-slate-700 mb-0.5 text-[11px]">
                  <History className="w-3 h-3 text-indigo-600" />
                  <span>Adaptation History</span>
                </div>
                <p className="text-[10px] text-slate-500 line-clamp-2">
                  {plan.adaptationLog[plan.adaptationLog.length - 1]}
                </p>
              </div>
            )}
          </div>

          {/* Timeline of Days */}
          <div className="space-y-3">
            {plan.days.map((day) => {
              const isExpanded = expandedDays[day.dayNumber] ?? false;
              const completedCount = day.sessions.filter((s) => s.completed).length;
              const allDone = day.sessions.length > 0 && completedCount === day.sessions.length;

              return (
                <div
                  key={day.dayNumber}
                  className={`bg-white rounded-xl border transition-all overflow-hidden ${
                    allDone
                      ? 'border-emerald-200 bg-emerald-50/10'
                      : day.isRestDay
                      ? 'border-indigo-100 bg-indigo-50/20'
                      : 'border-slate-200 shadow-xs'
                  }`}
                >
                  {/* Day Header */}
                  <div
                    onClick={() => toggleDayExpanded(day.dayNumber)}
                    className="p-3 sm:p-4 flex items-center justify-between cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs font-mono ${
                          allDone
                            ? 'bg-emerald-600 text-white'
                            : day.isRestDay
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-slate-900 text-white'
                        }`}
                      >
                        D{day.dayNumber}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-400 font-mono">{day.date}</span>
                          {day.isRestDay && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                              Active Recovery
                            </span>
                          )}
                          {allDone && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Completed
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 mt-0.5">{day.focusTheme}</h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono font-semibold text-slate-500">
                        {completedCount}/{day.sessions.length} ({day.totalMinutes}m)
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </div>

                  {/* Day Sessions List */}
                  {isExpanded && (
                    <div className="p-4 pt-0 border-t border-slate-100 space-y-2 mt-1">
                      {day.sessions.map((session, idx) => (
                        <div
                          key={idx}
                          className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                            session.completed
                              ? 'border-emerald-200 bg-emerald-50/30 opacity-75'
                              : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => toggleSessionComplete(session)}
                              className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition ${
                                session.completed
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'border-slate-300 hover:border-indigo-600 bg-white text-transparent'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                            </button>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                                  {session.subject}
                                </span>
                                <span className="text-slate-300">•</span>
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-white border border-slate-200 text-slate-700 capitalize">
                                  {session.type}
                                </span>
                                {session.confidenceRating && (
                                  <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                                    ★ {session.confidenceRating}/5
                                  </span>
                                )}
                              </div>
                              <h4
                                className={`text-xs font-bold text-slate-900 mt-0.5 ${
                                  session.completed ? 'line-through text-slate-400' : ''
                                }`}
                              >
                                {session.title}
                              </h4>
                              {session.notes && (
                                <p className="text-[11px] text-slate-500 mt-0.5">{session.notes}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-center">
                            <span className="text-xs font-mono font-bold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                              {session.durationMinutes}m
                            </span>
                            {!session.completed && (
                              <button
                                onClick={() => onNavigate('focus', { session })}
                                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs transition"
                              >
                                <Play className="w-2.5 h-2.5 fill-white text-white" /> Focus
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Generate New AI Plan Modal */}
      <Modal
        isOpen={showGenerateModal}
        onClose={() => setShowGenerateModal(false)}
        title="Create New AI Study Plan"
        description="Gemini 3.7 will analyze your target exam date and generate a realistic, balanced schedule."
      >
        <form onSubmit={handleGeneratePlan} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Exam Name
            </label>
            <input
              type="text"
              required
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="e.g., MCAT Biological Sciences"
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Exam Date
              </label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Daily Study Limit (Minutes)
              </label>
              <input
                type="number"
                min={30}
                max={480}
                step={15}
                required
                value={targetDailyMinutes}
                onChange={(e) => setTargetDailyMinutes(Number(e.target.value))}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Special Focus / Constraints (Optional)
            </label>
            <textarea
              value={customGoal}
              onChange={(e) => setCustomGoal(e.target.value)}
              placeholder="e.g., Put extra emphasis on Electromagnetic Induction and Organic Synthesis mechanisms..."
              rows={3}
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowGenerateModal(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isGenerating}
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isGenerating ? 'Generating...' : 'Generate Roadmap'}
            </button>
          </div>
        </form>
      </Modal>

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

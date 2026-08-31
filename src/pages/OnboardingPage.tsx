import React, { useState } from 'react';
import {
  Sparkles,
  GraduationCap,
  Calendar,
  Clock,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Plus,
  X,
  Target,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { AcademicLevel, UserProfile } from '../types';

interface OnboardingPageProps {
  onComplete: () => void;
}

export const OnboardingPage: React.FC<OnboardingPageProps> = ({ onComplete }) => {
  const { user, refreshUser, updateUser } = useAuth();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState('Generating your personalized study plan...');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form State
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>('undergraduate');
  const [examName, setExamName] = useState('Final Semester Exams');
  const [examDate, setExamDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });

  const [subjects, setSubjects] = useState<string[]>(['Physics', 'Chemistry', 'Mathematics']);
  const [newSubjectInput, setNewSubjectInput] = useState('');

  const [weakSubjects, setWeakSubjects] = useState<string[]>(['Physics']);
  const [strongSubjects, setStrongSubjects] = useState<string[]>(['Mathematics']);

  const [targetDailyMinutes, setTargetDailyMinutes] = useState<number>(120);
  const [preferredSessionLength, setPreferredSessionLength] = useState<number>(45);
  const [confidenceLevel, setConfidenceLevel] = useState<number>(3);
  const [customGoal, setCustomGoal] = useState('');

  const academicOptions = [
    { id: 'high_school', label: 'High School / AP', desc: 'Grade 9-12 / AP / IB / SAT / ACT' },
    { id: 'undergraduate', label: 'Undergraduate College', desc: 'B.S., B.A., Engineering, Pre-Med' },
    { id: 'postgraduate', label: 'Graduate School', desc: 'Master’s, Ph.D., GRE, GMAT' },
    { id: 'competitive_exams', label: 'Competitive / Entrance', desc: 'MCAT, USMLE, JEE, NEET, Bar Exam' },
  ];

  const handleAddSubject = () => {
    if (newSubjectInput.trim() && !subjects.includes(newSubjectInput.trim())) {
      setSubjects([...subjects, newSubjectInput.trim()]);
      setNewSubjectInput('');
    }
  };

  const handleRemoveSubject = (subj: string) => {
    setSubjects(subjects.filter((s) => s !== subj));
    setWeakSubjects(weakSubjects.filter((s) => s !== subj));
    setStrongSubjects(strongSubjects.filter((s) => s !== subj));
  };

  const toggleSubjectStatus = (subj: string, type: 'weak' | 'strong') => {
    if (type === 'weak') {
      if (weakSubjects.includes(subj)) {
        setWeakSubjects(weakSubjects.filter((s) => s !== subj));
      } else {
        setWeakSubjects([...weakSubjects, subj]);
        setStrongSubjects(strongSubjects.filter((s) => s !== subj));
      }
    } else {
      if (strongSubjects.includes(subj)) {
        setStrongSubjects(strongSubjects.filter((s) => s !== subj));
      } else {
        setStrongSubjects([...strongSubjects, subj]);
        setWeakSubjects(weakSubjects.filter((s) => s !== subj));
      }
    }
  };

  const handleFinish = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setSubmitStatus('Saving academic preferences...');
    try {
      const res = await api.post<{ success: boolean; user?: UserProfile }>('/user/onboarding', {
        academicLevel,
        examName,
        examDate,
        subjects,
        weakSubjects,
        strongSubjects,
        targetDailyMinutes,
        preferredSessionLength,
        confidenceLevel,
        customGoal,
      });

      if (res.user) {
        updateUser(res.user);
      } else {
        updateUser({
          academicLevel,
          examName,
          examDate,
          targetDailyMinutes,
          preferredSessionLength,
          confidenceLevel,
          strongSubjects,
          weakSubjects,
          onboardingCompleted: true,
        });
      }

      setSubmitStatus('Generating custom AI study roadmap...');
      try {
        await api.post('/planner/generate', {
          examName,
          examDate,
          targetDailyMinutes,
          syllabusChapters: subjects,
          weakTopics: weakSubjects,
          strongTopics: strongSubjects,
          customPrompt: customGoal || 'Generate a comprehensive study plan focusing on weak subjects.',
        });
      } catch (planError) {
        console.warn('Planner background generation notice:', planError);
      }

      setSubmitStatus('Preparing your learning dashboard...');
      await refreshUser();
      onComplete();
    } catch (e: any) {
      console.error('Onboarding error:', e);
      setErrorMessage(e?.message || 'Failed to complete setup. Please check connection and try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto w-full">
        {/* Step Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
            <span>Step {step} of 3</span>
            <span>{step === 1 ? 'Academic Target' : step === 2 ? 'Subject Mastery' : 'Study Routine'}</span>
          </div>
          <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        {/* Card Content */}
        <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-xl border border-slate-200/80">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 font-outfit">What are you studying for?</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Mento uses your target exam to construct spaced repetition and milestone timelines.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  Academic Level
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {academicOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAcademicLevel(opt.id as AcademicLevel)}
                      className={`p-4 text-left rounded-2xl border transition-all ${
                        academicLevel === opt.id
                          ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <p className="font-bold text-sm text-slate-900">{opt.label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Target Exam / Course Name
                  </label>
                  <input
                    id="exam-name-input"
                    type="text"
                    required
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    placeholder="e.g., MCAT Biological Sciences or AP Physics C"
                    className="w-full text-sm px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Exam Date
                  </label>
                  <input
                    id="exam-date-input"
                    type="date"
                    required
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full text-sm px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 font-outfit">Configure your Subjects</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Tag subjects that need the most attention so the AI can prioritize them earlier.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Active Subjects ({subjects.length})
                </label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {subjects.map((subj) => (
                    <div
                      key={subj}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-sm font-semibold text-slate-800"
                    >
                      <span>{subj}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSubject(subj)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSubjectInput}
                    onChange={(e) => setNewSubjectInput(e.target.value)}
                    placeholder="Add subject (e.g. Organic Chemistry, Biostatistics)..."
                    className="flex-1 text-sm px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSubject();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddSubject}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Classify Your Confidence per Subject
                </label>
                <div className="space-y-2">
                  {subjects.map((subj) => {
                    const isWeak = weakSubjects.includes(subj);
                    const isStrong = strongSubjects.includes(subj);
                    return (
                      <div
                        key={subj}
                        className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50"
                      >
                        <span className="text-sm font-bold text-slate-900">{subj}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleSubjectStatus(subj, 'weak')}
                            className={`px-3 py-1 text-xs font-bold rounded-lg border transition ${
                              isWeak
                                ? 'bg-rose-50 border-rose-300 text-rose-700'
                                : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-100'
                            }`}
                          >
                            ⚠️ Weak Topic (High Priority)
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSubjectStatus(subj, 'strong')}
                            className={`px-3 py-1 text-xs font-bold rounded-lg border transition ${
                              isStrong
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-100'
                            }`}
                          >
                            ✓ Strong
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 font-outfit">Your Daily Study Routine</h2>
                <p className="text-sm text-slate-500 mt-1">
                  We schedule realistic sessions so you make steady progress without burnout.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Daily Study Target
                    </span>
                    <span className="text-base font-black text-indigo-600 font-mono">
                      {targetDailyMinutes} mins ({Math.floor(targetDailyMinutes / 60)}h {targetDailyMinutes % 60}m)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={360}
                    step={15}
                    value={targetDailyMinutes}
                    onChange={(e) => setTargetDailyMinutes(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-semibold mt-1">
                    <span>30m</span>
                    <span>2 hours</span>
                    <span>6 hours</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Preferred Session Length
                    </span>
                    <span className="text-base font-black text-indigo-600 font-mono">
                      {preferredSessionLength} mins
                    </span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={90}
                    step={5}
                    value={preferredSessionLength}
                    onChange={(e) => setPreferredSessionLength(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-semibold mt-1">
                    <span>25m (Pomodoro)</span>
                    <span>45m</span>
                    <span>90m (Deep work)</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Any specific goal or request for the AI Planner? (Optional)
                </label>
                <textarea
                  value={customGoal}
                  onChange={(e) => setCustomGoal(e.target.value)}
                  placeholder="e.g. I work better in the mornings; please schedule practice tests every Saturday..."
                  rows={2}
                  className="w-full text-sm px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Inline Error Notification */}
          {errorMessage && (
            <div className="mt-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-xs font-semibold animate-fade-in">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-bold">Setup Notice</p>
                <p className="mt-0.5 text-rose-700">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Submitting Progress Banner */}
          {isSubmitting && (
            <div className="mt-6 p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center gap-3 text-indigo-900 text-xs font-semibold animate-pulse">
              <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
              <span>{submitStatus}</span>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setStep(step - 1);
                }}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-2 disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                id="onboarding-next-btn"
                onClick={() => {
                  setErrorMessage(null);
                  setStep(step + 1);
                }}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 shadow-md shadow-indigo-500/20 flex items-center gap-2"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                id="onboarding-finish-btn"
                onClick={handleFinish}
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-bold hover:from-indigo-700 hover:to-violet-700 shadow-lg shadow-indigo-500/25 flex items-center gap-2 disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Processing Plan...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate My AI Study Plan</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

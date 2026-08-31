import React, { useState, useEffect } from 'react';
import {
  FileQuestion,
  Sparkles,
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  AlertTriangle,
  RotateCcw,
  Plus,
  ArrowRight,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../services/api';
import { PracticeTest, TestResult, Question } from '../types';
import { Modal } from '../components/common/Modal';

interface PracticeTestsPageProps {
  autoTopic?: string;
  onNavigate: (page: string) => void;
}

export const PracticeTestsPage: React.FC<PracticeTestsPageProps> = ({ autoTopic, onNavigate }) => {
  const [tests, setTests] = useState<PracticeTest[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Active Test-Taking State
  const [activeTest, setActiveTest] = useState<PracticeTest | null>(null);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [testTimeElapsed, setTestTimeElapsed] = useState(0);
  const [testSubmittedResult, setTestSubmittedResult] = useState<TestResult | null>(null);

  // AI Generator Modal
  const [showGenModal, setShowGenModal] = useState(Boolean(autoTopic));
  const [genSubject, setGenSubject] = useState('General');
  const [genTopic, setGenTopic] = useState(autoTopic || '');
  const [genCount, setGenCount] = useState(5);
  const [genDifficulty, setGenDifficulty] = useState('medium');
  const [isGenerating, setIsGenerating] = useState(false);

  const fetchTests = async () => {
    try {
      setIsLoading(true);
      const res = await api.get<{ tests: PracticeTest[] }>('/tests');
      setTests(res.tests || []);
    } catch (e) {
      console.error('Failed to load practice tests:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTests();
  }, []);

  // Timer for active test
  useEffect(() => {
    let timer: any = null;
    if (activeTest && !testSubmittedResult) {
      timer = setInterval(() => {
        setTestTimeElapsed((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [activeTest, testSubmittedResult]);

  const handleGenerateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsGenerating(true);
      const res = await api.post<{ test: PracticeTest }>('/tests/generate', {
        subject: genSubject,
        topic: genTopic,
        questionCount: genCount,
        difficulty: genDifficulty,
      });

      setTests([res.test, ...tests]);
      setShowGenModal(false);
      startTest(res.test);
    } catch (e) {
      console.error('Failed to generate test:', e);
      alert('Failed to generate practice test. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const startTest = (test: PracticeTest) => {
    setActiveTest(test);
    setCurrentQuestionIdx(0);
    setUserAnswers({});
    setTestTimeElapsed(0);
    setTestSubmittedResult(null);
  };

  const handleSelectOption = (questionId: string, option: string) => {
    if (testSubmittedResult) return;
    setUserAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleSubmitTest = async () => {
    if (!activeTest) return;
    try {
      const res = await api.post<{ result: TestResult }>(`/tests/${activeTest.id}/submit`, {
        userAnswers,
        timeTakenSeconds: testTimeElapsed,
      });
      setTestSubmittedResult(res.result);
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
      await fetchTests();
    } catch (e) {
      console.error('Error submitting test:', e);
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="p-4 sm:p-5 max-w-5xl mx-auto space-y-4">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FileQuestion className="w-5 h-5 text-emerald-600" />
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-outfit tracking-tight">
              AI Practice & Mock Exams
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Test syllabus understanding with high-yield multiple choice questions and instant diagnostic breakdowns.
          </p>
        </div>

        {!activeTest && (
          <button
            id="create-test-btn"
            onClick={() => setShowGenModal(true)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition shrink-0 self-start sm:self-center"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Generate New Quiz
          </button>
        )}
      </div>

      {/* Active Test Screen */}
      {activeTest ? (
        <div className="space-y-4">
          {/* Top Bar for Quiz */}
          <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                  {activeTest.subject}
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-[10px] text-slate-500">{activeTest.topic}</span>
              </div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">{activeTest.title}</h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                <span>{formatSeconds(testTimeElapsed)}</span>
              </div>

              {!testSubmittedResult && (
                <button
                  onClick={() => setActiveTest(null)}
                  className="text-xs text-slate-400 hover:text-slate-700 font-bold"
                >
                  Quit Test
                </button>
              )}
            </div>
          </div>

          {/* Test Results Banner */}
          {testSubmittedResult ? (
            <div className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
                  <Award className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-900 font-outfit">Test Completed!</h2>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-3xl font-black text-emerald-600 font-mono">
                    {testSubmittedResult.scorePercentage}%
                  </span>
                  <span className="text-xs text-slate-500 font-semibold">
                    ({testSubmittedResult.correctCount} of {testSubmittedResult.totalQuestions} correct)
                  </span>
                </div>
              </div>

              {/* Identified Weak Areas */}
              {testSubmittedResult.weakTopicsIdentified &&
                testSubmittedResult.weakTopicsIdentified.length > 0 && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-rose-900">
                        Diagnostic Alert: Review Needed
                      </h4>
                      <p className="text-xs text-rose-800 mt-0.5">
                        We've identified gaps in:{' '}
                        <strong>{testSubmittedResult.weakTopicsIdentified.join(', ')}</strong>. This has
                        been updated in your priority study list.
                      </p>
                    </div>
                  </div>
                )}

              {/* Review of all Questions */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Detailed Answer Review
                </h3>
                {activeTest.questions.map((q, idx) => {
                  const userAns = userAnswers[q.id];
                  const isCorrect = userAns === q.correctAnswer;
                  return (
                    <div
                      key={q.id}
                      className={`p-3 rounded-lg border ${
                        isCorrect ? 'border-emerald-200 bg-emerald-50/20' : 'border-rose-200 bg-rose-50/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <span className="text-xs font-bold text-slate-900">
                          {idx + 1}. {q.questionText}
                        </span>
                        {isCorrect ? (
                          <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-rose-700 flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Incorrect
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 my-1.5 text-xs">
                        <div className="p-2 rounded-md bg-white border border-slate-200">
                          <span className="text-[9px] text-slate-400 uppercase font-bold block">
                            Your Answer
                          </span>
                          <span className="font-semibold text-slate-800 text-xs">{userAns || 'No Answer'}</span>
                        </div>
                        <div className="p-2 rounded-md bg-emerald-100/50 border border-emerald-200">
                          <span className="text-[9px] text-emerald-700 uppercase font-bold block">
                            Correct Answer
                          </span>
                          <span className="font-bold text-emerald-900 text-xs">{q.correctAnswer}</span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 bg-white/80 p-2 rounded-md border border-slate-200 mt-1.5">
                        <strong>Explanation:</strong> {q.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-center gap-2 pt-3">
                <button
                  onClick={() => setActiveTest(null)}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                >
                  Return to Tests Hub
                </button>
              </div>
            </div>
          ) : (
            /* Active Question Taking Stage */
            <div className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200 shadow-xs space-y-4">
              {/* Question Stepper */}
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span>
                  Question {currentQuestionIdx + 1} of {activeTest.questions.length}
                </span>
                <span className="text-emerald-600 font-mono">
                  {Object.keys(userAnswers).length}/{activeTest.questions.length} Answered
                </span>
              </div>

              {(() => {
                const q = activeTest.questions[currentQuestionIdx];
                const selected = userAnswers[q.id];

                return (
                  <div className="space-y-4">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 font-outfit leading-relaxed">
                      {q.questionText}
                    </h3>

                    <div className="space-y-2">
                      {q.options.map((opt, i) => {
                        const isSelected = selected === opt;
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleSelectOption(q.id, opt)}
                            className={`w-full p-3 rounded-lg border text-left text-xs font-medium transition-all flex items-center justify-between gap-3 ${
                              isSelected
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/20'
                                : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100/80 text-slate-800'
                            }`}
                          >
                            <span>{opt}</span>
                            <div
                              className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                                isSelected
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-300'
                              }`}
                            >
                              {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Stepper Navigation Buttons */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={currentQuestionIdx === 0}
                        onClick={() => setCurrentQuestionIdx((p) => p - 1)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 disabled:opacity-30"
                      >
                        Previous
                      </button>

                      {currentQuestionIdx < activeTest.questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setCurrentQuestionIdx((p) => p + 1)}
                          className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                        >
                          Next Question
                        </button>
                      ) : (
                        <button
                          type="button"
                          id="submit-test-answers-btn"
                          onClick={handleSubmitTest}
                          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Submit & View Diagnostics
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      ) : (
        /* Test Library List */
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tests.length === 0 ? (
              <div className="col-span-2 p-8 text-center bg-white rounded-xl border border-slate-200">
                <p className="text-xs font-semibold text-slate-500">No practice tests generated yet.</p>
                <button
                  onClick={() => setShowGenModal(true)}
                  className="mt-2.5 px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                >
                  Create First AI Test
                </button>
              </div>
            ) : (
              tests.map((t) => (
                <div
                  key={t.id}
                  className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs hover:border-emerald-300 transition-all flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                        {t.subject}
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 capitalize">
                        {t.difficulty}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">{t.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{t.topic}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 text-xs">
                    <span className="font-mono text-slate-400 font-semibold text-[11px]">
                      {t.questions.length} Questions
                    </span>
                    <button
                      onClick={() => startTest(t)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 transition text-xs"
                    >
                      <Play className="w-3 h-3 fill-white" /> Start Test
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* AI Test Generation Modal */}
      <Modal
        isOpen={showGenModal}
        onClose={() => setShowGenModal(false)}
        title="Generate AI Practice Quiz"
        description="Gemini will create high-yield exam questions targeting key equations, concepts, and edge cases."
      >
        <form onSubmit={handleGenerateTest} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Subject
              </label>
              <input
                type="text"
                required
                value={genSubject}
                onChange={(e) => setGenSubject(e.target.value)}
                placeholder="Physics"
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Difficulty
              </label>
              <select
                value={genDifficulty}
                onChange={(e) => setGenDifficulty(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="easy">Easy (Fundamentals)</option>
                <option value="medium">Medium (Standard Exam Level)</option>
                <option value="hard">Hard (Tricky & Multi-step)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Chapter / Concept Topic
            </label>
            <input
              type="text"
              required
              value={genTopic}
              onChange={(e) => setGenTopic(e.target.value)}
              placeholder="e.g., Electromagnetic Induction & Faraday's Laws"
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Question Count
            </label>
            <select
              value={genCount}
              onChange={(e) => setGenCount(Number(e.target.value))}
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value={5}>5 Questions (Quick Check)</option>
              <option value={10}>10 Questions (Standard Quiz)</option>
              <option value={15}>15 Questions (Full Mock)</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowGenModal(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isGenerating}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isGenerating ? 'Generating...' : 'Generate & Begin'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

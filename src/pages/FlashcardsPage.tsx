import React, { useState, useEffect } from 'react';
import {
  Layers,
  Sparkles,
  RotateCw,
  Plus,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Flame,
  Trash2,
  BrainCircuit,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../services/api';
import { Flashcard } from '../types';
import { Modal } from '../components/common/Modal';

export const FlashcardsPage: React.FC = () => {
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [filterState, setFilterState] = useState<'all' | 'due' | 'mastered'>('due');

  // AI Generator Modal
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiSubject, setAiSubject] = useState('Physics');
  const [aiTopic, setAiTopic] = useState('');
  const [aiCardCount, setAiCardCount] = useState(8);
  const [isAiGenerating, setIsAiGenerating] = useState(false);

  // Manual Add Modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newSubject, setNewSubject] = useState('Physics');

  const fetchFlashcards = async () => {
    try {
      setIsLoading(true);
      const res = await api.get<{ flashcards: Flashcard[] }>('/flashcards');
      setFlashcards(res.flashcards || []);
    } catch (e) {
      console.error('Failed to load flashcards:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFlashcards();
  }, []);

  const todayStr = new Date().toISOString().split('T')[0];
  const dueCards = flashcards.filter((f) => f.nextReviewDate <= todayStr);
  const masteredCards = flashcards.filter((f) => f.state === 'mastered');

  const displayedCards =
    filterState === 'due' ? (dueCards.length > 0 ? dueCards : flashcards) : filterState === 'mastered' ? masteredCards : flashcards;

  const currentCard = displayedCards[currentIndex] || null;

  const handleReviewRating = async (rating: 'difficult' | 'need_revision' | 'known') => {
    if (!currentCard) return;
    try {
      const res = await api.post<{ flashcard: Flashcard }>(`/flashcards/${currentCard.id}/review`, {
        performanceRating: rating,
      });

      setFlashcards((prev) => prev.map((c) => (c.id === currentCard.id ? res.flashcard : c)));
      setIsFlipped(false);

      if (rating === 'known') {
        confetti({ particleCount: 30, spread: 50, origin: { y: 0.7 } });
      }

      if (currentIndex < displayedCards.length - 1) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        setCurrentIndex(0);
      }
    } catch (e) {
      console.error('Error submitting flashcard review:', e);
    }
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) return;
    try {
      setIsAiGenerating(true);
      const res = await api.post<{ flashcards: Flashcard[] }>('/flashcards/ai-generate', {
        subject: aiSubject,
        topic: aiTopic,
        count: aiCardCount,
      });
      setFlashcards((prev) => [...res.flashcards, ...prev]);
      setShowAiModal(false);
      setAiTopic('');
      setCurrentIndex(0);
      setIsFlipped(false);
    } catch (e) {
      console.error('AI flashcard generate error:', e);
      alert('Failed to generate flashcards.');
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<{ flashcard: Flashcard }>('/flashcards', {
        subject: newSubject,
        front: newFront,
        back: newBack,
      });
      setFlashcards([res.flashcard, ...flashcards]);
      setShowManualModal(false);
      setNewFront('');
      setNewBack('');
    } catch (e) {
      console.error('Manual flashcard error:', e);
    }
  };

  const handleDeleteCard = async (id: string) => {
    try {
      await api.delete(`/flashcards/${id}`);
      setFlashcards((prev) => prev.filter((c) => c.id !== id));
      if (currentIndex >= displayedCards.length - 1) {
        setCurrentIndex(Math.max(0, displayedCards.length - 2));
      }
    } catch (e) {
      console.error('Delete flashcard error:', e);
    }
  };

  return (
    <div className="p-4 sm:p-5 max-w-4xl mx-auto space-y-4">
      {/* Top Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-purple-600" />
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-outfit tracking-tight">
              Spaced Repetition Flashcards (SM-2)
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Active recall intervals calculated mathematically to maximize memory retention.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <button
            id="ai-generate-flashcards-btn"
            onClick={() => setShowAiModal(true)}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Deck Generator
          </button>
          <button
            onClick={() => setShowManualModal(true)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      </div>

      {/* Deck Stats Bar */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          onClick={() => {
            setFilterState('due');
            setCurrentIndex(0);
            setIsFlipped(false);
          }}
          className={`p-3 rounded-xl border text-left transition ${
            filterState === 'due'
              ? 'bg-purple-50 border-purple-300 ring-2 ring-purple-500/20'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">Due Today</span>
          <p className="text-lg font-black text-slate-900 font-mono mt-0.5">{dueCards.length}</p>
        </button>

        <button
          onClick={() => {
            setFilterState('all');
            setCurrentIndex(0);
            setIsFlipped(false);
          }}
          className={`p-3 rounded-xl border text-left transition ${
            filterState === 'all'
              ? 'bg-indigo-50 border-indigo-300 ring-2 ring-indigo-500/20'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">Total Deck</span>
          <p className="text-lg font-black text-slate-900 font-mono mt-0.5">{flashcards.length}</p>
        </button>

        <button
          onClick={() => {
            setFilterState('mastered');
            setCurrentIndex(0);
            setIsFlipped(false);
          }}
          className={`p-3 rounded-xl border text-left transition ${
            filterState === 'mastered'
              ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-500/20'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Mastered</span>
          <p className="text-lg font-black text-slate-900 font-mono mt-0.5">{masteredCards.length}</p>
        </button>
      </div>

      {/* Main Flashcard Interactive Player */}
      {displayedCards.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200 space-y-2">
          <p className="text-sm font-bold text-slate-900">All caught up on reviews!</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            You've cleared all cards due today. Generate more cards or switch to "Total Deck".
          </p>
          <button
            onClick={() => setFilterState('all')}
            className="px-3.5 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-bold"
          >
            Review All Flashcards
          </button>
        </div>
      ) : currentCard ? (
        <div className="space-y-3">
          {/* Card Navigation & Counter */}
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 px-1">
            <span>
              Card {currentIndex + 1} of {displayedCards.length}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 font-bold border border-purple-200 text-[10px]">
                {currentCard.subject}
              </span>
              <button
                onClick={() => handleDeleteCard(currentCard.id)}
                className="p-1 text-slate-400 hover:text-rose-600"
                title="Delete Card"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 3D Flippable Card Stage */}
          <div
            id="flashcard-interactive-card"
            onClick={() => setIsFlipped(!isFlipped)}
            className="w-full min-h-[260px] sm:min-h-[300px] rounded-xl bg-white border border-slate-200 hover:border-purple-300 p-6 sm:p-8 flex flex-col justify-between cursor-pointer shadow-sm transition-all select-none relative overflow-hidden"
          >
            <div className="flex justify-between items-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>{isFlipped ? 'Answer (Back)' : 'Question / Prompt (Front)'}</span>
              <span className="flex items-center gap-1 text-purple-600">
                <RotateCw className="w-3 h-3" /> Click to flip
              </span>
            </div>

            <div className="my-auto text-center py-4">
              <p className="text-base sm:text-lg md:text-xl font-bold text-slate-900 leading-relaxed font-outfit">
                {isFlipped ? currentCard.back : currentCard.front}
              </p>
            </div>

            <div className="flex justify-between items-center text-[11px] text-slate-400 font-mono">
              <span>Ease: {currentCard.easeFactor.toFixed(2)}</span>
              <span>Interval: {currentCard.intervalDays}d</span>
            </div>
          </div>

          {/* Spaced Repetition Rating Action Buttons */}
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <button
              id="flashcard-rate-hard"
              onClick={() => handleReviewRating('difficult')}
              className="py-2.5 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold flex flex-col items-center gap-0.5 transition shadow-xs"
            >
              <span>🔴 Difficult</span>
              <span className="text-[9px] text-rose-600 font-normal">Reset 1d</span>
            </button>

            <button
              id="flashcard-rate-good"
              onClick={() => handleReviewRating('need_revision')}
              className="py-2.5 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex flex-col items-center gap-0.5 transition shadow-xs"
            >
              <span>🟡 Need Revision</span>
              <span className="text-[9px] text-amber-600 font-normal">Moderate</span>
            </button>

            <button
              id="flashcard-rate-easy"
              onClick={() => handleReviewRating('known')}
              className="py-2.5 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex flex-col items-center gap-0.5 transition shadow-xs"
            >
              <span>🟢 Mastered</span>
              <span className="text-[9px] text-emerald-600 font-normal">Long Interval</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* AI Flashcard Generator Modal */}
      <Modal
        isOpen={showAiModal}
        onClose={() => setShowAiModal(false)}
        title="AI High-Yield Flashcard Generator"
        description="Gemini will create targeted active-recall cards focusing on definitions, formulas, and pitfalls."
      >
        <form onSubmit={handleAiGenerate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Subject
              </label>
              <input
                type="text"
                required
                value={aiSubject}
                onChange={(e) => setAiSubject(e.target.value)}
                placeholder="Physics"
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Number of Cards
              </label>
              <select
                value={aiCardCount}
                onChange={(e) => setAiCardCount(Number(e.target.value))}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value={5}>5 Cards (Quick Diagnostic)</option>
                <option value={8}>8 Cards (Standard Deck)</option>
                <option value={15}>15 Cards (Deep Mastery)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Topic / Chapter Name
            </label>
            <input
              type="text"
              required
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder="e.g. Electromagnetic Induction, Lenz's Law & Faraday Derivations"
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowAiModal(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isAiGenerating}
              className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isAiGenerating ? 'Generating...' : 'Generate Deck'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Manual Card Modal */}
      <Modal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
        title="Add Flashcard"
        description="Create a custom flashcard for your spaced repetition deck."
      >
        <form onSubmit={handleManualAdd} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Subject
            </label>
            <input
              type="text"
              required
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Physics"
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Front (Prompt / Concept / Question)
            </label>
            <textarea
              required
              value={newFront}
              onChange={(e) => setNewFront(e.target.value)}
              placeholder="e.g., What is the mathematical definition of capacitance?"
              rows={2}
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Back (Answer / Derivation)
            </label>
            <textarea
              required
              value={newBack}
              onChange={(e) => setNewBack(e.target.value)}
              placeholder="e.g., C = Q / V (Ratio of electric charge to potential difference)"
              rows={2}
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowManualModal(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs"
            >
              Save Card
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

import React, { useState } from 'react';
import { Star, CheckCircle, AlertTriangle, Sparkles } from 'lucide-react';
import { Modal } from './Modal';

interface ConfidenceRatingModalProps {
  isOpen: boolean;
  onClose: () => void;
  topicTitle: string;
  subjectName: string;
  onRateSubmit: (rating: number, notes?: string) => Promise<void>;
}

export const ConfidenceRatingModal: React.FC<ConfidenceRatingModalProps> = ({
  isOpen,
  onClose,
  topicTitle,
  subjectName,
  onRateSubmit,
}) => {
  const [selectedRating, setSelectedRating] = useState<number>(3);
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const ratingDescriptions = [
    { value: 1, label: 'Very Weak', desc: 'Struggled with fundamentals, need immediate revision', color: 'text-rose-600 bg-rose-50 border-rose-200' },
    { value: 2, label: 'Needs Practice', desc: 'Understood theory partially, missed several steps', color: 'text-amber-600 bg-amber-50 border-amber-200' },
    { value: 3, label: 'Moderate', desc: 'Can solve standard questions with normal effort', color: 'text-blue-600 bg-blue-50 border-blue-200' },
    { value: 4, label: 'Strong', desc: 'Good command, solved problems accurately', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
    { value: 5, label: 'Mastered', desc: 'Crystal clear intuition, flawless recall', color: 'text-purple-600 bg-purple-50 border-purple-200' },
  ];

  const handleSubmit = async () => {
    try {
      setIsSubmitting(true);
      await onRateSubmit(selectedRating, notes);
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Session Completed!"
      description={`How well do you understand "${topicTitle}" in ${subjectName}?`}
      maxWidth="md"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-center gap-2 py-3">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              id={`star-rating-btn-${star}`}
              onClick={() => setSelectedRating(star)}
              className={`p-3 rounded-xl transition-all ${
                selectedRating >= star
                  ? 'bg-amber-50 text-amber-500 scale-110'
                  : 'text-slate-300 hover:text-slate-400 hover:bg-slate-50'
              }`}
            >
              <Star className={`w-8 h-8 ${selectedRating >= star ? 'fill-amber-400 text-amber-500' : ''}`} />
            </button>
          ))}
        </div>

        {/* Selected Rating Highlight Box */}
        {selectedRating && (
          <div className={`p-4 rounded-xl border ${ratingDescriptions[selectedRating - 1].color} transition-all`}>
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm tracking-wide uppercase">
                Level {selectedRating}: {ratingDescriptions[selectedRating - 1].label}
              </span>
              {selectedRating <= 2 ? (
                <span className="text-xs font-semibold text-rose-700 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> AI will schedule revision
                </span>
              ) : selectedRating >= 4 ? (
                <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Topic mastery updated
                </span>
              ) : null}
            </div>
            <p className="text-xs mt-1 opacity-90">{ratingDescriptions[selectedRating - 1].desc}</p>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Key takeaways or problem points (optional):
          </label>
          <textarea
            id="session-reflection-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Remember the minus sign in Lenz's law derivation..."
            rows={2}
            className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
          >
            Skip Rating
          </button>
          <button
            type="button"
            id="save-rating-btn"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition flex items-center gap-2 disabled:opacity-50"
          >
            <CheckCircle className="w-4 h-4" />
            {isSubmitting ? 'Saving...' : 'Save & Update Mastery'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

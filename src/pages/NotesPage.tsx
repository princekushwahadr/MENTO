import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Plus,
  Sparkles,
  Search,
  Trash2,
  Layers,
  FileQuestion,
  Cpu,
  FileText,
  Upload,
  CheckCircle,
  Copy,
  ChevronRight,
} from 'lucide-react';
import { api } from '../services/api';
import { Note } from '../types';

interface NotesPageProps {
  onNavigate: (page: string) => void;
}

export const NotesPage: React.FC<NotesPageProps> = ({ onNavigate }) => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // AI Transformation State
  const [isTransforming, setIsTransforming] = useState(false);
  const [transformedData, setTransformedData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'content' | 'summary' | 'concepts' | 'formulas' | 'flashcards' | 'mcqs'>('content');

  // New Note Form
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('Physics');
  const [newTopic, setNewTopic] = useState('');
  const [newContent, setNewContent] = useState('');

  const fetchNotes = async () => {
    try {
      setIsLoading(true);
      const res = await api.get<{ notes: Note[] }>('/notes');
      setNotes(res.notes || []);
      if (res.notes && res.notes.length > 0 && !selectedNote) {
        setSelectedNote(res.notes[0]);
      }
    } catch (e) {
      console.error('Failed to load notes:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotes();
  }, []);

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<{ note: Note }>('/notes', {
        title: newTitle,
        subject: newSubject,
        topic: newTopic,
        content: newContent,
      });
      setNotes([res.note, ...notes]);
      setSelectedNote(res.note);
      setIsCreating(false);
      setNewTitle('');
      setNewContent('');
    } catch (e) {
      console.error('Error creating note:', e);
    }
  };

  const handleAiTransform = async (saveFlashcards: boolean = false) => {
    if (!selectedNote || !selectedNote.content) return;
    try {
      setIsTransforming(true);
      const res = await api.post<{ transformed: any }>('/notes/ai-transform', {
        noteId: selectedNote.id,
        content: selectedNote.content,
        title: selectedNote.title,
        subject: selectedNote.subject,
        topic: selectedNote.topic,
        saveFlashcards,
      });
      setTransformedData(res.transformed);
      setActiveTab('summary');
      if (saveFlashcards) {
        alert('Flashcards extracted & saved to your Spaced Repetition deck!');
      }
    } catch (e) {
      console.error('Failed to transform note with AI:', e);
      alert('AI Note transformation failed.');
    } finally {
      setIsTransforming(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await api.delete(`/notes/${id}`);
      const remaining = notes.filter((n) => n.id !== id);
      setNotes(remaining);
      setSelectedNote(remaining.length > 0 ? remaining[0] : null);
    } catch (e) {
      console.error('Error deleting note:', e);
    }
  };

  const filteredNotes = notes.filter((n) => {
    const q = searchQuery.toLowerCase();
    return (
      n.title.toLowerCase().includes(q) ||
      n.subject.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-4 sm:p-5 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-600" />
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-outfit tracking-tight">
              AI Notes Studio
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Turn lecture notes and textbook chapters into concise summaries, formulas, and flashcards.
          </p>
        </div>

        <button
          onClick={() => {
            setIsCreating(true);
            setSelectedNote(null);
            setTransformedData(null);
          }}
          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition shrink-0 self-start sm:self-center"
        >
          <Plus className="w-3.5 h-3.5" />
          Create Note
        </button>
      </div>

      {/* Main Split Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[550px]">
        {/* Left Col: Note Navigation List (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes or formulas..."
                className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto pr-1">
              {filteredNotes.length === 0 ? (
                <p className="text-xs text-center text-slate-400 py-6">No notes found</p>
              ) : (
                filteredNotes.map((note) => {
                  const isSelected = selectedNote?.id === note.id;
                  return (
                    <div
                      key={note.id}
                      onClick={() => {
                        setSelectedNote(note);
                        setIsCreating(false);
                        setTransformedData(null);
                        setActiveTab('content');
                      }}
                      className={`p-2.5 rounded-lg cursor-pointer transition-all my-1 flex items-start justify-between gap-2 ${
                        isSelected
                          ? 'bg-indigo-50 border border-indigo-200 text-slate-900'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-white text-indigo-700 border border-slate-200">
                            {note.subject}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 mt-0.5 truncate">{note.title}</h4>
                        <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{note.content}</p>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0 self-center" />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Col: Editor & AI Transformation Panel (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
          {isCreating ? (
            /* Create Note Form */
            <form onSubmit={handleCreateNote} className="space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 font-outfit uppercase tracking-wider">New Study Document</h3>
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Title / Chapter Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Electromagnetic Induction & Faraday's Law"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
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
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Study Content / Textbook Chapter Text
                </label>
                <textarea
                  required
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Paste textbook notes, syllabus requirements, derivations, or problem notes here..."
                  rows={12}
                  className="w-full text-xs font-mono px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
                >
                  Save Note & Synthesize
                </button>
              </div>
            </form>
          ) : selectedNote ? (
            /* Selected Note View & AI Artifacts */
            <div className="space-y-4">
              {/* Header Info */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                      {selectedNote.subject}
                    </span>
                    {selectedNote.topic && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="text-[10px] text-slate-500">{selectedNote.topic}</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 font-outfit mt-0.5">
                    {selectedNote.title}
                  </h2>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleAiTransform(false)}
                    disabled={isTransforming}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {isTransforming ? 'Analyzing...' : 'AI Transform'}
                  </button>

                  <button
                    onClick={() => handleDeleteNote(selectedNote.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition"
                    title="Delete Note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Navigation Artifact Tabs */}
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 text-xs font-semibold">
                <button
                  onClick={() => setActiveTab('content')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    activeTab === 'content' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Raw Note
                </button>
                <button
                  onClick={() => setActiveTab('summary')}
                  className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 ${
                    activeTab === 'summary' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3 h-3 text-indigo-600" /> Summary
                </button>
                <button
                  onClick={() => setActiveTab('concepts')}
                  className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 ${
                    activeTab === 'concepts' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Cpu className="w-3 h-3 text-indigo-600" /> Key Concepts
                </button>
                <button
                  onClick={() => setActiveTab('formulas')}
                  className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 ${
                    activeTab === 'formulas' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  📐 Formulas
                </button>
                <button
                  onClick={() => setActiveTab('flashcards')}
                  className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 ${
                    activeTab === 'flashcards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3 h-3 text-purple-600" /> Flashcards
                </button>
                <button
                  onClick={() => setActiveTab('mcqs')}
                  className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 ${
                    activeTab === 'mcqs' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileQuestion className="w-3 h-3 text-emerald-600" /> MCQs
                </button>
              </div>

              {/* Artifact Body Display */}
              <div className="min-h-[300px]">
                {activeTab === 'content' && (
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {selectedNote.content}
                  </div>
                )}

                {activeTab === 'summary' && (
                  <div className="space-y-3">
                    <div className="p-4 rounded-lg bg-indigo-50/50 border border-indigo-100">
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-indigo-900 mb-1.5">
                        Executive Revision Summary
                      </h4>
                      <p className="text-xs text-slate-800 leading-relaxed">
                        {transformedData?.summary || selectedNote.summary || 'Click "AI Transform" above to generate a high-yield summary.'}
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === 'concepts' && (
                  <div className="space-y-2">
                    {(transformedData?.keyConcepts || selectedNote.keyConcepts || [
                      'Core axioms and fundamental laws governing behavior',
                      'Boundary conditions and initial state constraints',
                      'Key exceptions and experimental pitfalls',
                    ]).map((concept: string, idx: number) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-start gap-2.5 shadow-xs"
                      >
                        <span className="w-4 h-4 rounded-full bg-indigo-50 text-indigo-600 font-bold text-[10px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-medium text-slate-800">{concept}</span>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === 'formulas' && (
                  <div className="space-y-2">
                    {(transformedData?.formulas || selectedNote.formulas || [
                      "Faraday's Law of Induction: ε = -dΦ_B / dt",
                      'Magnetic Flux: Φ_B = B · A · cos(θ)',
                      'Self-Inductance: ε_L = -L (di/dt)',
                    ]).map((formula: string, idx: number) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-slate-900 text-white font-mono text-xs flex items-center justify-between shadow-xs"
                      >
                        <span>{formula}</span>
                        <button
                          onClick={() => navigator.clipboard.writeText(formula)}
                          className="p-1 text-slate-400 hover:text-white"
                          title="Copy Formula"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === 'flashcards' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">
                        {transformedData?.flashcards?.length || 0} Flashcards generated
                      </span>
                      <button
                        onClick={() => handleAiTransform(true)}
                        className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Layers className="w-3 h-3" /> Save to Deck
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(transformedData?.flashcards || []).map((fc: any, i: number) => (
                        <div
                          key={i}
                          className="p-3 rounded-lg bg-purple-50/50 border border-purple-100 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <span className="text-[9px] font-bold uppercase tracking-wider text-purple-700">
                              Front (Prompt)
                            </span>
                            <p className="text-xs font-bold text-slate-900 mt-0.5">{fc.front}</p>
                          </div>
                          <div className="pt-1.5 border-t border-purple-100">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                              Back (Answer)
                            </span>
                            <p className="text-xs text-slate-700 mt-0.5 font-medium">{fc.back}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'mcqs' && (
                  <div className="space-y-3">
                    {(transformedData?.mcqs || []).map((mcq: any, i: number) => (
                      <div key={i} className="p-3 rounded-lg bg-white border border-slate-200 shadow-xs space-y-2">
                        <p className="text-xs font-bold text-slate-900">
                          {i + 1}. {mcq.question}
                        </p>
                        <div className="space-y-1">
                          {mcq.options.map((opt: string, optIdx: number) => {
                            const isCorrect = opt === mcq.correctAnswer;
                            return (
                              <div
                                key={optIdx}
                                className={`p-2 rounded-md text-xs font-medium border ${
                                  isCorrect
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                                    : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                              >
                                {opt} {isCorrect && '✓ (Correct)'}
                              </div>
                            );
                          })}
                        </div>
                        <p className="text-xs text-slate-500 bg-slate-50 p-2 rounded-md border border-slate-100">
                          <strong>Explanation:</strong> {mcq.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center my-auto py-10">
              <p className="text-xs font-semibold text-slate-400">Select a note on the left or create a new one.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

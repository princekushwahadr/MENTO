import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Shield,
  Key,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  Edit2,
  BookOpen,
  Calendar,
  Layers,
  Save,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { api } from '../../services/api';
import { AdminFullUserData } from '../../types';

interface UserEditModalProps {
  userId: string;
  isOpen: boolean;
  onClose: () => void;
  onUserUpdated: () => void;
}

export const UserEditModal: React.FC<UserEditModalProps> = ({
  userId,
  isOpen,
  onClose,
  onUserUpdated,
}) => {
  const [data, setData] = useState<AdminFullUserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'tasks' | 'topics' | 'notes' | 'plan'>('profile');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    academicLevel: 'undergraduate',
    examName: '',
    examDate: '',
    targetDailyMinutes: 120,
    preferredSessionLength: 45,
    confidenceLevel: 3,
    studyStreak: 0,
    emailVerified: true,
  });

  // Password reset state
  const [newPassword, setNewPassword] = useState('');

  // Task creation/editing state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskSubject, setNewTaskSubject] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [newTaskMins, setNewTaskMins] = useState(45);

  // Topic creation state
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicSubject, setNewTopicSubject] = useState('');
  const [newTopicConfidence, setNewTopicConfidence] = useState(3);
  const [newTopicStatus, setNewTopicStatus] = useState<'not_started' | 'in_progress' | 'mastered' | 'weak'>('in_progress');

  // Note creation state
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteSubject, setNewNoteSubject] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');

  const loadUserData = async () => {
    setIsLoading(true);
    try {
      const res = await api.get<AdminFullUserData>(`/admin/users/${userId}/full-data`);
      setData(res);
      setProfileForm({
        name: res.user.name || '',
        email: res.user.email || '',
        academicLevel: res.user.academicLevel || 'undergraduate',
        examName: res.user.examName || '',
        examDate: res.user.examDate || '',
        targetDailyMinutes: res.user.targetDailyMinutes || 120,
        preferredSessionLength: res.user.preferredSessionLength || 45,
        confidenceLevel: res.user.confidenceLevel || 3,
        studyStreak: res.user.studyStreak || 0,
        emailVerified: Boolean(res.user.emailVerified),
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load user records' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && userId) {
      loadUserData();
      setStatusMessage(null);
    }
  }, [isOpen, userId]);

  if (!isOpen) return null;

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage(null);
    }, 4000);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await api.put(`/admin/users/${userId}/profile`, profileForm);
      showToast('User profile updated successfully by Author.');
      onUserUpdated();
      loadUserData();
    } catch (err: any) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword || newPassword.length < 8) {
      showToast('Password must be at least 8 characters', 'error');
      return;
    }
    setIsSaving(true);
    try {
      await api.post(`/admin/users/${userId}/security/reset-password`, { newPassword });
      showToast(`Password successfully reset for ${profileForm.email}.`);
      setNewPassword('');
    } catch (err: any) {
      showToast(err.message || 'Failed to reset password', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggle2FA = async (enable: boolean) => {
    setIsSaving(true);
    try {
      await api.post(`/admin/users/${userId}/security/toggle-2fa`, { enable });
      showToast(`2FA has been ${enable ? 'enabled' : 'disabled'} for this account.`);
      loadUserData();
      onUserUpdated();
    } catch (err: any) {
      showToast(err.message || 'Failed to toggle 2FA', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUnlockAccount = async () => {
    setIsSaving(true);
    try {
      await api.post(`/admin/users/${userId}/security/unlock`);
      showToast('Account lockout and failed rate limits cleared.');
    } catch (err: any) {
      showToast(err.message || 'Failed to unlock account', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Task Handlers
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle || !newTaskSubject) return;
    try {
      await api.post(`/admin/users/${userId}/tasks`, {
        title: newTaskTitle,
        subject: newTaskSubject,
        priority: newTaskPriority,
        estimatedMinutes: newTaskMins,
      });
      showToast('Task added for user.');
      setNewTaskTitle('');
      setNewTaskSubject('');
      loadUserData();
      onUserUpdated();
    } catch (err: any) {
      showToast(err.message || 'Failed to add task', 'error');
    }
  };

  const handleToggleTask = async (taskId: string, currentStatus: boolean) => {
    try {
      await api.put(`/admin/users/${userId}/tasks/${taskId}`, { completed: !currentStatus });
      loadUserData();
    } catch (err: any) {
      showToast('Failed to toggle task', 'error');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await api.delete(`/admin/users/${userId}/tasks/${taskId}`);
      showToast('Task removed.');
      loadUserData();
    } catch (err: any) {
      showToast('Failed to delete task', 'error');
    }
  };

  // Topic Handlers
  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicName || !newTopicSubject) return;
    try {
      await api.post(`/admin/users/${userId}/topics`, {
        name: newTopicName,
        subjectName: newTopicSubject,
        confidence: newTopicConfidence,
        status: newTopicStatus,
      });
      showToast('Syllabus topic added.');
      setNewTopicName('');
      setNewTopicSubject('');
      loadUserData();
      onUserUpdated();
    } catch (err: any) {
      showToast(err.message || 'Failed to add topic', 'error');
    }
  };

  const handleDeleteTopic = async (topicId: string) => {
    try {
      await api.delete(`/admin/users/${userId}/topics/${topicId}`);
      showToast('Topic deleted.');
      loadUserData();
    } catch (err: any) {
      showToast('Failed to delete topic', 'error');
    }
  };

  // Note Handlers
  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle || !newNoteSubject || !newNoteContent) return;
    try {
      await api.post(`/admin/users/${userId}/notes`, {
        title: newNoteTitle,
        subject: newNoteSubject,
        content: newNoteContent,
        summary: 'Added by Author via Mento Control Console',
      });
      showToast('Note added for user.');
      setNewNoteTitle('');
      setNewNoteSubject('');
      setNewNoteContent('');
      loadUserData();
      onUserUpdated();
    } catch (err: any) {
      showToast(err.message || 'Failed to create note', 'error');
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await api.delete(`/admin/users/${userId}/notes/${noteId}`);
      showToast('Note deleted.');
      loadUserData();
    } catch (err: any) {
      showToast('Failed to delete note', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
              {data?.user.name ? data.user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-base">
                  {data?.user.name || 'User Account'}
                </h3>
                <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                  ID: {userId.substring(0, 8)}...
                </span>
                {data?.user.isAuthor && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    Author Account
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 font-medium">{data?.user.email}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Toast */}
        {statusMessage && (
          <div
            className={`px-4 py-2 text-xs font-semibold flex items-center gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-b border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-b border-rose-200'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-white px-5 overflow-x-auto gap-2">
          <button
            onClick={() => setActiveTab('profile')}
            className={`py-3 px-3 border-b-2 text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === 'profile'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Profile & Academic
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`py-3 px-3 border-b-2 text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === 'security'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Security & 2FA Controls
          </button>
          <button
            onClick={() => setActiveTab('tasks')}
            className={`py-3 px-3 border-b-2 text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'tasks'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Tasks</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full font-bold">
              {data?.tasks.length || 0}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('topics')}
            className={`py-3 px-3 border-b-2 text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'topics'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Syllabus Topics</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full font-bold">
              {data?.topics.length || 0}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('notes')}
            className={`py-3 px-3 border-b-2 text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'notes'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Study Notes</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full font-bold">
              {data?.notes.length || 0}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('plan')}
            className={`py-3 px-3 border-b-2 text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              activeTab === 'plan'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Study Plan</span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full font-bold">
              {data?.studyPlans.length || 0}
            </span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5 bg-slate-50/50">
          {isLoading ? (
            <div className="py-16 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
              <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" />
              <p className="text-xs font-medium">Loading user data records...</p>
            </div>
          ) : (
            <>
              {/* TAB 1: PROFILE & ACADEMIC */}
              {activeTab === 'profile' && (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        required
                        className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                      <input
                        type="email"
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        required
                        className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Academic Stream</label>
                      <select
                        value={profileForm.academicLevel}
                        onChange={(e) => setProfileForm({ ...profileForm, academicLevel: e.target.value })}
                        className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                      >
                        <option value="highschool">High School (Grades 9-12)</option>
                        <option value="undergraduate">Undergraduate / College</option>
                        <option value="engineering">Engineering & Tech</option>
                        <option value="medical">Medical / MCAT / USMLE</option>
                        <option value="law">Law / LSAT / Bar</option>
                        <option value="graduate">Graduate / PhD / Masters</option>
                        <option value="professional">Professional Certifications</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Target Exam Name</label>
                      <input
                        type="text"
                        value={profileForm.examName}
                        onChange={(e) => setProfileForm({ ...profileForm, examName: e.target.value })}
                        placeholder="e.g. USMLE Step 1, GRE, Finals"
                        className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Exam Date</label>
                      <input
                        type="date"
                        value={profileForm.examDate}
                        onChange={(e) => setProfileForm({ ...profileForm, examDate: e.target.value })}
                        className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Daily Study Target (Minutes)</label>
                      <input
                        type="number"
                        min="15"
                        max="720"
                        value={profileForm.targetDailyMinutes}
                        onChange={(e) => setProfileForm({ ...profileForm, targetDailyMinutes: Number(e.target.value) })}
                        className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Current Study Streak (Days)</label>
                      <input
                        type="number"
                        min="0"
                        value={profileForm.studyStreak}
                        onChange={(e) => setProfileForm({ ...profileForm, studyStreak: Number(e.target.value) })}
                        className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-3 pt-6">
                      <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={profileForm.emailVerified}
                          onChange={(e) => setProfileForm({ ...profileForm, emailVerified: e.target.checked })}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>Email Verified Badge</span>
                      </label>
                    </div>
                  </div>

                  <div className="pt-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 flex items-center gap-2 shadow-xs transition-colors"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isSaving ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 2: SECURITY & 2FA */}
              {activeTab === 'security' && (
                <div className="space-y-6">
                  {/* Reset Password */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200">
                    <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2 mb-2">
                      <Key className="w-4 h-4 text-indigo-600" />
                      <span>Author Password Override</span>
                    </h4>
                    <p className="text-xs text-slate-500 mb-3">
                      Directly set a new password for this user without requiring their existing password.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new temporary or permanent password"
                        className="flex-1 text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleResetPassword}
                        disabled={isSaving}
                        className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 transition-colors shrink-0"
                      >
                        Reset Password
                      </button>
                    </div>
                  </div>

                  {/* 2FA Status & Control */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200">
                    <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2 mb-2">
                      <Shield className="w-4 h-4 text-indigo-600" />
                      <span>Two-Factor Authentication (2FA) State</span>
                    </h4>
                    <div className="flex items-center justify-between py-2 border-b border-slate-100">
                      <div>
                        <div className="text-xs font-semibold text-slate-800">
                          Status:{' '}
                          <span
                            className={`font-bold ${
                              data?.user.twoFactorEnabled ? 'text-emerald-600' : 'text-slate-500'
                            }`}
                          >
                            {data?.user.twoFactorEnabled ? 'Enabled & Enforced' : 'Disabled'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {data?.user.twoFactorEnabled
                            ? 'User is prompted for 6-digit TOTP authenticator codes on login.'
                            : 'Standard single-factor password login.'}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {data?.user.twoFactorEnabled ? (
                          <button
                            type="button"
                            onClick={() => handleToggle2FA(false)}
                            className="px-3 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-md text-xs font-bold hover:bg-rose-100"
                          >
                            Disable 2FA
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggle2FA(true)}
                            className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-xs font-bold hover:bg-emerald-100"
                          >
                            Force Enable 2FA
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between pt-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-800">Account Lockout & Rate Limit</div>
                        <p className="text-[11px] text-slate-400">
                          Clear lockouts caused by repeated failed password attempts.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleUnlockAccount}
                        className="px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-md text-xs font-bold hover:bg-slate-200 flex items-center gap-1.5"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Clear Lockout</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: TASKS */}
              {activeTab === 'tasks' && (
                <div className="space-y-4">
                  {/* Create task for user */}
                  <form onSubmit={handleCreateTask} className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-wrap gap-2.5 items-end">
                    <div className="flex-1 min-w-[200px]">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Task Title</label>
                      <input
                        type="text"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder="e.g. Complete Organic Chemistry practice problems"
                        required
                        className="w-full text-xs px-3 py-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="w-40">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject</label>
                      <input
                        type="text"
                        value={newTaskSubject}
                        onChange={(e) => setNewTaskSubject(e.target.value)}
                        placeholder="e.g. Chemistry"
                        required
                        className="w-full text-xs px-3 py-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="w-28">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Priority</label>
                      <select
                        value={newTaskPriority}
                        onChange={(e) => setNewTaskPriority(e.target.value as any)}
                        className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 flex items-center gap-1.5 h-[34px]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Task</span>
                    </button>
                  </form>

                  {/* Task List */}
                  <div className="space-y-2">
                    {data?.tasks.map((task) => (
                      <div
                        key={task.id}
                        className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3 hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={task.completed}
                            onChange={() => handleToggleTask(task.id, task.completed)}
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                          <div className="truncate">
                            <div className={`text-xs font-bold ${task.completed ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                              {task.title}
                            </div>
                            <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                              <span className="font-semibold text-indigo-600">{task.subject}</span>
                              <span>•</span>
                              <span>{task.estimatedMinutes} mins</span>
                              <span>•</span>
                              <span className={`capitalize font-bold ${task.priority === 'high' ? 'text-rose-600' : 'text-slate-500'}`}>
                                {task.priority} Priority
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {data?.tasks.length === 0 && (
                      <p className="text-center py-6 text-xs text-slate-400">No tasks created yet for this student.</p>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: SYLLABUS TOPICS */}
              {activeTab === 'topics' && (
                <div className="space-y-4">
                  {/* Create Topic */}
                  <form onSubmit={handleCreateTopic} className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-wrap gap-2.5 items-end">
                    <div className="flex-1 min-w-[180px]">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Topic Name</label>
                      <input
                        type="text"
                        value={newTopicName}
                        onChange={(e) => setNewTopicName(e.target.value)}
                        placeholder="e.g. Electromagnetism & Gauss's Law"
                        required
                        className="w-full text-xs px-3 py-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="w-36">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject</label>
                      <input
                        type="text"
                        value={newTopicSubject}
                        onChange={(e) => setNewTopicSubject(e.target.value)}
                        placeholder="e.g. Physics"
                        required
                        className="w-full text-xs px-3 py-1.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="w-32">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Status</label>
                      <select
                        value={newTopicStatus}
                        onChange={(e) => setNewTopicStatus(e.target.value as any)}
                        className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg"
                      >
                        <option value="not_started">Not Started</option>
                        <option value="in_progress">In Progress</option>
                        <option value="weak">Weak Area</option>
                        <option value="mastered">Mastered</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 flex items-center gap-1.5 h-[34px]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Topic</span>
                    </button>
                  </form>

                  {/* Topics List */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {data?.topics.map((topic) => (
                      <div key={topic.id} className="bg-white p-3 rounded-lg border border-slate-200 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{topic.name}</div>
                          <div className="text-[10px] text-slate-500 font-medium mt-0.5">{topic.subjectName}</div>
                          <div className="flex items-center gap-2 mt-2">
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded capitalize ${
                                topic.status === 'mastered'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : topic.status === 'weak'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {topic.status.replace('_', ' ')}
                            </span>
                            <span className="text-[10px] text-slate-400">Accuracy: {topic.testAccuracy || 0}%</span>
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteTopic(topic.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 5: STUDY NOTES */}
              {activeTab === 'notes' && (
                <div className="space-y-4">
                  {/* Create Note Form */}
                  <form onSubmit={handleCreateNote} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Note Title</label>
                        <input
                          type="text"
                          value={newNoteTitle}
                          onChange={(e) => setNewNoteTitle(e.target.value)}
                          placeholder="e.g. Core Formulas & Concepts"
                          required
                          className="w-full text-xs px-3 py-1.5 border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject</label>
                        <input
                          type="text"
                          value={newNoteSubject}
                          onChange={(e) => setNewNoteSubject(e.target.value)}
                          placeholder="e.g. Mathematics"
                          required
                          className="w-full text-xs px-3 py-1.5 border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Note Content (Markdown supported)</label>
                      <textarea
                        rows={3}
                        value={newNoteContent}
                        onChange={(e) => setNewNoteContent(e.target.value)}
                        placeholder="Write note content, formulas, or key concepts..."
                        required
                        className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Note to Student</span>
                      </button>
                    </div>
                  </form>

                  {/* Notes List */}
                  <div className="space-y-3">
                    {data?.notes.map((note) => (
                      <div key={note.id} className="bg-white p-3.5 rounded-xl border border-slate-200">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h5 className="text-xs font-bold text-slate-900">{note.title}</h5>
                            <span className="text-[10px] text-indigo-600 font-bold">{note.subject}</span>
                          </div>
                          <button
                            onClick={() => handleDeleteNote(note.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs text-slate-600 mt-2 font-mono whitespace-pre-wrap line-clamp-3 bg-slate-50 p-2 rounded">
                          {note.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 6: STUDY PLAN */}
              {activeTab === 'plan' && (
                <div className="space-y-4">
                  {data?.studyPlans.map((plan) => (
                    <div key={plan.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">{plan.title}</h4>
                          <p className="text-[11px] text-slate-500">{plan.summary}</p>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                          {plan.totalDays} Days Plan
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 font-medium">
                        Daily Study Allocation: <span className="font-bold">{plan.dailyStudyMinutes} mins/day</span>
                      </div>
                    </div>
                  ))}
                  {data?.studyPlans.length === 0 && (
                    <p className="text-center py-6 text-xs text-slate-400">No active study plan generated yet.</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-white flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors"
          >
            Close Window
          </button>
        </div>
      </div>
    </div>
  );
};

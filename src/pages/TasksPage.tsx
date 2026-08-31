import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  Plus,
  Sparkles,
  Calendar,
  Clock,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Tag,
  Filter,
} from 'lucide-react';
import { api } from '../services/api';
import { Task, PriorityLevel } from '../types';
import { Modal } from '../components/common/Modal';

export const TasksPage: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterSubject, setFilterSubject] = useState<string>('all');

  // Natural Language AI Input
  const [naturalInput, setNaturalInput] = useState('');
  const [isParsingNatural, setIsParsingNatural] = useState(false);

  // Manual Create Task Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('Physics');
  const [taskPriority, setTaskPriority] = useState<PriorityLevel>('medium');
  const [taskDuration, setTaskDuration] = useState(45);
  const [taskDueDate, setTaskDueDate] = useState(() => new Date().toISOString().split('T')[0]);

  const fetchTasks = async () => {
    try {
      setIsLoading(true);
      const res = await api.get<{ tasks: Task[] }>('/tasks');
      setTasks(res.tasks || []);
    } catch (e) {
      console.error('Failed to load tasks:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  const handleNaturalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!naturalInput.trim()) return;

    try {
      setIsParsingNatural(true);
      const res = await api.post<{ parsedTask: any }>('/tasks/ai-parse', { instruction: naturalInput });
      const parsed = res.parsedTask;

      // Auto-insert parsed task
      const created = await api.post<{ task: Task }>('/tasks', {
        title: parsed.title,
        description: parsed.description,
        subject: parsed.subject,
        topic: parsed.topic,
        priority: parsed.priority,
        estimatedMinutes: parsed.estimatedMinutes,
        dueDate: parsed.dueDate,
      });

      setTasks((prev) => [created.task, ...prev]);
      setNaturalInput('');
    } catch (e) {
      console.error('Failed to parse natural task:', e);
      alert('Failed to parse task with AI. Please try adding it manually.');
    } finally {
      setIsParsingNatural(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api.post<{ task: Task }>('/tasks', {
        title: taskTitle,
        subject: taskSubject,
        priority: taskPriority,
        estimatedMinutes: taskDuration,
        dueDate: taskDueDate,
      });
      setTasks((prev) => [created.task, ...prev]);
      setShowAddModal(false);
      setTaskTitle('');
    } catch (e) {
      console.error('Error creating task:', e);
    }
  };

  const handleToggleTask = async (task: Task) => {
    try {
      const updated = await api.put<{ task: Task }>(`/tasks/${task.id}`, {
        completed: !task.completed,
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated.task : t)));
    } catch (e) {
      console.error('Error toggling task:', e);
    }
  };

  const handleDeleteTask = async (id: string) => {
    try {
      await api.delete(`/tasks/${id}`);
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (e) {
      console.error('Error deleting task:', e);
    }
  };

  const uniqueSubjects = Array.from(new Set(tasks.map((t) => t.subject).filter(Boolean)));

  const filteredTasks = tasks.filter((t) => {
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
    if (filterSubject !== 'all' && t.subject !== filterSubject) return false;
    return true;
  });

  const pendingCount = tasks.filter((t) => !t.completed).length;

  return (
    <div className="p-4 sm:p-5 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-indigo-600" />
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-outfit tracking-tight">
              Smart Study Tasks
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {pendingCount} active tasks remaining across your syllabus.
          </p>
        </div>

        <button
          id="add-task-manual-btn"
          onClick={() => setShowAddModal(true)}
          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition shrink-0 self-start sm:self-center"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Task
        </button>
      </div>

      {/* AI Natural Language Input Bar */}
      <form
        onSubmit={handleNaturalSubmit}
        className="p-2 sm:p-2.5 rounded-xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center gap-2"
      >
        <div className="flex items-center gap-2 w-full flex-1 px-1.5">
          <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
          <input
            id="natural-task-input"
            type="text"
            value={naturalInput}
            onChange={(e) => setNaturalInput(e.target.value)}
            placeholder="Type naturally: 'Solve 15 organic reaction mechanisms by Friday 5pm'..."
            className="w-full text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
          />
        </div>
        <button
          id="natural-task-submit-btn"
          type="submit"
          disabled={isParsingNatural || !naturalInput.trim()}
          className="w-full sm:w-auto px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
        >
          {isParsingNatural ? (
            <span>Extracting with AI...</span>
          ) : (
            <>
              <Sparkles className="w-3 h-3" />
              <span>AI Auto-Schedule</span>
            </>
          )}
        </button>
      </form>

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
            <Filter className="w-3 h-3" /> Filters:
          </span>
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>

          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none"
          >
            <option value="all">All Subjects</option>
            {uniqueSubjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tasks List */}
      <div className="space-y-2.5">
        {filteredTasks.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
            <p className="text-xs font-semibold text-slate-500">No tasks found matching your filters.</p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const isOverdue =
              !task.completed && new Date(task.dueDate).getTime() < new Date().setHours(0, 0, 0, 0);

            return (
              <div
                key={task.id}
                className={`p-3 rounded-lg border transition-all bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  task.completed
                    ? 'border-emerald-200 bg-emerald-50/20 opacity-75'
                    : isOverdue
                    ? 'border-rose-200 bg-rose-50/10 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 shadow-xs'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleToggleTask(task)}
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition ${
                      task.completed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 hover:border-indigo-600 bg-white text-transparent'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                  </button>

                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                        {task.subject}
                      </span>
                      {task.priority === 'high' ? (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200">
                          High Priority
                        </span>
                      ) : (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 capitalize">
                          {task.priority}
                        </span>
                      )}
                    </div>
                    <h3
                      className={`text-xs font-bold text-slate-900 mt-0.5 ${
                        task.completed ? 'line-through text-slate-400' : ''
                      }`}
                    >
                      {task.title}
                    </h3>
                    {task.description && (
                      <p className="text-[11px] text-slate-500 mt-0.5">{task.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-center">
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Calendar className="w-3 h-3" />
                    <span className={isOverdue ? 'text-rose-600 font-bold' : ''}>
                      {task.dueDate} {isOverdue && '(Overdue)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400 font-mono">
                    <Clock className="w-3 h-3" />
                    <span>{task.estimatedMinutes}m</span>
                  </div>
                  <button
                    onClick={() => handleDeleteTask(task.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-md transition"
                    title="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Manual Add Task Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Study Task"
        description="Schedule a specific concept, practice problem set, or lab report."
      >
        <form onSubmit={handleCreateTask} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Task Title
            </label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="e.g., Complete 20 questions on Lenz's Law"
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Subject
              </label>
              <input
                type="text"
                required
                value={taskSubject}
                onChange={(e) => setTaskSubject(e.target.value)}
                placeholder="Physics"
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Priority
              </label>
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as PriorityLevel)}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High (Weak topic)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Estimated Duration (Minutes)
              </label>
              <input
                type="number"
                min={10}
                max={300}
                required
                value={taskDuration}
                onChange={(e) => setTaskDuration(Number(e.target.value))}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Due Date
              </label>
              <input
                type="date"
                required
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
            >
              Save Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

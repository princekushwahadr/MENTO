import React, { useState, useEffect, useMemo } from 'react';
import {
  Shield,
  Users,
  Key,
  Lock,
  Unlock,
  Clock,
  Calendar,
  Globe,
  Smartphone,
  Laptop,
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  RefreshCw,
  Download,
  Plus,
  Trash2,
  Edit3,
  Eye,
  LogOut,
  Layers,
  CheckSquare,
  BookOpen,
  FileText,
  Flame,
  UserCheck,
  Activity,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { AdminUserSummary, AdminLoginEvent, AdminActiveSession } from '../types';
import { UserEditModal } from '../components/admin/UserEditModal';
import { CreateUserModal } from '../components/admin/CreateUserModal';

export const AuthorConsolePage: React.FC = () => {
  const { user, isAuthor, impersonateUser } = useAuth();

  const [activeTab, setActiveTab] = useState<'logins' | 'users' | 'sessions'>('logins');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Data states
  const [overviewStats, setOverviewStats] = useState<{
    totalUsers: number;
    activeSessionsCount: number;
    totalSecurityEvents: number;
    totalLoginEvents: number;
    failedLoginAttempts: number;
    totalTasks: number;
    totalNotes: number;
    totalTopics: number;
  } | null>(null);

  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loginEvents, setLoginEvents] = useState<AdminLoginEvent[]>([]);
  const [sessions, setSessions] = useState<AdminActiveSession[]>([]);

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'failure'>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');
  const [userSelectionFilter, setUserSelectionFilter] = useState<string>('all');

  // Modals state
  const [selectedEditUserId, setSelectedEditUserId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setActionFeedback({ type, text });
    setTimeout(() => {
      setActionFeedback(null);
    }, 4000);
  };

  const fetchAllAdminData = async () => {
    try {
      setIsRefreshing(true);
      const [overviewRes, usersRes, loginsRes, sessionsRes] = await Promise.all([
        api.get<any>('/admin/overview'),
        api.get<{ users: AdminUserSummary[] }>('/admin/users'),
        api.get<{ events: AdminLoginEvent[] }>('/admin/login-history'),
        api.get<{ sessions: AdminActiveSession[] }>('/admin/sessions'),
      ]);

      setOverviewStats(overviewRes);
      setUsers(usersRes.users || []);
      setLoginEvents(loginsRes.events || []);
      setSessions(sessionsRes.sessions || []);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to fetch author console data', 'error');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAuthor) {
      fetchAllAdminData();
    }
  }, [isAuthor]);

  // Filtered login events
  const filteredEvents = useMemo(() => {
    return loginEvents.filter((event) => {
      // Search match
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (event.userEmail && event.userEmail.toLowerCase().includes(q)) ||
        (event.userName && event.userName.toLowerCase().includes(q)) ||
        (event.userId && event.userId.toLowerCase().includes(q)) ||
        (event.ipAddress && event.ipAddress.toLowerCase().includes(q)) ||
        (event.details && event.details.toLowerCase().includes(q)) ||
        (event.type && event.type.toLowerCase().includes(q));

      // Status match
      const matchesStatus = statusFilter === 'all' || event.status === statusFilter;

      // Event type match
      const matchesType = eventTypeFilter === 'all' || event.type === eventTypeFilter;

      // User filter
      const matchesUser = userSelectionFilter === 'all' || event.userId === userSelectionFilter;

      return matchesSearch && matchesStatus && matchesType && matchesUser;
    });
  }, [loginEvents, searchQuery, statusFilter, eventTypeFilter, userSelectionFilter]);

  // Filtered users
  const filteredUsers = useMemo(() => {
    if (!searchQuery) return users;
    const q = searchQuery.toLowerCase().trim();
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        (u.examName && u.examName.toLowerCase().includes(q)) ||
        (u.academicLevel && u.academicLevel.toLowerCase().includes(q))
    );
  }, [users, searchQuery]);

  // Revoke session handler
  const handleRevokeSession = async (sessionId: string) => {
    try {
      await api.delete(`/admin/sessions/${sessionId}`);
      showFeedback('Session revoked successfully.');
      fetchAllAdminData();
    } catch (err: any) {
      showFeedback(err.message || 'Failed to revoke session', 'error');
    }
  };

  // Delete user handler
  const handleDeleteUser = async (targetUser: AdminUserSummary) => {
    if (targetUser.isAuthor) {
      showFeedback('Cannot delete the root author account', 'error');
      return;
    }
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete the account for ${targetUser.name} (${targetUser.email}) and all their data?`
    );
    if (!confirmed) return;

    try {
      await api.delete(`/admin/users/${targetUser.id}`);
      showFeedback(`Account for ${targetUser.email} has been permanently deleted.`);
      fetchAllAdminData();
    } catch (err: any) {
      showFeedback(err.message || 'Failed to delete user', 'error');
    }
  };

  // Impersonate user handler
  const handleImpersonate = async (targetUserId: string, userName: string) => {
    try {
      await impersonateUser(targetUserId);
      showFeedback(`Switched to live session for ${userName}.`);
      window.location.hash = '#dashboard';
    } catch (err: any) {
      showFeedback(err.message || 'Failed to initiate impersonation', 'error');
    }
  };

  // Export login logs to CSV
  const handleExportCSV = () => {
    if (!filteredEvents.length) return;
    const headers = ['Event ID', 'User ID', 'User Name', 'User Email', 'Type', 'Status', 'IP Address', 'User Agent', 'Date & Time (ISO)', 'Details'];
    const rows = filteredEvents.map((e) => [
      `"${e.id}"`,
      `"${e.userId}"`,
      `"${e.userName || ''}"`,
      `"${e.userEmail || ''}"`,
      `"${e.type}"`,
      `"${e.status}"`,
      `"${e.ipAddress}"`,
      `"${(e.userAgent || '').replace(/"/g, '""')}"`,
      `"${e.timestamp}"`,
      `"${(e.details || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `mento_login_audit_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Format date helper
  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return {
        formatted: d.toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
        relative: getRelativeTime(d),
      };
    } catch {
      return { formatted: isoString, relative: '' };
    }
  };

  const getRelativeTime = (date: Date) => {
    const now = new Date();
    const diffSecs = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (diffSecs < 60) return 'just now';
    if (diffSecs < 3600) return `${Math.floor(diffSecs / 60)}m ago`;
    if (diffSecs < 86400) return `${Math.floor(diffSecs / 3600)}h ago`;
    return `${Math.floor(diffSecs / 86400)}d ago`;
  };

  if (!isAuthor) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 sm:px-6">
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-rose-900 font-outfit">Author Access Restricted</h2>
          <p className="text-sm text-rose-700 max-w-lg mx-auto">
            This administration cockpit and user login audit system is strictly restricted to the platform author (
            <span className="font-bold font-mono text-rose-900">tonnystark943@gmail.com</span>).
          </p>
          <p className="text-xs text-rose-600">
            Currently logged in as: <span className="font-semibold">{user?.email || 'Anonymous'}</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      {/* Author Header Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-lg border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white font-black text-xl shadow-md shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black tracking-tight font-outfit">
                Mento Author Control Console
              </h1>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Root Superuser Active
              </span>
            </div>
            <p className="text-xs text-slate-300 font-medium mt-0.5">
              Authorized Author Email:{' '}
              <span className="text-indigo-300 font-mono font-bold">tonnystark943@gmail.com</span> • Full visibility into all login IDs, timestamps, and deep modification permissions for all student accounts.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create User</span>
          </button>
          <button
            onClick={fetchAllAdminData}
            disabled={isRefreshing}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1.5 border border-slate-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-400' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Action Toast Feedback */}
      {actionFeedback && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {actionFeedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{actionFeedback.text}</span>
        </div>
      )}

      {/* System Telemetry & Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Users</div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-outfit">
            {overviewStats?.totalUsers || users.length}
          </div>
          <div className="text-[10px] text-slate-500 font-medium">Registered student accounts</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Sessions</div>
          <div className="text-xl font-bold text-indigo-600 mt-1 font-outfit">
            {overviewStats?.activeSessionsCount || sessions.length}
          </div>
          <div className="text-[10px] text-slate-500 font-medium">Current live tokens</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Login Events</div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-outfit">
            {overviewStats?.totalLoginEvents || loginEvents.filter((e) => e.type === 'login').length}
          </div>
          <div className="text-[10px] text-emerald-600 font-semibold">Total authenticated logins</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Failed Attempts</div>
          <div className="text-xl font-bold text-rose-600 mt-1 font-outfit">
            {overviewStats?.failedLoginAttempts || loginEvents.filter((e) => e.status === 'failure').length}
          </div>
          <div className="text-[10px] text-slate-500 font-medium">Rate-limited / blocked</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Managed Tasks</div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-outfit">
            {overviewStats?.totalTasks || 0}
          </div>
          <div className="text-[10px] text-slate-500 font-medium">Across all student plans</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Study Notes</div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-outfit">
            {overviewStats?.totalNotes || 0}
          </div>
          <div className="text-[10px] text-slate-500 font-medium">AI & student records</div>
        </div>
      </div>

      {/* Main Console Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Navigation Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 px-5 pt-3 gap-3 bg-slate-50/70">
          <div className="flex gap-2 overflow-x-auto">
            <button
              onClick={() => setActiveTab('logins')}
              className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
                activeTab === 'logins'
                  ? 'border-indigo-600 text-indigo-700 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Clock className="w-4 h-4 text-indigo-600" />
              <span>All People's Login IDs & Timestamps</span>
              <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.2 rounded-full font-bold">
                {loginEvents.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('users')}
              className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
                activeTab === 'users'
                  ? 'border-indigo-600 text-indigo-700 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4 text-indigo-600" />
              <span>User Accounts & App Data Modifier</span>
              <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded-full font-bold">
                {users.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('sessions')}
              className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
                activeTab === 'sessions'
                  ? 'border-indigo-600 text-indigo-700 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Activity className="w-4 h-4 text-indigo-600" />
              <span>Active Live Sessions</span>
              <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded-full font-bold">
                {sessions.length}
              </span>
            </button>
          </div>

          {/* Quick Search & Export */}
          <div className="flex items-center gap-2 pb-3 sm:pb-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search logs, email, ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-48 sm:w-60 text-xs pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>
            {activeTab === 'logins' && (
              <button
                onClick={handleExportCSV}
                title="Export Login Logs to CSV"
                className="p-2 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg text-slate-600 hover:text-slate-900 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* TAB 1: ALL PEOPLE'S LOGIN IDS & TIMESTAMPS */}
        {activeTab === 'logins' && (
          <div>
            {/* Filter Bar */}
            <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-bold text-slate-600">Filters:</span>
                </div>

                {/* Status Filter */}
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="text-xs px-2.5 py-1 border border-slate-300 rounded-md bg-white font-medium text-slate-700"
                >
                  <option value="all">All Statuses (Success & Failed)</option>
                  <option value="success">Success Only</option>
                  <option value="failure">Failed Attempts Only</option>
                </select>

                {/* Event Type Filter */}
                <select
                  value={eventTypeFilter}
                  onChange={(e) => setEventTypeFilter(e.target.value)}
                  className="text-xs px-2.5 py-1 border border-slate-300 rounded-md bg-white font-medium text-slate-700"
                >
                  <option value="all">All Event Types</option>
                  <option value="login">Login Events</option>
                  <option value="account_created">Account Created</option>
                  <option value="password_change">Password Changed</option>
                  <option value="2fa_enable">2FA Enabled</option>
                  <option value="2fa_disable">2FA Disabled</option>
                  <option value="admin_modification">Author Modifications</option>
                </select>

                {/* User Filter */}
                <select
                  value={userSelectionFilter}
                  onChange={(e) => setUserSelectionFilter(e.target.value)}
                  className="text-xs px-2.5 py-1 border border-slate-300 rounded-md bg-white font-medium text-slate-700 max-w-[200px]"
                >
                  <option value="all">All Users</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="text-slate-500 font-medium text-[11px]">
                Showing <span className="font-bold text-slate-900">{filteredEvents.length}</span> security audit logs
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/70 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                    <th className="py-3 px-4">User & Login ID</th>
                    <th className="py-3 px-4">Login Date & Time</th>
                    <th className="py-3 px-4">Status & Action</th>
                    <th className="py-3 px-4">IP Address & Device</th>
                    <th className="py-3 px-4">Security Details</th>
                    <th className="py-3 px-4 text-right">User Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEvents.map((evt) => {
                    const { formatted, relative } = formatDate(evt.timestamp);
                    const isSuccess = evt.status === 'success';

                    return (
                      <tr key={evt.id} className="hover:bg-slate-50/80 transition-colors">
                        {/* User & ID */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center">
                              {evt.userName ? evt.userName.charAt(0).toUpperCase() : 'U'}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900">{evt.userName || 'Unknown'}</div>
                              <div className="text-[11px] text-slate-500 font-medium">{evt.userEmail}</div>
                              <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                UserID: {evt.userId.substring(0, 10)}...
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Date & Time */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-bold text-slate-800 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                            <span>{formatted}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-medium mt-0.5 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{relative}</span>
                          </div>
                        </td>

                        {/* Status & Event Type */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase flex items-center gap-1 ${
                                isSuccess
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {isSuccess ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <AlertTriangle className="w-3 h-3" />
                              )}
                              <span>{evt.status}</span>
                            </span>
                            <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded capitalize">
                              {evt.type.replace('_', ' ')}
                            </span>
                          </div>
                        </td>

                        {/* IP Address & User Agent */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 font-mono text-xs text-slate-800 font-bold">
                            <Globe className="w-3.5 h-3.5 text-slate-400" />
                            <span>{evt.ipAddress || '127.0.0.1'}</span>
                          </div>
                          <div
                            className="text-[10px] text-slate-500 truncate max-w-xs mt-0.5"
                            title={evt.userAgent}
                          >
                            {evt.userAgent || 'Standard Browser'}
                          </div>
                        </td>

                        {/* Details */}
                        <td className="py-3 px-4">
                          <div className="text-xs text-slate-700 font-medium">
                            {evt.details || 'Standard authentication session'}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            LogID: {evt.id.substring(0, 8)}
                          </div>
                        </td>

                        {/* User Action */}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => setSelectedEditUserId(evt.userId)}
                            className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded text-xs transition-colors"
                          >
                            Inspect User
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredEvents.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                        No login events found matching your filter criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: USER ACCOUNTS & DATA MODIFIER ("Make changes for different people") */}
        {activeTab === 'users' && (
          <div className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-indigo-50/70 p-4 rounded-xl border border-indigo-100">
              <div>
                <h3 className="text-xs font-bold text-indigo-950">
                  Student Data Modification & Management Engine
                </h3>
                <p className="text-[11px] text-indigo-800 mt-0.5">
                  As author, you can change student profiles, syllabus topics, smart tasks, study notes, generate study plans, toggle 2FA, or reset credentials.
                </p>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Student</span>
              </button>
            </div>

            {/* Users Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredUsers.map((u) => {
                return (
                  <div
                    key={u.id}
                    className={`bg-white rounded-xl border p-4 shadow-xs transition-all flex flex-col justify-between ${
                      u.isAuthor
                        ? 'border-indigo-300 bg-indigo-50/20 ring-1 ring-indigo-200'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      {/* Top user bar */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
                            {u.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-bold text-slate-900 text-sm">{u.name}</h4>
                              {u.isAuthor && (
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-indigo-600 text-white">
                                  Author
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 font-medium">{u.email}</p>
                            <span className="text-[10px] font-mono text-slate-400">ID: {u.id}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              u.twoFactorEnabled
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {u.twoFactorEnabled ? '2FA Active' : '2FA Off'}
                          </span>
                        </div>
                      </div>

                      {/* Academic Meta */}
                      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg mb-3">
                        <div>
                          <span className="text-[10px] text-slate-400 block font-bold">EXAM TARGET</span>
                          <span className="font-bold text-slate-800 truncate block">
                            {u.examName || 'Standard Track'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block font-bold">STREAM / LEVEL</span>
                          <span className="font-bold text-slate-800 capitalize truncate block">
                            {u.academicLevel || 'undergraduate'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block font-bold">STUDY STREAK</span>
                          <span className="font-bold text-amber-600 flex items-center gap-1">
                            <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                            <span>{u.studyStreak || 0} Days</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block font-bold">DAILY TARGET</span>
                          <span className="font-bold text-slate-800">
                            {u.targetDailyMinutes || 120} mins/day
                          </span>
                        </div>
                      </div>

                      {/* User Data counts */}
                      <div className="flex flex-wrap gap-2 text-[11px] font-medium text-slate-600 mb-3">
                        <span className="bg-slate-100 px-2 py-0.5 rounded flex items-center gap-1">
                          <CheckSquare className="w-3 h-3 text-indigo-600" />
                          <span>{u.stats?.tasksCount || 0} Tasks</span>
                        </span>
                        <span className="bg-slate-100 px-2 py-0.5 rounded flex items-center gap-1">
                          <Layers className="w-3 h-3 text-indigo-600" />
                          <span>{u.stats?.topicsCount || 0} Topics</span>
                        </span>
                        <span className="bg-slate-100 px-2 py-0.5 rounded flex items-center gap-1">
                          <BookOpen className="w-3 h-3 text-indigo-600" />
                          <span>{u.stats?.notesCount || 0} Notes</span>
                        </span>
                      </div>

                      {/* Last Login Info */}
                      {u.lastLogin && (
                        <div className="text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded flex items-center justify-between mb-4">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>Last Login:</span>
                            <span className="font-semibold text-slate-700">
                              {formatDate(u.lastLogin.timestamp).relative}
                            </span>
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">{u.lastLogin.ipAddress}</span>
                        </div>
                      )}
                    </div>

                    {/* Action Toolbar */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 gap-2">
                      <button
                        onClick={() => setSelectedEditUserId(u.id)}
                        className="flex-1 py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Inspect & Modify Data</span>
                      </button>

                      <button
                        onClick={() => handleImpersonate(u.id, u.name)}
                        title="Live impersonation (view app as this student)"
                        className="py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-600" />
                        <span className="hidden sm:inline">Live View</span>
                      </button>

                      {!u.isAuthor && (
                        <button
                          onClick={() => handleDeleteUser(u)}
                          title="Permanently Delete User"
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: LIVE ACTIVE SESSIONS */}
        {activeTab === 'sessions' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100/70 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Session Token ID</th>
                  <th className="py-3 px-4">Device & User Agent</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4">Last Active</th>
                  <th className="py-3 px-4 text-right">Session Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((sess) => (
                  <tr key={sess.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{sess.userName}</div>
                      <div className="text-[11px] text-slate-500">{sess.userEmail}</div>
                      <div className="text-[10px] font-mono text-slate-400">UserID: {sess.userId}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {sess.id.substring(0, 16)}...
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{sess.deviceName}</div>
                      <div className="text-[10px] text-slate-400 truncate max-w-xs">{sess.userAgent}</div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-700">
                      {sess.ipAddress}
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-medium whitespace-nowrap">
                      {formatDate(sess.lastActive).formatted}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleRevokeSession(sess.id)}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded font-bold text-xs"
                      >
                        Revoke Token
                      </button>
                    </td>
                  </tr>
                ))}
                {sessions.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                      No active sessions found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Deep User Data Edit Modal */}
      {selectedEditUserId && (
        <UserEditModal
          userId={selectedEditUserId}
          isOpen={Boolean(selectedEditUserId)}
          onClose={() => setSelectedEditUserId(null)}
          onUserUpdated={fetchAllAdminData}
        />
      )}

      {/* Create User Modal */}
      <CreateUserModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onUserCreated={fetchAllAdminData}
      />
    </div>
  );
};

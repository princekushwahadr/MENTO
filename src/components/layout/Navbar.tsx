import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  CheckCircle,
  Clock,
  Sparkles,
  Shield,
  LogOut,
  User,
  Menu,
  X,
  ChevronDown,
  Calendar,
  Flame,
  KeyRound,
  Eye,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { NotificationItem } from '../../types';

interface NavbarProps {
  onToggleSidebar?: () => void;
  onMenuToggle?: () => void;
  isSidebarOpen?: boolean;
  onNavigate: (page: string, params?: any) => void;
  currentPage?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleSidebar,
  onMenuToggle,
  isSidebarOpen = false,
  onNavigate,
  currentPage = 'dashboard',
}) => {
  const handleToggle = onMenuToggle || onToggleSidebar || (() => {});
  const { user, isAuthor, isImpersonating, exitImpersonation, logout } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await api.get<{ notifications: NotificationItem[] }>('/notifications');
        setNotifications(res.notifications || []);
      } catch (e) {
        console.warn('Failed to load notifications:', e);
      }
    };
    if (user) {
      fetchNotifications();
    }
  }, [user]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAsRead = async (id: string, actionUrl?: string) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
      if (actionUrl) {
        const pageKey = actionUrl.replace('/', '');
        if (pageKey) onNavigate(pageKey);
        setShowNotifications(false);
      }
    } catch (e) {
      console.warn('Error marking notification as read:', e);
    }
  };

  // Calculate days remaining to exam
  let daysToExam = 14;
  if (user?.examDate) {
    const examTime = new Date(user.examDate).getTime();
    const now = new Date().getTime();
    daysToExam = Math.max(0, Math.ceil((examTime - now) / (1000 * 60 * 60 * 24)));
  }

  const handleReturnToAuthor = async () => {
    await exitImpersonation();
    onNavigate('author');
  };

  return (
    <header className="h-14 sm:h-15 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 lg:px-6 flex items-center justify-between">
      {/* Left: Brand & Mobile Sidebar Toggle */}
      <div className="flex items-center gap-3">
        <button
          id="mobile-sidebar-toggle"
          onClick={handleToggle}
          className="p-1.5 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 lg:hidden"
          aria-label="Toggle navigation menu"
        >
          {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        <div
          onClick={() => onNavigate('dashboard')}
          className="flex items-center gap-2 cursor-pointer select-none lg:hidden"
        >
          <div className="w-7 h-7 bg-indigo-600 rounded-md flex items-center justify-center text-white font-bold text-xs">
            M
          </div>
          <span className="font-bold text-base text-slate-900 tracking-tight font-outfit">
            Mento
          </span>
        </div>

        {/* Date & High Density Greeting */}
        <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-slate-500">
          <span>
            {new Date().toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
          </span>
          <span className="text-slate-300">•</span>
          <span className="text-slate-700 font-bold">
            {isAuthor ? 'Author Console Active' : user?.examName ? `${user.examName} Prep` : 'Study Cockpit'}
          </span>
        </div>
      </div>

      {/* Center: Live Impersonation Banner or Exam Countdown Pill */}
      {isImpersonating ? (
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold animate-pulse">
          <Eye className="w-3.5 h-3.5 text-amber-700" />
          <span>Viewing as student: {user?.name}</span>
          <button
            onClick={handleReturnToAuthor}
            className="ml-1 text-[11px] bg-amber-900 text-white px-2 py-0.5 rounded-full hover:bg-amber-800 flex items-center gap-1 transition"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Return to Author</span>
          </button>
        </div>
      ) : isAuthor ? (
        <button
          onClick={() => onNavigate('author')}
          className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold transition ${
            currentPage === 'author'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Author Mode (tonnystark943@gmail.com)</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        </button>
      ) : user?.examName ? (
        <div
          onClick={() => onNavigate('planner')}
          className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer transition"
        >
          <Calendar className="w-3.5 h-3.5 text-indigo-600" />
          <span>
            {user.examName}: <strong className="text-indigo-600">{daysToExam}d remaining</strong>
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        </div>
      ) : null}

      {/* Right Actions */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Author Quick Navigation Button (if on desktop) */}
        {isAuthor && currentPage !== 'author' && (
          <button
            onClick={() => onNavigate('author')}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Author Hub</span>
          </button>
        )}

        {/* Streak Counter Pill */}
        <div
          title="Daily Study Streak"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold"
        >
          <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
          <span>{user?.studyStreak || 1}d streak</span>
        </div>

        {/* Notifications Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            id="notifications-dropdown-toggle"
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-1.5 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 relative transition"
            aria-label="View notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 bg-rose-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between px-3 pb-2 border-b border-slate-100">
                <span className="font-bold text-xs text-slate-900">Notifications</span>
                <span className="text-[10px] text-slate-400 font-medium">{unreadCount} unread</span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <p className="text-xs text-center text-slate-400 py-6">No notifications yet</p>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => markAsRead(notif.id, notif.actionUrl)}
                      className={`p-3 hover:bg-slate-50 cursor-pointer transition flex items-start gap-2.5 ${
                        !notif.read ? 'bg-indigo-50/40' : ''
                      }`}
                    >
                      <div className="p-1.5 rounded-lg bg-white border border-slate-200 text-indigo-600 shrink-0">
                        {notif.type === 'streak' ? (
                          <Flame className="w-3.5 h-3.5 text-amber-500" />
                        ) : notif.type === 'revision' ? (
                          <Clock className="w-3.5 h-3.5 text-indigo-600" />
                        ) : (
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-slate-900 truncate">{notif.title}</p>
                          {!notif.read && (
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{notif.message}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative" ref={userMenuRef}>
          <button
            id="user-profile-menu-toggle"
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-100 transition"
            aria-label="User profile menu"
          >
            <div className="w-7 h-7 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center">
              {user?.name ? user.name.slice(0, 2).toUpperCase() : 'SP'}
            </div>
            <span className="hidden sm:block text-xs font-semibold text-slate-800 max-w-[100px] truncate">
              {user?.name || 'Student'}
            </span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 animate-in fade-in zoom-in-95">
              <div className="px-3 py-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-bold text-slate-900 truncate">{user?.name}</p>
                  {isAuthor && (
                    <span className="text-[9px] font-black px-1.5 py-0.2 bg-indigo-600 text-white rounded uppercase">
                      Author
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span
                    className={`inline-flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.2 rounded ${
                      user?.twoFactorEnabled
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    <Shield className="w-2.5 h-2.5" />
                    {user?.twoFactorEnabled ? '2FA Active' : '2FA Recommended'}
                  </span>
                </div>
              </div>

              <div className="py-1 text-xs">
                {isAuthor && (
                  <button
                    onClick={() => {
                      onNavigate('author');
                      setShowUserMenu(false);
                    }}
                    className="w-full px-3 py-1.5 text-left font-bold text-indigo-700 hover:bg-indigo-50 flex items-center gap-2 transition"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                    Author Console
                  </button>
                )}
                <button
                  id="nav-profile-btn"
                  onClick={() => {
                    onNavigate('profile');
                    setShowUserMenu(false);
                  }}
                  className="w-full px-3 py-1.5 text-left font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition"
                >
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  Academic Profile
                </button>
                <button
                  id="nav-security-btn"
                  onClick={() => {
                    onNavigate('security');
                    setShowUserMenu(false);
                  }}
                  className="w-full px-3 py-1.5 text-left font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition"
                >
                  <Shield className="w-3.5 h-3.5 text-slate-400" />
                  Security & 2FA
                </button>
              </div>

              <div className="pt-1 border-t border-slate-100">
                <button
                  id="nav-logout-btn"
                  onClick={() => {
                    setShowUserMenu(false);
                    logout();
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

import React from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Flame,
  CheckSquare,
  BookOpen,
  Layers,
  FileQuestion,
  LineChart,
  Bot,
  ShieldCheck,
  UserCheck,
  X,
  Sparkles,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  currentPage: string;
  onNavigate: (page: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onNavigate,
  isOpen,
  onClose,
}) => {
  const { user, isAuthor } = useAuth();

  const navigationItems = [
    ...(isAuthor
      ? [
          {
            group: 'AUTHOR PRIVILEGES',
            items: [
              { id: 'author', label: 'Author Console', icon: KeyRound, badge: 'Root' },
            ],
          },
        ]
      : []),
    {
      group: 'STUDY CORE',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'planner', label: 'AI Planner', icon: CalendarDays, badge: 'AI' },
        { id: 'focus', label: 'Focus Room', icon: Flame, badge: 'Active' },
        { id: 'tasks', label: 'Smart Tasks', icon: CheckSquare },
      ],
    },
    {
      group: 'LEARNING LAB',
      items: [
        { id: 'notes', label: 'Notes & PDF', icon: BookOpen, badge: 'Smart' },
        { id: 'flashcards', label: 'Flashcards', icon: Layers },
        { id: 'tests', label: 'Practice Tests', icon: FileQuestion },
        { id: 'analytics', label: 'Analytics', icon: LineChart },
        { id: 'assistant', label: 'AI Study Tutor', icon: Bot, badge: '24/7' },
      ],
    },
    {
      group: 'SETTINGS & SECURITY',
      items: [
        { id: 'security', label: 'Security & 2FA', icon: ShieldCheck },
        { id: 'profile', label: 'Academic Profile', icon: UserCheck },
      ],
    },
  ];

  const handleSelect = (pageId: string) => {
    onNavigate(pageId);
    if (window.innerWidth < 1024) {
      onClose();
    }
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden animate-in fade-in"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 cursor-pointer select-none"
          >
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-xs shadow-xs">
              M
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900 font-outfit">
                Mento
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-50 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-4 text-xs font-medium">
          {navigationItems.map((sec, sIdx) => (
            <div key={sIdx}>
              <div className="px-3 pb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                {sec.group}
              </div>
              <div className="space-y-0.5">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPage === item.id;
                  return (
                    <button
                      key={item.id}
                      id={`nav-link-${item.id}`}
                      onClick={() => handleSelect(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 font-bold border-l-2 border-indigo-600'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className={`w-4 h-4 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`}
                        />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                            isActive
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer: User Status & AI Engine */}
        <div className="p-3 border-t border-slate-100 space-y-2">
          <div
            onClick={() => handleSelect('profile')}
            className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition"
          >
            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
              {user?.name ? user.name.slice(0, 2).toUpperCase() : 'SP'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {user?.name || 'Alex Rivera'}
              </div>
              <div className="text-[10px] text-slate-400 uppercase tracking-wider truncate">
                {user?.academicLevel?.replace('_', ' ') || 'Scholar'}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

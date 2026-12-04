import React, { useEffect } from 'react';
import { CareerAreaId } from '../types';
import { 
  Compass, 
  Map, 
  BookOpen, 
  Wrench, 
  Briefcase, 
  UserCheck, 
  Building2, 
  Sparkles,
  X
} from 'lucide-react';

interface SidebarProps {
  activeTab: CareerAreaId;
  onSelectTab: (tab: CareerAreaId) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: CareerAreaId; label: string; icon: React.ReactNode }[] = [
  { id: 'discover', label: 'Discover', icon: <Compass className="w-4 h-4" aria-hidden="true" /> },
  { id: 'roadmap', label: 'Roadmap', icon: <Map className="w-4 h-4" aria-hidden="true" /> },
  { id: 'learn', label: 'Learn', icon: <BookOpen className="w-4 h-4" aria-hidden="true" /> },
  { id: 'build', label: 'Build', icon: <Wrench className="w-4 h-4" aria-hidden="true" /> },
  { id: 'opportunities', label: 'Opportunities', icon: <Briefcase className="w-4 h-4" aria-hidden="true" /> },
  { id: 'identity', label: 'Professional Identity', icon: <UserCheck className="w-4 h-4" aria-hidden="true" /> },
  { id: 'internships', label: 'Internships & Jobs', icon: <Building2 className="w-4 h-4" aria-hidden="true" /> },
  { id: 'ai-agent', label: 'AI Career Agent', icon: <Sparkles className="w-4 h-4 text-indigo-400" aria-hidden="true" /> },
];

export function Sidebar({ activeTab, onSelectTab, isOpenMobile, onCloseMobile }: SidebarProps) {
  useEffect(() => {
    if (!isOpenMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpenMobile, onCloseMobile]);

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          aria-hidden="true"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        id="nexora-sidebar"
        aria-label="CareerOS Sidebar"
        className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800
        flex flex-col transition-transform duration-300 ease-in-out
        ${isOpenMobile ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none lg:translate-x-0 lg:pointer-events-auto'}
      `}
      >
        {/* Brand header inside sidebar for mobile / top */}
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-md">
              <Compass className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                NEXORA
              </span>
              <span className="block text-[10px] uppercase tracking-wider text-indigo-700 dark:text-indigo-400 font-semibold">
                CareerOS
              </span>
            </div>
          </div>
          {isOpenMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close Sidebar"
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg lg:hidden"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="CareerOS Modules"
          className={`flex-1 p-4 space-y-1.5 overflow-y-auto ${
            isOpenMobile ? 'visible pointer-events-auto' : 'invisible pointer-events-none lg:visible lg:pointer-events-auto'
          }`}
        >
          <div className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Navigation
          </div>
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`
                  w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors text-left
                  ${isActive 
                    ? 'bg-indigo-600 text-white shadow-sm font-semibold' 
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  }
                `}
              >
                <span className={isActive ? 'text-white' : 'text-slate-600 dark:text-slate-400'}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer info */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
          <div className="flex items-center justify-between">
            <span>System Status</span>
            <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              Online
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}

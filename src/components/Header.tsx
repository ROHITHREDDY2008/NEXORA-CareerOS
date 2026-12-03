import React from 'react';
import { CareerAreaId, StudentProfile } from '../types';
import { Moon, Sun, User, Sparkles, Menu } from 'lucide-react';

interface HeaderProps {
  activeTab: CareerAreaId;
  onSelectTab: (tab: CareerAreaId) => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
  onToggleMobileSidebar: () => void;
  profile: StudentProfile;
}

export function Header({
  activeTab,
  onSelectTab,
  isDarkMode,
  onToggleTheme,
  onOpenProfile,
  onToggleMobileSidebar,
  profile,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 px-6 py-4 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      {/* Left: Mobile Menu Toggle & Title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobileSidebar}
          aria-label="Open Sidebar"
          className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg lg:hidden transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide">
            {activeTab === 'discover' ? 'Dashboard Overview' : activeTab.replace('-', ' ')}
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
            NEXORA Career Operating System Workspace
          </p>
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-3">
        {/* Theme Toggle */}
        <button
          onClick={onToggleTheme}
          aria-label="Toggle Theme"
          className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors"
        >
          {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Profile Button */}
        <button
          onClick={onOpenProfile}
          className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          <User className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span className="hidden sm:inline truncate max-w-[120px]">{profile.name}</span>
        </button>

        {/* Primary CTA */}
        <button
          onClick={() => onSelectTab('ai-agent')}
          className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">AI Career Agent</span>
          <span className="sm:hidden">AI</span>
        </button>
      </div>
    </header>
  );
}

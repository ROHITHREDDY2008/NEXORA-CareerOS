import React, { useState, useEffect } from 'react';
import { CareerAreaId, StudentProfile } from './types';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { DiscoverView } from './components/DiscoverView';
import { RoadmapView } from './components/RoadmapView';
import { LearnView } from './components/LearnView';
import { BuildView } from './components/BuildView';
import { OpportunitiesView } from './components/OpportunitiesView';
import { IdentityView } from './components/IdentityView';
import { InternshipsView } from './components/InternshipsView';
import { AiCareerAgentView } from './components/AiCareerAgentView';
import { CareerAreaPlaceholderView } from './components/CareerAreaPlaceholderView';
import { StudentProfileModal } from './components/StudentProfileModal';

export default function App() {
  const [activeTab, setActiveTab] = useState<CareerAreaId>('discover');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Initialize profile with localStorage persistence
  const [profile, setProfile] = useState<StudentProfile>(() => {
    const saved = localStorage.getItem('nexora_student_profile');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved student profile', e);
      }
    }
    return {
      name: 'Alex Chen',
      email: 'alex.chen@stanford.edu',
      university: 'Stanford University',
      degree: 'B.S.',
      branch: 'Computer Science',
      currentYear: 'Year 3',
      semester: 'Semester 6',
      graduationYear: '2026',
      targetRole: 'Full-Stack Software Engineer',
      experienceLevel: 'Undergraduate / Student',
      skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Python', 'Tailwind CSS'],
      interests: ['Artificial Intelligence', 'Cloud Infrastructure', 'Distributed Systems'],
      bio: 'Passionate computer science undergraduate focused on building robust full-stack applications and scalable cloud systems.',
    };
  });

  // Save profile to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('nexora_student_profile', JSON.stringify(profile));
  }, [profile]);

  // Sync dark mode class on html root element
  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleTheme = () => {
    setIsDarkMode((prev) => !prev);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex font-sans selection:bg-indigo-500 selection:text-white transition-colors duration-200">
      {/* Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main App Layout */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          isDarkMode={isDarkMode}
          onToggleTheme={toggleTheme}
          onOpenProfile={() => setIsProfileOpen(true)}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
          profile={profile}
        />

        <main className="flex-1 overflow-y-auto">
          {activeTab === 'discover' && (
            <DiscoverView onSelectTab={setActiveTab} profile={profile} onOpenProfile={() => setIsProfileOpen(true)} />
          )}
          {activeTab === 'roadmap' && (
            <RoadmapView onSelectTab={setActiveTab} profile={profile} />
          )}
          {activeTab === 'learn' && (
            <LearnView onSelectTab={setActiveTab} profile={profile} />
          )}
          {activeTab === 'build' && (
            <BuildView onSelectTab={setActiveTab} profile={profile} />
          )}
          {activeTab === 'opportunities' && (
            <OpportunitiesView onSelectTab={setActiveTab} profile={profile} />
          )}
          {activeTab === 'identity' && (
            <IdentityView onSelectTab={setActiveTab} profile={profile} />
          )}
          {activeTab === 'internships' && (
            <InternshipsView onSelectTab={setActiveTab} profile={profile} />
          )}
          {activeTab === 'ai-agent' && (
            <AiCareerAgentView profile={profile} />
          )}
          {activeTab !== 'discover' && activeTab !== 'roadmap' && activeTab !== 'learn' && activeTab !== 'build' && activeTab !== 'opportunities' && activeTab !== 'identity' && activeTab !== 'internships' && activeTab !== 'ai-agent' && (
            <CareerAreaPlaceholderView areaId={activeTab} profile={profile} onSelectTab={setActiveTab} />
          )}
        </main>

        <footer className="border-t border-slate-200 dark:border-slate-800 py-6 px-6 text-center text-xs text-slate-500 dark:text-slate-400">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">NEXORA — AI-Powered Career Operating System</span>
              <p className="mt-1">Empowering the next generation of engineers with autonomous career intelligence.</p>
            </div>
            <div className="flex items-center gap-6">
              <button onClick={() => setActiveTab('discover')} className="hover:text-indigo-600 transition-colors">Discover</button>
              <button onClick={() => setActiveTab('roadmap')} className="hover:text-indigo-600 transition-colors">Roadmap</button>
              <button onClick={() => setActiveTab('learn')} className="hover:text-indigo-600 transition-colors">Learn</button>
              <button onClick={() => setActiveTab('build')} className="hover:text-indigo-600 transition-colors">Build</button>
              <button onClick={() => setActiveTab('opportunities')} className="hover:text-indigo-600 transition-colors">Opportunities</button>
              <button onClick={() => setActiveTab('identity')} className="hover:text-indigo-600 transition-colors">Identity</button>
              <button onClick={() => setActiveTab('internships')} className="hover:text-indigo-600 transition-colors">Internships</button>
              <button onClick={() => setIsProfileOpen(true)} className="hover:text-indigo-600 transition-colors">Student Profile</button>
            </div>
          </div>
        </footer>
      </div>

      {/* Student Profile Modal */}
      <StudentProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        profile={profile}
        onSave={setProfile}
      />
    </div>
  );
}

import React from 'react';
import { CareerAreaId, StudentProfile } from '../types';
import { 
  Compass, 
  Map, 
  BookOpen, 
  Wrench, 
  Briefcase, 
  UserCheck, 
  Building2, 
  Sparkles, 
  ArrowRight, 
  CheckCircle2, 
  Award, 
  TrendingUp, 
  Target 
} from 'lucide-react';

interface DashboardOverviewProps {
  onSelectTab: (tab: CareerAreaId) => void;
  profile: StudentProfile;
}

const CAREER_AREAS_CONFIG: { id: CareerAreaId; title: string; subtitle: string; description: string; icon: React.ReactNode; badge: string; metrics: string }[] = [
  {
    id: 'discover',
    title: '01. Discover',
    subtitle: 'Career Exploration & Skills Analysis',
    description: 'Explore high-growth tech domains, analyze market demand, and discover roles aligned with your unique skill matrix.',
    icon: <Compass className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    badge: 'Active Engine',
    metrics: '94% Role Match'
  },
  {
    id: 'roadmap',
    title: '02. Roadmap',
    subtitle: 'Milestone Timeline & Planning',
    description: 'Dynamic career trajectory planning tailored to your target graduation year and desired engineering leadership track.',
    icon: <Map className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    badge: 'Personalized',
    metrics: '4 Phases Active'
  },
  {
    id: 'learn',
    title: '03. Learn',
    subtitle: 'Curated Skill Paths & Modules',
    description: 'Master industry-standard frameworks, system design, and advanced algorithms with curated bite-sized knowledge tracks.',
    icon: <BookOpen className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    badge: 'Curated',
    metrics: '12 Skills Tracked'
  },
  {
    id: 'build',
    title: '04. Build',
    subtitle: 'Portfolio Projects & Proof of Work',
    description: 'Architect production-grade full-stack applications, open-source contributions, and verifiable proof-of-work repositories.',
    icon: <Wrench className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    badge: 'Showcase',
    metrics: '3 Projects Live'
  },
  {
    id: 'opportunities',
    title: '05. Opportunities',
    subtitle: 'Grants, Hackathons & Mentorship',
    description: 'Discover elite global hackathons, research grants, accelerator programs, and 1-on-1 industry mentorship connections.',
    icon: <Briefcase className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    badge: 'Exclusive',
    metrics: '28 Open Matches'
  },
  {
    id: 'identity',
    title: '06. Professional Identity',
    subtitle: 'Branding, Resume & Portfolio',
    description: 'Optimize your LinkedIn presence, craft high-impact ATS-friendly resumes, and establish your developer brand.',
    icon: <UserCheck className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    badge: 'ATS Optimized',
    metrics: '92% Resume Score'
  },
  {
    id: 'internships',
    title: '07. Internships & Jobs',
    subtitle: 'Vetted Job Board & Pipeline Tracker',
    description: 'Browse curated engineering internships and full-time roles with automated application tracking and follow-up reminders.',
    icon: <Building2 className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    badge: 'Live Board',
    metrics: '145 Active Roles'
  },
  {
    id: 'ai-agent',
    title: '08. AI Career Agent',
    subtitle: 'Real-Time Gemini Career Copilot',
    description: 'Consult your 24/7 AI career strategist for mock interviews, salary negotiation advice, and resume critique.',
    icon: <Sparkles className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    badge: 'Powered by Gemini',
    metrics: 'Online 24/7'
  }
];

export function DashboardOverview({ onSelectTab, profile }: DashboardOverviewProps) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      {/* Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-8 sm:p-12 text-white shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 border border-indigo-500/30 rounded-full text-indigo-300 text-xs font-semibold tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI-Powered Career Operating System v2.4</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Welcome back, <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-sky-300">{profile.name}</span>
          </h1>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            Targeting <span className="font-semibold text-white">{profile.targetRole}</span> at <span className="font-semibold text-white">{profile.university}</span> ({profile.graduationYear}). Your career operating pipeline is primed for success.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => onSelectTab('ai-agent')}
              className="flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-semibold text-slate-950 bg-white hover:bg-slate-100 rounded-xl shadow-lg transition-all"
            >
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Launch AI Career Agent
            </button>
            <button
              onClick={() => onSelectTab('roadmap')}
              className="flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-semibold text-white bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 rounded-xl transition-all"
            >
              <Map className="w-4 h-4" />
              View Career Roadmap
            </button>
          </div>
        </div>
      </div>

      {/* Quick Stats Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <Target className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">94%</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Readiness Score</div>
          </div>
        </div>
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">8/12</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Milestones Done</div>
          </div>
        </div>
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 rounded-xl">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">3 Live</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Portfolio Projects</div>
          </div>
        </div>
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-xl">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">28 Matches</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Open Opportunities</div>
          </div>
        </div>
      </div>

      {/* Eight CareerOS Areas Grid */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">CareerOS Core Pillars</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Eight specialized modules designed to accelerate your professional journey</p>
          </div>
          <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Click any module to launch workspace</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {CAREER_AREAS_CONFIG.map((area) => (
            <div
              key={area.id}
              onClick={() => onSelectTab(area.id)}
              className="group relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 dark:hover:border-indigo-500/50 rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between cursor-pointer"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/50 transition-colors">
                    {area.icon}
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {area.metrics}
                  </span>
                </div>

                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {area.title}
                  </h3>
                  <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    {area.subtitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1 line-clamp-3">
                    {area.description}
                  </p>
                </div>
              </div>

              <div className="pt-6 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/80 mt-6">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  {area.badge}
                </span>
                <span className="flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-1 transition-transform">
                  <span>Explore</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

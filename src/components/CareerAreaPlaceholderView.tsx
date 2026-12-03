import React from 'react';
import { CareerAreaId, StudentProfile } from '../types';
import { Compass, Map, BookOpen, Wrench, Briefcase, UserCheck, Building2, CheckCircle2, ArrowRight } from 'lucide-react';

interface CareerAreaPlaceholderViewProps {
  areaId: CareerAreaId;
  profile: StudentProfile;
  onSelectTab: (tab: CareerAreaId) => void;
}

const AREA_META: Record<CareerAreaId, { title: string; subtitle: string; description: string; icon: React.ReactNode; sampleItems: { title: string; desc: string; status: string }[] }> = {
  discover: {
    title: 'Discover & Skills Analysis',
    subtitle: 'Explore High-Growth Tech Roles & Market Intelligence',
    description: 'Analyze industry demand, compare salary benchmarks, and evaluate skill gaps for your target role.',
    icon: <Compass className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    sampleItems: [
      { title: 'Full-Stack Software Engineer', desc: 'Demand up +34% YoY. Key stack: React, Node.js, TypeScript, PostgreSQL.', status: 'High Fit (94%)' },
      { title: 'AI Systems Architect', desc: 'Emerging discipline combining LLM fine-tuning, vector databases, and cloud scaling.', status: 'Growth Track' },
      { title: 'Cloud DevOps Engineer', desc: 'Essential infrastructure role focusing on Kubernetes, Terraform, and CI/CD automation.', status: 'Alternative' },
    ],
  },
  roadmap: {
    title: 'Career Roadmap & Milestones',
    subtitle: 'Phase-by-Phase Execution Plan for Graduation',
    description: 'Track your structured journey from foundational proficiency to interview readiness and job placement.',
    icon: <Map className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    sampleItems: [
      { title: 'Phase 1: Foundation & Data Structures', desc: 'Master advanced algorithms, time complexity, and TypeScript typing.', status: 'Completed' },
      { title: 'Phase 2: Full-Stack Production Systems', desc: 'Build scalable React apps with secure Node.js APIs and relational databases.', status: 'In Progress' },
      { title: 'Phase 3: System Design & Mock Interviews', desc: 'Practice distributed systems architecture and behavioral interview responses.', status: 'Upcoming' },
      { title: 'Phase 4: Internship & Job Applications', desc: 'Execute targeted outreach and negotiate offers with AI Copilot assistance.', status: 'Pending' },
    ],
  },
  learn: {
    title: 'Curated Learn & Knowledge Tracks',
    subtitle: 'Bite-Sized Modules & Technical Deep Dives',
    description: 'Access curated learning paths covering distributed databases, React 19 concurrent features, and system design patterns.',
    icon: <BookOpen className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    sampleItems: [
      { title: 'Advanced React 19 Architecture', desc: 'Server components, actions, and optimized state management.', status: '80% Complete' },
      { title: 'Distributed Systems & Microservices', desc: 'Load balancing, consensus algorithms, and fault tolerance.', status: 'In Progress' },
      { title: 'Secure API Design & Auth Flows', desc: 'JWT, OAuth2, and secure cookie architecture.', status: 'Not Started' },
    ],
  },
  build: {
    title: 'Build & Proof of Work Portfolio',
    subtitle: 'Production-Grade Repositories & Showcase',
    description: 'Publish your deployed projects with automated architecture audits and live interactive preview cards.',
    icon: <Wrench className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    sampleItems: [
      { title: 'NEXORA CareerOS Platform', desc: 'AI-powered career operating system built with React, TypeScript, and Gemini API.', status: 'Deployed' },
      { title: 'Real-Time Collaborative Code Canvas', desc: 'Multi-user WebSocket drawing and code review workspace.', status: 'Deployed' },
      { title: 'Enterprise Cloud SQL Dashboard', desc: 'PostgreSQL analytics dashboard with live SQL query execution.', status: 'In Development' },
    ],
  },
  opportunities: {
    title: 'Opportunities, Grants & Mentorship',
    subtitle: 'Exclusive Hackathons, Fellowships & 1-on-1 Mentors',
    description: 'Connect with industry mentors and apply for high-value student grants and hackathon bounties.',
    icon: <Briefcase className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    sampleItems: [
      { title: 'Global AI Hackathon 2026', desc: 'Build innovative agentic workflows for a $50k prize pool.', status: 'Open' },
      { title: 'Senior FAANG Engineering Mentorship', desc: '1-on-1 resume review and mock system design session.', status: 'Available' },
      { title: 'Open Source Research Grant', desc: 'Funding for student-led developer tool contributions.', status: 'Closing Soon' },
    ],
  },
  identity: {
    title: 'Professional Identity & Branding',
    subtitle: 'LinkedIn Optimization, Resume & Personal Portfolio',
    description: 'Polish your professional footprint with AI-driven resume scoring and keyword tuning.',
    icon: <UserCheck className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    sampleItems: [
      { title: 'ATS Resume Review', desc: 'Optimized for top tech recruiter keyword screening algorithms.', status: 'Score: 92/100' },
      { title: 'LinkedIn Headline & About Revamp', desc: 'Positioned for high inbound recruiter visibility.', status: 'Completed' },
      { title: 'Personal Developer Portfolio Site', desc: 'Responsive dark-mode showcase with integrated case studies.', status: 'Live' },
    ],
  },
  internships: {
    title: 'Internships & Jobs Pipeline',
    subtitle: 'Vetted Job Board & Application Tracker',
    description: 'Track applications, interviews, and offers in a clean Kanban pipeline with deadline alerts.',
    icon: <Building2 className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    sampleItems: [
      { title: 'Software Engineering Intern — Cloud Scale', desc: 'San Francisco, CA (Hybrid) • $55/hr', status: 'Applied' },
      { title: 'Full-Stack Developer Intern — AI Platform', desc: 'New York, NY (Remote) • $60/hr', status: 'Interviewing' },
      { title: 'Junior Platform Engineer', desc: 'Seattle, WA (On-site) • $135k/yr', status: 'Saved' },
    ],
  },
  'ai-agent': {
    title: 'AI Career Agent',
    subtitle: 'Nexora AI Strategist',
    description: 'Redirecting to AI Career Agent workspace...',
    icon: <Compass className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
    sampleItems: [],
  },
};

export function CareerAreaPlaceholderView({ areaId, profile, onSelectTab }: CareerAreaPlaceholderViewProps) {
  const meta = AREA_META[areaId] || AREA_META.discover;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-4 bg-indigo-50 dark:bg-indigo-950/60 rounded-2xl shrink-0">
            {meta.icon}
          </div>
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 rounded-md text-xs font-semibold">
              <span>CareerOS Module</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{meta.title}</h1>
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">{meta.subtitle}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl pt-1">{meta.description}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => onSelectTab('ai-agent')}
            className="flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-sm transition-colors"
          >
            <span>Consult AI Agent</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content Section */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Active Workstreams & Records</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {meta.sampleItems.map((item, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4 hover:border-indigo-500/40 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">0{idx + 1}. Item</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md">
                    {item.status}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{item.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-400">Student: {profile.name}</span>
                <span className="font-semibold text-indigo-600 dark:text-indigo-400 cursor-pointer hover:underline">Manage &rarr;</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

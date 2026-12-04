import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  Map,
  BookOpen,
  Wrench,
  BookmarkCheck,
  CheckCircle2,
  Circle,
  TrendingUp,
} from 'lucide-react';
import { CareerAreaId } from '../types';
import {
  calculateStudentProgressAnalytics,
  readAnalyticsSourcesFromStorage,
  StudentProgressAnalytics as AnalyticsSummary,
} from '../utils/analytics';

interface StudentProgressAnalyticsProps {
  onSelectTab: (tab: CareerAreaId) => void;
}

export function StudentProgressAnalytics({ onSelectTab }: StudentProgressAnalyticsProps) {
  const computeMetrics = useCallback((): AnalyticsSummary => {
    const sources = readAnalyticsSourcesFromStorage(window.localStorage);
    return calculateStudentProgressAnalytics(sources);
  }, []);

  const [analytics, setAnalytics] = useState<AnalyticsSummary>(() => computeMetrics());

  useEffect(() => {
    const refresh = () => {
      setAnalytics(computeMetrics());
    };

    refresh();
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [computeMetrics]);

  // SVG Ring Chart geometry
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (analytics.careerPreparation.overallPercent / 100) * ringCircumference;

  const moduleBars = [
    {
      id: 'roadmap',
      label: 'Roadmap Tasks',
      percent: analytics.roadmap.completionPercent,
      detail: `${analytics.roadmap.completedTasks} / ${analytics.roadmap.totalTasks} tasks`,
      barClass: 'bg-indigo-600 dark:bg-indigo-500',
    },
    {
      id: 'learning',
      label: 'Learning & Skills',
      percent: analytics.learning.progressPercent,
      detail: `${analytics.learning.completedTasks} / ${analytics.learning.totalTasks} tasks`,
      barClass: 'bg-sky-600 dark:bg-sky-500',
    },
    {
      id: 'projects',
      label: 'Build Projects',
      percent: analytics.projects.completionPercent,
      detail: `${analytics.projects.completed} / ${analytics.projects.total} completed`,
      barClass: 'bg-emerald-600 dark:bg-emerald-500',
    },
    {
      id: 'prep',
      label: 'Career Prep Readiness',
      percent: analytics.careerPreparation.prepPercent,
      detail: `${analytics.careerPreparation.prepChecklistCompleted} / ${analytics.careerPreparation.prepChecklistTotal} milestones`,
      barClass: 'bg-amber-500 dark:bg-amber-400',
    },
  ];

  const prepChecklist = [
    {
      label: 'Resume analyzed with AI feedback',
      done: analytics.careerPreparation.resumeAnalyzed,
      tab: 'identity' as CareerAreaId,
    },
    {
      label:
        analytics.careerPreparation.interviewQuestionsTotal > 0
          ? `Interview prep (${analytics.careerPreparation.interviewQuestionsAnswered} / ${analytics.careerPreparation.interviewQuestionsTotal} answered)`
          : 'Interview prep answers recorded',
      done: analytics.careerPreparation.interviewQuestionsAnswered > 0,
      tab: 'identity' as CareerAreaId,
    },
    {
      label: 'Portfolio project completed or saved',
      done: analytics.projects.savedToPortfolio > 0 || analytics.projects.completed > 0,
      tab: 'build' as CareerAreaId,
    },
    {
      label: 'Opportunities or internships saved / applied',
      done:
        analytics.opportunitiesAndInternships.totalSaved > 0 ||
        analytics.opportunitiesAndInternships.totalApplied > 0,
      tab: 'opportunities' as CareerAreaId,
    },
  ];

  return (
    <section
      data-testid="student-progress-analytics"
      aria-labelledby="student-progress-analytics-heading"
      className="space-y-6"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 rounded-md text-xs font-semibold mb-1">
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Computed Directly From Saved Records</span>
          </div>
          <h2
            id="student-progress-analytics-heading"
            className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
          >
            Student Progress Analytics
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Live completion tracking across your Roadmap, Learning Plan, Build Portfolio, and Applications
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm self-start sm:self-auto">
          <TrendingUp className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <span className="text-xs text-slate-600 dark:text-slate-400">Career Prep Score:</span>
          <span
            data-testid="analytics-career-prep-score"
            className="text-sm font-bold text-slate-900 dark:text-slate-100"
          >
            {analytics.careerPreparation.overallPercent}%
          </span>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Roadmap KPI */}
        <button
          type="button"
          data-testid="analytics-roadmap-card"
          onClick={() => onSelectTab('roadmap')}
          className="w-full text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/40 rounded-2xl p-5 shadow-sm transition-colors cursor-pointer space-y-3"
        >
          <span className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Roadmap Tasks
            </span>
            <span className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 rounded-lg">
              <Map className="w-4 h-4" aria-hidden="true" />
            </span>
          </span>
          <span className="flex items-baseline justify-between">
            <span
              data-testid="analytics-roadmap-count"
              className="text-2xl font-extrabold text-slate-900 dark:text-slate-100"
            >
              {analytics.roadmap.completedTasks} / {analytics.roadmap.totalTasks}
            </span>
            <span
              data-testid="analytics-roadmap-percent"
              className="text-xs font-bold text-indigo-700 dark:text-indigo-400"
            >
              {analytics.roadmap.completionPercent}%
            </span>
          </span>
          <span
            aria-hidden="true"
            className="block w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
          >
            <span
              className="block h-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-300"
              style={{ width: `${analytics.roadmap.completionPercent}%` }}
            />
          </span>
          <span className="block text-[11px] text-slate-600 dark:text-slate-400">
            {analytics.roadmap.hasData ? 'Based on saved roadmap milestones' : 'No roadmap generated yet'}
          </span>
          <span className="sr-only">Open Roadmap module</span>
        </button>

        {/* Learning KPI */}
        <button
          type="button"
          data-testid="analytics-learning-card"
          onClick={() => onSelectTab('learn')}
          className="w-full text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 rounded-2xl p-5 shadow-sm transition-colors cursor-pointer space-y-3"
        >
          <span className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Learning & Skills
            </span>
            <span className="p-2 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 rounded-lg">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
          </span>
          <span className="flex items-baseline justify-between">
            <span
              data-testid="analytics-learning-percent"
              className="text-2xl font-extrabold text-slate-900 dark:text-slate-100"
            >
              {analytics.learning.progressPercent}%
            </span>
            <span
              data-testid="analytics-skills-completed"
              className="text-xs font-semibold text-sky-700 dark:text-sky-400"
            >
              {analytics.learning.completedSkillsCount} / {analytics.learning.totalSkillsCount} skills
            </span>
          </span>
          <span
            aria-hidden="true"
            className="block w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
          >
            <span
              className="block h-full bg-sky-600 dark:bg-sky-500 transition-all duration-300"
              style={{ width: `${analytics.learning.progressPercent}%` }}
            />
          </span>
          <span className="block text-[11px] text-slate-600 dark:text-slate-400 truncate">
            {analytics.learning.completedSkills.length > 0
              ? `Completed: ${analytics.learning.completedSkills.join(', ')}`
              : `${analytics.learning.completedTasks} / ${analytics.learning.totalTasks} learning tasks`}
          </span>
          <span className="sr-only">Open Learn module</span>
        </button>

        {/* Projects KPI */}
        <button
          type="button"
          data-testid="analytics-projects-card"
          onClick={() => onSelectTab('build')}
          className="w-full text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 rounded-2xl p-5 shadow-sm transition-colors cursor-pointer space-y-3"
        >
          <span className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Build Projects
            </span>
            <span className="p-2 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 rounded-lg">
              <Wrench className="w-4 h-4" aria-hidden="true" />
            </span>
          </span>
          <span className="flex items-baseline justify-between">
            <span
              data-testid="analytics-projects-total"
              className="text-2xl font-extrabold text-slate-900 dark:text-slate-100"
            >
              {analytics.projects.total}
            </span>
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
              {analytics.projects.completionPercent}% shipped
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
            <span
              data-testid="analytics-projects-active"
              className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300"
            >
              Active: {analytics.projects.active}
            </span>
            <span
              data-testid="analytics-projects-completed"
              className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300"
            >
              Done: {analytics.projects.completed}
            </span>
            <span
              data-testid="analytics-projects-pending"
              className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
            >
              Pending: {analytics.projects.pending}
            </span>
          </span>
          <span className="block text-[11px] text-slate-600 dark:text-slate-400">
            {analytics.projects.savedToPortfolio} saved to technical portfolio
          </span>
          <span className="sr-only">Open Build module</span>
        </button>

        {/* Saved Opportunities & Internships KPI */}
        <button
          type="button"
          data-testid="analytics-saved-card"
          onClick={() => onSelectTab('internships')}
          className="w-full text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500/40 rounded-2xl p-5 shadow-sm transition-colors cursor-pointer space-y-3"
        >
          <span className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Saved Opportunities & Jobs
            </span>
            <span className="p-2 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 rounded-lg">
              <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
            </span>
          </span>
          <span className="flex items-baseline justify-between">
            <span
              data-testid="analytics-saved-total"
              className="text-2xl font-extrabold text-slate-900 dark:text-slate-100"
            >
              {analytics.opportunitiesAndInternships.totalSaved}
            </span>
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              {analytics.opportunitiesAndInternships.totalApplied} applied
            </span>
          </span>
          <span className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-300 pt-1">
            <span data-testid="analytics-saved-opportunities">
              Opportunities: {analytics.opportunitiesAndInternships.savedOpportunities}
            </span>
            <span data-testid="analytics-saved-internships">
              Internships: {analytics.opportunitiesAndInternships.savedInternships}
            </span>
          </span>
          <span className="block text-[11px] text-slate-600 dark:text-slate-400">
            Tracked across Opportunities & Jobs
          </span>
          <span className="sr-only">Open Internships and Jobs module</span>
        </button>
      </div>

      {/* Visual Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cross-Module Progress Bar Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Cross-Module Progress Breakdown
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Completion percentage by CareerOS pillar
              </p>
            </div>
            {!analytics.hasAnyData && (
              <span className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                No saved records yet
              </span>
            )}
          </div>

          <div className="space-y-4">
            {moduleBars.map((bar) => (
              <div key={bar.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {bar.label}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400 font-mono">
                    {bar.detail} ({bar.percent}%)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={bar.label}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={bar.percent}
                  className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${bar.barClass}`}
                    style={{ width: `${bar.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Career Preparation Ring Chart & Checklist */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-4">
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  strokeWidth="10"
                  fill="none"
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  strokeWidth="10"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="stroke-indigo-600 dark:stroke-indigo-400 transition-all duration-500"
                />
              </svg>
              <span className="absolute text-base font-extrabold text-slate-900 dark:text-slate-100">
                {analytics.careerPreparation.overallPercent}%
              </span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Career Preparation
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Composite completion across roadmap, learning, projects, and prep milestones.
              </p>
            </div>
          </div>

          <ul className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-4">
            {prepChecklist.map((item, idx) => (
              <li key={idx}>
                <button
                  type="button"
                  onClick={() => onSelectTab(item.tab)}
                  className="w-full flex items-center gap-2.5 text-left text-xs text-slate-700 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-400 transition-colors"
                >
                  {item.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
                  )}
                  <span className={item.done ? 'font-medium' : 'text-slate-600 dark:text-slate-400'}>
                    {item.label}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

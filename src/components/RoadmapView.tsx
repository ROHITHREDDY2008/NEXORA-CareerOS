import React, { useState, useEffect } from 'react';
import { CareerAreaId, StudentProfile, CareerRoadmapData, RoadmapMilestone, CareerDiscoveryAnalysis } from '../types';
import { 
  Map, 
  Sparkles, 
  CheckCircle2, 
  Circle, 
  Clock, 
  BookOpen, 
  Wrench, 
  Briefcase, 
  AlertCircle, 
  RefreshCw, 
  ArrowRight,
  ShieldCheck,
  Info,
  CheckSquare,
  Square
} from 'lucide-react';
import { LoadingState, ErrorState, EmptyState } from './UIStates';

interface RoadmapViewProps {
  onSelectTab: (tab: CareerAreaId) => void;
  profile: StudentProfile;
}

const STORAGE_KEY_ROADMAP = 'nexora_career_roadmap';

export function RoadmapView({ onSelectTab, profile }: RoadmapViewProps) {
  const [roadmap, setRoadmap] = useState<CareerRoadmapData | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_ROADMAP);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved roadmap', e);
      }
    }
    return null;
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'short-term' | 'medium-term' | 'long-term'>('all');
  const [showRegenerateModal, setShowRegenerateModal] = useState<boolean>(false);

  // Save roadmap to localStorage whenever it updates
  useEffect(() => {
    if (roadmap) {
      localStorage.setItem(STORAGE_KEY_ROADMAP, JSON.stringify(roadmap));
    }
  }, [roadmap]);

  // Calculate actual progress percentage from completed tasks
  const calculateProgress = () => {
    if (!roadmap || !roadmap.milestones || roadmap.milestones.length === 0) return 0;
    let totalTasks = 0;
    let completedTasks = 0;

    roadmap.milestones.forEach((m) => {
      m.tasks.forEach((t) => {
        totalTasks += 1;
        if (t.completed) completedTasks += 1;
      });
    });

    if (totalTasks === 0) return 0;
    return Math.round((completedTasks / totalTasks) * 100);
  };

  const progressPercent = calculateProgress();

  // Check if there are completed tasks
  const hasCompletedTasks = () => {
    if (!roadmap) return false;
    return roadmap.milestones.some((m) => m.tasks.some((t) => t.completed));
  };

  const handleGenerateRoadmap = async (force = false) => {
    if (isLoading) return;
    if (hasCompletedTasks() && !force) {
      setShowRegenerateModal(true);
      return;
    }

    setIsLoading(true);
    setError(null);
    setShowRegenerateModal(false);

    try {
      // Retrieve saved discovery analysis if available
      let discoveryAnalysis = null;
      const savedDiscovery = localStorage.getItem('nexora_career_discovery');
      if (savedDiscovery) {
        try {
          discoveryAnalysis = JSON.parse(savedDiscovery);
        } catch (e) {
          // ignore
        }
      }

      const res = await fetch('/api/career/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentProfile: profile,
          discoveryAnalysis,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate career roadmap.');
      }

      setRoadmap({
        ...data.roadmap,
        generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred while communicating with the AI server.');
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle task completion
  const handleToggleTask = (milestoneId: string, taskId: string) => {
    if (!roadmap) return;
    const updatedMilestones = roadmap.milestones.map((m) => {
      if (m.id === milestoneId) {
        const updatedTasks = m.tasks.map((t) => {
          if (t.id === taskId) {
            return { ...t, completed: !t.completed };
          }
          return t;
        });
        return { ...m, tasks: updatedTasks };
      }
      return m;
    });

    setRoadmap({
      ...roadmap,
      milestones: updatedMilestones,
    });
  };

  const filteredMilestones = roadmap?.milestones
    ? roadmap.milestones.filter((m) => activeFilter === 'all' || m.phase === activeFilter)
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-8 sm:p-10 text-white shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 border border-indigo-500/30 rounded-full text-indigo-300 text-xs font-semibold tracking-wide">
              <Map className="w-3.5 h-3.5 text-indigo-400" />
              <span>Personalized Career Roadmap & Action Plan</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {roadmap ? roadmap.targetCareer : (profile.targetRole || 'Career Roadmap')}
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              Tailored milestone timeline for <span className="font-semibold text-white">{profile.degree} in {profile.branch}</span> ({profile.currentYear}, {profile.semester}). Track your progress and master required skills.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              onClick={() => handleGenerateRoadmap(false)}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-semibold text-slate-950 bg-white hover:bg-indigo-50 disabled:opacity-50 rounded-xl shadow-lg transition-all"
            >
              <Sparkles className="w-4 h-4 text-indigo-600" />
              {isLoading ? 'Generating Roadmap...' : roadmap ? 'Regenerate Roadmap' : 'Generate Roadmap'}
            </button>
          </div>
        </div>
      </div>

      {/* Progress & Overview Bar */}
      {roadmap && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Roadmap Progress Tracking</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Actual progress calculated from completed actionable tasks across all phases</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">{progressPercent}%</span>
              <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg">
                Completed
              </span>
            </div>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-3 rounded-full overflow-hidden">
            <div 
              className="bg-indigo-600 h-full rounded-full transition-all duration-500" 
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      {roadmap && (
        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm w-fit">
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
              activeFilter === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            All Milestones
          </button>
          <button
            onClick={() => setActiveFilter('short-term')}
            className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
              activeFilter === 'short-term' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Short-Term (1–3 Months)
          </button>
          <button
            onClick={() => setActiveFilter('medium-term')}
            className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
              activeFilter === 'medium-term' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Medium-Term (3–6 Months)
          </button>
          <button
            onClick={() => setActiveFilter('long-term')}
            className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
              activeFilter === 'long-term' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Long-Term (6–12 Months)
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {isLoading && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-16 shadow-sm">
          <LoadingState message="Gemini AI is generating your personalized career roadmap based on verified profile data..." />
        </div>
      )}

      {error && (
        <ErrorState title="Roadmap Generation Failed" message={error} onRetry={() => handleGenerateRoadmap(false)} />
      )}

      {!isLoading && !error && !roadmap && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto">
            <Map className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">No Roadmap Generated Yet</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click <span className="font-semibold text-indigo-600 dark:text-indigo-400">"Generate Roadmap"</span> above to create your structured 12-month career plan with actionable tasks.
            </p>
          </div>
          <button
            onClick={() => handleGenerateRoadmap(false)}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors shadow-sm"
          >
            Generate Roadmap Now
          </button>
        </div>
      )}

      {!isLoading && !error && roadmap && (
        <div className="space-y-8 animate-in fade-in duration-300">
          {/* Required Skills Strip */}
          {roadmap.requiredSkills && roadmap.requiredSkills.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Required Technical & Professional Skills
              </h3>
              <div className="flex flex-wrap gap-2">
                {roadmap.requiredSkills.map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Milestones List */}
          <div className="space-y-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Milestones & Actionable Tasks ({filteredMilestones.length})
            </h3>

            {filteredMilestones.map((milestone) => (
              <div
                key={milestone.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6"
              >
                {/* Milestone Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-md">
                        {milestone.phase}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Timeline Estimate: {milestone.timeframe}
                      </span>
                      <span className="text-[10px] uppercase font-semibold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-md">
                        {milestone.category}
                      </span>
                    </div>
                    <h4 className="text-lg font-bold text-slate-900 dark:text-slate-100 pt-1">{milestone.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{milestone.description}</p>
                  </div>
                </div>

                {/* Relevance Explanation */}
                {milestone.relevanceExplanation && (
                  <div className="p-4 bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 rounded-xl space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                      <Info className="w-4 h-4" />
                      <span>Why this milestone is relevant to your career goal:</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {milestone.relevanceExplanation}
                    </p>
                  </div>
                )}

                {/* Actionable Tasks */}
                <div className="space-y-3">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400">Actionable Tasks</h5>
                  <div className="grid grid-cols-1 gap-2.5">
                    {milestone.tasks.map((task) => (
                      <div
                        key={task.id}
                        onClick={() => handleToggleTask(milestone.id, task.id)}
                        className={`flex items-start justify-between p-3.5 rounded-xl border transition-all cursor-pointer ${
                          task.completed
                            ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50 text-slate-500 dark:text-slate-400 line-through'
                            : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 text-slate-800 dark:text-slate-200 hover:border-indigo-500/50'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <button 
                            type="button"
                            className="mt-0.5 text-indigo-600 dark:text-indigo-400 focus:outline-none"
                          >
                            {task.completed ? (
                              <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400" />
                            )}
                          </button>
                          <div className="space-y-0.5">
                            <span className="text-xs font-medium block">{task.title}</span>
                            <span className="text-[10px] text-slate-400">Estimate: {task.estimatedTimeline}</span>
                          </div>
                        </div>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                          task.completed ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}>
                          {task.completed ? 'Completed' : 'Pending'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Confirmation Modal for Regeneration when completed tasks exist */}
      {showRegenerateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <AlertCircle className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Regenerate Roadmap?</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              You have completed tasks in your current roadmap. Regenerating will create a fresh AI roadmap and may reset your progress. Are you sure you wish to proceed?
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowRegenerateModal(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleGenerateRoadmap(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-sm"
              >
                Yes, Regenerate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

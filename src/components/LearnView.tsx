import React, { useState, useEffect } from 'react';
import { CareerAreaId, StudentProfile, WeeklyLearningPlan, SkillLearningModule } from '../types';
import { 
  BookOpen, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  CheckSquare, 
  Square, 
  AlertCircle, 
  Info, 
  ArrowRight,
  Target,
  Layers,
  Wrench
} from 'lucide-react';
import { LoadingState, ErrorState, EmptyState } from './UIStates';
import { parseJsonApiResponse } from '../utils/apiResponse';

interface LearnViewProps {
  onSelectTab: (tab: CareerAreaId) => void;
  profile: StudentProfile;
}

const STORAGE_KEY_LEARN = 'nexora_weekly_learning_plan';

export function LearnView({ onSelectTab, profile }: LearnViewProps) {
  const [learningPlan, setLearningPlan] = useState<WeeklyLearningPlan | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_LEARN);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.skillModules)) {
          return parsed;
        }
      } catch (e) {
        console.error('Failed to parse saved learning plan', e);
      }
    }
    return null;
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activePriorityFilter, setActivePriorityFilter] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');

  // Save learning plan to localStorage whenever it updates
  useEffect(() => {
    if (learningPlan && Array.isArray(learningPlan.skillModules)) {
      localStorage.setItem(STORAGE_KEY_LEARN, JSON.stringify(learningPlan));
    }
  }, [learningPlan]);

  // Calculate actual progress percentage from completed learning tasks
  const calculateProgress = () => {
    if (!learningPlan || !learningPlan.skillModules || learningPlan.skillModules.length === 0) return 0;
    let totalTasks = 0;
    let completedTasks = 0;

    learningPlan.skillModules.forEach((m) => {
      m.tasks.forEach((t) => {
        totalTasks += 1;
        if (t.completed) completedTasks += 1;
      });
    });

    if (totalTasks === 0) return 0;
    return Math.round((completedTasks / totalTasks) * 100);
  };

  const progressPercent = calculateProgress();

  const handleGenerateLearningPlan = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      let discoveryAnalysis = null;
      let roadmapData = null;

      const savedDiscovery = localStorage.getItem('nexora_career_discovery');
      if (savedDiscovery) {
        try { discoveryAnalysis = JSON.parse(savedDiscovery); } catch (e) {}
      }

      const savedRoadmap = localStorage.getItem('nexora_career_roadmap');
      if (savedRoadmap) {
        try { roadmapData = JSON.parse(savedRoadmap); } catch (e) {}
      }

      const res = await fetch('/api/career/learn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentProfile: profile,
          discoveryAnalysis,
          roadmapData,
        }),
      });

      const data = await parseJsonApiResponse(res, 'Failed to generate weekly learning plan.');

      if (!data?.learningPlan || !Array.isArray(data.learningPlan.skillModules)) {
        throw new Error('Received an incomplete learning plan structure from AI server.');
      }

      setLearningPlan({
        ...data.learningPlan,
        generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred while communicating with the AI server.');
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle learning task completion
  const handleToggleTask = (moduleId: string, taskId: string) => {
    if (!learningPlan) return;
    const updatedModules = learningPlan.skillModules.map((m) => {
      if (m.id === moduleId) {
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

    setLearningPlan({
      ...learningPlan,
      skillModules: updatedModules,
    });
  };

  const filteredModules = learningPlan?.skillModules
    ? learningPlan.skillModules.filter((m) => activePriorityFilter === 'All' || m.priority === activePriorityFilter)
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-8 sm:p-10 text-white shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 border border-indigo-500/30 rounded-full text-indigo-300 text-xs font-semibold tracking-wide">
              <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
              <span>Personalized Learn Module & Skill Gap Analysis</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Skill Acquisition & Weekly Learning Plan
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              Targeted skill modules for <span className="font-semibold text-white">{profile.targetRole || 'Your Target Career'}</span> based on your verified profile and career roadmap.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              onClick={handleGenerateLearningPlan}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-semibold text-slate-950 bg-white hover:bg-indigo-50 disabled:opacity-50 rounded-xl shadow-lg transition-all"
            >
              <Sparkles className="w-4 h-4 text-indigo-600" />
              {isLoading ? 'Generating Plan...' : learningPlan ? 'Regenerate Learning Plan' : 'Generate Weekly Learning Plan'}
            </button>
          </div>
        </div>
      </div>

      {/* Progress & Overview Bar */}
      {learningPlan && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Learning Task Progress Tracking</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">{learningPlan.weeklyOverview}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-black text-indigo-700 dark:text-indigo-400 tabular-nums">{progressPercent}%</span>
              <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg">
                Completed
              </span>
            </div>
          </div>
          <div
            role="progressbar"
            aria-label="Weekly learning plan completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
            className="w-full bg-slate-100 dark:bg-slate-800 h-3 rounded-full overflow-hidden"
          >
            <div 
              className="bg-indigo-600 h-full rounded-full transition-all duration-500" 
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Priority Filter Tabs */}
      {learningPlan && (
        <div role="group" aria-label="Filter learning modules by priority" className="flex flex-wrap items-center gap-2 p-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm w-fit">
          {(['All', 'High', 'Medium', 'Low'] as const).map((priority) => (
            <button
              key={priority}
              type="button"
              aria-pressed={activePriorityFilter === priority}
              onClick={() => setActivePriorityFilter(priority)}
              className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
                activePriorityFilter === priority ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {priority} Priority
            </button>
          ))}
        </div>
      )}

      {/* Main Content Area */}
      {isLoading && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-16 shadow-sm">
          <LoadingState message="Gemini AI is analyzing your profile and career roadmap to identify skill gaps and build your weekly learning plan..." />
        </div>
      )}

      {error && (
        <ErrorState title="Learning Plan Generation Failed" message={error} onRetry={handleGenerateLearningPlan} />
      )}

      {!isLoading && !error && !learningPlan && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">No Weekly Learning Plan Generated Yet</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Click <span className="font-semibold text-indigo-700 dark:text-indigo-400">"Generate Weekly Learning Plan"</span> above to identify your skill gaps and get structured learning modules.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateLearningPlan}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors shadow-sm"
          >
            Generate Learning Plan Now
          </button>
        </div>
      )}

      {!isLoading && !error && learningPlan && (
        <div className="space-y-8 animate-in fade-in duration-300">
          <div className="space-y-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Prioritized Skill Learning Modules ({filteredModules.length})
            </h3>

            {filteredModules.map((module) => (
              <div
                key={module.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
              >
                {/* Module Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md ${
                        module.priority === 'High' 
                          ? 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-300 border border-red-200 dark:border-red-900'
                          : module.priority === 'Medium'
                          ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-900'
                          : 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                      }`}>
                        {module.priority} Priority Skill
                      </span>
                      <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Duration Estimate: {module.learningDurationEstimate}
                      </span>
                    </div>
                    <h4 className="text-xl font-bold text-slate-900 dark:text-slate-100">{module.skillName}</h4>
                  </div>
                </div>

                {/* Importance Reason */}
                <div className="p-4 bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 rounded-xl space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                    <Info className="w-4 h-4" aria-hidden="true" />
                    <span>Why this skill is important for your target career:</span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {module.importanceReason}
                  </p>
                </div>

                {/* Grid for Steps, Resources, and Exercises */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Beginner Steps */}
                  <div className="space-y-3 p-5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                      <span>Beginner Steps</span>
                    </h5>
                    <ul className="space-y-2">
                      {(module.beginnerSteps || []).map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <span className="font-bold text-indigo-700 dark:text-indigo-400">{idx + 1}.</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Recommended Resources */}
                  <div className="space-y-3 p-5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                      <span>Recommended Resources</span>
                    </h5>
                    <ul className="space-y-2">
                      {(module.recommendedResources || []).map((res, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" aria-hidden="true" />
                          <span>{res}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Practical Exercises */}
                  <div className="space-y-3 p-5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-sky-700 dark:text-sky-400" aria-hidden="true" />
                      <span>Practical Exercises</span>
                    </h5>
                    <ul className="space-y-2">
                      {(module.practicalExercises || []).map((ex, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-500 mt-1.5 shrink-0" aria-hidden="true" />
                          <span>{ex}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Actionable Learning Tasks */}
                <div className="space-y-3 pt-2">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Actionable Learning Tasks</h5>
                  <div className="grid grid-cols-1 gap-2.5">
                    {(module.tasks || []).map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        aria-pressed={task.completed}
                        onClick={() => handleToggleTask(module.id, task.id)}
                        className={`w-full text-left flex items-start justify-between gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                          task.completed
                            ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50 text-slate-600 dark:text-slate-300 line-through'
                            : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 text-slate-800 dark:text-slate-200 hover:border-indigo-500/50'
                        }`}
                      >
                        <span className="flex items-start gap-3">
                          <span aria-hidden="true" className="mt-0.5 text-indigo-600 dark:text-indigo-400 shrink-0">
                            {task.completed ? (
                              <CheckSquare className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            )}
                          </span>
                          <span className="space-y-0.5">
                            <span className="text-xs font-medium block">{task.title}</span>
                            <span className="text-[10px] text-slate-600 dark:text-slate-400 block">Estimate: {task.estimatedTimeline}</span>
                          </span>
                        </span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                          task.completed ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300' : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
                        }`}>
                          {task.completed ? 'Completed' : 'Pending'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

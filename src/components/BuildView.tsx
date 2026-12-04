import React, { useState, useEffect } from 'react';
import { CareerAreaId, StudentProfile, BuildProjectsData, ProjectIdea, ProjectStatus } from '../types';
import { 
  Wrench, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  Bookmark, 
  BookmarkCheck, 
  ExternalLink, 
  Github, 
  AlertCircle, 
  Info, 
  ArrowRight,
  Target,
  Layers,
  Code
} from 'lucide-react';
import { LoadingState, ErrorState, EmptyState } from './UIStates';
import { parseJsonApiResponse } from '../utils/apiResponse';

interface BuildViewProps {
  onSelectTab: (tab: CareerAreaId) => void;
  profile: StudentProfile;
}

const STORAGE_KEY_BUILD = 'nexora_build_projects';

function isSafeHttpUrl(url?: string): url is string {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

function normalizeBuildProjectsData(raw: any): BuildProjectsData | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.projects)) return null;
  return {
    targetCareer: typeof raw.targetCareer === 'string' ? raw.targetCareer : '',
    portfolioOverview: typeof raw.portfolioOverview === 'string' ? raw.portfolioOverview : '',
    generatedAt: typeof raw.generatedAt === 'string' ? raw.generatedAt : '',
    projects: raw.projects
      .filter((p: any) => p && typeof p === 'object')
      .map((p: any, idx: number) => ({
        id: typeof p.id === 'string' && p.id.trim() ? p.id : `p-${idx + 1}`,
        title: typeof p.title === 'string' ? p.title : `Project ${idx + 1}`,
        description: typeof p.description === 'string' ? p.description : '',
        problemSolved: typeof p.problemSolved === 'string' ? p.problemSolved : '',
        difficultyLevel: p.difficultyLevel === 'Beginner' || p.difficultyLevel === 'Advanced' ? p.difficultyLevel : 'Intermediate',
        technologiesRequired: Array.isArray(p.technologiesRequired) ? p.technologiesRequired.map(String) : [],
        skillsDeveloped: Array.isArray(p.skillsDeveloped) ? p.skillsDeveloped.map(String) : [],
        implementationPlan: Array.isArray(p.implementationPlan) ? p.implementationPlan.map(String) : [],
        expectedDeliverables: Array.isArray(p.expectedDeliverables) ? p.expectedDeliverables.map(String) : [],
        estimatedCompletionTime: typeof p.estimatedCompletionTime === 'string' ? p.estimatedCompletionTime : '3 weeks (Estimate)',
        status: p.status === 'In Progress' || p.status === 'Completed' ? p.status : 'Not Started',
        githubUrl: isSafeHttpUrl(p.githubUrl) ? p.githubUrl.trim() : undefined,
        demoUrl: isSafeHttpUrl(p.demoUrl) ? p.demoUrl.trim() : undefined,
        savedToPortfolio: Boolean(p.savedToPortfolio),
      })),
  };
}

export function BuildView({ onSelectTab, profile }: BuildViewProps) {
  const [buildData, setBuildData] = useState<BuildProjectsData | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_BUILD);
    if (saved) {
      try {
        return normalizeBuildProjectsData(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse saved build projects', e);
      }
    }
    return null;
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTabFilter, setActiveTabFilter] = useState<'all' | 'portfolio' | 'in-progress' | 'completed'>('all');

  // URL validation state for editing modal / inputs
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [tempGithub, setTempGithub] = useState<string>('');
  const [tempDemo, setTempDemo] = useState<string>('');
  const [urlError, setUrlError] = useState<string | null>(null);

  // Save build data to localStorage whenever it updates
  useEffect(() => {
    if (buildData) {
      localStorage.setItem(STORAGE_KEY_BUILD, JSON.stringify(buildData));
    }
  }, [buildData]);

  // Calculate portfolio progress percentage based on completed projects
  const calculateProgress = () => {
    if (!buildData || !buildData.projects || buildData.projects.length === 0) return 0;
    const completed = buildData.projects.filter((p) => p.status === 'Completed').length;
    return Math.round((completed / buildData.projects.length) * 100);
  };

  const progressPercent = calculateProgress();

  const handleGenerateProjects = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      let discoveryAnalysis = null;
      let roadmapData = null;
      let learningPlan = null;

      const savedDiscovery = localStorage.getItem('nexora_career_discovery');
      if (savedDiscovery) { try { discoveryAnalysis = JSON.parse(savedDiscovery); } catch (e) {} }

      const savedRoadmap = localStorage.getItem('nexora_career_roadmap');
      if (savedRoadmap) { try { roadmapData = JSON.parse(savedRoadmap); } catch (e) {} }

      const savedLearn = localStorage.getItem('nexora_weekly_learning_plan');
      if (savedLearn) { try { learningPlan = JSON.parse(savedLearn); } catch (e) {} }

      const res = await fetch('/api/career/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentProfile: profile,
          discoveryAnalysis,
          roadmapData,
          learningPlan,
        }),
      });

      const data = await parseJsonApiResponse(res, 'Failed to generate project ideas.');

      const normalized = normalizeBuildProjectsData({
        ...data.buildProjects,
        generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
      if (!normalized) {
        throw new Error('Received an incomplete project list structure from AI server.');
      }
      setBuildData(normalized);
    } catch (err: any) {
      setError(err.message || 'An error occurred while communicating with the AI server.');
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle save to portfolio
  const handleTogglePortfolio = (projectId: string) => {
    if (!buildData) return;
    const updatedProjects = buildData.projects.map((p) => {
      if (p.id === projectId) {
        return { ...p, savedToPortfolio: !p.savedToPortfolio };
      }
      return p;
    });
    setBuildData({ ...buildData, projects: updatedProjects });
  };

  // Update project status
  const handleUpdateStatus = (projectId: string, status: ProjectStatus) => {
    if (!buildData) return;
    const updatedProjects = buildData.projects.map((p) => {
      if (p.id === projectId) {
        return { ...p, status };
      }
      return p;
    });
    setBuildData({ ...buildData, projects: updatedProjects });
  };

  // Save URL inputs with validation
  const handleSaveUrls = (projectId: string) => {
    setUrlError(null);
    const isValidUrl = (url: string) => {
      if (!url.trim()) return true; // empty is allowed
      try {
        const parsed = new URL(url);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch (e) {
        return false;
      }
    };

    if (tempGithub && !isValidUrl(tempGithub)) {
      setUrlError('Please enter a valid GitHub URL starting with http:// or https://');
      return;
    }
    if (tempDemo && !isValidUrl(tempDemo)) {
      setUrlError('Please enter a valid Demo URL starting with http:// or https://');
      return;
    }

    if (!buildData) return;
    const updatedProjects = buildData.projects.map((p) => {
      if (p.id === projectId) {
        return { 
          ...p, 
          githubUrl: tempGithub.trim() || undefined, 
          demoUrl: tempDemo.trim() || undefined 
        };
      }
      return p;
    });

    setBuildData({ ...buildData, projects: updatedProjects });
    setEditingProjectId(null);
    setTempGithub('');
    setTempDemo('');
  };

  const filteredProjects = buildData?.projects
    ? buildData.projects.filter((p) => {
        if (activeTabFilter === 'portfolio') return p.savedToPortfolio;
        if (activeTabFilter === 'in-progress') return p.status === 'In Progress';
        if (activeTabFilter === 'completed') return p.status === 'Completed';
        return true;
      })
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-8 sm:p-10 text-white shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 border border-indigo-500/30 rounded-full text-indigo-300 text-xs font-semibold tracking-wide">
              <Wrench className="w-3.5 h-3.5 text-indigo-400" />
              <span>Build Module & Portfolio Project Development</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Production-Grade Portfolio Projects
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              Personalized project recommendations addressing your skill gaps for <span className="font-semibold text-white">{profile.targetRole || 'Your Target Career'}</span>.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              onClick={handleGenerateProjects}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-semibold text-slate-950 bg-white hover:bg-indigo-50 disabled:opacity-50 rounded-xl shadow-lg transition-all"
            >
              <Sparkles className="w-4 h-4 text-indigo-600" />
              {isLoading ? 'Generating Projects...' : buildData ? 'Regenerate Projects' : 'Generate Project Ideas'}
            </button>
          </div>
        </div>
      </div>

      {/* Progress & Overview Bar */}
      {buildData && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Portfolio Completion Tracking</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">{buildData.portfolioOverview}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-black text-indigo-700 dark:text-indigo-400 tabular-nums">{progressPercent}%</span>
              <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg">
                Portfolio Ready
              </span>
            </div>
          </div>
          <div
            role="progressbar"
            aria-label="Portfolio project completion"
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

      {/* Filter Tabs */}
      {buildData && (
        <div role="group" aria-label="Filter projects by status" className="flex flex-wrap items-center gap-2 p-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm w-fit">
          <button
            type="button"
            aria-pressed={activeTabFilter === 'all'}
            onClick={() => setActiveTabFilter('all')}
            className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
              activeTabFilter === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            All Projects ({buildData.projects.length})
          </button>
          <button
            type="button"
            aria-pressed={activeTabFilter === 'portfolio'}
            onClick={() => setActiveTabFilter('portfolio')}
            className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
              activeTabFilter === 'portfolio' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Saved to Portfolio ({buildData.projects.filter(p => p.savedToPortfolio).length})
          </button>
          <button
            type="button"
            aria-pressed={activeTabFilter === 'in-progress'}
            onClick={() => setActiveTabFilter('in-progress')}
            className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
              activeTabFilter === 'in-progress' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            In Progress ({buildData.projects.filter(p => p.status === 'In Progress').length})
          </button>
          <button
            type="button"
            aria-pressed={activeTabFilter === 'completed'}
            onClick={() => setActiveTabFilter('completed')}
            className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
              activeTabFilter === 'completed' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Completed ({buildData.projects.filter(p => p.status === 'Completed').length})
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {isLoading && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-16 shadow-sm">
          <LoadingState message="Gemini AI is generating personalized project ideas based on your profile, roadmap, and learn modules..." />
        </div>
      )}

      {error && (
        <ErrorState title="Project Generation Failed" message={error} onRetry={handleGenerateProjects} />
      )}

      {!isLoading && !error && !buildData && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto">
            <Wrench className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">No Project Ideas Generated Yet</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Click <span className="font-semibold text-indigo-700 dark:text-indigo-400">"Generate Project Ideas"</span> above to build your portfolio project roadmap.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateProjects}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors shadow-sm"
          >
            Generate Project Ideas Now
          </button>
        </div>
      )}

      {!isLoading && !error && buildData && (
        <div className="space-y-8 animate-in fade-in duration-300">
          <div className="space-y-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Personalized Project Ideas ({filteredProjects.length})
            </h3>

            {filteredProjects.map((project) => (
              <div
                key={project.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
              >
                {/* Project Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md ${
                        project.difficultyLevel === 'Advanced' 
                          ? 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-300 border border-red-200 dark:border-red-900'
                          : project.difficultyLevel === 'Intermediate'
                          ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-900'
                          : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                      }`}>
                        {project.difficultyLevel} Level
                      </span>
                      <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Duration Estimate: {project.estimatedCompletionTime}
                      </span>
                      <span className="text-[10px] uppercase font-semibold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md">
                        Status: {project.status}
                      </span>
                    </div>
                    <h4 className="text-xl font-bold text-slate-900 dark:text-slate-100">{project.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{project.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      aria-pressed={project.savedToPortfolio}
                      onClick={() => handleTogglePortfolio(project.id)}
                      className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                        project.savedToPortfolio
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {project.savedToPortfolio ? <BookmarkCheck className="w-4 h-4" aria-hidden="true" /> : <Bookmark className="w-4 h-4" aria-hidden="true" />}
                      <span>{project.savedToPortfolio ? 'In Portfolio' : 'Save to Portfolio'}</span>
                    </button>

                    <select
                      aria-label={`Project status for ${project.title}`}
                      value={project.status}
                      onChange={(e) => handleUpdateStatus(project.id, e.target.value as ProjectStatus)}
                      className="px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Not Started">Not Started</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                </div>

                {/* Problem Solved */}
                <div className="p-4 bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 rounded-xl space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                    <Info className="w-4 h-4" aria-hidden="true" />
                    <span>Problem Solved:</span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {project.problemSolved}
                  </p>
                </div>

                {/* Technologies Required & Skills Developed */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3 p-5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Technologies Required</h5>
                    <div className="flex flex-wrap gap-1.5">
                      {project.technologiesRequired.map((tech) => (
                        <span key={tech} className="px-2.5 py-1 bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-medium">
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 p-5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Skills Developed</h5>
                    <div className="flex flex-wrap gap-1.5">
                      {project.skillsDeveloped.map((skill) => (
                        <span key={skill} className="px-2.5 py-1 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Implementation Plan & Deliverables */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Step-by-Step Implementation Plan</h5>
                    <ol className="space-y-2">
                      {project.implementationPlan.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                          <span className="font-bold text-indigo-700 dark:text-indigo-400 shrink-0">{idx + 1}.</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="space-y-3">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Expected Deliverables</h5>
                    <ul className="space-y-2">
                      {project.expectedDeliverables.map((deliv, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" aria-hidden="true" />
                          <span>{deliv}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* GitHub & Demo Links Section */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    {isSafeHttpUrl(project.githubUrl) ? (
                      <a href={project.githubUrl.trim()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-indigo-700 dark:text-indigo-400 hover:underline">
                        <Github className="w-4 h-4" aria-hidden="true" />
                        <span>GitHub Repository</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-slate-600 dark:text-slate-400">No GitHub link recorded</span>
                    )}

                    {isSafeHttpUrl(project.demoUrl) ? (
                      <a href={project.demoUrl.trim()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 hover:underline">
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        <span>Live Demo</span>
                      </a>
                    ) : (
                      <span className="text-slate-600 dark:text-slate-400">No live demo link recorded</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingProjectId(project.id);
                      setTempGithub(project.githubUrl || '');
                      setTempDemo(project.demoUrl || '');
                      setUrlError(null);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
                  >
                    Edit Links / Submission
                  </button>
                </div>

                {/* Inline Editing Panel for URLs */}
                {editingProjectId === project.id && (
                  <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">Record Repository & Demo Links</h5>
                      <button type="button" aria-label="Close project links editor" onClick={() => setEditingProjectId(null)} className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-1">&times;</button>
                    </div>

                    {urlError && (
                      <div role="alert" className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-800 dark:text-red-300">
                        {urlError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor={`github-url-${project.id}`} className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">GitHub Repository URL</label>
                        <input
                          id={`github-url-${project.id}`}
                          type="url"
                          value={tempGithub}
                          onChange={(e) => setTempGithub(e.target.value)}
                          placeholder="https://github.com/username/repo"
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div>
                        <label htmlFor={`demo-url-${project.id}`} className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Live Demo URL</label>
                        <input
                          id={`demo-url-${project.id}`}
                          type="url"
                          value={tempDemo}
                          onChange={(e) => setTempDemo(e.target.value)}
                          placeholder="https://my-project-demo.com"
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingProjectId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveUrls(project.id)}
                        className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm"
                      >
                        Save Links
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

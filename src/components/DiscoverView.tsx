import React, { useState, useEffect, useRef } from 'react';
import { CareerAreaId, StudentProfile, CareerDiscoveryAnalysis } from '../types';
import { 
  Compass, 
  Sparkles, 
  User, 
  CheckCircle2, 
  ArrowRight, 
  Lightbulb,
  TrendingUp,
  AlertCircle,
  ShieldCheck,
  Info,
  Map,
  BookOpen,
  Wrench,
  Briefcase,
  Square,
  Loader2
} from 'lucide-react';
import { ErrorState } from './UIStates';
import { streamSSEPost } from '../utils/sse';
import { StudentProgressAnalytics } from './StudentProgressAnalytics';

interface DiscoverViewProps {
  onSelectTab: (tab: CareerAreaId) => void;
  profile: StudentProfile;
  onOpenProfile: () => void;
}

type StreamState = 'idle' | 'generating' | 'completed' | 'cancelled' | 'error';

const STORAGE_KEY_DISCOVERY = 'nexora_career_discovery';

function isValidDiscoveryAnalysis(data: any): data is CareerDiscoveryAnalysis {
  return Boolean(
    data &&
      typeof data === 'object' &&
      Array.isArray(data.careerPaths) &&
      data.careerPaths.length > 0
  );
}

export function DiscoverView({ onSelectTab, profile, onOpenProfile }: DiscoverViewProps) {
  const [analysis, setAnalysis] = useState<CareerDiscoveryAnalysis | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_DISCOVERY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (isValidDiscoveryAnalysis(parsed)) {
          return parsed;
        }
      } catch (e) {
        console.error('Failed to parse saved career discovery analysis', e);
      }
    }
    return null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [streamState, setStreamState] = useState<StreamState>('idle');
  const [streamedText, setStreamedText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [validationWarning, setValidationWarning] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef<boolean>(false);

  // Cancel active stream if user navigates away / unmounts view
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      inFlightRef.current = false;
    };
  }, []);

  // Profile-grounding validation step
  const validateProfileBeforeDiscovery = (): boolean => {
    if (!profile.name || !profile.degree || !profile.branch) {
      setValidationWarning('Incomplete profile: Please provide Name, Degree, and Branch in your student profile before running Career Discovery.');
      return false;
    }
    if (!profile.skills || profile.skills.length === 0) {
      setValidationWarning('Incomplete profile: Please add at least one technical skill in your student profile to enable accurate skill-to-career mapping.');
      return false;
    }
    setValidationWarning(null);
    return true;
  };

  const handleCancelDiscovery = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  const handleRunDiscovery = async () => {
    if (isLoading || inFlightRef.current) return;
    if (!validateProfileBeforeDiscovery()) {
      return;
    }

    inFlightRef.current = true;
    setIsLoading(true);
    setError(null);
    setStreamedText('');
    setStreamState('generating');

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let accumulated = '';

    try {
      const finalEvent = await streamSSEPost({
        url: '/api/career/discover/stream',
        fallbackUrl: '/api/career/discover',
        body: { studentProfile: profile },
        signal: controller.signal,
        onChunk: (chunkText) => {
          accumulated += chunkText;
          setStreamedText(accumulated);
        },
      });

      if (!isValidDiscoveryAnalysis(finalEvent.analysis)) {
        throw new Error('Received an incomplete career discovery response. Please try again.');
      }

      const nextAnalysis: CareerDiscoveryAnalysis = {
        ...finalEvent.analysis,
        generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setAnalysis(nextAnalysis);
      try {
        localStorage.setItem(STORAGE_KEY_DISCOVERY, JSON.stringify(nextAnalysis));
      } catch (storageErr) {
        console.error('Failed to persist career discovery analysis', storageErr);
      }
      setStreamState('completed');
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        setStreamState('cancelled');
      } else {
        setStreamState('error');
        setError(err?.message || 'An error occurred while communicating with the AI server.');
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Hero & Profile Summary Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-8 sm:p-10 text-white shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 border border-indigo-500/30 rounded-full text-indigo-300 text-xs font-semibold tracking-wide">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>Verified Student Profile & Grounded AI Discovery</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Hello, <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-sky-300">{profile.name}</span>
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              <span className="font-semibold text-white">{profile.degree} in {profile.branch}</span> ({profile.currentYear}, {profile.semester}) • Target Goal: <span className="font-semibold text-white">{profile.targetRole || 'Not specified'}</span>
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {profile.skills.map((skill) => (
                <span key={skill} className="px-2.5 py-0.5 bg-white/10 text-xs rounded-md text-slate-200 border border-white/10">
                  {skill}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              onClick={onOpenProfile}
              className="flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all shadow-md"
            >
              <User className="w-4 h-4 text-indigo-400" />
              Edit Student Profile
            </button>
            <button
              onClick={handleRunDiscovery}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-semibold text-slate-950 bg-white hover:bg-indigo-50 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-lg transition-all"
            >
              <Sparkles className="w-4 h-4 text-indigo-600" />
              {isLoading ? 'Streaming Discovery...' : 'Run Profile-Grounded Discovery'}
            </button>
          </div>
        </div>
      </div>

      {validationWarning && (
        <div className="flex items-center gap-3 p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-2xl text-xs text-amber-800 dark:text-amber-200">
          <AlertCircle className="w-5 h-5 shrink-0 text-amber-600" />
          <div className="flex-1">{validationWarning}</div>
          <button
            onClick={onOpenProfile}
            className="px-3 py-1.5 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 transition-colors"
          >
            Update Profile
          </button>
        </div>
      )}

      {/* AI Career Discovery Analysis Section */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 rounded-md text-xs font-semibold mb-1">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI-Generated Recommendations (Clearly Distinguished from Verified Facts)</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Career Discovery Analysis</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">Strictly grounded in your saved student profile without fabricated rankings or metrics</p>
          </div>
          {analysis && !isLoading && (
            <span className="text-xs text-slate-600 dark:text-slate-400">Generated at {analysis.generatedAt}</span>
          )}
        </div>

        {isLoading && (
          <div
            data-testid="discover-streaming-panel"
            className="bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800/70 rounded-2xl p-6 shadow-sm space-y-4"
          >
            <div role="status" aria-live="polite" className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" />
                <span>Streaming profile-grounded Career Discovery analysis...</span>
              </div>
              <button
                type="button"
                onClick={handleCancelDiscovery}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/50 border border-red-200 dark:border-red-900 rounded-lg transition-colors"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Cancel</span>
              </button>
            </div>
            <div
              data-testid="discover-stream-preview"
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words max-h-56 overflow-y-auto"
            >
              {streamedText ? (
                <>
                  {streamedText}
                  <span
                    aria-hidden="true"
                    className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-indigo-500 animate-pulse rounded-sm"
                  />
                </>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">
                  Gemini AI is analyzing your verified profile and streaming recommendations...
                </span>
              )}
            </div>
          </div>
        )}

        {!isLoading && streamState === 'cancelled' && (
          <div role="status" className="flex items-center justify-between gap-3 p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-2xl text-xs text-amber-800 dark:text-amber-200">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>Career Discovery generation was cancelled.</span>
            </div>
            <button
              type="button"
              onClick={handleRunDiscovery}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold transition-colors"
            >
              Run Again
            </button>
          </div>
        )}

        {error && (
          <ErrorState title="Career Discovery Unavailable" message={error} onRetry={handleRunDiscovery} />
        )}

        {!isLoading && !error && !analysis && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center shadow-sm space-y-4">
            <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto">
              <Compass className="w-6 h-6" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Ready for Profile-Grounded Discovery</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click <span className="font-semibold text-indigo-600 dark:text-indigo-400">"Run Profile-Grounded Discovery"</span> above to generate three suitable career paths, verified strengths, missing skills, and transparent matching explanations.
              </p>
            </div>
            <button
              onClick={handleRunDiscovery}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors shadow-sm"
            >
              Run Discovery Now
            </button>
          </div>
        )}

        {!isLoading && !error && analysis && (
          <div className="space-y-8 animate-in fade-in duration-300">
            {/* Transparent Matching Criteria Banner */}
            {analysis.matchingCriteriaExplanation && (
              <div className="p-5 bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50 rounded-2xl space-y-2">
                <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-bold text-xs uppercase tracking-wider">
                  <Info className="w-4 h-4" />
                  <span>Transparent Matching Criteria</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {analysis.matchingCriteriaExplanation}
                </p>
              </div>
            )}

            {/* 3 Suitable Career Paths */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                01. Recommended Career Paths (AI Suggestion)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {analysis.careerPaths.map((path, idx) => (
                  <div
                    key={idx}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4 hover:border-indigo-500/40 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg">
                          Path 0{idx + 1}
                        </span>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded">
                          AI Suggestion
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">{path.title}</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                        {path.matchReason}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Verified Strengths vs Suggested Skills to Learn */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Verified Strengths */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span>Verified Strengths (From Saved Profile)</span>
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded">
                    Verified Fact
                  </span>
                </div>
                <ul className="space-y-2">
                  {analysis.currentStrengths.map((strength, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" aria-hidden="true" />
                      <span>{strength}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Suggested Skills to Learn */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 font-bold text-sm">
                    <Lightbulb className="w-5 h-5" aria-hidden="true" />
                    <span>Suggested Skills to Learn</span>
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded">
                    AI Suggestion
                  </span>
                </div>
                <ul className="space-y-2">
                  {analysis.missingSkills.map((skill, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" aria-hidden="true" />
                      <span>{skill}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Recommended Next Steps & Identified Missing Profile Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Recommended Next Steps */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 font-bold text-sm">
                    <TrendingUp className="w-5 h-5" aria-hidden="true" />
                    <span>Recommended Next Steps ({profile.currentYear}, {profile.degree})</span>
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded">
                    AI Suggestion
                  </span>
                </div>
                <ul className="space-y-2">
                  {analysis.recommendedNextSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-bold text-indigo-700 dark:text-indigo-400">{idx + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Missing Profile Information Identified */}
              {analysis.missingProfileInformation && analysis.missingProfileInformation.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-bold text-sm">
                      <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                      <span>Identified Missing Profile Information</span>
                    </div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                      Profile Check
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {analysis.missingProfileInformation.map((info, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" aria-hidden="true" />
                        <span>{info}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="w-full mt-2 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded-xl transition-colors border border-indigo-200 dark:border-indigo-800"
                  >
                    Update Profile to Add Missing Info
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Student Progress Analytics */}
      <StudentProgressAnalytics onSelectTab={onSelectTab} />

      {/* Gateway Cards to Other CareerOS Areas */}
      <div className="space-y-6 pt-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">CareerOS Core Pillars</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">Explore other specialized modules in your career operating system</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { id: 'roadmap' as CareerAreaId, title: '02. Roadmap', subtitle: 'Milestone Timeline', icon: <Map className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" /> },
            { id: 'learn' as CareerAreaId, title: '03. Learn', subtitle: 'Curated Skill Paths', icon: <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" /> },
            { id: 'build' as CareerAreaId, title: '04. Build', subtitle: 'Portfolio Projects', icon: <Wrench className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" /> },
            { id: 'opportunities' as CareerAreaId, title: '05. Opportunities', subtitle: 'Grants & Mentors', icon: <Briefcase className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" /> },
          ].map((item) => (
            <div
              key={item.id}
              className="relative group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/50 transition-colors">
                  {item.icon}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-700 dark:group-hover:text-indigo-400 transition-colors">
                    <button
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className="text-left focus:outline-none after:absolute after:inset-0 after:rounded-2xl"
                    >
                      {item.title}
                    </button>
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">{item.subtitle}</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover:translate-x-1 group-hover:text-indigo-600 transition-all" aria-hidden="true" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { CareerAreaId, StudentProfile, InternshipsJobsData, JobListing, JobApplicationStatus } from '../types';
import { 
  Building2, 
  Sparkles, 
  Bookmark, 
  BookmarkCheck, 
  ExternalLink, 
  Calendar, 
  MapPin, 
  CheckCircle2, 
  AlertCircle, 
  Search,
  CheckSquare,
  Square,
  FileText,
  Info,
  DollarSign,
  ShieldCheck
} from 'lucide-react';
import { LoadingState, ErrorState, EmptyState } from './UIStates';
import { parseJsonApiResponse } from '../utils/apiResponse';

interface InternshipsViewProps {
  onSelectTab: (tab: CareerAreaId) => void;
  profile: StudentProfile;
}

const STORAGE_KEY_INTERNSHIPS = 'nexora_internships_data';

function normalizeInternshipsData(raw: any): InternshipsJobsData | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.listings)) return null;
  return {
    generatedAt: typeof raw.generatedAt === 'string' ? raw.generatedAt : '',
    listings: raw.listings
      .filter((job: any) => job && typeof job === 'object')
      .map((job: any, idx: number) => ({
        id: typeof job.id === 'string' && job.id.trim() ? job.id : `job-${idx + 1}`,
        title: typeof job.title === 'string' ? job.title : `Role ${idx + 1}`,
        company: typeof job.company === 'string' ? job.company : 'Company',
        roleDescription: typeof job.roleDescription === 'string' ? job.roleDescription : '',
        requiredSkills: Array.isArray(job.requiredSkills) ? job.requiredSkills.map(String) : [],
        preferredSkills: Array.isArray(job.preferredSkills) ? job.preferredSkills.map(String) : [],
        eligibilityCriteria: typeof job.eligibilityCriteria === 'string' ? job.eligibilityCriteria : '',
        locationAndWorkMode: typeof job.locationAndWorkMode === 'string' ? job.locationAndWorkMode : '',
        experienceRequirements: typeof job.experienceRequirements === 'string' ? job.experienceRequirements : '',
        verifiedSalary: typeof job.verifiedSalary === 'string' ? job.verifiedSalary : undefined,
        applicationDeadline: typeof job.applicationDeadline === 'string' ? job.applicationDeadline : undefined,
        applicationUrl: typeof job.applicationUrl === 'string' ? job.applicationUrl : '',
        sourceAndVerifiedDate: typeof job.sourceAndVerifiedDate === 'string' ? job.sourceAndVerifiedDate : '',
        eligibilityAnalysis: {
          requirementsMet: Array.isArray(job.eligibilityAnalysis?.requirementsMet) ? job.eligibilityAnalysis.requirementsMet.map(String) : [],
          requirementsNotMet: Array.isArray(job.eligibilityAnalysis?.requirementsNotMet) ? job.eligibilityAnalysis.requirementsNotMet.map(String) : [],
          missingInformation: Array.isArray(job.eligibilityAnalysis?.missingInformation) ? job.eligibilityAnalysis.missingInformation.map(String) : [],
          skillsToImprove: Array.isArray(job.eligibilityAnalysis?.skillsToImprove) ? job.eligibilityAnalysis.skillsToImprove.map(String) : [],
        },
        preparationTasks: Array.isArray(job.preparationTasks) ? job.preparationTasks.map(String) : [],
        saved: Boolean(job.saved),
        status: typeof job.status === 'string' ? job.status : 'Interested',
        notes: typeof job.notes === 'string' ? job.notes : '',
        isExpired: Boolean(job.isExpired),
      })) as JobListing[],
  };
}

export function InternshipsView({ onSelectTab, profile }: InternshipsViewProps) {
  const [internshipsData, setInternshipsData] = useState<InternshipsJobsData | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_INTERNSHIPS);
    if (saved) {
      try {
        return normalizeInternshipsData(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse saved internships data', e);
      }
    }
    return null;
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filters state
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [savedOnly, setSavedOnly] = useState<boolean>(false);

  // Notes editing modal state
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [tempNotes, setTempNotes] = useState<string>('');

  // Save internships data to localStorage whenever it updates
  useEffect(() => {
    if (internshipsData) {
      localStorage.setItem(STORAGE_KEY_INTERNSHIPS, JSON.stringify(internshipsData));
    }
  }, [internshipsData]);

  const handleFetchListings = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      let discoveryAnalysis = null;
      const savedDiscovery = localStorage.getItem('nexora_career_discovery');
      if (savedDiscovery) {
        try { discoveryAnalysis = JSON.parse(savedDiscovery); } catch (e) {}
      }

      const res = await fetch('/api/career/internships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentProfile: profile,
          ...(discoveryAnalysis ? { discoveryAnalysis } : {}),
        }),
      });

      const data = await parseJsonApiResponse(res, 'Failed to discover internships and jobs.');

      const normalized = normalizeInternshipsData({
        ...data.internshipsData,
        generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
      if (!normalized) {
        throw new Error('Received an incomplete internship listings structure from AI server.');
      }
      setInternshipsData(normalized);
    } catch (err: any) {
      setError(err.message || 'An error occurred while communicating with the AI server.');
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle save job
  const handleToggleSave = (id: string) => {
    if (!internshipsData) return;
    const updated = internshipsData.listings.map((job) => {
      if (job.id === id) {
        return { ...job, saved: !job.saved };
      }
      return job;
    });
    setInternshipsData({ ...internshipsData, listings: updated });
  };

  // Update application status
  const handleUpdateStatus = (id: string, status: JobApplicationStatus) => {
    if (!internshipsData) return;
    const updated = internshipsData.listings.map((job) => {
      if (job.id === id) {
        return { ...job, status };
      }
      return job;
    });
    setInternshipsData({ ...internshipsData, listings: updated });
  };

  // Save notes
  const handleSaveNotes = (id: string) => {
    if (!internshipsData) return;
    const updated = internshipsData.listings.map((job) => {
      if (job.id === id) {
        return { ...job, notes: tempNotes.trim() };
      }
      return job;
    });
    setInternshipsData({ ...internshipsData, listings: updated });
    setEditingJobId(null);
    setTempNotes('');
  };

  // Filter and search logic (excluding expired vacancies)
  const filteredListings = internshipsData?.listings
    ? internshipsData.listings.filter((job) => {
        if (job.isExpired) return false;
        if (savedOnly && !job.saved) return false;
        if (statusFilter !== 'All' && job.status !== statusFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesTitle = job.title.toLowerCase().includes(q);
          const matchesCompany = job.company.toLowerCase().includes(q);
          const matchesSkills = job.requiredSkills.some(s => s.toLowerCase().includes(q));
          if (!matchesTitle && !matchesCompany && !matchesSkills) return false;
        }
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
              <Building2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>Internships & Jobs Module</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Software Engineering Internships & Entry-Level Jobs
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              Matched against your profile: <span className="font-semibold text-white">{profile.degree} in {profile.branch}</span> ({profile.currentYear}), targeting <span className="font-semibold text-white">{profile.targetRole || 'Software Engineering'}</span>.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              onClick={handleFetchListings}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-semibold text-slate-950 bg-white hover:bg-indigo-50 disabled:opacity-50 rounded-xl shadow-lg transition-all"
            >
              <Sparkles className="w-4 h-4 text-indigo-600" />
              {isLoading ? 'Discovering Jobs...' : internshipsData ? 'Refresh Job Board' : 'Discover Internships & Jobs'}
            </button>
          </div>
        </div>
      </div>

      {/* Filters and Search Bar */}
      {internshipsData && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <label htmlFor="jobs-search-input" className="sr-only">Search internships and jobs</label>
              <input
                id="jobs-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search jobs by title, company, or required skill..."
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="button"
              aria-pressed={savedOnly}
              onClick={() => setSavedOnly(!savedOnly)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border transition-colors ${
                savedOnly
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              <Bookmark className="w-4 h-4" aria-hidden="true" />
              <span>Saved Only</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <label htmlFor="jobs-stage-filter" className="text-xs font-semibold text-slate-600 dark:text-slate-400">Application Stage:</label>
              <select
                id="jobs-stage-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Stages</option>
                <option value="Interested">Interested</option>
                <option value="Applied">Applied</option>
                <option value="Assessment">Assessment</option>
                <option value="Interview">Interview</option>
                <option value="Rejected">Rejected</option>
                <option value="Selected">Selected</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {isLoading && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-16 shadow-sm">
          <LoadingState message="Discovering verified software engineering internships and entry-level jobs matching your profile..." />
        </div>
      )}

      {error && (
        <ErrorState title="Job Board Discovery Failed" message={error} onRetry={handleFetchListings} />
      )}

      {!isLoading && !error && !internshipsData && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto">
            <Building2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">No Job Listings Discovered Yet</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Click <span className="font-semibold text-indigo-700 dark:text-indigo-400">"Discover Internships & Jobs"</span> above to load verified career listings.
            </p>
          </div>
          <button
            type="button"
            onClick={handleFetchListings}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors shadow-sm"
          >
            Discover Listings Now
          </button>
        </div>
      )}

      {!isLoading && !error && internshipsData && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              AI-Generated Job Suggestions (Unverified Live Status) ({filteredListings.length})
            </h3>
            <span className="text-xs text-amber-800 dark:text-amber-300 font-medium">Verify availability on company career pages</span>
          </div>

          <div className="grid grid-cols-1 gap-6">
            {filteredListings.map((job) => (
              <div
                key={job.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6 hover:border-indigo-500/40 transition-colors"
              >
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-md">
                        {job.company}
                      </span>
                      {job.verifiedSalary && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded-md flex items-center gap-1">
                          <DollarSign className="w-3 h-3" aria-hidden="true" />
                          {job.verifiedSalary}
                        </span>
                      )}
                    </div>
                    <h4 className="text-xl font-bold text-slate-900 dark:text-slate-100 pt-1">{job.title}</h4>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-1">
                      <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />{job.locationAndWorkMode}</span>
                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />Deadline: {job.applicationDeadline || 'Rolling'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleSave(job.id)}
                      className={`p-2.5 rounded-xl transition-colors ${
                        job.saved 
                          ? 'bg-indigo-600 text-white' 
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                      aria-label="Save Job"
                      aria-pressed={job.saved}
                    >
                      {job.saved ? <BookmarkCheck className="w-5 h-5" aria-hidden="true" /> : <Bookmark className="w-5 h-5" aria-hidden="true" />}
                    </button>

                    <select
                      aria-label={`Application status for ${job.title} at ${job.company}`}
                      value={job.status}
                      onChange={(e) => handleUpdateStatus(job.id, e.target.value as JobApplicationStatus)}
                      className="px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Interested">Interested</option>
                      <option value="Applied">Applied</option>
                      <option value="Assessment">Assessment</option>
                      <option value="Interview">Interview</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Selected">Selected</option>
                    </select>
                  </div>
                </div>

                {/* Description & Skills */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 space-y-4">
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{job.roleDescription}</p>
                    
                    <div className="space-y-2">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Required Skills</h5>
                      <div className="flex flex-wrap gap-1.5">
                        {job.requiredSkills.map((skill) => (
                          <span key={skill} className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-medium">
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Eligibility Analysis */}
                    {job.eligibilityAnalysis && (
                      <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-2xl space-y-3">
                        <h5 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                          <span>Eligibility & Skill Gap Analysis</span>
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div className="space-y-1">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">Requirements Met:</span>
                            <ul className="space-y-1">
                              {job.eligibilityAnalysis.requirementsMet.map((item, idx) => (
                                <li key={idx} className="flex items-start gap-1.5 text-slate-700 dark:text-slate-300">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" aria-hidden="true" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div className="space-y-1">
                            <span className="font-semibold text-amber-800 dark:text-amber-400">Skills to Improve:</span>
                            <ul className="space-y-1">
                              {job.eligibilityAnalysis.skillsToImprove.map((item, idx) => (
                                <li key={idx} className="flex items-start gap-1.5 text-slate-700 dark:text-slate-300">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" aria-hidden="true" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Preparation Tasks & Notes */}
                  <div className="space-y-4 p-5 bg-indigo-50/30 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 rounded-2xl">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Preparation Tasks</h5>
                    <ul className="space-y-2">
                      {job.preparationTasks.map((task, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" aria-hidden="true" />
                          <span>{task}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-4 border-t border-indigo-100 dark:border-indigo-900/40 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Application Notes</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingJobId(job.id);
                            setTempNotes(job.notes || '');
                          }}
                          className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-400 hover:underline"
                        >
                          {job.notes ? 'Edit Notes' : 'Add Notes'}
                        </button>
                      </div>
                      {job.notes ? (
                        <p className="text-xs text-slate-700 dark:text-slate-300 italic bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-indigo-100 dark:border-indigo-900">{job.notes}</p>
                      ) : (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">No notes recorded yet.</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer Apply & Source */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                  <span className="text-slate-600 dark:text-slate-400">Source: {job.sourceAndVerifiedDate}</span>
                  <a
                    href={/^https?:\/\//i.test(job.applicationUrl || '') ? job.applicationUrl : '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (!/^https?:\/\//i.test(job.applicationUrl || '')) {
                        e.preventDefault();
                      }
                    }}
                    className="flex items-center gap-1.5 px-5 py-2.5 font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-sm transition-colors w-fit"
                  >
                    <span>Apply on Company Career Page</span>
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  </a>
                </div>

                {/* Inline Editing Panel for Notes */}
                {editingJobId === job.id && (
                  <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between">
                      <label htmlFor={`job-notes-${job.id}`} className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">Application Notes</label>
                      <button type="button" aria-label="Close application notes editor" onClick={() => setEditingJobId(null)} className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-1">&times;</button>
                    </div>
                    <textarea
                      id={`job-notes-${job.id}`}
                      rows={3}
                      value={tempNotes}
                      onChange={(e) => setTempNotes(e.target.value)}
                      placeholder="Record interview notes, referral contacts, or status reminders..."
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setEditingJobId(null)} className="px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300">Cancel</button>
                      <button type="button" onClick={() => handleSaveNotes(job.id)} className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg">Save Notes</button>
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

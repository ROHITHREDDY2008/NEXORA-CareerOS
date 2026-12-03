import React, { useState, useEffect } from 'react';
import { CareerAreaId, StudentProfile, OpportunitiesData, OpportunityItem, OpportunityCategory, ApplicationStatus } from '../types';
import { 
  Briefcase, 
  Sparkles, 
  Bookmark, 
  BookmarkCheck, 
  ExternalLink, 
  Calendar, 
  MapPin, 
  Building2, 
  CheckCircle2, 
  AlertCircle, 
  Filter, 
  Search,
  ShieldCheck,
  Info
} from 'lucide-react';
import { LoadingState, ErrorState, EmptyState } from './UIStates';

interface OpportunitiesViewProps {
  onSelectTab: (tab: CareerAreaId) => void;
  profile: StudentProfile;
}

const STORAGE_KEY_OPPS = 'nexora_opportunities_data';

export function OpportunitiesView({ onSelectTab, profile }: OpportunitiesViewProps) {
  const [oppsData, setOppsData] = useState<OpportunitiesData | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_OPPS);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved opportunities', e);
      }
    }
    return null;
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filters state
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [savedOnly, setSavedOnly] = useState<boolean>(false);

  // Save opportunities data to localStorage whenever it updates
  useEffect(() => {
    if (oppsData) {
      localStorage.setItem(STORAGE_KEY_OPPS, JSON.stringify(oppsData));
    }
  }, [oppsData]);

  const handleFetchOpportunities = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/career/opportunities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentProfile: profile }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to discover opportunities.');
      }

      setOppsData({
        ...data.opportunitiesData,
        generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred while communicating with the AI server.');
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle save opportunity
  const handleToggleSave = (id: string) => {
    if (!oppsData) return;
    const updated = oppsData.opportunities.map((opp) => {
      if (opp.id === id) {
        return { ...opp, saved: !opp.saved };
      }
      return opp;
    });
    setOppsData({ ...oppsData, opportunities: updated });
  };

  // Update application status
  const handleUpdateStatus = (id: string, status: ApplicationStatus) => {
    if (!oppsData) return;
    const updated = oppsData.opportunities.map((opp) => {
      if (opp.id === id) {
        return { ...opp, status };
      }
      return opp;
    });
    setOppsData({ ...oppsData, opportunities: updated });
  };

  // Filter and search logic (excluding expired opportunities)
  const filteredOpportunities = oppsData?.opportunities
    ? oppsData.opportunities.filter((opp) => {
        if (opp.isExpired) return false;
        if (savedOnly && !opp.saved) return false;
        if (categoryFilter !== 'All' && opp.category !== categoryFilter) return false;
        if (statusFilter !== 'All' && opp.status !== statusFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesTitle = opp.title.toLowerCase().includes(q);
          const matchesOrganizer = opp.organizer.toLowerCase().includes(q);
          const matchesSkills = opp.eligibilityRequirements.toLowerCase().includes(q);
          if (!matchesTitle && !matchesOrganizer && !matchesSkills) return false;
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
              <Briefcase className="w-3.5 h-3.5 text-indigo-400" />
              <span>Opportunities Module & Verified Event Board</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Global Hackathons, Internships & Competitions
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              Matched against your verified profile: <span className="font-semibold text-white">{profile.degree} in {profile.branch}</span> ({profile.currentYear}).
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              onClick={handleFetchOpportunities}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-semibold text-slate-950 bg-white hover:bg-indigo-50 disabled:opacity-50 rounded-xl shadow-lg transition-all"
            >
              <Sparkles className="w-4 h-4 text-indigo-600" />
              {isLoading ? 'Discovering Opportunities...' : oppsData ? 'Refresh Opportunities' : 'Discover Opportunities'}
            </button>
          </div>
        </div>
      </div>

      {/* Filters and Search Bar */}
      {oppsData && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search opportunities by title, organizer, or keywords..."
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Saved Only Toggle */}
            <button
              onClick={() => setSavedOnly(!savedOnly)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border transition-colors ${
                savedOnly
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              <Bookmark className="w-4 h-4" />
              <span>Saved Only</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            {/* Category Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Category:</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Categories</option>
                <option value="Hackathon">Hackathon</option>
                <option value="Internship">Internship</option>
                <option value="Scholarship">Scholarship</option>
                <option value="Competition">Competition</option>
                <option value="Workshop">Workshop</option>
              </select>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Statuses</option>
                <option value="Interested">Interested</option>
                <option value="Applied">Applied</option>
                <option value="Shortlisted">Shortlisted</option>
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
          <LoadingState message="Discovering verified active hackathons, internships, and competitions matching your academic profile..." />
        </div>
      )}

      {error && (
        <ErrorState title="Opportunities Discovery Failed" message={error} onRetry={handleFetchOpportunities} />
      )}

      {!isLoading && !error && !oppsData && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto">
            <Briefcase className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">No Opportunities Discovered Yet</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click <span className="font-semibold text-indigo-600 dark:text-indigo-400">"Discover Opportunities"</span> above to load verified global student listings.
            </p>
          </div>
          <button
            onClick={handleFetchOpportunities}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors shadow-sm"
          >
            Discover Opportunities Now
          </button>
        </div>
      )}

      {!isLoading && !error && oppsData && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              AI-Generated Opportunity Suggestions (Unverified Live Status) ({filteredOpportunities.length})
            </h3>
            <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Verify deadlines & status on official links</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredOpportunities.map((opp) => (
              <div
                key={opp.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 shadow-sm flex flex-col justify-between space-y-6 hover:border-indigo-500/40 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-md">
                      {opp.category}
                    </span>
                    <button
                      onClick={() => handleToggleSave(opp.id)}
                      className={`p-2 rounded-xl transition-colors ${
                        opp.saved 
                          ? 'bg-indigo-600 text-white' 
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                      }`}
                      aria-label="Save Opportunity"
                    >
                      {opp.saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{opp.organizer}</span>
                    </div>
                    <h4 className="text-lg font-bold text-slate-900 dark:text-slate-100">{opp.title}</h4>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400 pt-1">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Deadline: {opp.deadline}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-indigo-500" />
                      <span>{opp.locationOrOnline}</span>
                    </div>
                  </div>

                  {/* Match Explanation */}
                  <div className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                    opp.isMatch 
                      ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200' 
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 text-slate-700 dark:text-slate-300'
                  }`}>
                    <div className="font-bold flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>Profile Match Analysis:</span>
                    </div>
                    <p className="leading-relaxed">{opp.matchExplanation}</p>
                  </div>

                  <div className="space-y-1 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Eligibility:</span> {opp.eligibilityRequirements}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                  <select
                    value={opp.status}
                    onChange={(e) => handleUpdateStatus(opp.id, e.target.value as ApplicationStatus)}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Interested">Interested</option>
                    <option value="Applied">Applied</option>
                    <option value="Shortlisted">Shortlisted</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Selected">Selected</option>
                  </select>

                  <a
                    href={opp.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition-colors"
                  >
                    <span>Apply Official</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

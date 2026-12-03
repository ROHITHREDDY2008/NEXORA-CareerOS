import React, { useState, useEffect } from 'react';
import { CareerAreaId, StudentProfile, ProfessionalIdentityData, ResumeData, LinkedInData, PortfolioData, InterviewPrepData, InterviewQuestion } from '../types';
import { 
  UserCheck, 
  Sparkles, 
  FileText, 
  Linkedin, 
  FolderGit2, 
  MessageSquare, 
  Upload, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink, 
  Send,
  RefreshCw,
  Info
} from 'lucide-react';
import { LoadingState, ErrorState, EmptyState } from './UIStates';

interface IdentityViewProps {
  onSelectTab: (tab: CareerAreaId) => void;
  profile: StudentProfile;
}

const STORAGE_KEY_IDENTITY = 'nexora_professional_identity';

export function IdentityView({ onSelectTab, profile }: IdentityViewProps) {
  const [identityData, setIdentityData] = useState<ProfessionalIdentityData>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_IDENTITY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved professional identity data', e);
      }
    }
    return {
      resume: {
        education: `${profile.degree} in ${profile.branch}, ${profile.university} (${profile.currentYear})`,
        skills: profile.skills || [],
        projectsText: 'Built full-stack web applications using React, TypeScript, and Node.js.',
        experienceText: 'Student Developer working on academic and open-source projects.',
        achievementsText: 'Dean s List Scholar, Hackathon Participant.',
      },
      linkedin: {
        profileUrl: 'https://linkedin.com/in/student-profile',
        headline: `${profile.targetRole || 'Software Engineering Student'} | ${profile.branch}`,
        aboutSection: 'Passionate engineering undergraduate building scalable web applications and AI systems.',
      },
      portfolio: {
        portfolioUrl: 'https://my-portfolio-site.com',
      },
    };
  });

  const [activeSubTab, setActiveSubTab] = useState<'resume' | 'linkedin' | 'portfolio' | 'interview'>('resume');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Resume PDF upload state
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfUploadError, setPdfUploadError] = useState<string | null>(null);

  // Interview answer input state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedbackLoading, setFeedbackLoading] = useState<Record<string, boolean>>({});

  // Save to localStorage whenever identityData changes
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_IDENTITY, JSON.stringify(identityData));
  }, [identityData]);

  // Handle PDF file upload and validation
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPdfUploadError(null);
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setPdfUploadError('Invalid file format. Please upload a PDF file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPdfUploadError('File size exceeds 5MB limit. Please upload a smaller PDF.');
      return;
    }

    setPdfFile(file);
    // Secure text extraction simulation / mock reader
    const reader = new FileReader();
    reader.onload = () => {
      setIdentityData({
        ...identityData,
        resume: {
          ...identityData.resume,
          rawText: `[Extracted from PDF: ${file.name}]\nEducation: ${identityData.resume.education}\nSkills: ${identityData.resume.skills.join(', ')}\nProjects: ${identityData.resume.projectsText}`,
        },
      });
    };
    reader.readAsDataURL(file);
  };

  // Analyze Resume with Gemini
  const handleAnalyzeResume = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/career/resume/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentProfile: profile,
          resumeData: identityData.resume,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze resume.');
      }

      setIdentityData({
        ...identityData,
        resume: {
          ...identityData.resume,
          analysis: data.resumeAnalysis,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred while analyzing resume.');
    } finally {
      setIsLoading(false);
    }
  };

  // Export Resume as Markdown/Text file
  const handleExportResume = () => {
    const r = identityData.resume;
    const content = `# Resume: ${profile.name}
Target Role: ${profile.targetRole}
Email: ${profile.email}

## Education
${r.education}

## Skills
${r.skills.join(', ')}

## Projects
${r.projectsText}

## Experience
${r.experienceText}

## Achievements
${r.achievementsText}
`;

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${profile.name.replace(/\s+/g, '_')}_Resume.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Optimize LinkedIn Profile
  const handleOptimizeLinkedIn = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/career/linkedin/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentProfile: profile,
          linkedinData: identityData.linkedin,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to optimize LinkedIn profile.');
      }

      setIdentityData({
        ...identityData,
        linkedin: {
          ...identityData.linkedin,
          suggestions: data.linkedinSuggestions,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred while optimizing LinkedIn.');
    } finally {
      setIsLoading(false);
    }
  };

  // Generate Interview Questions
  const handleGenerateInterview = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/career/interview/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentProfile: profile }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate interview questions.');
      }

      setIdentityData({
        ...identityData,
        interviewPrep: data.interviewPrep,
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred while generating interview questions.');
    } finally {
      setIsLoading(false);
    }
  };

  // Submit Answer for Feedback
  const handleSubmitAnswer = async (questionId: string, questionText: string) => {
    const ans = answers[questionId];
    if (!ans || !ans.trim() || feedbackLoading[questionId]) return;

    setFeedbackLoading({ ...feedbackLoading, [questionId]: true });
    try {
      const res = await fetch('/api/career/interview/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentProfile: profile,
          question: questionText,
          answer: ans,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (identityData.interviewPrep) {
        const updatedQuestions = identityData.interviewPrep.questions.map((q) => {
          if (q.id === questionId) {
            return { ...q, userAnswer: ans, feedback: data.feedback };
          }
          return q;
        });
        setIdentityData({
          ...identityData,
          interviewPrep: {
            ...identityData.interviewPrep,
            questions: updatedQuestions,
          },
        });
      }
    } catch (err: any) {
      alert('Failed to get feedback: ' + err.message);
    } finally {
      setFeedbackLoading({ ...feedbackLoading, [questionId]: false });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-8 sm:p-10 text-white shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 border border-indigo-500/30 rounded-full text-indigo-300 text-xs font-semibold tracking-wide">
              <UserCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>Professional Identity & Personal Branding Module</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Resume Optimizer, LinkedIn & Interview Prep
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              Craft your professional footprint for <span className="font-semibold text-white">{profile.targetRole || 'Your Target Career'}</span>.
            </p>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm w-fit">
        <button
          onClick={() => setActiveSubTab('resume')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-xl transition-colors ${
            activeSubTab === 'resume' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Resume Analyzer</span>
        </button>
        <button
          onClick={() => setActiveSubTab('linkedin')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-xl transition-colors ${
            activeSubTab === 'linkedin' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Linkedin className="w-4 h-4" />
          <span>LinkedIn Optimizer</span>
        </button>
        <button
          onClick={() => setActiveSubTab('portfolio')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-xl transition-colors ${
            activeSubTab === 'portfolio' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <FolderGit2 className="w-4 h-4" />
          <span>Portfolio Guidance</span>
        </button>
        <button
          onClick={() => setActiveSubTab('interview')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-xl transition-colors ${
            activeSubTab === 'interview' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Interview Coach</span>
        </button>
      </div>

      {/* 1. Resume Analyzer Sub-Tab */}
      {activeSubTab === 'resume' && (
        <div className="space-y-8 animate-in fade-in duration-300">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Resume Builder & AI Analyzer</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Upload your PDF resume or edit details directly to receive AI feedback</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleExportResume}
                  className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Export Resume (.md)</span>
                </button>
                <button
                  onClick={handleAnalyzeResume}
                  disabled={isLoading}
                  className="flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-sm transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isLoading ? 'Analyzing...' : 'Analyze Resume'}</span>
                </button>
              </div>
            </div>

            {/* PDF Upload Box */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Upload Resume (PDF only, max 5MB)</label>
              <div className="flex items-center gap-4 p-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl bg-slate-50/50 dark:bg-slate-800/40">
                <Upload className="w-6 h-6 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <div className="flex-1">
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={handleFileUpload}
                    className="text-xs text-slate-500 dark:text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 dark:file:bg-indigo-950/60 dark:file:text-indigo-300 hover:file:bg-indigo-100 cursor-pointer"
                  />
                  {pdfFile && <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">Uploaded: {pdfFile.name}</p>}
                  {pdfUploadError && <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">{pdfUploadError}</p>}
                </div>
              </div>
            </div>

            {/* Resume Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Education</label>
                <textarea
                  rows={2}
                  value={identityData.resume.education}
                  onChange={(e) => setIdentityData({ ...identityData, resume: { ...identityData.resume, education: e.target.value } })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Projects Summary</label>
                <textarea
                  rows={2}
                  value={identityData.resume.projectsText}
                  onChange={(e) => setIdentityData({ ...identityData, resume: { ...identityData.resume, projectsText: e.target.value } })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Experience</label>
                <textarea
                  rows={2}
                  value={identityData.resume.experienceText}
                  onChange={(e) => setIdentityData({ ...identityData, resume: { ...identityData.resume, experienceText: e.target.value } })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Achievements & Awards</label>
                <textarea
                  rows={2}
                  value={identityData.resume.achievementsText}
                  onChange={(e) => setIdentityData({ ...identityData, resume: { ...identityData.resume, achievementsText: e.target.value } })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Resume Analysis Results */}
            {identityData.resume.analysis && (
              <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-6">
                <h4 className="text-sm font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">AI Resume Analysis Results</h4>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="p-5 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 rounded-2xl space-y-3">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">Strengths</h5>
                    <ul className="space-y-1.5">
                      {identityData.resume.analysis.strengths.map((s, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-5 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-2xl space-y-3">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">Missing Sections</h5>
                    <ul className="space-y-1.5">
                      {identityData.resume.analysis.missingSections.map((m, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                          <span>{m}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-5 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/50 rounded-2xl space-y-3">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">Tailored Suggestions</h5>
                    <ul className="space-y-1.5">
                      {identityData.resume.analysis.tailoredSuggestions.map((t, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. LinkedIn Profile Optimization Sub-Tab */}
      {activeSubTab === 'linkedin' && (
        <div className="space-y-8 animate-in fade-in duration-300">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">LinkedIn Profile Optimization</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Review and optimize your headline and About section for recruiter visibility</p>
              </div>
              <button
                onClick={handleOptimizeLinkedIn}
                disabled={isLoading}
                className="flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-sm transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isLoading ? 'Optimizing...' : 'Generate LinkedIn Suggestions'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">LinkedIn Profile URL</label>
                <input
                  type="url"
                  value={identityData.linkedin.profileUrl}
                  onChange={(e) => setIdentityData({ ...identityData, linkedin: { ...identityData.linkedin, profileUrl: e.target.value } })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Headline</label>
                <input
                  type="text"
                  value={identityData.linkedin.headline}
                  onChange={(e) => setIdentityData({ ...identityData, linkedin: { ...identityData.linkedin, headline: e.target.value } })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">About Section</label>
              <textarea
                rows={4}
                value={identityData.linkedin.aboutSection}
                onChange={(e) => setIdentityData({ ...identityData, linkedin: { ...identityData.linkedin, aboutSection: e.target.value } })}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {identityData.linkedin.suggestions && identityData.linkedin.suggestions.length > 0 && (
              <div className="p-5 bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">AI Optimization Suggestions</h4>
                <ul className="space-y-2">
                  {identityData.linkedin.suggestions.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Portfolio Guidance Sub-Tab */}
      {activeSubTab === 'portfolio' && (
        <div className="space-y-8 animate-in fade-in duration-300">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Portfolio Guidance & Showcase</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Record your portfolio URL and showcase completed projects from the Build module</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Personal Portfolio Website URL</label>
              <input
                type="url"
                value={identityData.portfolio.portfolioUrl}
                onChange={(e) => setIdentityData({ ...identityData, portfolio: { ...identityData.portfolio, portfolioUrl: e.target.value } })}
                placeholder="https://my-portfolio-site.com"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="p-5 bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 rounded-2xl space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Portfolio Best Practices</h4>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />Include live working demo links for all completed build projects.</li>
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />Provide clear README instructions and architecture diagrams in your GitHub repositories.</li>
                <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />Highlight problem statements, technical challenges faced, and measurable impacts.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 4. Interview Coach Sub-Tab */}
      {activeSubTab === 'interview' && (
        <div className="space-y-8 animate-in fade-in duration-300">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">AI Interview Coach & Mock Practice</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Practice role-specific technical and behavioral questions with instant AI feedback</p>
              </div>
              <button
                onClick={handleGenerateInterview}
                disabled={isLoading}
                className="flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-sm transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isLoading ? 'Generating Questions...' : 'Generate Practice Questions'}</span>
              </button>
            </div>

            {!identityData.interviewPrep && (
              <div className="p-12 text-center space-y-3">
                <p className="text-xs text-slate-500">No interview questions generated yet. Click above to start practicing.</p>
              </div>
            )}

            {identityData.interviewPrep && (
              <div className="space-y-6">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Target Role: <strong className="text-slate-900 dark:text-slate-100">{identityData.interviewPrep.role}</strong></span>
                  <span>Generated at {identityData.interviewPrep.generatedAt}</span>
                </div>

                <div className="space-y-6">
                  {identityData.interviewPrep.questions.map((q, idx) => (
                    <div key={q.id} className="p-6 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-2xl space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-md">
                          {q.type} Question 0{idx + 1}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{q.question}</h4>

                      <div className="space-y-2">
                        <textarea
                          rows={3}
                          value={answers[q.id] || q.userAnswer || ''}
                          onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                          placeholder="Type your structured answer here..."
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <div className="flex justify-end">
                          <button
                            onClick={() => handleSubmitAnswer(q.id, q.question)}
                            disabled={feedbackLoading[q.id]}
                            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors shadow-sm"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{feedbackLoading[q.id] ? 'Evaluating...' : 'Submit for AI Feedback'}</span>
                          </button>
                        </div>
                      </div>

                      {q.feedback && (
                        <div className="p-4 bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50 rounded-xl space-y-1">
                          <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>AI Coach Feedback:</span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{q.feedback}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

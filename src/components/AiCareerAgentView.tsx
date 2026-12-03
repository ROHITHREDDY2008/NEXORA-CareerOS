import React, { useState, useEffect } from 'react';
import { StudentProfile } from '../types';
import { 
  Sparkles, 
  Send, 
  Bot, 
  User, 
  RefreshCw, 
  AlertCircle, 
  Trash2, 
  Calendar, 
  CheckCircle2, 
  Compass, 
  Map, 
  BookOpen, 
  Wrench, 
  Briefcase, 
  UserCheck, 
  Building2 
} from 'lucide-react';
import { LoadingState } from './UIStates';

interface AiCareerAgentViewProps {
  profile: StudentProfile;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

const STORAGE_KEY_CHAT = 'nexora_ai_agent_history';

export function AiCareerAgentView({ profile }: AiCareerAgentViewProps) {
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_CHAT);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse chat history', e);
      }
    }
    return [
      {
        role: 'assistant',
        content: `Hello ${profile.name}! I am your Nexora AI Career Agent, the central intelligence layer connecting all your CareerOS modules. I have synthesized your student profile (${profile.degree} in ${profile.branch}), roadmap, learning progress, portfolio projects, and active job applications. How can I assist with your career acceleration today?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];
  });

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Save chat history to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_CHAT, JSON.stringify(messages));
  }, [messages]);

  // Aggregate all module contexts from localStorage
  const getAggregatedContext = () => {
    try {
      const discovery = localStorage.getItem('nexora_career_discovery');
      const roadmap = localStorage.getItem('nexora_career_roadmap');
      const learn = localStorage.getItem('nexora_weekly_learning_plan');
      const build = localStorage.getItem('nexora_build_projects');
      const opportunities = localStorage.getItem('nexora_opportunities_data');
      const identity = localStorage.getItem('nexora_professional_identity');
      const internships = localStorage.getItem('nexora_internships_data');

      return {
        profile,
        discoveryAnalysis: discovery ? JSON.parse(discovery) : null,
        careerRoadmap: roadmap ? JSON.parse(roadmap) : null,
        learningPlan: learn ? JSON.parse(learn) : null,
        buildPortfolio: build ? JSON.parse(build) : null,
        opportunities: opportunities ? JSON.parse(opportunities) : null,
        professionalIdentity: identity ? JSON.parse(identity) : null,
        internshipsAndJobs: internships ? JSON.parse(internships) : null,
      };
    } catch (e) {
      console.error('Error aggregating context', e);
      return { profile };
    }
  };

  const handleSendMessage = async (customPrompt?: string) => {
    const promptText = customPrompt || input;
    if (!promptText.trim() || isLoading) return;

    setInput('');
    setError(null);

    const userMsg: Message = {
      role: 'user',
      content: promptText.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const aggregatedContext = getAggregatedContext();
      const res = await fetch('/api/career/ai-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText.trim(),
          studentProfile: profile,
          aggregatedContext,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate AI insight.');
      }

      const assistantMsg: Message = {
        role: 'assistant',
        content: data.text || 'No response returned.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setError(err.message || 'An error occurred connecting to Nexora AI backend.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = () => {
    if (confirm('Are you sure you want to clear your AI Career Agent conversation history?')) {
      const initial: Message[] = [
        {
          role: 'assistant',
          content: `Conversation history cleared. Hello ${profile.name}! I am ready to help you with your career goals again.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ];
      setMessages(initial);
      localStorage.removeItem(STORAGE_KEY_CHAT);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-2xl">
            <Sparkles className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">AI Career Agent (Central Intelligence)</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Connected across all 8 CareerOS modules with persistent memory & progress intelligence</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleClearHistory}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 border border-red-200 dark:border-red-900 rounded-xl transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Gemini Active</span>
          </div>
        </div>
      </div>

      {/* Quick Prompt Suggestions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          'Review my current skill gaps',
          'What is my next best action today?',
          'Generate a weekly career action plan',
          'Prepare me for a technical interview',
        ].map((promptText, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(promptText)}
            disabled={isLoading}
            className="p-3 text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 rounded-2xl text-xs font-medium text-slate-700 dark:text-slate-300 shadow-sm transition-all hover:shadow-md"
          >
            <span className="text-indigo-600 dark:text-indigo-400 block mb-1 font-bold">Query 0{idx + 1}</span>
            <span className="line-clamp-2">{promptText}</span>
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm flex flex-col h-[550px] overflow-hidden">
        {/* Messages List */}
        <div className="flex-1 p-6 overflow-y-auto space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div
                className={`p-2.5 rounded-xl shrink-0 ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400'
                }`}
              >
                {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div
                className={`max-w-[80%] rounded-2xl p-4 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-tr-none'
                    : 'bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-slate-900 dark:text-slate-100 rounded-tl-none'
                }`}
              >
                <div className="whitespace-pre-wrap font-sans">{msg.content}</div>
                <div
                  className={`text-[10px] mt-2 text-right ${
                    msg.role === 'user' ? 'text-indigo-200' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 rounded-xl">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4">
                <LoadingState message="Nexora AI Agent is synthesizing your CareerOS modules..." />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }} className="p-4 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AI Career Agent anything across your roadmap, learn, build, or applications..."
            className="flex-1 px-4 py-3 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 rounded-2xl transition-colors shrink-0 shadow-sm"
          >
            <span>Send</span>
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

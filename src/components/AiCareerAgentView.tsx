import React, { useState, useEffect, useRef } from 'react';
import { StudentProfile } from '../types';
import { 
  Sparkles, 
  Send, 
  Bot, 
  User, 
  AlertCircle, 
  Trash2,
  Square,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import { streamSSEPost } from '../utils/sse';

interface AiCareerAgentViewProps {
  profile: StudentProfile;
}

interface Message {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isStreaming?: boolean;
  status?: 'completed' | 'cancelled';
}

type StreamState = 'idle' | 'generating' | 'completed' | 'cancelled' | 'error';

const STORAGE_KEY_CHAT = 'nexora_ai_agent_history';

export function AiCareerAgentView({ profile }: AiCareerAgentViewProps) {
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_CHAT);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((m: Message) => ({ ...m, isStreaming: false }));
        }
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
  const [streamState, setStreamState] = useState<StreamState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Clean up any active SSE stream when component unmounts
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      inFlightRef.current = false;
    };
  }, []);

  // Save finalized chat history to localStorage
  useEffect(() => {
    const persistable = messages
      .filter((m) => !m.isStreaming || m.content.trim().length > 0)
      .map(({ isStreaming, ...rest }) => rest);
    localStorage.setItem(STORAGE_KEY_CHAT, JSON.stringify(persistable));
  }, [messages]);

  // Smooth auto-scroll as chunks stream in
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isLoading]);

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

  const handleCancelGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  const handleSendMessage = async (customPrompt?: string) => {
    const promptText = customPrompt || input;
    if (!promptText.trim() || isLoading || inFlightRef.current) return;

    inFlightRef.current = true;
    setInput('');
    setError(null);
    setStreamState('generating');
    setIsLoading(true);

    const timestampNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const streamMsgId = `assistant-${Date.now()}`;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: promptText.trim(),
      timestamp: timestampNow,
    };

    const assistantPlaceholder: Message = {
      id: streamMsgId,
      role: 'assistant',
      content: '',
      timestamp: timestampNow,
      isStreaming: true,
    };

    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let streamedText = '';

    try {
      const aggregatedContext = getAggregatedContext();
      const finalEvent = await streamSSEPost({
        url: '/api/career/ai-insight/stream',
        fallbackUrl: '/api/career/ai-insight',
        body: {
          prompt: promptText.trim(),
          studentProfile: profile,
          aggregatedContext,
        },
        signal: controller.signal,
        onChunk: (chunkText) => {
          streamedText += chunkText;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === streamMsgId
                ? { ...m, content: streamedText, isStreaming: true }
                : m
            )
          );
        },
      });

      const finalText = (finalEvent.text || streamedText || 'No response returned.').trim();
      const completedTimestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === streamMsgId
            ? {
                ...m,
                content: finalText,
                timestamp: completedTimestamp,
                isStreaming: false,
                status: 'completed',
              }
            : m
        )
      );
      setStreamState('completed');
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        setStreamState('cancelled');
        setMessages((prev) =>
          prev
            .map((m) =>
              m.id === streamMsgId
                ? m.content.trim().length > 0
                  ? { ...m, isStreaming: false, status: 'cancelled' as const }
                  : null
                : m
            )
            .filter(Boolean) as Message[]
        );
      } else {
        setStreamState('error');
        setError(err?.message || 'An error occurred connecting to Nexora AI backend.');
        setMessages((prev) =>
          prev.filter((m) => !(m.id === streamMsgId && m.content.trim().length === 0))
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightRef.current = false;
      setIsLoading(false);
    }
  };

  const handleClearHistory = () => {
    if (isLoading) {
      handleCancelGeneration();
    }
    const initial: Message[] = [
      {
        role: 'assistant',
        content: `Conversation history cleared. Hello ${profile.name}! I am ready to help you with your career goals again.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];
    setMessages(initial);
    setStreamState('idle');
    setError(null);
    setConfirmingClear(false);
    localStorage.removeItem(STORAGE_KEY_CHAT);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-2xl">
            <Sparkles className="w-7 h-7" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">AI Career Agent (Central Intelligence)</h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">Connected across all 8 CareerOS modules with real-time Gemini streaming & context intelligence</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {confirmingClear ? (
            <div className="flex items-center gap-2" role="group" aria-label="Confirm clearing conversation history">
              <button
                type="button"
                onClick={handleClearHistory}
                className="px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors"
              >
                Confirm Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmingClear(false)}
                className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingClear(true)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 border border-red-200 dark:border-red-900 rounded-xl transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          )}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <span className={`w-2 h-2 rounded-full ${isLoading ? 'bg-indigo-500 animate-ping' : 'bg-emerald-500 animate-pulse'}`} aria-hidden="true" />
            <span>{isLoading ? 'Streaming Active' : 'Gemini Streaming Ready'}</span>
          </div>
        </div>
      </div>

      {/* Quick Prompt Suggestions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          'Review my current skill gaps',
          'What is my next best action today?',
          'Generate a weekly career action plan',
          'Prepare me for a technical interview',
        ].map((promptText, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSendMessage(promptText)}
            disabled={isLoading}
            className="p-3 text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 disabled:opacity-50 disabled:cursor-not-allowed rounded-2xl text-xs font-medium text-slate-700 dark:text-slate-300 shadow-sm transition-all hover:shadow-md"
          >
            <span className="text-indigo-700 dark:text-indigo-400 block mb-1 font-bold">Query 0{idx + 1}</span>
            <span className="line-clamp-2">{promptText}</span>
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm flex flex-col h-[550px] overflow-hidden">
        {/* Status Bar */}
        {streamState !== 'idle' && (
          <div
            role="status"
            aria-live="polite"
            className="px-6 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
          >
            <div className="flex items-center gap-2">
              {streamState === 'generating' && (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span className="font-medium text-indigo-700 dark:text-indigo-300">Generating real-time response...</span>
                </>
              )}
              {streamState === 'completed' && (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <span className="font-medium text-emerald-800 dark:text-emerald-300">Response complete</span>
                </>
              )}
              {streamState === 'cancelled' && (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                  <span className="font-medium text-amber-800 dark:text-amber-300">Generation cancelled</span>
                </>
              )}
              {streamState === 'error' && (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-red-700 dark:text-red-400" aria-hidden="true" />
                  <span className="font-medium text-red-800 dark:text-red-300">Generation failed</span>
                </>
              )}
            </div>
            {isLoading && (
              <button
                type="button"
                onClick={handleCancelGeneration}
                className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/50 border border-red-200 dark:border-red-900 rounded-lg transition-colors"
              >
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        )}

        {/* Messages List */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4" aria-label="AI Career Agent conversation">
          {messages.map((msg, idx) => (
            <div
              key={msg.id || idx}
              data-testid={msg.role === 'assistant' ? 'assistant-message' : 'user-message'}
              className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div
                aria-hidden="true"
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
                {msg.isStreaming && !msg.content ? (
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 py-1">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <span>Nexora AI Agent is synthesizing your CareerOS modules...</span>
                  </div>
                ) : (
                  <div className="whitespace-pre-wrap font-sans">
                    {msg.content}
                    {msg.isStreaming && (
                      <span
                        aria-hidden="true"
                        className="inline-block w-1.5 h-4 ml-1 align-middle bg-indigo-500 animate-pulse rounded-sm"
                      />
                    )}
                  </div>
                )}
                <div
                  className={`text-[10px] mt-2 flex items-center justify-between gap-3 ${
                    msg.role === 'user' ? 'text-indigo-100' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {msg.status === 'cancelled' && (
                    <span className="text-amber-700 dark:text-amber-400 font-medium">Stopped</span>
                  )}
                  <span className="ml-auto">{msg.timestamp}</span>
                </div>
              </div>
            </div>
          ))}

          {error && (
            <div role="alert" aria-live="assertive" className="flex items-center gap-2 p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-800 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Form */}
        <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }} className="p-4 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 sm:gap-3">
          <label htmlFor="ai-agent-prompt-input" className="sr-only">Ask AI Career Agent</label>
          <input
            id="ai-agent-prompt-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            placeholder="Ask AI Career Agent anything across your roadmap, learn, build, or applications..."
            className="flex-1 min-w-0 px-4 py-3 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
          />
          {isLoading ? (
            <button
              type="button"
              onClick={handleCancelGeneration}
              className="flex items-center gap-2 px-4 sm:px-5 py-3 text-sm font-semibold text-white bg-red-600 hover:bg-red-500 rounded-2xl transition-colors shrink-0 shadow-sm"
            >
              <Square className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="flex items-center gap-2 px-4 sm:px-6 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 rounded-2xl transition-colors shrink-0 shadow-sm"
            >
              <span>Send</span>
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

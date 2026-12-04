import path from 'path';
import express, { Express, Response } from 'express';
import { Type } from '@google/genai';
import { PDFParse } from 'pdf-parse';
import { config } from '../config/config.js';
import { ai, generateWithRetry, generateContentStreamWithRetry, sanitizeGeminiError } from '../services/gemini.js';
import { aiResponseCache } from '../cache.js';
import { securityHeaders, apiLimiter } from '../middleware/security.js';

function initSSE(res: Response) {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

function sendSSEEvent(res: Response, payload: Record<string, any>) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function validateStudentProfile(studentProfile: any): string | null {
  if (!studentProfile || typeof studentProfile !== 'object' || Array.isArray(studentProfile)) {
    return 'Incomplete student profile. Please ensure Name, Degree, and Branch are provided.';
  }
  if (
    typeof studentProfile.name !== 'string' || !studentProfile.name.trim() ||
    typeof studentProfile.degree !== 'string' || !studentProfile.degree.trim() ||
    typeof studentProfile.branch !== 'string' || !studentProfile.branch.trim()
  ) {
    return 'Incomplete student profile. Please ensure Name, Degree, and Branch are provided.';
  }
  if (studentProfile.skills !== undefined && !Array.isArray(studentProfile.skills)) {
    return 'Invalid student profile: skills must be an array.';
  }
  if (studentProfile.interests !== undefined && !Array.isArray(studentProfile.interests)) {
    return 'Invalid student profile: interests must be an array.';
  }
  return null;
}

function normalizeHttpUrl(url: any): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item ?? '').trim()).filter(Boolean) : [];
}

function normalizeDiscoverAnalysis(raw: any) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.careerPaths) || raw.careerPaths.length === 0) {
    return null;
  }
  return {
    careerPaths: raw.careerPaths.map((p: any, idx: number) => ({
      title: typeof p?.title === 'string' && p.title.trim() ? p.title.trim() : `Career Path ${idx + 1}`,
      matchReason: typeof p?.matchReason === 'string' ? p.matchReason : '',
    })),
    currentStrengths: toStringArray(raw.currentStrengths),
    missingSkills: toStringArray(raw.missingSkills),
    recommendedNextSteps: toStringArray(raw.recommendedNextSteps),
    matchingCriteriaExplanation: typeof raw.matchingCriteriaExplanation === 'string' ? raw.matchingCriteriaExplanation : '',
    missingProfileInformation: toStringArray(raw.missingProfileInformation),
  };
}

function buildAiInsightRequest(body: any) {
  const { prompt, studentProfile, aggregatedContext } = body || {};
  const systemInstruction = `You are Nexora AI Career Agent, the central intelligence layer of NEXORA CareerOS. You have access to the student's authorized saved data across all 8 modules: Student Profile & Career Discovery, Career Roadmap, Learn & skill progress, Build & project portfolio, Opportunities, Professional Identity, and Internships & Jobs.
RULES:
1. Provide personalized guidance, explain skill gaps, recommend next best actions, generate weekly action plans, and help prepare for interviews.
2. Use ONLY verified information from the provided student profile and aggregated module context. Never invent student achievements, progress, or qualifications.
3. Clearly distinguish verified profile facts from AI suggestions.
4. Explain why recommendations are relevant to the student's career goal.`;

  const userContent = `Student Profile: ${JSON.stringify(studentProfile || {})}
Aggregated CareerOS Context: ${JSON.stringify(aggregatedContext || {})}
Student Query/Prompt: ${prompt || 'Give me my career acceleration status and next best action.'}`;

  return { systemInstruction, userContent };
}

const DISCOVER_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    careerPaths: {
      type: Type.ARRAY,
      description: 'Three suitable career paths matching the profile based strictly on provided data.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Career path title' },
          matchReason: { type: Type.STRING, description: 'Explanation of why this career matches the student actual profile' },
        },
      },
    },
    currentStrengths: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Verified strengths derived strictly from listed skills and degree.',
    },
    missingSkills: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Suggested skills to learn or acquire.',
    },
    recommendedNextSteps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Realistic next steps for the student academic year and degree.',
    },
    matchingCriteriaExplanation: {
      type: Type.STRING,
      description: 'Transparent explanation of matching criteria based on provided profile inputs.',
    },
    missingProfileInformation: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Missing profile information identified (e.g. portfolio link, internship history).',
    },
  },
};

function buildDiscoverRequest(studentProfile: any) {
  const systemInstruction = `You are Nexora Career Discovery AI. You must adhere STRICTLY to these personalization rules:
1. Use ONLY information explicitly provided in the saved student profile. Never invent, assume, or hallucinate technical skills, college rankings, achievements, or experience.
2. Evaluate how the student's actual degree (${studentProfile.degree} in ${studentProfile.branch}), current year (${studentProfile.currentYear}), explicitly stated technical skills (${(studentProfile.skills || []).join(', ')}), areas of interest (${(studentProfile.interests || []).join(', ')}), and preferred career goal (${studentProfile.targetRole}) map to 3 suitable career paths.
3. Explain precisely why each career path matches the student's actual profile data.
4. Separate verified strengths (derived directly from listed skills and degree) from suggested skills to learn.
5. Never recommend specific university electives.
6. Provide a transparent explanation of the matching criteria used based strictly on provided profile inputs.
7. Identify missing profile information instead of guessing.
8. Make next steps realistic for the student's academic year (${studentProfile.currentYear}) and degree (${studentProfile.degree}).
9. Clearly distinguish AI suggestions from verified facts.
Return strictly valid JSON matching the requested schema.`;

  const userContent = `Student Profile for Career Discovery: ${JSON.stringify(studentProfile)}`;
  return { systemInstruction, userContent };
}

export function registerRoutes(app: Express) {
  app.set('trust proxy', 1);
  app.use(securityHeaders);
  app.use(express.json({ limit: '6mb' }));

  app.use('/api/career/', apiLimiter);

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // AI Career Agent Central Intelligence endpoint with aggregated multi-module context
  app.post('/api/career/ai-insight', async (req, res) => {
    try {
      const { prompt, studentProfile } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      if (prompt !== undefined && typeof prompt !== 'string') {
        return res.status(400).json({ error: 'Invalid prompt format.' });
      }
      if (studentProfile !== undefined && (typeof studentProfile !== 'object' || studentProfile === null || Array.isArray(studentProfile))) {
        return res.status(400).json({ error: 'Invalid student profile format.' });
      }

      const { systemInstruction, userContent } = buildAiInsightRequest(req.body);

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
          },
        })
      );

      res.json({ text: response.text || 'No response generated.' });
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Internal server error while generating AI career insight.');
      console.error('Gemini API Error:', msg);
      res.status(500).json({ error: `AI service is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // AI Career Agent SSE Streaming endpoint
  app.post('/api/career/ai-insight/stream', async (req, res) => {
    const { prompt, studentProfile } = req.body || {};
    if (!config.geminiApiKey) {
      return res.status(400).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
    }
    if (prompt !== undefined && typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Invalid prompt format.' });
    }
    if (studentProfile !== undefined && (typeof studentProfile !== 'object' || studentProfile === null || Array.isArray(studentProfile))) {
      return res.status(400).json({ error: 'Invalid student profile format.' });
    }

    let clientDisconnected = false;
    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        abortController.abort();
      }
    });

    initSSE(res);

    try {
      const { systemInstruction, userContent } = buildAiInsightRequest(req.body);
      const stream = await generateContentStreamWithRetry(
        {
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
          },
        },
        abortController.signal
      );

      let accumulatedText = '';
      for await (const chunk of stream) {
        if (clientDisconnected || abortController.signal.aborted || res.writableEnded) {
          break;
        }
        const chunkText = typeof chunk?.text === 'string' ? chunk.text : '';
        if (chunkText) {
          accumulatedText += chunkText;
          sendSSEEvent(res, { type: 'chunk', text: chunkText });
        }
      }

      if (clientDisconnected || abortController.signal.aborted || res.writableEnded) {
        if (!res.writableEnded) res.end();
        return;
      }

      if (!accumulatedText.trim()) {
        sendSSEEvent(res, {
          type: 'error',
          error: 'AI Career Agent returned an empty response. Please try again.',
        });
        res.end();
        return;
      }

      sendSSEEvent(res, { type: 'done', text: accumulatedText });
      res.end();
    } catch (error: any) {
      if (clientDisconnected || abortController.signal.aborted || error?.name === 'AbortError') {
        if (!res.writableEnded) res.end();
        return;
      }
      const msg = sanitizeGeminiError(error, 'Internal server error while streaming AI career insight.');
      console.error('Gemini Streaming API Error:', msg);
      sendSSEEvent(res, {
        type: 'error',
        error: `AI service is temporarily busy or unavailable (${msg}). Please try again shortly.`,
      });
      if (!res.writableEnded) res.end();
    }
  });

  // Career Discovery Analysis endpoint with strict profile-grounding rules
  app.post('/api/career/discover', async (req, res) => {
    try {
      const { studentProfile } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const profileErr = validateStudentProfile(studentProfile);
      if (profileErr) {
        return res.status(400).json({ error: profileErr });
      }

      const cacheKey = aiResponseCache.getCacheKey('/api/career/discover', 'gemini-3.1-flash-lite', req.body);
      const cached = aiResponseCache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      const { systemInstruction, userContent } = buildDiscoverRequest(studentProfile);

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: DISCOVER_RESPONSE_SCHEMA,
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsedAnalysis = JSON.parse(rawText);
      const analysisData = normalizeDiscoverAnalysis(parsedAnalysis);
      if (!analysisData) {
        return res.status(502).json({
          error: 'AI Career Discovery returned an incomplete structure without career paths. Please try again.',
        });
      }
      const payloadToCache = { analysis: analysisData };
      aiResponseCache.set(cacheKey, payloadToCache);
      res.json(payloadToCache);
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Failed to generate career discovery analysis.');
      console.error('Career Discovery API Error:', msg);
      res.status(500).json({ error: `AI Career Discovery is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Career Discovery SSE Streaming endpoint
  app.post('/api/career/discover/stream', async (req, res) => {
    const { studentProfile } = req.body || {};
    if (!config.geminiApiKey) {
      return res.status(400).json({
        error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
    }

    const profileErr = validateStudentProfile(studentProfile);
    if (profileErr) {
      return res.status(400).json({ error: profileErr });
    }

    const cacheKey = aiResponseCache.getCacheKey('/api/career/discover', 'gemini-3.1-flash-lite', req.body);
    const cached = aiResponseCache.get(cacheKey);
    if (cached) {
      initSSE(res);
      sendSSEEvent(res, { type: 'chunk', text: JSON.stringify(cached.analysis), cached: true });
      sendSSEEvent(res, { type: 'done', analysis: cached.analysis, cached: true });
      res.end();
      return;
    }

    let clientDisconnected = false;
    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        abortController.abort();
      }
    });

    initSSE(res);

    try {
      const { systemInstruction, userContent } = buildDiscoverRequest(studentProfile);
      const stream = await generateContentStreamWithRetry(
        {
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: DISCOVER_RESPONSE_SCHEMA,
          },
        },
        abortController.signal
      );

      let accumulatedText = '';
      for await (const chunk of stream) {
        if (clientDisconnected || abortController.signal.aborted || res.writableEnded) {
          break;
        }
        const chunkText = typeof chunk?.text === 'string' ? chunk.text : '';
        if (chunkText) {
          accumulatedText += chunkText;
          sendSSEEvent(res, { type: 'chunk', text: chunkText });
        }
      }

      if (clientDisconnected || abortController.signal.aborted || res.writableEnded) {
        if (!res.writableEnded) res.end();
        return;
      }

      const trimmed = accumulatedText.trim();
      if (!trimmed) {
        sendSSEEvent(res, {
          type: 'error',
          error: 'AI Career Discovery returned an empty response. Please try again.',
        });
        res.end();
        return;
      }

      let analysisData: any;
      try {
        analysisData = JSON.parse(trimmed);
      } catch {
        sendSSEEvent(res, {
          type: 'error',
          error: 'Received an incomplete or malformed structured response from AI Career Discovery. Please try again.',
        });
        res.end();
        return;
      }

      const normalizedAnalysis = normalizeDiscoverAnalysis(analysisData);
      if (!normalizedAnalysis) {
        sendSSEEvent(res, {
          type: 'error',
          error: 'AI Career Discovery response was missing required structured fields. Please try again.',
        });
        res.end();
        return;
      }

      const payloadToCache = { analysis: normalizedAnalysis };
      aiResponseCache.set(cacheKey, payloadToCache);
      sendSSEEvent(res, { type: 'done', analysis: normalizedAnalysis });
      res.end();
    } catch (error: any) {
      if (clientDisconnected || abortController.signal.aborted || error?.name === 'AbortError') {
        if (!res.writableEnded) res.end();
        return;
      }
      const msg = sanitizeGeminiError(error, 'Failed to stream career discovery analysis.');
      console.error('Career Discovery Streaming API Error:', msg);
      sendSSEEvent(res, {
        type: 'error',
        error: `AI Career Discovery is temporarily busy or unavailable (${msg}). Please try again shortly.`,
      });
      if (!res.writableEnded) res.end();
    }
  });

  // Career Roadmap Generation endpoint
  app.post('/api/career/roadmap', async (req, res) => {
    try {
      const { studentProfile, discoveryAnalysis } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const profileErr = validateStudentProfile(studentProfile);
      if (profileErr) {
        return res.status(400).json({ error: profileErr });
      }

      const cacheKey = aiResponseCache.getCacheKey('/api/career/roadmap', 'gemini-3.1-flash-lite', req.body);
      const cached = aiResponseCache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      const systemInstruction = `You are Nexora Career Roadmap AI. Generate a personalized career roadmap strictly grounded in the saved student profile and discovery analysis.
RULES:
1. Use ONLY verified information from the student profile (${studentProfile.degree} in ${studentProfile.branch}, year ${studentProfile.currentYear}, skills: ${(studentProfile.skills || []).join(', ')}, goal: ${studentProfile.targetRole}).
2. Do NOT invent or fabricate achievements, unlisted skills, college rankings, or deadlines.
3. Clearly label suggested timelines as estimates (e.g. "1-3 months (Estimate)").
4. Include:
   - Target career goal.
   - Required technical and professional skills.
   - Milestones broken into short-term (1-3 months), medium-term (3-6 months), and long-term (6-12 months).
   - Each milestone must have a category ('learning', 'project', or 'career-prep'), a description, an explicit explanation of why it is relevant to the student's actual career goal, and actionable tasks with estimated timelines.
Return strictly valid JSON matching the requested schema.`;

      const userContent = `Student Profile: ${JSON.stringify(studentProfile)}
Discovery Analysis: ${JSON.stringify(discoveryAnalysis || {})}`;

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                targetCareer: { type: Type.STRING, description: 'Target career role based on profile' },
                requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Required technical and professional skills' },
                milestones: {
                  type: Type.ARRAY,
                  description: 'Milestones broken into short-term, medium-term, and long-term phases',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, description: 'Unique milestone ID e.g. m1' },
                      phase: { type: Type.STRING, description: 'short-term, medium-term, or long-term' },
                      timeframe: { type: Type.STRING, description: 'Estimated timeline e.g. 1-3 months (Estimate)' },
                      title: { type: Type.STRING, description: 'Milestone title' },
                      category: { type: Type.STRING, description: 'learning, project, or career-prep' },
                      description: { type: Type.STRING, description: 'Milestone description' },
                      relevanceExplanation: { type: Type.STRING, description: 'Why this milestone is relevant to the student career goal' },
                      tasks: {
                        type: Type.ARRAY,
                        description: 'Actionable tasks for this milestone',
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            id: { type: Type.STRING, description: 'Task ID e.g. t1' },
                            title: { type: Type.STRING, description: 'Task title' },
                            completed: { type: Type.BOOLEAN, description: 'false by default' },
                            estimatedTimeline: { type: Type.STRING, description: 'Estimated timeline estimate e.g. 2 weeks (Estimate)' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsedRoadmap = JSON.parse(rawText);
      if (!parsedRoadmap || !Array.isArray(parsedRoadmap.milestones) || parsedRoadmap.milestones.length === 0) {
        return res.status(502).json({
          error: 'AI Career Roadmap returned an incomplete structure without milestones. Please try again.',
        });
      }
      const roadmapData = {
        targetCareer:
          typeof parsedRoadmap.targetCareer === 'string' && parsedRoadmap.targetCareer.trim()
            ? parsedRoadmap.targetCareer.trim()
            : studentProfile.targetRole || 'Target Career',
        requiredSkills: toStringArray(parsedRoadmap.requiredSkills),
        milestones: parsedRoadmap.milestones.map((m: any, mIdx: number) => {
          const mId = typeof m?.id === 'string' && m.id.trim() ? m.id.trim() : `m-${mIdx + 1}`;
          const phaseRaw = String(m?.phase || 'short-term').trim();
          const phase = phaseRaw === 'medium-term' || phaseRaw === 'long-term' ? phaseRaw : 'short-term';
          const catRaw = String(m?.category || 'learning').trim();
          const category = catRaw === 'project' || catRaw === 'career-prep' ? catRaw : 'learning';
          const rawTasks = Array.isArray(m?.tasks) ? m.tasks : [];
          return {
            id: mId,
            phase,
            timeframe: typeof m?.timeframe === 'string' && m.timeframe.trim() ? m.timeframe.trim() : '1-3 months (Estimate)',
            title: typeof m?.title === 'string' && m.title.trim() ? m.title.trim() : `Milestone ${mIdx + 1}`,
            category,
            description: typeof m?.description === 'string' ? m.description : '',
            relevanceExplanation: typeof m?.relevanceExplanation === 'string' ? m.relevanceExplanation : '',
            tasks: rawTasks.map((t: any, tIdx: number) => ({
              id: typeof t?.id === 'string' && t.id.trim() ? t.id.trim() : `${mId}-t${tIdx + 1}`,
              title: typeof t?.title === 'string' && t.title.trim() ? t.title.trim() : `Task ${tIdx + 1}`,
              completed: Boolean(t?.completed),
              estimatedTimeline: typeof t?.estimatedTimeline === 'string' && t.estimatedTimeline.trim() ? t.estimatedTimeline.trim() : '1 week (Estimate)',
            })),
          };
        }),
      };
      const payloadToCache = { roadmap: roadmapData };
      aiResponseCache.set(cacheKey, payloadToCache);
      res.json(payloadToCache);
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Failed to generate career roadmap.');
      console.error('Career Roadmap API Error:', msg);
      res.status(500).json({ error: `AI Career Roadmap generation is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Learn Module Weekly Learning Plan Generation endpoint
  app.post('/api/career/learn', async (req, res) => {
    try {
      const { studentProfile, discoveryAnalysis, roadmapData, selectedMilestone } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const profileErr = validateStudentProfile(studentProfile);
      if (profileErr) {
        return res.status(400).json({ error: profileErr });
      }

      const cacheKey = aiResponseCache.getCacheKey('/api/career/learn', 'gemini-3.1-flash-lite', req.body);
      const cached = aiResponseCache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      const systemInstruction = `You are Nexora Learning Plan AI. Generate a personalized, prioritized skill acquisition and weekly learning plan strictly grounded in the saved student profile (${studentProfile.degree} in ${studentProfile.branch}, year ${studentProfile.currentYear || ''}, current skills: ${(studentProfile.skills || []).join(', ')}, target goal: ${studentProfile.targetRole || ''})${selectedMilestone?.title ? ` focused on milestone "${selectedMilestone.title}"` : ''}.
RULES:
1. Ground every skill module and actionable task in the student's actual profile, discovery skill gaps, and roadmap milestones.
2. Never invent student skills or completed progress. Set all task completed flags to false by default.
3. Priority must be strictly 'High', 'Medium', or 'Low'.
4. Provide concrete beginnerSteps, recommendedResources (real official docs/courses), practicalExercises, and actionable tasks with estimated timelines.
Return strictly valid JSON matching the requested schema.`;

      const userContent = [
        `Student Profile: ${JSON.stringify(studentProfile)}`,
        discoveryAnalysis ? `Career Discovery Analysis: ${JSON.stringify(discoveryAnalysis)}` : '',
        roadmapData ? `Career Roadmap: ${JSON.stringify(roadmapData)}` : '',
        selectedMilestone ? `Selected Milestone: ${JSON.stringify(selectedMilestone)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                targetCareer: { type: Type.STRING, description: 'Target career role based on student profile' },
                weeklyOverview: { type: Type.STRING, description: 'Concise weekly learning strategy and focus overview' },
                skillModules: {
                  type: Type.ARRAY,
                  description: 'Prioritized skill learning modules',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, description: 'Unique module ID e.g. sm1' },
                      skillName: { type: Type.STRING, description: 'Skill or technology name' },
                      priority: { type: Type.STRING, description: 'High, Medium, or Low' },
                      importanceReason: { type: Type.STRING, description: 'Why this skill is important for target career' },
                      learningDurationEstimate: { type: Type.STRING, description: 'Duration estimate e.g. 2 weeks (Estimate)' },
                      beginnerSteps: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Step-by-step beginner learning steps',
                      },
                      recommendedResources: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Recommended official documentation or learning resources',
                      },
                      practicalExercises: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Hands-on practical exercises',
                      },
                      tasks: {
                        type: Type.ARRAY,
                        description: 'Actionable learning tasks for progress tracking',
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            id: { type: Type.STRING, description: 'Unique task ID e.g. lt1' },
                            title: { type: Type.STRING, description: 'Actionable learning task title' },
                            completed: { type: Type.BOOLEAN, description: 'false by default' },
                            estimatedTimeline: { type: Type.STRING, description: 'Estimated timeline e.g. 3 days (Estimate)' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsedPlan = JSON.parse(rawText);
      if (!parsedPlan || !Array.isArray(parsedPlan.skillModules) || parsedPlan.skillModules.length === 0) {
        return res.status(502).json({
          error: 'AI Learning Plan returned an incomplete structure without skill modules. Please try again.',
        });
      }

      const normalizedModules = parsedPlan.skillModules.map((mod: any, modIdx: number) => {
        const rawPriority = String(mod?.priority || 'Medium').trim();
        const priority: 'High' | 'Medium' | 'Low' =
          rawPriority === 'High' || rawPriority === 'Low' ? rawPriority : 'Medium';
        const modId = typeof mod?.id === 'string' && mod.id.trim() ? mod.id.trim() : `sm-${modIdx + 1}`;
        const rawTasks = Array.isArray(mod?.tasks) ? mod.tasks : [];

        return {
          id: modId,
          skillName: typeof mod?.skillName === 'string' && mod.skillName.trim() ? mod.skillName.trim() : `Skill Module ${modIdx + 1}`,
          priority,
          importanceReason: typeof mod?.importanceReason === 'string' ? mod.importanceReason : '',
          learningDurationEstimate:
            typeof mod?.learningDurationEstimate === 'string' && mod.learningDurationEstimate.trim()
              ? mod.learningDurationEstimate.trim()
              : '2 weeks (Estimate)',
          beginnerSteps: Array.isArray(mod?.beginnerSteps) ? mod.beginnerSteps.map(String) : [],
          recommendedResources: Array.isArray(mod?.recommendedResources) ? mod.recommendedResources.map(String) : [],
          practicalExercises: Array.isArray(mod?.practicalExercises) ? mod.practicalExercises.map(String) : [],
          tasks: rawTasks.map((task: any, taskIdx: number) => ({
            id: typeof task?.id === 'string' && task.id.trim() ? task.id.trim() : `${modId}-t${taskIdx + 1}`,
            title: typeof task?.title === 'string' && task.title.trim() ? task.title.trim() : `Practice Task ${taskIdx + 1}`,
            completed: Boolean(task?.completed),
            estimatedTimeline:
              typeof task?.estimatedTimeline === 'string' && task.estimatedTimeline.trim()
                ? task.estimatedTimeline.trim()
                : '3 days (Estimate)',
          })),
        };
      });

      const normalizedPlan = {
        targetCareer:
          typeof parsedPlan.targetCareer === 'string' && parsedPlan.targetCareer.trim()
            ? parsedPlan.targetCareer.trim()
            : studentProfile.targetRole || 'Target Career',
        weeklyOverview:
          typeof parsedPlan.weeklyOverview === 'string' && parsedPlan.weeklyOverview.trim()
            ? parsedPlan.weeklyOverview.trim()
            : `Structured skill plan aligned with ${studentProfile.targetRole || studentProfile.branch}.`,
        skillModules: normalizedModules,
      };

      const payloadToCache = { learningPlan: normalizedPlan };
      aiResponseCache.set(cacheKey, payloadToCache);
      res.json(payloadToCache);
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Failed to generate learning plan.');
      console.error('Learn Module API Error:', msg);
      res.status(500).json({ error: `AI Learning Plan generation is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Build Module Project Ideas Generation endpoint
  app.post('/api/career/build', async (req, res) => {
    try {
      const { studentProfile, discoveryAnalysis, roadmapData, learningPlan } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const profileErr = validateStudentProfile(studentProfile);
      if (profileErr) {
        return res.status(400).json({ error: profileErr });
      }

      const cacheKey = aiResponseCache.getCacheKey('/api/career/build', 'gemini-3.1-flash-lite', req.body);
      const cached = aiResponseCache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      const systemInstruction = `You are Nexora Project Development AI. Recommend personalized project ideas based on the student profile (${studentProfile.degree} in ${studentProfile.branch}, year ${studentProfile.currentYear}, skills: ${(studentProfile.skills || []).join(', ')}, goal: ${studentProfile.targetRole}).
RULES:
1. Suggest 3 robust portfolio projects solving real-world problems.
2. Include title, description, problem solved, difficulty level, technologies required, skills developed, step-by-step implementation plan, expected deliverables, and estimated completion time.
Return strictly valid JSON matching the requested schema.`;

      const userContent = [
        `Student Profile: ${JSON.stringify(studentProfile)}`,
        discoveryAnalysis ? `Career Discovery Analysis: ${JSON.stringify(discoveryAnalysis)}` : '',
        roadmapData ? `Career Roadmap: ${JSON.stringify(roadmapData)}` : '',
        learningPlan ? `Learning Plan: ${JSON.stringify(learningPlan)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                targetCareer: { type: Type.STRING, description: 'Target career role' },
                portfolioOverview: { type: Type.STRING, description: 'Overview of portfolio projects and skill gap strategy' },
                projects: {
                  type: Type.ARRAY,
                  description: 'Personalized project ideas',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, description: 'Unique project ID e.g. p1' },
                      title: { type: Type.STRING, description: 'Project title' },
                      description: { type: Type.STRING, description: 'Project description' },
                      problemSolved: { type: Type.STRING, description: 'Problem the project solves' },
                      difficultyLevel: { type: Type.STRING, description: 'Beginner, Intermediate, or Advanced' },
                      technologiesRequired: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Technologies required',
                      },
                      skillsDeveloped: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Skills developed',
                      },
                      implementationPlan: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Step-by-step implementation plan',
                      },
                      expectedDeliverables: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Expected deliverables',
                      },
                      estimatedCompletionTime: { type: Type.STRING, description: 'Estimated completion time e.g. 3 weeks (Estimate)' },
                      status: { type: Type.STRING, description: 'Not Started by default' },
                      githubUrl: { type: Type.STRING, description: 'Empty by default' },
                      demoUrl: { type: Type.STRING, description: 'Empty by default' },
                      savedToPortfolio: { type: Type.BOOLEAN, description: 'false by default' },
                    },
                  },
                },
              },
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsedBuild = JSON.parse(rawText);
      if (!parsedBuild || !Array.isArray(parsedBuild.projects) || parsedBuild.projects.length === 0) {
        return res.status(502).json({
          error: 'AI Project Generation returned an incomplete structure without projects. Please try again.',
        });
      }
      const buildData = {
        targetCareer:
          typeof parsedBuild.targetCareer === 'string' && parsedBuild.targetCareer.trim()
            ? parsedBuild.targetCareer.trim()
            : studentProfile.targetRole || 'Target Career',
        portfolioOverview: typeof parsedBuild.portfolioOverview === 'string' ? parsedBuild.portfolioOverview : '',
        projects: parsedBuild.projects.map((p: any, idx: number) => {
          const diffRaw = String(p?.difficultyLevel || 'Intermediate').trim();
          const difficultyLevel = diffRaw === 'Beginner' || diffRaw === 'Advanced' ? diffRaw : 'Intermediate';
          const statusRaw = String(p?.status || 'Not Started').trim();
          const status = statusRaw === 'In Progress' || statusRaw === 'Completed' ? statusRaw : 'Not Started';
          const githubUrl = normalizeHttpUrl(p?.githubUrl);
          const demoUrl = normalizeHttpUrl(p?.demoUrl);
          return {
            id: typeof p?.id === 'string' && p.id.trim() ? p.id.trim() : `p-${idx + 1}`,
            title: typeof p?.title === 'string' && p.title.trim() ? p.title.trim() : `Portfolio Project ${idx + 1}`,
            description: typeof p?.description === 'string' ? p.description : '',
            problemSolved: typeof p?.problemSolved === 'string' ? p.problemSolved : '',
            difficultyLevel,
            technologiesRequired: toStringArray(p?.technologiesRequired),
            skillsDeveloped: toStringArray(p?.skillsDeveloped),
            implementationPlan: toStringArray(p?.implementationPlan),
            expectedDeliverables: toStringArray(p?.expectedDeliverables),
            estimatedCompletionTime:
              typeof p?.estimatedCompletionTime === 'string' && p.estimatedCompletionTime.trim()
                ? p.estimatedCompletionTime.trim()
                : '3 weeks (Estimate)',
            status,
            ...(githubUrl ? { githubUrl } : {}),
            ...(demoUrl ? { demoUrl } : {}),
            savedToPortfolio: Boolean(p?.savedToPortfolio),
          };
        }),
      };
      const payloadToCache = { buildProjects: buildData };
      aiResponseCache.set(cacheKey, payloadToCache);
      res.json(payloadToCache);
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Failed to generate project ideas.');
      console.error('Build Module API Error:', msg);
      res.status(500).json({ error: `AI Project Generation is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Opportunities Module Discovery endpoint
  app.post('/api/career/opportunities', async (req, res) => {
    try {
      const { studentProfile, discoveryAnalysis } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const profileErr = validateStudentProfile(studentProfile);
      if (profileErr) {
        return res.status(400).json({ error: profileErr });
      }

      const cacheKey = aiResponseCache.getCacheKey('/api/career/opportunities', 'gemini-3.1-flash-lite', req.body);
      const cached = aiResponseCache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      const systemInstruction = `You are Nexora Opportunities Discovery AI. Discover relevant hackathons, internships, scholarships, technical competitions, and workshops/developer events matching the student profile (${studentProfile.degree} in ${studentProfile.branch}, year ${studentProfile.currentYear}, skills: ${(studentProfile.skills || []).join(', ')}, interests: ${(studentProfile.interests || []).join(', ')}).
RULES:
1. Never fabricate opportunities, organizers, deadlines, eligibility, or URLs. Use genuine official sources and valid URLs starting with https://.
2. Exclude expired opportunities (ensure deadlines are in future dates like 2026 or later).
3. Explain clearly why each opportunity matches or does not match the student's profile.
4. Set isExpired to false for active listings, saved to false, status to 'Interested'.
Return strictly valid JSON matching the requested schema.`;

      const userContent = [
        `Student Profile: ${JSON.stringify(studentProfile)}`,
        discoveryAnalysis ? `Career Discovery Analysis: ${JSON.stringify(discoveryAnalysis)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                opportunities: {
                  type: Type.ARRAY,
                  description: 'Relevant student opportunities matching the profile',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, description: 'Unique ID e.g. opp1' },
                      title: { type: Type.STRING, description: 'Opportunity title' },
                      organizer: { type: Type.STRING, description: 'Organizer or company name' },
                      category: { type: Type.STRING, description: 'Hackathon, Internship, Scholarship, Competition, or Workshop' },
                      eligibilityRequirements: { type: Type.STRING, description: 'Eligibility requirements' },
                      locationOrOnline: { type: Type.STRING, description: 'Location or Online' },
                      deadline: { type: Type.STRING, description: 'Future deadline date e.g. 2026-08-15' },
                      applicationUrl: { type: Type.STRING, description: 'Valid official application URL starting with https://' },
                      sourceAndVerifiedDate: { type: Type.STRING, description: 'Source and verified date' },
                      matchExplanation: { type: Type.STRING, description: 'Why this opportunity matches or does not match the student profile' },
                      isMatch: { type: Type.BOOLEAN, description: 'true if strong match' },
                      saved: { type: Type.BOOLEAN, description: 'false by default' },
                      status: { type: Type.STRING, description: 'Interested by default' },
                      isExpired: { type: Type.BOOLEAN, description: 'false for active listings' },
                    },
                  },
                },
              },
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsedOpps = JSON.parse(rawText);
      if (!parsedOpps || !Array.isArray(parsedOpps.opportunities)) {
        return res.status(502).json({
          error: 'AI Opportunities Discovery returned an incomplete structure without opportunities. Please try again.',
        });
      }
      const oppsData = {
        opportunities: parsedOpps.opportunities.map((opp: any, idx: number) => ({
          id: typeof opp?.id === 'string' && opp.id.trim() ? opp.id.trim() : `opp-${idx + 1}`,
          title: typeof opp?.title === 'string' && opp.title.trim() ? opp.title.trim() : `Opportunity ${idx + 1}`,
          organizer: typeof opp?.organizer === 'string' ? opp.organizer : 'Verified Organizer',
          category: typeof opp?.category === 'string' ? opp.category : 'Hackathon',
          eligibilityRequirements: typeof opp?.eligibilityRequirements === 'string' ? opp.eligibilityRequirements : '',
          locationOrOnline: typeof opp?.locationOrOnline === 'string' ? opp.locationOrOnline : 'Online',
          deadline: typeof opp?.deadline === 'string' ? opp.deadline : '',
          applicationUrl: normalizeHttpUrl(opp?.applicationUrl),
          sourceAndVerifiedDate: typeof opp?.sourceAndVerifiedDate === 'string' ? opp.sourceAndVerifiedDate : '',
          matchExplanation: typeof opp?.matchExplanation === 'string' ? opp.matchExplanation : '',
          isMatch: Boolean(opp?.isMatch),
          saved: Boolean(opp?.saved),
          status: typeof opp?.status === 'string' ? opp.status : 'Interested',
          isExpired: Boolean(opp?.isExpired),
        })),
      };
      const payloadToCache = { opportunitiesData: oppsData };
      aiResponseCache.set(cacheKey, payloadToCache);
      res.json(payloadToCache);
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Failed to discover opportunities.');
      console.error('Opportunities Module API Error:', msg);
      res.status(500).json({ error: `AI Opportunities Discovery is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Genuine PDF Parse endpoint using pdf-parse v2 PDFParse class API
  app.post('/api/career/resume/parse-pdf', async (req, res) => {
    let parser: PDFParse | null = null;
    try {
      const { pdfBase64, fileName } = req.body || {};
      if (typeof pdfBase64 !== 'string' || !pdfBase64.trim()) {
        return res.status(400).json({ error: 'No PDF data provided.' });
      }

      const cleanBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/i, '').replace(/\s+/g, '');
      if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
        return res.status(400).json({ error: 'Invalid base64-encoded PDF payload.' });
      }

      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0) {
        return res.status(400).json({ error: 'Uploaded PDF file is empty.' });
      }

      const maxPdfBytes = 5 * 1024 * 1024;
      if (buffer.length > maxPdfBytes) {
        return res.status(413).json({ error: 'PDF file size exceeds the 5MB limit.' });
      }

      if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        return res.status(400).json({ error: 'Invalid PDF file. Please upload a valid PDF document.' });
      }

      parser = new PDFParse({ data: buffer });
      const parsed = await parser.getText();
      const pageTexts = Array.isArray(parsed?.pages)
        ? parsed.pages.map((p) => (typeof p?.text === 'string' ? p.text.trim() : '')).filter(Boolean)
        : [];
      const extractedText =
        pageTexts.length > 0
          ? pageTexts.join('\n\n')
          : (typeof parsed?.text === 'string' ? parsed.text : '')
              .replace(/--\s*\d+\s+of\s+\d+\s*--/g, '')
              .trim();

      if (!extractedText) {
        return res.status(400).json({ error: 'Could not extract text from PDF. The PDF may be scanned or empty.' });
      }

      const rawBaseName = typeof fileName === 'string' ? path.basename(fileName.trim()) : '';
      const cleanName = rawBaseName.replace(/[\x00-\x1f\x7f\r\n]/g, '').slice(0, 120);
      const safeFileName = cleanName || 'resume.pdf';
      res.json({ extractedText: `[Extracted from PDF: ${safeFileName}]\n${extractedText}` });
    } catch (error: any) {
      const errName = String(error?.name || '');
      const errMsg = sanitizeGeminiError(error, 'Invalid or corrupted PDF file.');
      console.error('PDF Parsing Error:', errMsg);
      const isClientPdfError =
        errName === 'InvalidPDFException' ||
        errName === 'FormatError' ||
        errName === 'PasswordException' ||
        /invalid pdf|password|corrupt|xref|unexpected end/i.test(errMsg);
      res.status(isClientPdfError ? 400 : 500).json({
        error: `Failed to parse PDF: ${errMsg}`,
      });
    } finally {
      if (parser) {
        await parser.destroy().catch(() => {});
      }
    }
  });

  // Professional Identity Resume Analysis endpoint
  app.post('/api/career/resume/analyze', async (req, res) => {
    try {
      const { studentProfile, resumeData } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      const profileErr = validateStudentProfile(studentProfile);
      if (profileErr) {
        return res.status(400).json({ error: profileErr });
      }
      if (!resumeData || typeof resumeData !== 'object' || Array.isArray(resumeData)) {
        return res.status(400).json({ error: 'Invalid resume data provided.' });
      }

      const systemInstruction = `You are Nexora Professional Identity AI. Analyze the student's resume data strictly based on the provided inputs and student profile (${studentProfile.degree} in ${studentProfile.branch}, target role: ${studentProfile.targetRole}).
RULES:
1. Never invent or fabricate experience, achievements, or qualifications.
2. Identify strengths, missing sections, improvement areas, and tailored suggestions.
Return strictly valid JSON matching the requested schema.`;

      const userContent = `Student Profile: ${JSON.stringify(studentProfile)}
Resume Data: ${JSON.stringify(resumeData)}`;

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                strengths: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Resume strengths' },
                missingSections: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Missing resume sections' },
                improvementAreas: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Areas for improvement' },
                tailoredSuggestions: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Tailored suggestions for target career' },
              },
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsedResult = JSON.parse(rawText);
      if (!parsedResult || typeof parsedResult !== 'object' || Array.isArray(parsedResult)) {
        return res.status(502).json({ error: 'AI Resume Analysis returned an invalid structure. Please try again.' });
      }
      res.json({
        resumeAnalysis: {
          strengths: toStringArray(parsedResult.strengths),
          missingSections: toStringArray(parsedResult.missingSections),
          improvementAreas: toStringArray(parsedResult.improvementAreas),
          tailoredSuggestions: toStringArray(parsedResult.tailoredSuggestions),
        },
      });
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Failed to analyze resume.');
      console.error('Resume Analysis API Error:', msg);
      res.status(500).json({ error: msg });
    }
  });

  // Professional Identity LinkedIn Optimization endpoint
  app.post('/api/career/linkedin/optimize', async (req, res) => {
    try {
      const { studentProfile, linkedinData } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      const profileErr = validateStudentProfile(studentProfile);
      if (profileErr) {
        return res.status(400).json({ error: profileErr });
      }
      if (!linkedinData || typeof linkedinData !== 'object' || Array.isArray(linkedinData)) {
        return res.status(400).json({ error: 'Invalid LinkedIn data provided.' });
      }

      const systemInstruction = `You are Nexora LinkedIn Optimization AI. Review the student's LinkedIn headline and About section for target role ${studentProfile.targetRole}.
RULES:
1. Generate professional improvement suggestions based only on provided info.
2. Do not claim to access private LinkedIn information.
Return strictly valid JSON matching the requested schema.`;

      const userContent = `Student Profile: ${JSON.stringify(studentProfile)}
LinkedIn Data: ${JSON.stringify(linkedinData)}`;

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                suggestions: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'LinkedIn profile optimization suggestions' },
              },
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const result = JSON.parse(rawText);
      if (!result || !Array.isArray(result.suggestions)) {
        return res.status(502).json({ error: 'AI LinkedIn Optimizer returned an incomplete structure. Please try again.' });
      }
      res.json({ linkedinSuggestions: toStringArray(result.suggestions) });
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Failed to optimize LinkedIn profile.');
      console.error('LinkedIn Optimization API Error:', msg);
      res.status(500).json({ error: msg });
    }
  });

  // Professional Identity Interview Prep Generation endpoint
  app.post('/api/career/interview/generate', async (req, res) => {
    try {
      const { studentProfile } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      const profileErr = validateStudentProfile(studentProfile);
      if (profileErr) {
        return res.status(400).json({ error: profileErr });
      }

      const systemInstruction = `You are Nexora Interview Prep AI. Generate 4 role-specific interview questions (2 technical, 2 behavioral) for target role ${studentProfile.targetRole} and degree ${studentProfile.degree} in ${studentProfile.branch}.
Return strictly valid JSON matching the requested schema.`;

      const userContent = `Student Profile: ${JSON.stringify(studentProfile)}`;

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                role: { type: Type.STRING, description: 'Target role' },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, description: 'Question ID' },
                      type: { type: Type.STRING, description: 'Technical or Behavioral' },
                      question: { type: Type.STRING, description: 'Interview question' },
                      userAnswer: { type: Type.STRING, description: 'Empty by default' },
                      feedback: { type: Type.STRING, description: 'Empty by default' },
                    },
                  },
                },
              },
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const result = JSON.parse(rawText);
      if (!result || !Array.isArray(result.questions) || result.questions.length === 0) {
        return res.status(502).json({ error: 'AI Interview Prep returned an incomplete structure without questions. Please try again.' });
      }
      res.json({
        interviewPrep: {
          role: typeof result.role === 'string' && result.role.trim() ? result.role.trim() : studentProfile.targetRole || 'Software Engineer',
          questions: result.questions.map((q: any, idx: number) => ({
            id: typeof q?.id === 'string' && q.id.trim() ? q.id.trim() : `q-${idx + 1}`,
            type: String(q?.type || '').trim() === 'Behavioral' ? 'Behavioral' : 'Technical',
            question: typeof q?.question === 'string' ? q.question : '',
            userAnswer: typeof q?.userAnswer === 'string' ? q.userAnswer : '',
            feedback: typeof q?.feedback === 'string' ? q.feedback : '',
          })),
          generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      });
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Failed to generate interview questions.');
      console.error('Interview Prep Generation API Error:', msg);
      res.status(500).json({ error: msg });
    }
  });

  // Professional Identity Interview Feedback endpoint
  app.post('/api/career/interview/feedback', async (req, res) => {
    try {
      const { studentProfile, question, answer } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      const profileErr = validateStudentProfile(studentProfile);
      if (profileErr) {
        return res.status(400).json({ error: profileErr });
      }
      if (typeof question !== 'string' || !question.trim() || typeof answer !== 'string' || !answer.trim()) {
        return res.status(400).json({ error: 'Interview question and student answer are required.' });
      }

      const systemInstruction = `You are Nexora Interview Coach AI. Provide constructive, encouraging, and detailed feedback with tips for improvement on the student's answer to the interview question. Keep it concise and actionable.`;

      const userContent = `Target Role: ${studentProfile.targetRole || ''}
Question: ${question}
Student Answer: ${answer}`;

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
          },
        })
      );

      res.json({ feedback: response.text || 'Good attempt. Consider adding more structured examples (e.g. STAR method for behavioral questions).' });
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Failed to generate interview feedback.');
      console.error('Interview Feedback API Error:', msg);
      res.status(500).json({ error: msg });
    }
  });

  // Internships & Jobs Discovery endpoint
  app.post('/api/career/internships', async (req, res) => {
    try {
      const { studentProfile, discoveryAnalysis } = req.body || {};
      if (!config.geminiApiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const profileErr = validateStudentProfile(studentProfile);
      if (profileErr) {
        return res.status(400).json({ error: profileErr });
      }

      const cacheKey = aiResponseCache.getCacheKey('/api/career/internships', 'gemini-3.1-flash-lite', req.body);
      const cached = aiResponseCache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      const systemInstruction = `You are Nexora Internships & Jobs Discovery AI. Discover relevant software engineering internships and entry-level graduate jobs matching the student profile (${studentProfile.degree} in ${studentProfile.branch}, year ${studentProfile.currentYear}, skills: ${(studentProfile.skills || []).join(', ')}, goal: ${studentProfile.targetRole}).
RULES:
1. Never fabricate companies, vacancies, salaries, deadlines, or URLs. Use verified company career pages and valid URLs starting with https://.
2. Exclude expired vacancies (deadlines must be future dates like 2026 or later).
3. Provide detailed eligibility analysis (requirements met, requirements not met, missing info, skills to improve) and preparation tasks based on job requirements.
4. Set isExpired to false for active listings, saved to false, status to 'Interested'.
Return strictly valid JSON matching the requested schema.`;

      const userContent = [
        `Student Profile: ${JSON.stringify(studentProfile)}`,
        discoveryAnalysis ? `Career Discovery Analysis: ${JSON.stringify(discoveryAnalysis)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: userContent,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                listings: {
                  type: Type.ARRAY,
                  description: 'Software engineering internships and entry-level jobs matching profile',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, description: 'Unique ID e.g. job1' },
                      title: { type: Type.STRING, description: 'Job title' },
                      company: { type: Type.STRING, description: 'Company name' },
                      roleDescription: { type: Type.STRING, description: 'Role description' },
                      requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Required skills' },
                      preferredSkills: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Preferred skills' },
                      eligibilityCriteria: { type: Type.STRING, description: 'Eligibility criteria' },
                      locationAndWorkMode: { type: Type.STRING, description: 'Location and work mode' },
                      experienceRequirements: { type: Type.STRING, description: 'Experience requirements' },
                      verifiedSalary: { type: Type.STRING, description: 'Verified salary (optional)' },
                      applicationDeadline: { type: Type.STRING, description: 'Future deadline e.g. 2026-08-15' },
                      applicationUrl: { type: Type.STRING, description: 'Official application URL starting with https://' },
                      sourceAndVerifiedDate: { type: Type.STRING, description: 'Source and verified date' },
                      eligibilityAnalysis: {
                        type: Type.OBJECT,
                        properties: {
                          requirementsMet: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Requirements met' },
                          requirementsNotMet: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Requirements not yet met' },
                          missingInformation: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Missing information' },
                          skillsToImprove: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Skills to improve before applying' },
                        },
                      },
                      preparationTasks: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Preparation tasks based on requirements' },
                      saved: { type: Type.BOOLEAN, description: 'false by default' },
                      status: { type: Type.STRING, description: 'Interested by default' },
                      notes: { type: Type.STRING, description: 'Empty by default' },
                      isExpired: { type: Type.BOOLEAN, description: 'false for active listings' },
                    },
                  },
                },
              },
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsedInternships = JSON.parse(rawText);
      if (!parsedInternships || !Array.isArray(parsedInternships.listings)) {
        return res.status(502).json({
          error: 'AI Internships Discovery returned an incomplete structure without listings. Please try again.',
        });
      }
      const internshipsData = {
        listings: parsedInternships.listings.map((job: any, idx: number) => ({
          id: typeof job?.id === 'string' && job.id.trim() ? job.id.trim() : `job-${idx + 1}`,
          title: typeof job?.title === 'string' && job.title.trim() ? job.title.trim() : `Role ${idx + 1}`,
          company: typeof job?.company === 'string' ? job.company : 'Company',
          roleDescription: typeof job?.roleDescription === 'string' ? job.roleDescription : '',
          requiredSkills: toStringArray(job?.requiredSkills),
          preferredSkills: toStringArray(job?.preferredSkills),
          eligibilityCriteria: typeof job?.eligibilityCriteria === 'string' ? job.eligibilityCriteria : '',
          locationAndWorkMode: typeof job?.locationAndWorkMode === 'string' ? job.locationAndWorkMode : '',
          experienceRequirements: typeof job?.experienceRequirements === 'string' ? job.experienceRequirements : '',
          ...(typeof job?.verifiedSalary === 'string' && job.verifiedSalary.trim() ? { verifiedSalary: job.verifiedSalary.trim() } : {}),
          ...(typeof job?.applicationDeadline === 'string' && job.applicationDeadline.trim() ? { applicationDeadline: job.applicationDeadline.trim() } : {}),
          applicationUrl: normalizeHttpUrl(job?.applicationUrl),
          sourceAndVerifiedDate: typeof job?.sourceAndVerifiedDate === 'string' ? job.sourceAndVerifiedDate : '',
          eligibilityAnalysis: {
            requirementsMet: toStringArray(job?.eligibilityAnalysis?.requirementsMet),
            requirementsNotMet: toStringArray(job?.eligibilityAnalysis?.requirementsNotMet),
            missingInformation: toStringArray(job?.eligibilityAnalysis?.missingInformation),
            skillsToImprove: toStringArray(job?.eligibilityAnalysis?.skillsToImprove),
          },
          preparationTasks: toStringArray(job?.preparationTasks),
          saved: Boolean(job?.saved),
          status: typeof job?.status === 'string' ? job.status : 'Interested',
          notes: typeof job?.notes === 'string' ? job.notes : '',
          isExpired: Boolean(job?.isExpired),
        })),
      };
      const payloadToCache = { internshipsData };
      aiResponseCache.set(cacheKey, payloadToCache);
      res.json(payloadToCache);
    } catch (error: any) {
      const msg = sanitizeGeminiError(error, 'Failed to discover internships and jobs.');
      console.error('Internships Module API Error:', msg);
      res.status(500).json({ error: `AI Internships Discovery is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Catch-all for unknown /api routes so production static SPA fallback never masks them with HTTP 200 HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Ensure JSON parse / payload-size / unhandled middleware errors under /api always return JSON (never Express HTML)
  app.use('/api', (err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) return next(err);
    const status =
      typeof err?.status === 'number' ? err.status : typeof err?.statusCode === 'number' ? err.statusCode : 500;
    if (err?.type === 'entity.too.large' || status === 413) {
      return res.status(413).json({ error: 'Request payload is too large (maximum 6MB allowed).' });
    }
    if (err instanceof SyntaxError || err?.type === 'entity.parse.failed' || status === 400) {
      return res.status(400).json({ error: 'Malformed JSON request payload.' });
    }
    return res.status(status).json({ error: 'Internal API server error.' });
  });
}

import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  app.use(express.json());

  // Initialize GoogleGenAI client server-side
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || '',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  // Helper for exponential backoff retry (max 2 retries for 503, 429, 5xx)
  async function generateWithRetry(callFn: () => Promise<any>, retries = 2, delay = 1000): Promise<any> {
    try {
      return await callFn();
    } catch (err: any) {
      const errStr = String(err?.message || err || '');
      const isTransient = /503|429|500|502|504|UNAVAILABLE|RESOURCE_EXHAUSTED|rate limit|overloaded|temporarily unavailable/i.test(errStr);
      
      if (retries > 0 && isTransient) {
        console.warn(`Transient Gemini error encountered (${errStr}). Retrying in ${delay}ms... (${retries} retries left)`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        return generateWithRetry(callFn, retries - 1, delay * 2);
      }
      throw err;
    }
  }

  // API Routes
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // AI Career Agent Central Intelligence endpoint with aggregated multi-module context
  app.post('/api/career/ai-insight', async (req, res) => {
    try {
      const { prompt, studentProfile, aggregatedContext } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const systemInstruction = `You are Nexora AI Career Agent, the central intelligence layer of NEXORA CareerOS. You have access to the student's authorized saved data across all 8 modules: Student Profile & Career Discovery, Career Roadmap, Learn & skill progress, Build & project portfolio, Opportunities, Professional Identity, and Internships & Jobs.
RULES:
1. Provide personalized guidance, explain skill gaps, recommend next best actions, generate weekly action plans, and help prepare for interviews.
2. Use ONLY verified information from the provided student profile and aggregated module context. Never invent student achievements, progress, or qualifications.
3. Clearly distinguish verified profile facts from AI suggestions.
4. Explain why recommendations are relevant to the student's career goal.`;

      const userContent = `Student Profile: ${JSON.stringify(studentProfile || {})}
Aggregated CareerOS Context: ${JSON.stringify(aggregatedContext || {})}
Student Query/Prompt: ${prompt || 'Give me my career acceleration status and next best action.'}`;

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
      console.error('Gemini API Error:', error);
      const msg = error?.message || 'Internal server error while generating AI career insight.';
      res.status(500).json({ error: `AI service is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Career Discovery Analysis endpoint with strict profile-grounding rules
  app.post('/api/career/discover', async (req, res) => {
    try {
      const { studentProfile } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      if (!studentProfile || !studentProfile.name || !studentProfile.degree || !studentProfile.branch) {
        return res.status(400).json({
          error: 'Incomplete student profile. Please ensure Name, Degree, and Branch are provided before running Career Discovery.',
        });
      }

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
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const analysisData = JSON.parse(rawText);
      res.json({ analysis: analysisData });
    } catch (error: any) {
      console.error('Career Discovery API Error:', error);
      const msg = error?.message || 'Failed to generate career discovery analysis.';
      res.status(500).json({ error: `AI Career Discovery is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Career Roadmap Generation endpoint
  app.post('/api/career/roadmap', async (req, res) => {
    try {
      const { studentProfile, discoveryAnalysis } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      if (!studentProfile || !studentProfile.name || !studentProfile.degree || !studentProfile.branch) {
        return res.status(400).json({
          error: 'Incomplete student profile. Please ensure Name, Degree, and Branch are provided.',
        });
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
      const roadmapData = JSON.parse(rawText);
      res.json({ roadmap: roadmapData });
    } catch (error: any) {
      console.error('Career Roadmap API Error:', error);
      const msg = error?.message || 'Failed to generate career roadmap.';
      res.status(500).json({ error: `AI Career Roadmap generation is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Learn Module Weekly Learning Plan Generation endpoint
  app.post('/api/career/learn', async (req, res) => {
    try {
      const { studentProfile, discoveryAnalysis, roadmapData } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      if (!studentProfile || !studentProfile.name || !studentProfile.degree || !studentProfile.branch) {
        return res.status(400).json({
          error: 'Incomplete student profile. Please ensure Name, Degree, and Branch are provided.',
        });
      }

      const systemInstruction = `You are Nexora Learn AI. Identify skill gaps based on the student's saved profile (${studentProfile.degree} in ${studentProfile.branch}, skills: ${(studentProfile.skills || []).join(', ')}, goal: ${studentProfile.targetRole}) and roadmap.
RULES:
1. Recommend relevant skill learning modules in priority order (High, Medium, Low).
2. For each skill, display:
   - Why it is important for the target career.
   - Beginner-friendly learning steps.
   - Recommended courses and learning resources (mention verified standard providers or documentation without fabricating URLs or fake links).
   - Practical exercises.
   - Estimated learning duration, clearly labelled as an estimate (e.g. "3 weeks (Estimate)").
   - Actionable learning tasks with estimated timelines.
3. Do NOT claim completing a task grants mastery.
Return strictly valid JSON matching the requested schema.`;

      const userContent = `Student Profile: ${JSON.stringify(studentProfile)}
Discovery Analysis: ${JSON.stringify(discoveryAnalysis || {})}
Roadmap Data: ${JSON.stringify(roadmapData || {})}`;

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
                weeklyOverview: { type: Type.STRING, description: 'Overview of weekly learning plan and skill gap strategy' },
                skillModules: {
                  type: Type.ARRAY,
                  description: 'Prioritized skill learning modules addressing skill gaps',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, description: 'Unique skill module ID e.g. s1' },
                      skillName: { type: Type.STRING, description: 'Name of the skill to learn' },
                      priority: { type: Type.STRING, description: 'High, Medium, or Low' },
                      importanceReason: { type: Type.STRING, description: 'Why this skill is important for the target career' },
                      learningDurationEstimate: { type: Type.STRING, description: 'Estimated duration e.g. 3 weeks (Estimate)' },
                      beginnerSteps: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Beginner-friendly learning steps',
                      },
                      recommendedResources: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Recommended courses, documentation, and learning resources',
                      },
                      practicalExercises: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Practical exercises to apply the skill',
                      },
                      tasks: {
                        type: Type.ARRAY,
                        description: 'Actionable learning tasks',
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            id: { type: Type.STRING, description: 'Task ID e.g. lt1' },
                            title: { type: Type.STRING, description: 'Task title' },
                            completed: { type: Type.BOOLEAN, description: 'false by default' },
                            estimatedTimeline: { type: Type.STRING, description: 'Timeline estimate e.g. 4 days (Estimate)' },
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
      const learningPlanData = JSON.parse(rawText);
      res.json({ learningPlan: learningPlanData });
    } catch (error: any) {
      console.error('Learn Module API Error:', error);
      const msg = error?.message || 'Failed to generate weekly learning plan.';
      res.status(500).json({ error: `AI Learning Plan generation is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Build Module Project Ideas Generation endpoint
  app.post('/api/career/build', async (req, res) => {
    try {
      const { studentProfile, discoveryAnalysis, roadmapData, learningPlan } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      if (!studentProfile || !studentProfile.name || !studentProfile.degree || !studentProfile.branch) {
        return res.status(400).json({
          error: 'Incomplete student profile. Please ensure Name, Degree, and Branch are provided.',
        });
      }

      const systemInstruction = `You are Nexora Build AI. Recommend personalized project ideas based on the student's saved profile (${studentProfile.degree} in ${studentProfile.branch}, year ${studentProfile.currentYear}, skills: ${(studentProfile.skills || []).join(', ')}, goal: ${studentProfile.targetRole}), roadmap, and learn modules.
RULES:
1. Recommend practical, portfolio-grade project ideas that address remaining skill gaps.
2. For each project display:
   - Project title and description.
   - Problem it solves.
   - Difficulty level (Beginner, Intermediate, Advanced).
   - Technologies required (grounded in profile and roadmap).
   - Skills the student will develop.
   - Step-by-step implementation plan.
   - Expected deliverables.
   - Estimated completion time, clearly labelled as an estimate (e.g. "3 weeks (Estimate)").
3. Do NOT fabricate GitHub or live demo links (leave empty).
4. Do NOT claim a project has been completed (status must be 'Not Started').
Return strictly valid JSON matching the requested schema.`;

      const userContent = `Student Profile: ${JSON.stringify(studentProfile)}
Discovery Analysis: ${JSON.stringify(discoveryAnalysis || {})}
Roadmap Data: ${JSON.stringify(roadmapData || {})}
Learning Plan: ${JSON.stringify(learningPlan || {})}`;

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
      const buildData = JSON.parse(rawText);
      res.json({ buildProjects: buildData });
    } catch (error: any) {
      console.error('Build Module API Error:', error);
      const msg = error?.message || 'Failed to generate project ideas.';
      res.status(500).json({ error: `AI Project Generation is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Opportunities Module Discovery endpoint
  app.post('/api/career/opportunities', async (req, res) => {
    try {
      const { studentProfile } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      if (!studentProfile || !studentProfile.name || !studentProfile.degree || !studentProfile.branch) {
        return res.status(400).json({
          error: 'Incomplete student profile. Please ensure Name, Degree, and Branch are provided.',
        });
      }

      const systemInstruction = `You are Nexora Opportunities Discovery AI. Discover relevant hackathons, internships, scholarships, technical competitions, and workshops/developer events matching the student profile (${studentProfile.degree} in ${studentProfile.branch}, year ${studentProfile.currentYear}, skills: ${(studentProfile.skills || []).join(', ')}, interests: ${(studentProfile.interests || []).join(', ')}).
RULES:
1. Never fabricate opportunities, organizers, deadlines, eligibility, or URLs. Use genuine official sources and valid URLs starting with https://.
2. Exclude expired opportunities (ensure deadlines are in future dates like 2026 or later).
3. Explain clearly why each opportunity matches or does not match the student's profile.
4. Set isExpired to false for active listings, saved to false, status to 'Interested'.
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
      const oppsData = JSON.parse(rawText);
      res.json({ opportunitiesData: oppsData });
    } catch (error: any) {
      console.error('Opportunities Module API Error:', error);
      const msg = error?.message || 'Failed to discover opportunities.';
      res.status(500).json({ error: `AI Opportunities Discovery is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Professional Identity Resume Analysis endpoint
  app.post('/api/career/resume/analyze', async (req, res) => {
    try {
      const { studentProfile, resumeData } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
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
      const result = JSON.parse(rawText);
      res.json({ resumeAnalysis: result });
    } catch (error: any) {
      console.error('Resume Analysis API Error:', error);
      res.status(500).json({ error: error.message || 'Failed to analyze resume.' });
    }
  });

  // Professional Identity LinkedIn Optimization endpoint
  app.post('/api/career/linkedin/optimize', async (req, res) => {
    try {
      const { studentProfile, linkedinData } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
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
      res.json({ linkedinSuggestions: result.suggestions });
    } catch (error: any) {
      console.error('LinkedIn Optimization API Error:', error);
      res.status(500).json({ error: error.message || 'Failed to optimize LinkedIn profile.' });
    }
  });

  // Professional Identity Interview Prep Generation endpoint
  app.post('/api/career/interview/generate', async (req, res) => {
    try {
      const { studentProfile } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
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
      res.json({ interviewPrep: { ...result, generatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) } });
    } catch (error: any) {
      console.error('Interview Prep Generation API Error:', error);
      res.status(500).json({ error: error.message || 'Failed to generate interview questions.' });
    }
  });

  // Professional Identity Interview Feedback endpoint
  app.post('/api/career/interview/feedback', async (req, res) => {
    try {
      const { studentProfile, question, answer } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      const systemInstruction = `You are Nexora Interview Coach AI. Provide constructive, encouraging, and detailed feedback with tips for improvement on the student's answer to the interview question. Keep it concise and actionable.`;

      const userContent = `Target Role: ${studentProfile.targetRole}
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
      console.error('Interview Feedback API Error:', error);
      res.status(500).json({ error: error.message || 'Failed to generate interview feedback.' });
    }
  });

  // Internships & Jobs Discovery endpoint
  app.post('/api/career/internships', async (req, res) => {
    try {
      const { studentProfile } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
      }

      if (!studentProfile || !studentProfile.name || !studentProfile.degree || !studentProfile.branch) {
        return res.status(400).json({
          error: 'Incomplete student profile. Please ensure Name, Degree, and Branch are provided.',
        });
      }

      const systemInstruction = `You are Nexora Internships & Jobs Discovery AI. Discover relevant software engineering internships and entry-level graduate jobs matching the student profile (${studentProfile.degree} in ${studentProfile.branch}, year ${studentProfile.currentYear}, skills: ${(studentProfile.skills || []).join(', ')}, goal: ${studentProfile.targetRole}).
RULES:
1. Never fabricate companies, vacancies, salaries, deadlines, or URLs. Use verified company career pages and valid URLs starting with https://.
2. Exclude expired vacancies (deadlines must be future dates like 2026 or later).
3. Provide detailed eligibility analysis (requirements met, requirements not met, missing info, skills to improve) and preparation tasks based on job requirements.
4. Set isExpired to false for active listings, saved to false, status to 'Interested'.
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
      const internshipsData = JSON.parse(rawText);
      res.json({ internshipsData });
    } catch (error: any) {
      console.error('Internships Module API Error:', error);
      const msg = error?.message || 'Failed to discover internships and jobs.';
      res.status(500).json({ error: `AI Internships Discovery is temporarily busy or unavailable (${msg}). Please try again shortly.` });
    }
  });

  // Vite development middleware setup
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = parseInt(process.env.PORT || '3000', 10);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXORA server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});

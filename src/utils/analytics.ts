import {
  BuildProjectsData,
  CareerRoadmapData,
  InternshipsJobsData,
  OpportunitiesData,
  ProfessionalIdentityData,
  WeeklyLearningPlan,
} from '../types';

export const ANALYTICS_STORAGE_KEYS = {
  roadmap: 'nexora_career_roadmap',
  learn: 'nexora_weekly_learning_plan',
  build: 'nexora_build_projects',
  opportunities: 'nexora_opportunities_data',
  internships: 'nexora_internships_data',
  identity: 'nexora_professional_identity',
} as const;

export interface StudentProgressAnalytics {
  hasAnyData: boolean;
  roadmap: {
    hasData: boolean;
    completedTasks: number;
    totalTasks: number;
    completionPercent: number;
  };
  learning: {
    hasData: boolean;
    completedTasks: number;
    totalTasks: number;
    progressPercent: number;
    completedSkillsCount: number;
    totalSkillsCount: number;
    completedSkills: string[];
  };
  projects: {
    hasData: boolean;
    active: number;
    completed: number;
    pending: number;
    total: number;
    savedToPortfolio: number;
    completionPercent: number;
  };
  opportunitiesAndInternships: {
    savedOpportunities: number;
    totalOpportunities: number;
    appliedOpportunities: number;
    savedInternships: number;
    totalInternships: number;
    appliedInternships: number;
    totalSaved: number;
    totalApplied: number;
  };
  careerPreparation: {
    resumeAnalyzed: boolean;
    interviewQuestionsAnswered: number;
    interviewQuestionsTotal: number;
    prepChecklistCompleted: number;
    prepChecklistTotal: number;
    prepPercent: number;
    overallPercent: number;
  };
}

export interface AnalyticsSourceData {
  roadmap?: CareerRoadmapData | null;
  learningPlan?: WeeklyLearningPlan | null;
  buildProjects?: BuildProjectsData | null;
  opportunitiesData?: OpportunitiesData | null;
  internshipsData?: InternshipsJobsData | null;
  identityData?: ProfessionalIdentityData | null;
}

export function safeParseJson<T>(raw: string | null): T | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as T;
  } catch {
    return null;
  }
}

export function readAnalyticsSourcesFromStorage(storage: Pick<Storage, 'getItem'>): AnalyticsSourceData {
  return {
    roadmap: safeParseJson<CareerRoadmapData>(storage.getItem(ANALYTICS_STORAGE_KEYS.roadmap)),
    learningPlan: safeParseJson<WeeklyLearningPlan>(storage.getItem(ANALYTICS_STORAGE_KEYS.learn)),
    buildProjects: safeParseJson<BuildProjectsData>(storage.getItem(ANALYTICS_STORAGE_KEYS.build)),
    opportunitiesData: safeParseJson<OpportunitiesData>(storage.getItem(ANALYTICS_STORAGE_KEYS.opportunities)),
    internshipsData: safeParseJson<InternshipsJobsData>(storage.getItem(ANALYTICS_STORAGE_KEYS.internships)),
    identityData: safeParseJson<ProfessionalIdentityData>(storage.getItem(ANALYTICS_STORAGE_KEYS.identity)),
  };
}

export function calculateStudentProgressAnalytics(sources: AnalyticsSourceData): StudentProgressAnalytics {
  // 1. Roadmap tasks completed / total & completion %
  const milestones = Array.isArray(sources.roadmap?.milestones) ? sources.roadmap!.milestones : [];
  let roadmapCompleted = 0;
  let roadmapTotal = 0;
  for (const milestone of milestones) {
    const tasks = Array.isArray(milestone?.tasks) ? milestone.tasks : [];
    for (const task of tasks) {
      if (task && typeof task === 'object') {
        roadmapTotal += 1;
        if (task.completed === true) {
          roadmapCompleted += 1;
        }
      }
    }
  }
  const roadmapCompletionPercent = roadmapTotal > 0 ? Math.round((roadmapCompleted / roadmapTotal) * 100) : 0;

  // 2. Learning progress & completed skills
  const skillModules = Array.isArray(sources.learningPlan?.skillModules) ? sources.learningPlan!.skillModules : [];
  let learningCompleted = 0;
  let learningTotal = 0;
  const completedSkills: string[] = [];

  for (const mod of skillModules) {
    if (!mod || typeof mod !== 'object') continue;
    const tasks = Array.isArray(mod.tasks) ? mod.tasks : [];
    let modCompleted = 0;
    for (const task of tasks) {
      if (task && typeof task === 'object') {
        learningTotal += 1;
        if (task.completed === true) {
          learningCompleted += 1;
          modCompleted += 1;
        }
      }
    }
    if (tasks.length > 0 && modCompleted === tasks.length && typeof mod.skillName === 'string' && mod.skillName.trim()) {
      completedSkills.push(mod.skillName.trim());
    }
  }
  const learningProgressPercent = learningTotal > 0 ? Math.round((learningCompleted / learningTotal) * 100) : 0;

  // 3. Build projects (Active / Completed / Pending)
  const projects = Array.isArray(sources.buildProjects?.projects) ? sources.buildProjects!.projects : [];
  let activeProjects = 0;
  let completedProjects = 0;
  let pendingProjects = 0;
  let savedToPortfolio = 0;

  for (const proj of projects) {
    if (!proj || typeof proj !== 'object') continue;
    if (proj.status === 'In Progress') {
      activeProjects += 1;
    } else if (proj.status === 'Completed') {
      completedProjects += 1;
    } else {
      pendingProjects += 1;
    }
    if (proj.savedToPortfolio === true) {
      savedToPortfolio += 1;
    }
  }
  const totalProjects = activeProjects + completedProjects + pendingProjects;
  const projectsCompletionPercent = totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0;

  // 4. Saved opportunities & internships
  const opportunities = Array.isArray(sources.opportunitiesData?.opportunities)
    ? sources.opportunitiesData!.opportunities
    : [];
  const listings = Array.isArray(sources.internshipsData?.listings)
    ? sources.internshipsData!.listings
    : [];

  let savedOpportunities = 0;
  let appliedOpportunities = 0;
  for (const opp of opportunities) {
    if (!opp || typeof opp !== 'object') continue;
    if (opp.saved === true) savedOpportunities += 1;
    if (opp.status && opp.status !== 'Interested') appliedOpportunities += 1;
  }

  let savedInternships = 0;
  let appliedInternships = 0;
  for (const job of listings) {
    if (!job || typeof job !== 'object') continue;
    if (job.saved === true) savedInternships += 1;
    if (job.status && job.status !== 'Interested') appliedInternships += 1;
  }

  const totalSaved = savedOpportunities + savedInternships;
  const totalApplied = appliedOpportunities + appliedInternships;

  // 5. Career preparation progress (strictly derived from saved identity/prep & active application records)
  const resumeAnalyzed = Boolean(sources.identityData?.resume?.analysis);
  const interviewQuestions = Array.isArray(sources.identityData?.interviewPrep?.questions)
    ? sources.identityData!.interviewPrep!.questions
    : [];
  const interviewQuestionsTotal = interviewQuestions.length;
  const interviewQuestionsAnswered = interviewQuestions.filter(
    (q) => q && typeof q.userAnswer === 'string' && q.userAnswer.trim().length > 0
  ).length;

  // Prep checklist items derived strictly from saved artifacts
  const prepChecklistTotal = 4;
  let prepChecklistCompleted = 0;
  if (resumeAnalyzed) prepChecklistCompleted += 1;
  if (interviewQuestionsAnswered > 0) prepChecklistCompleted += 1;
  if (savedToPortfolio > 0 || completedProjects > 0) prepChecklistCompleted += 1;
  if (totalSaved > 0 || totalApplied > 0) prepChecklistCompleted += 1;

  const prepPercent = Math.round((prepChecklistCompleted / prepChecklistTotal) * 100);

  // Overall career preparation progress across the 4 CareerOS execution pillars
  const overallPercent = Math.round(
    (roadmapCompletionPercent + learningProgressPercent + projectsCompletionPercent + prepPercent) / 4
  );

  const hasAnyData =
    roadmapTotal > 0 ||
    learningTotal > 0 ||
    totalProjects > 0 ||
    opportunities.length > 0 ||
    listings.length > 0 ||
    resumeAnalyzed ||
    interviewQuestionsTotal > 0;

  return {
    hasAnyData,
    roadmap: {
      hasData: milestones.length > 0,
      completedTasks: roadmapCompleted,
      totalTasks: roadmapTotal,
      completionPercent: roadmapCompletionPercent,
    },
    learning: {
      hasData: skillModules.length > 0,
      completedTasks: learningCompleted,
      totalTasks: learningTotal,
      progressPercent: learningProgressPercent,
      completedSkillsCount: completedSkills.length,
      totalSkillsCount: skillModules.length,
      completedSkills,
    },
    projects: {
      hasData: totalProjects > 0,
      active: activeProjects,
      completed: completedProjects,
      pending: pendingProjects,
      total: totalProjects,
      savedToPortfolio,
      completionPercent: projectsCompletionPercent,
    },
    opportunitiesAndInternships: {
      savedOpportunities,
      totalOpportunities: opportunities.length,
      appliedOpportunities,
      savedInternships,
      totalInternships: listings.length,
      appliedInternships,
      totalSaved,
      totalApplied,
    },
    careerPreparation: {
      resumeAnalyzed,
      interviewQuestionsAnswered,
      interviewQuestionsTotal,
      prepChecklistCompleted,
      prepChecklistTotal,
      prepPercent,
      overallPercent,
    },
  };
}

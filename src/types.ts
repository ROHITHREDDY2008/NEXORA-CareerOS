export type CareerAreaId = 
  | 'discover'
  | 'roadmap'
  | 'learn'
  | 'build'
  | 'opportunities'
  | 'identity'
  | 'internships'
  | 'ai-agent';

export interface StudentProfile {
  name: string;
  email: string;
  university: string;
  degree: string;
  branch: string;
  currentYear: string;
  semester: string;
  graduationYear: string;
  targetRole: string;
  experienceLevel: string;
  skills: string[];
  interests: string[];
  bio: string;
}

export interface CareerPathRecommendation {
  title: string;
  matchReason: string;
}

export interface CareerDiscoveryAnalysis {
  careerPaths: CareerPathRecommendation[];
  currentStrengths: string[];
  missingSkills: string[];
  recommendedNextSteps: string[];
  matchingCriteriaExplanation: string;
  missingProfileInformation: string[];
  generatedAt: string;
}

export interface RoadmapTask {
  id: string;
  title: string;
  completed: boolean;
  estimatedTimeline: string;
}

export interface RoadmapMilestone {
  id: string;
  phase: 'short-term' | 'medium-term' | 'long-term';
  timeframe: string;
  title: string;
  category: 'learning' | 'project' | 'career-prep';
  description: string;
  relevanceExplanation: string;
  tasks: RoadmapTask[];
}

export interface CareerRoadmapData {
  targetCareer: string;
  milestones: RoadmapMilestone[];
  requiredSkills: string[];
  generatedAt: string;
}

export interface LearningTask {
  id: string;
  title: string;
  completed: boolean;
  estimatedTimeline: string;
}

export interface SkillLearningModule {
  id: string;
  skillName: string;
  priority: 'High' | 'Medium' | 'Low';
  importanceReason: string;
  learningDurationEstimate: string;
  beginnerSteps: string[];
  recommendedResources: string[];
  practicalExercises: string[];
  tasks: LearningTask[];
}

export interface WeeklyLearningPlan {
  targetCareer: string;
  skillModules: SkillLearningModule[];
  weeklyOverview: string;
  generatedAt: string;
}

export type ProjectStatus = 'Not Started' | 'In Progress' | 'Completed';

export interface ProjectIdea {
  id: string;
  title: string;
  description: string;
  problemSolved: string;
  difficultyLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  technologiesRequired: string[];
  skillsDeveloped: string[];
  implementationPlan: string[];
  expectedDeliverables: string[];
  estimatedCompletionTime: string;
  status: ProjectStatus;
  githubUrl?: string;
  demoUrl?: string;
  savedToPortfolio: boolean;
}

export interface BuildProjectsData {
  targetCareer: string;
  projects: ProjectIdea[];
  portfolioOverview: string;
  generatedAt: string;
}

export type OpportunityCategory = 'Hackathon' | 'Internship' | 'Scholarship' | 'Competition' | 'Workshop';
export type ApplicationStatus = 'Interested' | 'Applied' | 'Shortlisted' | 'Rejected' | 'Selected';

export interface OpportunityItem {
  id: string;
  title: string;
  organizer: string;
  category: OpportunityCategory;
  eligibilityRequirements: string;
  locationOrOnline: string;
  deadline: string;
  applicationUrl: string;
  sourceAndVerifiedDate: string;
  matchExplanation: string;
  isMatch: boolean;
  saved: boolean;
  status: ApplicationStatus;
  isExpired: boolean;
}

export interface OpportunitiesData {
  opportunities: OpportunityItem[];
  generatedAt: string;
}

export interface ResumeAnalysisResult {
  strengths: string[];
  missingSections: string[];
  improvementAreas: string[];
  tailoredSuggestions: string[];
}

export interface ResumeData {
  education: string;
  skills: string[];
  projectsText: string;
  experienceText: string;
  achievementsText: string;
  rawText?: string;
  analysis?: ResumeAnalysisResult;
}

export interface LinkedInData {
  profileUrl: string;
  headline: string;
  aboutSection: string;
  suggestions?: string[];
}

export interface PortfolioData {
  portfolioUrl: string;
  suggestions?: string[];
}

export interface InterviewQuestion {
  id: string;
  type: 'Technical' | 'Behavioral';
  question: string;
  userAnswer?: string;
  feedback?: string;
}

export interface InterviewPrepData {
  role: string;
  questions: InterviewQuestion[];
  generatedAt: string;
}

export interface ProfessionalIdentityData {
  resume: ResumeData;
  linkedin: LinkedInData;
  portfolio: PortfolioData;
  interviewPrep?: InterviewPrepData;
}

export type JobApplicationStatus = 'Interested' | 'Applied' | 'Assessment' | 'Interview' | 'Rejected' | 'Selected';

export interface JobListing {
  id: string;
  title: string;
  company: string;
  roleDescription: string;
  requiredSkills: string[];
  preferredSkills: string[];
  eligibilityCriteria: string;
  locationAndWorkMode: string;
  experienceRequirements: string;
  verifiedSalary?: string;
  applicationDeadline?: string;
  applicationUrl: string;
  sourceAndVerifiedDate: string;
  eligibilityAnalysis: {
    requirementsMet: string[];
    requirementsNotMet: string[];
    missingInformation: string[];
    skillsToImprove: string[];
  };
  preparationTasks: string[];
  saved: boolean;
  status: JobApplicationStatus;
  notes?: string;
  isExpired: boolean;
}

export interface InternshipsJobsData {
  listings: JobListing[];
  generatedAt: string;
}

export interface AiInsightResponse {
  text?: string;
  error?: string;
  analysis?: CareerDiscoveryAnalysis;
  roadmap?: CareerRoadmapData;
  learningPlan?: WeeklyLearningPlan;
  buildProjects?: BuildProjectsData;
  opportunitiesData?: OpportunitiesData;
  resumeAnalysis?: ResumeAnalysisResult;
  linkedinSuggestions?: string[];
  portfolioSuggestions?: string[];
  interviewPrep?: InterviewPrepData;
  interviewFeedback?: { feedback: string };
  internshipsData?: InternshipsJobsData;
}

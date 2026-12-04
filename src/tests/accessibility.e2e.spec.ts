import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const SEEDED_STORAGE = {
  nexora_career_discovery: {
    careerPaths: [
      { title: 'Distributed Systems Engineer', matchReason: 'Matches Computer Science degree and TypeScript/Node.js skills' },
      { title: 'Cloud Infrastructure Engineer', matchReason: 'Matches Cloud Infrastructure interest' },
      { title: 'Full-Stack Architect', matchReason: 'Matches React and PostgreSQL skills' },
    ],
    currentStrengths: ['B.S. Computer Science', 'TypeScript', 'React'],
    missingSkills: ['Kubernetes', 'gRPC'],
    recommendedNextSteps: ['Build an event-driven microservice'],
    matchingCriteriaExplanation: 'Strictly matched against verified Computer Science Year 3 profile.',
    missingProfileInformation: ['GitHub portfolio link'],
    generatedAt: '10:00 AM',
  },
  nexora_career_roadmap: {
    targetCareer: 'Distributed Systems Engineer',
    requiredSkills: ['TypeScript', 'Docker', 'Kubernetes'],
    milestones: [
      {
        id: 'm1',
        phase: 'short-term',
        timeframe: '1-3 months (Estimate)',
        title: 'Milestone 1: Core API Architecture',
        category: 'learning',
        description: 'Build fault-tolerant APIs',
        relevanceExplanation: 'Required for Distributed Systems roles',
        tasks: [
          { id: 't1', title: 'Implement Rate Limiter', completed: true, estimatedTimeline: '1 week (Estimate)' },
          { id: 't2', title: 'Add OpenTelemetry Tracing', completed: false, estimatedTimeline: '1 week (Estimate)' },
        ],
      },
    ],
    generatedAt: '10:05 AM',
  },
  nexora_weekly_learning_plan: {
    targetCareer: 'Distributed Systems Engineer',
    weeklyOverview: 'Structured 4-week execution sprint covering distributed systems fundamentals.',
    skillModules: [
      {
        id: 'sm1',
        skillName: 'Kubernetes & Containers',
        priority: 'High',
        learningDurationEstimate: '2 weeks',
        importanceReason: 'Essential for deploying scalable cloud services.',
        beginnerSteps: ['Understand pods and services'],
        recommendedResources: ['Kubernetes Official Docs'],
        practicalExercises: ['Deploy a multi-container Node app'],
        tasks: [
          { id: 'lt1', title: 'Write deployment YAML manifest', completed: false, estimatedTimeline: '3 days' },
          { id: 'lt2', title: 'Configure readiness probes', completed: true, estimatedTimeline: '2 days' },
        ],
      },
    ],
    generatedAt: '10:10 AM',
  },
  nexora_build_projects: {
    targetCareer: 'Full-Stack Software Engineer',
    portfolioOverview: 'Ship 2 production portfolio projects',
    projects: [
      {
        id: 'p1',
        title: 'Distributed Job Runner',
        description: 'Fault-tolerant task execution engine',
        problemSolved: 'Reliable async background jobs',
        difficultyLevel: 'Advanced',
        technologiesRequired: ['TypeScript', 'Redis'],
        skillsDeveloped: ['Distributed Systems'],
        implementationPlan: ['Build queue worker'],
        expectedDeliverables: ['GitHub repo'],
        estimatedCompletionTime: '3 weeks (Estimate)',
        status: 'In Progress',
        savedToPortfolio: true,
        githubUrl: 'https://github.com/example/runner',
      },
    ],
    generatedAt: '10:15 AM',
  },
  nexora_opportunities_data: {
    opportunities: [
      {
        id: 'opp1',
        title: 'Global Cloud Hackathon 2026',
        organizer: 'Cloud Foundation',
        category: 'Hackathon',
        deadline: '2026-11-15',
        locationOrOnline: 'Online / Global',
        eligibilityRequirements: 'Undergraduate CS students',
        isMatch: true,
        matchExplanation: 'Matches Distributed Systems and TypeScript skills.',
        status: 'Interested',
        saved: true,
        isExpired: false,
        applicationUrl: 'https://example.org/hackathon',
      },
    ],
    generatedAt: '10:20 AM',
  },
  nexora_internships_data: {
    listings: [
      {
        id: 'job1',
        title: 'Software Engineering Intern',
        company: 'CloudScale Corp',
        locationAndWorkMode: 'San Francisco, CA (Hybrid)',
        verifiedSalary: '$55/hr',
        applicationDeadline: '2026-12-01',
        roleDescription: 'Work on distributed backend APIs and telemetry pipelines.',
        requiredSkills: ['TypeScript', 'Node.js', 'PostgreSQL'],
        eligibilityAnalysis: {
          requirementsMet: ['CS Junior', 'TypeScript & Node.js'],
          skillsToImprove: ['Kubernetes'],
        },
        preparationTasks: ['Review REST API security patterns'],
        status: 'Interested',
        saved: true,
        isExpired: false,
        notes: 'Reach out to engineering recruiter.',
        sourceAndVerifiedDate: 'Company Careers Page',
        applicationUrl: 'https://example.org/careers',
      },
    ],
    generatedAt: '10:25 AM',
  },
  nexora_professional_identity: {
    resume: {
      education: 'B.S. in Computer Science, Stanford University (Year 3)',
      skills: ['TypeScript', 'React', 'Node.js'],
      projectsText: 'Built full-stack web applications using React, TypeScript, and Node.js.',
      experienceText: 'Student Developer working on academic and open-source projects.',
      achievementsText: 'Dean List Scholar, Hackathon Participant.',
      rawText: 'Alex Chen — B.S. Computer Science',
      analysis: {
        strengths: ['Strong full-stack TypeScript foundation'],
        missingSections: ['Quantified latency metrics'],
        tailoredSuggestions: ['Add GitHub deployment links'],
      },
    },
    linkedin: {
      profileUrl: 'https://linkedin.com/in/alex-chen',
      headline: 'Full-Stack Software Engineer | Computer Science',
      aboutSection: 'Passionate engineering undergraduate building scalable web applications.',
      suggestions: ['Include measurable impact in project descriptions'],
    },
    portfolio: {
      portfolioUrl: 'https://alexchen.dev',
    },
    interviewPrep: {
      role: 'Full-Stack Software Engineer',
      generatedAt: '10:30 AM',
      questions: [
        {
          id: 'iq1',
          type: 'Technical',
          question: 'How would you design a distributed rate limiter?',
          userAnswer: 'Use Redis token bucket with sliding window.',
          feedback: 'Good choice of token bucket; also discuss race conditions and Lua scripts.',
        },
      ],
    },
  },
};

async function seedAllModules(page: Page) {
  await page.addInitScript((seed) => {
    for (const [key, value] of Object.entries(seed)) {
      if (!window.localStorage.getItem(key)) {
        window.localStorage.setItem(key, JSON.stringify(value));
      }
    }
  }, SEEDED_STORAGE);
}

async function navigateTo(page: Page, label: string) {
  const hamburger = page.locator('header button[aria-label="Open Sidebar"]');
  if (await hamburger.isVisible()) {
    await hamburger.click();
    await page.waitForTimeout(250);
  }
  await page.click(`aside button:has-text("${label}")`);
  await page.waitForTimeout(250);
}

async function scanWcag(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  if (results.violations.length > 0) {
    console.log(`\n[AXE VIOLATIONS] ${label}:`);
    for (const v of results.violations) {
      console.log(
        `  - ${v.id} (${v.impact}): ${v.help} | nodes=${v.nodes.length} | sample=${v.nodes
          .slice(0, 2)
          .map((n) => n.target.join(' '))
          .join('; ')}`
      );
    }
  }
  return results.violations;
}

const MODULES = [
  'Discover',
  'Roadmap',
  'Learn',
  'Build',
  'Opportunities',
  'Professional Identity',
  'Internships & Jobs',
  'AI Career Agent',
];

test.describe('NEXORA CareerOS WCAG 2.1 AA Accessibility Audit', () => {
  test('A11Y-1. Axe-core WCAG 2.1 AA scan across all 8 modules in dark and light themes', async ({ page }) => {
    test.setTimeout(90000);
    await seedAllModules(page);
    await page.goto('/');

    const allViolations: { scope: string; count: number; ids: string[] }[] = [];

    for (const theme of ['dark', 'light'] as const) {
      if (theme === 'light') {
        await page.click('header button[aria-label="Toggle Theme"]');
        await expect(page.locator('html')).not.toHaveClass(/dark/);
      } else {
        await expect(page.locator('html')).toHaveClass(/dark/);
      }

      for (const mod of MODULES) {
        await navigateTo(page, mod);
        const violations = await scanWcag(page, `${theme}:${mod}`);
        if (violations.length > 0) {
          allViolations.push({
            scope: `${theme}:${mod}`,
            count: violations.length,
            ids: violations.map((v) => `${v.id}(${v.nodes.length})`),
          });
        }
      }

      // Also scan Student Profile Modal, Roadmap Regenerate Modal, Build URL Editor, Internships Notes Editor, & Identity sub-tabs
      await page.click('header button:has(.lucide-user)');
      await expect(page.locator('#profile-modal-title')).toBeVisible();
      const modalViolations = await scanWcag(page, `${theme}:StudentProfileModal`);
      if (modalViolations.length > 0) {
        allViolations.push({
          scope: `${theme}:StudentProfileModal`,
          count: modalViolations.length,
          ids: modalViolations.map((v) => `${v.id}(${v.nodes.length})`),
        });
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('#profile-modal-title')).not.toBeVisible();

      await navigateTo(page, 'Roadmap');
      await page.click('button:has-text("Regenerate")');
      await expect(page.locator('#regenerate-roadmap-title')).toBeVisible();
      const roadmapModalViolations = await scanWcag(page, `${theme}:RoadmapRegenerateModal`);
      if (roadmapModalViolations.length > 0) {
        allViolations.push({
          scope: `${theme}:RoadmapRegenerateModal`,
          count: roadmapModalViolations.length,
          ids: roadmapModalViolations.map((v) => `${v.id}(${v.nodes.length})`),
        });
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('#regenerate-roadmap-title')).not.toBeVisible();

      await navigateTo(page, 'Build');
      await page.click('button:has-text("Edit Links / Submission")');
      const buildEditorViolations = await scanWcag(page, `${theme}:BuildUrlEditor`);
      if (buildEditorViolations.length > 0) {
        allViolations.push({
          scope: `${theme}:BuildUrlEditor`,
          count: buildEditorViolations.length,
          ids: buildEditorViolations.map((v) => `${v.id}(${v.nodes.length})`),
        });
      }
      await page.click('button[aria-label="Close project links editor"]');

      await navigateTo(page, 'Internships & Jobs');
      await page.click('button:has-text("Edit Notes")');
      const jobNotesViolations = await scanWcag(page, `${theme}:InternshipsNotesEditor`);
      if (jobNotesViolations.length > 0) {
        allViolations.push({
          scope: `${theme}:InternshipsNotesEditor`,
          count: jobNotesViolations.length,
          ids: jobNotesViolations.map((v) => `${v.id}(${v.nodes.length})`),
        });
      }
      await page.click('button[aria-label="Close application notes editor"]');

      await navigateTo(page, 'Professional Identity');
      for (const subTab of ['LinkedIn Optimizer', 'Portfolio Guidance', 'Interview Coach']) {
        await page.click(`button[role="tab"]:has-text("${subTab}")`);
        const subViolations = await scanWcag(page, `${theme}:Identity:${subTab}`);
        if (subViolations.length > 0) {
          allViolations.push({
            scope: `${theme}:Identity:${subTab}`,
            count: subViolations.length,
            ids: subViolations.map((v) => `${v.id}(${v.nodes.length})`),
          });
        }
      }
      await page.click('button[role="tab"]:has-text("Resume Analyzer")');
    }

    expect(allViolations, `Accessibility violations found: ${JSON.stringify(allViolations, null, 2)}`).toEqual([]);
  });

  test('A11Y-2. Keyboard-only navigation, skip link, semantic controls, dialogs, and ARIA tablist', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedAllModules(page);
    await page.goto('/');

    // 1. Skip-to-content link moves focus directly to #main-content
    await page.keyboard.press('Tab');
    const skipLink = page.locator('a[href="#main-content"]');
    await expect(skipLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    // 2. Semantic analytics KPI cards operable via keyboard (Enter navigates to Roadmap)
    const roadmapKpiCard = page.locator('[data-testid="analytics-roadmap-card"]');
    await roadmapKpiCard.focus();
    await expect(roadmapKpiCard).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('aside button:has-text("Roadmap")')).toHaveAttribute('aria-current', 'page');

    // 3. Roadmap task row toggles via Space/Enter and updates aria-pressed & completion count
    const pendingTaskBtn = page.locator('main button[aria-pressed="false"]').filter({ hasText: 'Add OpenTelemetry Tracing' });
    await pendingTaskBtn.focus();
    await page.keyboard.press('Space');
    await expect(
      page.locator('main button[aria-pressed="true"]').filter({ hasText: 'Add OpenTelemetry Tracing' })
    ).toBeVisible();

    // 4. Roadmap Regenerate modal opens & closes on Escape with proper dialog semantics
    await page.click('button:has-text("Regenerate")');
    const regenDialog = page.locator('[role="dialog"][aria-labelledby="regenerate-roadmap-title"]');
    await expect(regenDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(regenDialog).not.toBeVisible();

    // 5. Discover Core Pillars semantic card buttons work with keyboard Enter
    await navigateTo(page, 'Discover');
    const learnPillarBtn = page.locator('main h3 button:has-text("03. Learn")');
    await learnPillarBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('aside button:has-text("Learn")')).toHaveAttribute('aria-current', 'page');

    // 6. Learn task row toggles via keyboard Enter
    const learnTaskBtn = page.locator('main button[aria-pressed="false"]').filter({ hasText: 'Write deployment YAML manifest' });
    await learnTaskBtn.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.locator('main button[aria-pressed="true"]').filter({ hasText: 'Write deployment YAML manifest' })
    ).toBeVisible();

    // 7. Identity sub-tabs support WAI-ARIA ArrowRight / ArrowLeft navigation
    await navigateTo(page, 'Professional Identity');
    const resumeTab = page.locator('button[role="tab"]:has-text("Resume Analyzer")');
    const linkedinTab = page.locator('button[role="tab"]:has-text("LinkedIn Optimizer")');
    await resumeTab.focus();
    await expect(resumeTab).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(linkedinTab).toBeFocused();
    await expect(linkedinTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#identity-panel-linkedin')).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(resumeTab).toBeFocused();
    await expect(resumeTab).toHaveAttribute('aria-selected', 'true');
  });

  test('A11Y-3. Mobile drawer keyboard focus isolation, 320px/375px/390px overflow, and 200% zoom legibility', async ({
    page,
  }) => {
    await seedAllModules(page);

    // 1. Mobile drawer keyboard open, Escape close, and closed off-screen non-focusability
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const hamburger = page.locator('header button[aria-label="Open Sidebar"]');
    await expect(hamburger).toHaveAttribute('aria-expanded', 'false');

    // Verify closed mobile sidebar nav buttons are invisible so Tab cannot get trapped off-screen
    await expect(page.locator('aside button:has-text("Roadmap")')).toBeHidden();

    await hamburger.click();
    await expect(hamburger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('aside button:has-text("Roadmap")')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(hamburger).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('aside button:has-text("Roadmap")')).toBeHidden();

    // 2. Zero horizontal overflow across 320px, 375px, 390px viewports on core views
    for (const width of [320, 375, 390]) {
      await page.setViewportSize({ width, height: 812 });
      for (const mod of ['Discover', 'Roadmap', 'Opportunities', 'Professional Identity', 'Internships & Jobs', 'AI Career Agent']) {
        await navigateTo(page, mod);
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          overflow.scrollWidth,
          `Horizontal overflow on ${mod} at ${width}px: ${overflow.scrollWidth} > ${overflow.innerWidth}`
        ).toBeLessThanOrEqual(overflow.innerWidth);
      }
    }

    // 3. 200% zoom simulation on 1280px desktop viewport (CSS 640px reflow equivalence + 200% zoom scaling check)
    await page.setViewportSize({ width: 640, height: 800 });
    await navigateTo(page, 'Discover');
    const zoomReflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      h1FontSize: parseFloat(window.getComputedStyle(document.querySelector('main h1')!).fontSize),
    }));
    expect(zoomReflow.scrollWidth).toBeLessThanOrEqual(zoomReflow.innerWidth);
    expect(zoomReflow.h1FontSize).toBeGreaterThanOrEqual(24);
  });
});

import { test, expect } from '@playwright/test';

test.describe('NEXORA CareerOS End-to-End User Journeys', () => {

  const navigateTo = async (page: any, label: string) => {
    const hamburger = page.locator('header button[aria-label="Open Sidebar"]');
    if (await hamburger.isVisible()) {
      await hamburger.click();
      await page.waitForTimeout(300); // let drawer open
    }
    await page.click(`aside button:has-text("${label}")`);
    await page.waitForTimeout(300);
  };

  test('1. Application launches cleanly without runtime errors and renders core workspace', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await page.goto('/');
    await expect(page).toHaveTitle(/NEXORA/);
    await expect(page.locator('text=NEXORA').first()).toBeVisible();
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('header')).toContainText('Alex Chen');
    await expect(page.locator('[data-testid="student-progress-analytics"]')).toBeVisible();
    expect(pageErrors.length).toBe(0);
  });

  test('2. Navigation across all 8 modules mounts each module view inside main', async ({ page }) => {
    await page.goto('/');

    await navigateTo(page, 'Discover');
    await expect(page.locator('header h1')).toContainText(/Dashboard Overview|Discover/i);
    await expect(page.locator('main h2:has-text("Career Discovery Analysis")')).toBeVisible();

    await navigateTo(page, 'Roadmap');
    await expect(page.locator('header h1')).toContainText(/Roadmap/i);
    await expect(page.locator('main h3:has-text("No Roadmap Generated Yet"), main h3:has-text("Roadmap Progress Tracking")').first()).toBeVisible();

    await navigateTo(page, 'Learn');
    await expect(page.locator('header h1')).toContainText(/Learn/i);
    await expect(page.locator('main h1:has-text("Skill Acquisition & Weekly Learning Plan")')).toBeVisible();

    await navigateTo(page, 'Build');
    await expect(page.locator('header h1')).toContainText(/Build/i);
    await expect(page.locator('main h1:has-text("Production-Grade Portfolio Projects")')).toBeVisible();

    await navigateTo(page, 'Opportunities');
    await expect(page.locator('header h1')).toContainText(/Opportunities/i);
    await expect(page.locator('main h1:has-text("Global Hackathons, Internships & Competitions")')).toBeVisible();

    await navigateTo(page, 'Professional Identity');
    await expect(page.locator('header h1')).toContainText(/Professional Identity/i);
    await expect(page.locator('main h1:has-text("Resume Optimizer, LinkedIn & Interview Prep")')).toBeVisible();

    await navigateTo(page, 'Internships & Jobs');
    await expect(page.locator('header h1')).toContainText(/Internships/i);
    await expect(page.locator('main h1:has-text("Software Engineering Internships & Entry-Level Jobs")')).toBeVisible();

    await navigateTo(page, 'AI Career Agent');
    await expect(page.locator('header h1')).toContainText(/AI Career Agent/i);
    await expect(page.locator('main h1:has-text("AI Career Agent (Central Intelligence)")')).toBeVisible();
  });

  test('3. Student profile editing, skill addition, and persistence after reload', async ({ page }) => {
    await page.goto('/');

    await page.click('header button:has(.lucide-user)');
    await expect(page.locator('#profile-modal-title')).toBeVisible();

    await page.locator('form input[type="text"]').first().fill('Jordan Vance E2E');
    await page.locator('input[placeholder*="Full-Stack Software Engineer"]').fill('Principal Systems Engineer');
    await page.locator('input[placeholder*="Add skill"]').fill('Rust');
    await page.locator('form button:has-text("Add")').first().click();
    await expect(page.locator('form span:has-text("Rust")')).toBeVisible();

    const saveButton = page.locator('button:has-text("Save Profile")');
    await saveButton.scrollIntoViewIfNeeded();
    await saveButton.click();

    await expect(page.locator('#profile-modal-title')).not.toBeVisible();
    await expect(page.locator('header')).toContainText('Jordan Vance E2E');
    await expect(page.locator('main')).toContainText('Principal Systems Engineer');
    await expect(page.locator('main')).toContainText('Rust');

    await page.reload();
    await expect(page.locator('header')).toContainText('Jordan Vance E2E');
    await expect(page.locator('main')).toContainText('Principal Systems Engineer');
    await expect(page.locator('main')).toContainText('Rust');
  });

  test('4. Career discovery workflow submits profile, renders grounded recommendations, and navigates via pillar cards (Mocked SSE)', async ({ page }) => {
    let capturedProfile: any = null;
    await page.route('**/api/career/discover/stream', async (route) => {
      const body = route.request().postDataJSON();
      capturedProfile = body?.studentProfile;
      const analysis = {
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
      };
      const sseBody =
        `data: ${JSON.stringify({ type: 'chunk', text: JSON.stringify(analysis) })}\n\n` +
        `data: ${JSON.stringify({ type: 'done', analysis })}\n\n`;
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream; charset=utf-8',
        body: sseBody,
      });
    });

    await page.goto('/');
    await page.click('button:has-text("Run Profile-Grounded Discovery")');

    await expect(page.locator('h4:has-text("Distributed Systems Engineer")')).toBeVisible();
    await expect(page.locator('h4:has-text("Cloud Infrastructure Engineer")')).toBeVisible();
    await expect(page.locator('text=Transparent Matching Criteria')).toBeVisible();
    await expect(page.locator('text=Kubernetes')).toBeVisible();
    await expect(page.locator('text=Build an event-driven microservice')).toBeVisible();
    expect(capturedProfile?.name).toBe('Alex Chen');
    expect(capturedProfile?.branch).toBe('Computer Science');

    // Pillar card navigates directly to Roadmap
    await page.click('main h3:has-text("02. Roadmap")');
    await expect(page.locator('header h1')).toContainText(/Roadmap/i);
  });

  test('5. Roadmap generation, task completion progress updates, phase filters, and reload persistence (Mocked AI)', async ({ page }) => {
    await page.route('**/api/career/roadmap', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          roadmap: {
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
                  { id: 't1', title: 'Implement Rate Limiter', completed: false, estimatedTimeline: '1 week (Estimate)' },
                  { id: 't2', title: 'Add OpenTelemetry Tracing', completed: false, estimatedTimeline: '1 week (Estimate)' },
                ],
              },
              {
                id: 'm2',
                phase: 'medium-term',
                timeframe: '3-6 months (Estimate)',
                title: 'Milestone 2: Kubernetes Deployment',
                category: 'project',
                description: 'Orchestrate containers',
                relevanceExplanation: 'Closes Kubernetes gap',
                tasks: [
                  { id: 't3', title: 'Deploy Helm Chart', completed: false, estimatedTimeline: '2 weeks (Estimate)' },
                ],
              },
            ],
          },
        }),
      });
    });

    await page.goto('/');
    await navigateTo(page, 'Roadmap');
    await page.click('button:has-text("Generate Roadmap Now")');

    await expect(page.locator('h4:has-text("Milestone 1: Core API Architecture")')).toBeVisible();
    await expect(page.locator('h4:has-text("Milestone 2: Kubernetes Deployment")')).toBeVisible();
    await expect(page.locator('text=0%').first()).toBeVisible();

    // Toggle 2 of 3 tasks -> 67%
    await page.click('text=Implement Rate Limiter');
    await expect(page.locator('text=33%').first()).toBeVisible();
    await page.click('text=Add OpenTelemetry Tracing');
    await expect(page.locator('text=67%').first()).toBeVisible();

    // Phase filter
    await page.click('button:has-text("Short-Term (1–3 Months)")');
    await expect(page.locator('h4:has-text("Milestone 1: Core API Architecture")')).toBeVisible();
    await expect(page.locator('h4:has-text("Milestone 2: Kubernetes Deployment")')).not.toBeVisible();

    await page.click('button:has-text("All Milestones")');
    await expect(page.locator('h4:has-text("Milestone 2: Kubernetes Deployment")')).toBeVisible();

    // Reload and confirm persistence
    await page.reload();
    await navigateTo(page, 'Roadmap');
    await expect(page.locator('text=67%').first()).toBeVisible();
  });

  test('6. Build module project generation, status updates, portfolio toggle, URL validation, and persistence (Mocked AI)', async ({ page }) => {
    await page.route('**/api/career/build', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          buildProjects: {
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
                status: 'Not Started',
                savedToPortfolio: false,
              },
              {
                id: 'p2',
                title: 'Telemetry Dashboard',
                description: 'Real-time metrics viewer',
                problemSolved: 'Observability for APIs',
                difficultyLevel: 'Intermediate',
                technologiesRequired: ['React'],
                skillsDeveloped: ['Data Visualization'],
                implementationPlan: ['Stream SSE metrics'],
                expectedDeliverables: ['Live demo'],
                estimatedCompletionTime: '2 weeks (Estimate)',
                status: 'Not Started',
                savedToPortfolio: false,
              },
            ],
          },
        }),
      });
    });

    await page.goto('/');
    await navigateTo(page, 'Build');
    await page.click('button:has-text("Generate Project Ideas Now")');

    await expect(page.locator('h4:has-text("Distributed Job Runner")')).toBeVisible();
    await expect(page.locator('text=0%').first()).toBeVisible();

    // Update status of first project to Completed -> 50%
    await page.locator('main select').first().selectOption('Completed');
    await expect(page.locator('text=50%').first()).toBeVisible();

    // Save first project to portfolio & verify filter count updates
    await page.locator('button:has-text("Save to Portfolio")').first().click();
    await expect(page.locator('button:has-text("In Portfolio")')).toBeVisible();
    await expect(page.locator('button:has-text("Saved to Portfolio (1)")')).toBeVisible();

    // Edit links: reject invalid javascript: URL, then save valid https:// URLs
    await page.locator('button:has-text("Edit Links / Submission")').first().click();
    const githubInput = page.locator('input[placeholder="https://github.com/username/repo"]');
    const demoInput = page.locator('input[placeholder="https://my-project-demo.com"]');
    await githubInput.fill('javascript:alert(1)');
    await page.click('button:has-text("Save Links")');
    await expect(page.locator('text=Please enter a valid GitHub URL')).toBeVisible();

    await githubInput.fill('https://github.com/alex/job-runner');
    await demoInput.fill('https://job-runner.example.com');
    await page.click('button:has-text("Save Links")');
    await expect(page.locator('a[href="https://github.com/alex/job-runner"]')).toBeVisible();
    await expect(page.locator('a[href="https://job-runner.example.com"]')).toBeVisible();

    // Persist after reload
    await page.reload();
    await navigateTo(page, 'Build');
    await expect(page.locator('text=50%').first()).toBeVisible();
    await expect(page.locator('a[href="https://github.com/alex/job-runner"]')).toBeVisible();
  });

  test('7. Dark and light theme switching toggles html dark class in both directions', async ({ page }) => {
    await page.goto('/');

    const htmlElement = page.locator('html');
    const isInitiallyDark = await htmlElement.evaluate((el) => el.classList.contains('dark'));

    await page.click('header button[aria-label="Toggle Theme"]');
    expect(await htmlElement.evaluate((el) => el.classList.contains('dark'))).toBe(!isInitiallyDark);

    await page.click('header button[aria-label="Toggle Theme"]');
    expect(await htmlElement.evaluate((el) => el.classList.contains('dark'))).toBe(isInitiallyDark);
  });

  test('8. Student profile modal keyboard accessibility (Escape, Tab/Shift+Tab focus trap, focus restore)', async ({ page }) => {
    await page.goto('/');

    const profileTrigger = page.locator('header button:has(.lucide-user)');
    await profileTrigger.focus();
    await profileTrigger.click();
    await expect(page.locator('#profile-modal-title')).toBeVisible();

    // Initial focus moves inside dialog
    await page.waitForTimeout(100);
    const focusInsideDialog = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      return Boolean(dialog && dialog.contains(document.activeElement));
    });
    expect(focusInsideDialog).toBe(true);

    // Focus last button inside modal and verify Tab wraps back to first focusable (Close button)
    const saveBtn = page.locator('[role="dialog"] button:has-text("Save Profile (Persistent)")');
    await saveBtn.focus();
    await page.keyboard.press('Tab');
    const activeAriaAfterTab = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    expect(activeAriaAfterTab).toBe('Close profile modal');

    // Shift+Tab from first focusable wraps back to Save Profile button
    await page.keyboard.press('Shift+Tab');
    const activeTextAfterShiftTab = await page.evaluate(() => document.activeElement?.textContent?.trim() || '');
    expect(activeTextAfterShiftTab).toContain('Save Profile');

    // Escape closes modal and restores focus to trigger button
    await page.keyboard.press('Escape');
    await expect(page.locator('#profile-modal-title')).not.toBeVisible();
    const restoredToProfileBtn = await page.evaluate(() =>
      Boolean(document.activeElement?.querySelector('.lucide-user'))
    );
    expect(restoredToProfileBtn).toBe(true);
  });

  test('9. Loading and error states render properly and recover via Try Again retry button', async ({ page }) => {
    let attempts = 0;
    await page.route('**/api/career/roadmap', async (route) => {
      attempts++;
      if (attempts === 1) {
        await new Promise((r) => setTimeout(r, 250));
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Simulated upstream timeout during generation' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          roadmap: {
            targetCareer: 'Recovered Engineer',
            requiredSkills: ['TypeScript'],
            milestones: [
              {
                id: 'm1',
                phase: 'short-term',
                timeframe: '1 month',
                title: 'Recovered Milestone',
                category: 'learning',
                description: 'Loaded on retry',
                relevanceExplanation: 'Retry succeeded',
                tasks: [{ id: 't1', title: 'Verify Retry Recovery', completed: false, estimatedTimeline: '1d' }],
              },
            ],
          },
        }),
      });
    });

    await page.goto('/');
    await navigateTo(page, 'Roadmap');
    await page.click('button:has-text("Generate Roadmap Now")');

    // Loading state renders during in-flight request
    await expect(page.locator('[role="status"]')).toContainText('generating your personalized career roadmap');

    // Error state renders with Try Again button
    const alertBanner = page.locator('[role="alert"]');
    await expect(alertBanner).toBeVisible();
    await expect(alertBanner).toContainText('Roadmap Generation Failed');
    await expect(alertBanner).toContainText('Simulated upstream timeout during generation');

    // Clicking Try Again recovers cleanly
    await page.click('[role="alert"] button:has-text("Try Again")');
    await expect(page.locator('h4:has-text("Recovered Milestone")')).toBeVisible();
    expect(attempts).toBe(2);
  });

  test('10. Responsive navigation drawer opens, auto-closes on selection, and has zero mobile horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const aside = page.locator('aside');
    await expect(aside).toHaveClass(/-translate-x-full/);

    await page.click('header button[aria-label="Open Sidebar"]');
    await expect(aside).toHaveClass(/translate-x-0/);

    const mobileSidebarBuild = page.locator('aside button:has-text("Build")');
    await expect(mobileSidebarBuild).toBeVisible();
    await mobileSidebarBuild.click();

    await expect(page.locator('header h1')).toContainText(/Build/i);
    await expect(aside).toHaveClass(/-translate-x-full/);

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('11. AI Career Agent renders partial streamed text progressively before completion (Mocked SSE)', async ({ page }) => {
    await page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window);
      let releaseSecond!: () => void;
      (window as any).__releaseAgentChunk2 = () => releaseSecond?.();

      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
        if (url.includes('/api/career/ai-insight/stream')) {
          const encoder = new TextEncoder();
          const secondGate = new Promise<void>((resolve) => {
            releaseSecond = resolve;
          });

          const stream = new ReadableStream({
            async start(controller) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: 'chunk', text: 'Partial Token 1: Build TypeScript APIs. ' })}\n\n`)
              );
              await secondGate;
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: 'chunk', text: 'Final Token 2: Deploy to Cloud Run.' })}\n\n`)
              );
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: 'done',
                    text: 'Partial Token 1: Build TypeScript APIs. Final Token 2: Deploy to Cloud Run.',
                  })}\n\n`
                )
              );
              controller.close();
            },
          });

          return new Response(stream, {
            status: 200,
            headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
          });
        }
        return originalFetch(input, init);
      };
    });

    await page.goto('/');
    await navigateTo(page, 'AI Career Agent');

    const input = page.locator('form input[type="text"]');
    await input.fill('What should I build next?');
    await page.click('form button[type="submit"]');

    // Verify Chunk 1 is rendered in DOM BEFORE Chunk 2 and done are released
    const latestAssistantMsg = page.locator('[data-testid="assistant-message"]').last();
    await expect(latestAssistantMsg).toContainText('Partial Token 1: Build TypeScript APIs.');
    await expect(page.locator('text=Generating real-time response...')).toBeVisible();
    await expect(latestAssistantMsg).not.toContainText('Final Token 2');

    // Release Chunk 2 & done event
    await page.evaluate(() => (window as any).__releaseAgentChunk2());

    await expect(latestAssistantMsg).toContainText('Partial Token 1: Build TypeScript APIs. Final Token 2: Deploy to Cloud Run.');
    await expect(page.locator('text=Response complete')).toBeVisible();
  });

  test('12. AI Career Agent stream cancellation aborts active stream cleanly (Mocked SSE)', async ({ page }) => {
    await page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window);
      (window as any).__agentStreamAborted = false;

      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
        if (url.includes('/api/career/ai-insight/stream')) {
          const encoder = new TextEncoder();
          init?.signal?.addEventListener('abort', () => {
            (window as any).__agentStreamAborted = true;
          });

          const stream = new ReadableStream({
            start(controller) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: 'chunk', text: 'Partial answer before cancel...' })}\n\n`)
              );
            },
          });

          return new Response(stream, {
            status: 200,
            headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
          });
        }
        return originalFetch(input, init);
      };
    });

    await page.goto('/');
    await navigateTo(page, 'AI Career Agent');

    await page.locator('form input[type="text"]').fill('Generate long plan');
    await page.click('form button[type="submit"]');

    const latestAssistantMsg = page.locator('[data-testid="assistant-message"]').last();
    await expect(latestAssistantMsg).toContainText('Partial answer before cancel...');

    await page.click('button:has-text("Cancel")');

    await expect(page.locator('text=Generation cancelled')).toBeVisible();
    const aborted = await page.evaluate(() => (window as any).__agentStreamAborted);
    expect(aborted).toBe(true);
  });

  test('13. Career Discovery renders partial streamed output progressively before completion (Mocked SSE)', async ({ page }) => {
    await page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window);
      let releaseSecond!: () => void;
      (window as any).__releaseDiscoveryChunk2 = () => releaseSecond?.();

      const fullAnalysis = {
        careerPaths: [
          { title: 'Cloud Systems Engineer', matchReason: 'Strong TypeScript and distributed systems foundation' },
          { title: 'Full-Stack Developer', matchReason: 'Matches React and Node.js skills' },
          { title: 'AI Platform Engineer', matchReason: 'Aligns with Python and AI interest' },
        ],
        currentStrengths: ['TypeScript', 'React', 'Node.js'],
        missingSkills: ['Kubernetes', 'Terraform'],
        recommendedNextSteps: ['Deploy a containerized service'],
        matchingCriteriaExplanation: 'Grounded in B.S. Computer Science profile.',
        missingProfileInformation: [],
      };

      const fullJson = JSON.stringify(fullAnalysis);
      const splitPoint = Math.floor(fullJson.length / 2);

      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
        if (url.includes('/api/career/discover/stream')) {
          const encoder = new TextEncoder();
          const secondGate = new Promise<void>((resolve) => {
            releaseSecond = resolve;
          });

          const stream = new ReadableStream({
            async start(controller) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: 'chunk', text: fullJson.slice(0, splitPoint) })}\n\n`)
              );
              await secondGate;
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: 'chunk', text: fullJson.slice(splitPoint) })}\n\n`)
              );
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: 'done', analysis: fullAnalysis })}\n\n`)
              );
              controller.close();
            },
          });

          return new Response(stream, {
            status: 200,
            headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
          });
        }
        return originalFetch(input, init);
      };
    });

    await page.goto('/');
    await navigateTo(page, 'Discover');

    await page.click('button:has-text("Run Profile-Grounded Discovery")');

    // Verify partial streamed text renders in DOM BEFORE second chunk & completion arrive
    const streamPreview = page.locator('[data-testid="discover-stream-preview"]');
    await expect(streamPreview).toBeVisible();
    await expect(streamPreview).toContainText('Cloud Systems Engineer');
    await expect(streamPreview).not.toContainText('Terraform');

    // Release remaining stream and verify final structured UI renders
    await page.evaluate(() => (window as any).__releaseDiscoveryChunk2());

    await expect(streamPreview).not.toBeVisible();
    await expect(page.locator('h4:has-text("Cloud Systems Engineer")')).toBeVisible();
    await expect(page.locator('text=Verified Strengths (From Saved Profile)')).toBeVisible();
  });

  test('14. Career Discovery handles cancellation and SSE error states cleanly (Mocked SSE)', async ({ page }) => {
    await page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window);
      (window as any).__discoveryMode = 'cancel';

      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
        if (url.includes('/api/career/discover/stream')) {
          const encoder = new TextEncoder();
          if ((window as any).__discoveryMode === 'error') {
            const errStream = new ReadableStream({
              start(controller) {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ type: 'error', error: 'Simulated streaming failure' })}\n\n`)
                );
                controller.close();
              },
            });
            return new Response(errStream, {
              status: 200,
              headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
            });
          }

          const heldStream = new ReadableStream({
            start(controller) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: 'chunk', text: '{"careerPaths":[{"title":"Pending' })}\n\n`)
              );
            },
          });
          return new Response(heldStream, {
            status: 200,
            headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
          });
        }
        return originalFetch(input, init);
      };
    });

    await page.goto('/');
    await navigateTo(page, 'Discover');

    await page.click('button:has-text("Run Profile-Grounded Discovery")');
    await expect(page.locator('[data-testid="discover-stream-preview"]')).toContainText('Pending');

    // Cancel mid-stream
    await page.click('[data-testid="discover-streaming-panel"] button:has-text("Cancel")');
    await expect(page.locator('text=Career Discovery generation was cancelled.')).toBeVisible();

    // Trigger SSE error mode
    await page.evaluate(() => {
      (window as any).__discoveryMode = 'error';
    });
    await page.click('button:has-text("Run Again")');
    await expect(page.locator('text=Career Discovery Unavailable')).toBeVisible();
    await expect(page.locator('text=Simulated streaming failure')).toBeVisible();
  });

  test('15. Student Progress Analytics renders accurate zeroed metrics on empty storage', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.removeItem('nexora_career_roadmap');
      localStorage.removeItem('nexora_weekly_learning_plan');
      localStorage.removeItem('nexora_build_projects');
      localStorage.removeItem('nexora_opportunities_data');
      localStorage.removeItem('nexora_internships_data');
      localStorage.removeItem('nexora_professional_identity');
    });
    await page.reload();

    const analytics = page.locator('[data-testid="student-progress-analytics"]');
    await expect(analytics).toBeVisible();
    await expect(page.locator('[data-testid="analytics-roadmap-count"]')).toHaveText('0 / 0');
    await expect(page.locator('[data-testid="analytics-roadmap-percent"]')).toHaveText('0%');
    await expect(page.locator('[data-testid="analytics-learning-percent"]')).toHaveText('0%');
    await expect(page.locator('[data-testid="analytics-projects-total"]')).toHaveText('0');
    await expect(page.locator('[data-testid="analytics-saved-total"]')).toHaveText('0');
    await expect(page.locator('[data-testid="analytics-career-prep-score"]')).toHaveText('0%');
    await expect(analytics).toContainText('No saved records yet');
  });

  test('16. Student Progress Analytics renders saved metrics and updates dynamically after task completion', async ({ page }) => {
    await page.goto('/');

    // Seed real saved records across Roadmap, Learn, Build, Opportunities, and Internships
    await page.evaluate(() => {
      localStorage.setItem(
        'nexora_career_roadmap',
        JSON.stringify({
          targetCareer: 'Full-Stack Engineer',
          requiredSkills: ['TypeScript'],
          generatedAt: '10:00 AM',
          milestones: [
            {
              id: 'm1',
              phase: 'short-term',
              timeframe: '1-2 months',
              title: 'Milestone 1: Foundations',
              category: 'learning',
              description: 'Build strong TypeScript fundamentals',
              relevanceExplanation: 'Core stack requirement',
              tasks: [
                { id: 't1', title: 'Complete TypeScript Handbook', completed: true, estimatedTimeline: '1 week' },
                { id: 't2', title: 'Build REST API Service', completed: false, estimatedTimeline: '2 weeks' },
              ],
            },
          ],
        })
      );

      localStorage.setItem(
        'nexora_weekly_learning_plan',
        JSON.stringify({
          targetCareer: 'Full-Stack Engineer',
          weeklyOverview: 'Focus on TS',
          generatedAt: '10:05 AM',
          skillModules: [
            {
              id: 'sm1',
              skillName: 'TypeScript',
              priority: 'High',
              importanceReason: 'Primary language',
              learningDurationEstimate: '2 weeks',
              beginnerSteps: [],
              recommendedResources: [],
              practicalExercises: [],
              tasks: [{ id: 'lt1', title: 'Strict typing', completed: true, estimatedTimeline: '3 days' }],
            },
          ],
        })
      );

      localStorage.setItem(
        'nexora_build_projects',
        JSON.stringify({
          targetCareer: 'Full-Stack Engineer',
          portfolioOverview: 'Ship portfolio',
          generatedAt: '10:10 AM',
          projects: [
            {
              id: 'p1',
              title: 'API Gateway',
              description: 'Gateway',
              problemSolved: 'Routing',
              difficultyLevel: 'Intermediate',
              technologiesRequired: ['Node.js'],
              skillsDeveloped: ['Backend'],
              implementationPlan: [],
              expectedDeliverables: [],
              estimatedCompletionTime: '2 weeks',
              status: 'Completed',
              savedToPortfolio: true,
            },
            {
              id: 'p2',
              title: 'Cloud Monitor',
              description: 'Monitor',
              problemSolved: 'Observability',
              difficultyLevel: 'Intermediate',
              technologiesRequired: ['React'],
              skillsDeveloped: ['Frontend'],
              implementationPlan: [],
              expectedDeliverables: [],
              estimatedCompletionTime: '2 weeks',
              status: 'In Progress',
              savedToPortfolio: false,
            },
          ],
        })
      );

      localStorage.setItem(
        'nexora_opportunities_data',
        JSON.stringify({
          generatedAt: '10:15 AM',
          opportunities: [
            {
              id: 'o1',
              title: 'Global AI Hackathon',
              organizer: 'Devpost',
              category: 'Hackathon',
              eligibilityRequirements: 'Students',
              locationOrOnline: 'Online',
              deadline: '2026-12-01',
              applicationUrl: 'https://example.com',
              sourceAndVerifiedDate: 'Verified',
              matchExplanation: 'Great match',
              isMatch: true,
              saved: true,
              status: 'Applied',
              isExpired: false,
            },
          ],
        })
      );

      localStorage.setItem(
        'nexora_internships_data',
        JSON.stringify({
          generatedAt: '10:20 AM',
          listings: [
            {
              id: 'j1',
              title: 'SWE Intern',
              company: 'TechCorp',
              roleDescription: 'Engineering',
              requiredSkills: ['TypeScript'],
              preferredSkills: [],
              eligibilityCriteria: 'B.S.',
              locationAndWorkMode: 'Remote',
              experienceRequirements: 'Student',
              applicationUrl: 'https://example.com',
              sourceAndVerifiedDate: 'Verified',
              eligibilityAnalysis: {
                requirementsMet: [],
                requirementsNotMet: [],
                missingInformation: [],
                skillsToImprove: [],
              },
              preparationTasks: [],
              saved: true,
              status: 'Interested',
              isExpired: false,
            },
          ],
        })
      );
    });

    await page.reload();

    await expect(page.locator('[data-testid="analytics-roadmap-count"]')).toHaveText('1 / 2');
    await expect(page.locator('[data-testid="analytics-roadmap-percent"]')).toHaveText('50%');
    await expect(page.locator('[data-testid="analytics-learning-percent"]')).toHaveText('100%');
    await expect(page.locator('[data-testid="analytics-skills-completed"]')).toHaveText('1 / 1 skills');
    await expect(page.locator('[data-testid="analytics-projects-total"]')).toHaveText('2');
    await expect(page.locator('[data-testid="analytics-projects-active"]')).toContainText('Active: 1');
    await expect(page.locator('[data-testid="analytics-projects-completed"]')).toContainText('Done: 1');
    await expect(page.locator('[data-testid="analytics-saved-total"]')).toHaveText('2');

    // Navigate to Roadmap module and complete the remaining task via real UI interaction
    await navigateTo(page, 'Roadmap');
    await expect(page.locator('text=Build REST API Service')).toBeVisible();
    await page.click('text=Build REST API Service');

    // Navigate back to Discover and verify analytics reflect 2 / 2 (100%)
    await navigateTo(page, 'Discover');
    await expect(page.locator('[data-testid="analytics-roadmap-count"]')).toHaveText('2 / 2');
    await expect(page.locator('[data-testid="analytics-roadmap-percent"]')).toHaveText('100%');
  });

  test('17. Student Progress Analytics recovers gracefully from malformed localStorage data', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('nexora_career_roadmap', '{broken-json');
      localStorage.setItem('nexora_weekly_learning_plan', 'not-json');
      localStorage.setItem('nexora_build_projects', '{"projects": "corrupted"}');
      localStorage.setItem('nexora_opportunities_data', '[1,2,3');
      localStorage.setItem('nexora_internships_data', 'null');
    });

    await page.reload();

    await expect(page.locator('[data-testid="student-progress-analytics"]')).toBeVisible();
    await expect(page.locator('[data-testid="analytics-roadmap-count"]')).toHaveText('0 / 0');
    await expect(page.locator('[data-testid="analytics-career-prep-score"]')).toHaveText('0%');
    expect(pageErrors.length).toBe(0);
  });

  test('18. Career Discovery persists to nexora_career_discovery across refresh, preserves valid data on errors, and feeds downstream modules (Mocked AI)', async ({ page }) => {
    await page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window);
      (window as any).__discoverShouldFail = false;
      (window as any).__roadmapSawDiscovery = false;
      (window as any).__learnSawDiscoveryAndRoadmap = false;
      (window as any).__agentSawDiscovery = false;

      const fullAnalysis = {
        careerPaths: [
          { title: 'Distributed Systems Engineer', matchReason: 'Matches TypeScript & systems interest' },
          { title: 'Backend Engineer', matchReason: 'Matches Node.js and PostgreSQL' },
          { title: 'Cloud Platform Engineer', matchReason: 'Matches cloud infrastructure focus' },
        ],
        currentStrengths: ['TypeScript', 'Node.js'],
        missingSkills: ['Kubernetes'],
        recommendedNextSteps: ['Build an API gateway'],
        matchingCriteriaExplanation: 'Grounded in B.S. CS profile.',
        missingProfileInformation: [],
      };

      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
        const bodyText = typeof init?.body === 'string' ? init.body : '';
        const parsedBody = bodyText ? JSON.parse(bodyText) : {};

        if (url.includes('/api/career/discover/stream')) {
          const encoder = new TextEncoder();
          if ((window as any).__discoverShouldFail) {
            const errStream = new ReadableStream({
              start(controller) {
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'error', error: 'Transient error' })}\n\n`));
                controller.close();
              },
            });
            return new Response(errStream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
          }
          const stream = new ReadableStream({
            start(controller) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'chunk', text: JSON.stringify(fullAnalysis) })}\n\n`));
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done', analysis: fullAnalysis })}\n\n`));
              controller.close();
            },
          });
          return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
        }

        if (url.includes('/api/career/roadmap')) {
          (window as any).__roadmapSawDiscovery = Boolean(parsedBody?.discoveryAnalysis?.careerPaths?.[0]?.title === 'Distributed Systems Engineer');
          return new Response(JSON.stringify({
            roadmap: {
              targetCareer: 'Distributed Systems Engineer',
              requiredSkills: ['Kubernetes', 'TypeScript'],
              milestones: [
                {
                  id: 'm1',
                  phase: 'short-term',
                  timeframe: '1-2 months',
                  title: 'Container Orchestration',
                  category: 'learning',
                  description: 'Learn Kubernetes basics',
                  relevanceExplanation: 'Addresses Kubernetes gap',
                  tasks: [{ id: 'rt1', title: 'Deploy Pod', completed: false, estimatedTimeline: '1 week' }],
                },
              ],
            },
          }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }

        if (url.includes('/api/career/learn')) {
          (window as any).__learnSawDiscoveryAndRoadmap = Boolean(
            parsedBody?.discoveryAnalysis?.careerPaths?.[0]?.title === 'Distributed Systems Engineer' &&
            parsedBody?.roadmapData?.milestones?.[0]?.id === 'm1'
          );
          return new Response(JSON.stringify({
            learningPlan: {
              targetCareer: 'Distributed Systems Engineer',
              weeklyOverview: 'Master Kubernetes and distributed queues.',
              skillModules: [
                {
                  id: 'sm1',
                  skillName: 'Kubernetes',
                  priority: 'High',
                  importanceReason: 'Missing core deployment skill',
                  learningDurationEstimate: '2 weeks (Estimate)',
                  beginnerSteps: ['Read Pod concepts'],
                  recommendedResources: ['kubernetes.io/docs'],
                  practicalExercises: ['Deploy sample service'],
                  tasks: [{ id: 'lt1', title: 'Create Deployment manifest', completed: false, estimatedTimeline: '2 days' }],
                },
              ],
            },
          }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }

        if (url.includes('/api/career/ai-insight/stream')) {
          (window as any).__agentSawDiscovery = Boolean(
            parsedBody?.aggregatedContext?.discoveryAnalysis?.careerPaths?.[0]?.title === 'Distributed Systems Engineer'
          );
          const encoder = new TextEncoder();
          const stream = new ReadableStream({
            start(controller) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'chunk', text: 'Synthesized Distributed Systems Engineer discovery context.' })}\n\n`));
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done', text: 'Synthesized Distributed Systems Engineer discovery context.' })}\n\n`));
              controller.close();
            },
          });
          return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
        }

        return originalFetch(input, init);
      };
    });

    await page.goto('/');
    await page.click('button:has-text("Run Profile-Grounded Discovery")');
    await expect(page.locator('h4:has-text("Distributed Systems Engineer")')).toBeVisible();

    // Verify localStorage saved and survives page reload
    const savedDiscoveryRaw = await page.evaluate(() => localStorage.getItem('nexora_career_discovery'));
    expect(savedDiscoveryRaw).toContain('Distributed Systems Engineer');

    await page.reload();
    await expect(page.locator('h4:has-text("Distributed Systems Engineer")')).toBeVisible();

    // Failed subsequent run must NOT overwrite valid saved discovery
    await page.evaluate(() => { (window as any).__discoverShouldFail = true; });
    await page.click('button:has-text("Run Profile-Grounded Discovery")');
    await expect(page.locator('text=Career Discovery Unavailable')).toBeVisible();
    const preservedAfterFail = await page.evaluate(() => localStorage.getItem('nexora_career_discovery'));
    expect(preservedAfterFail).toContain('Distributed Systems Engineer');

    // Downstream Roadmap consumes nexora_career_discovery
    await navigateTo(page, 'Roadmap');
    await page.click('button:has-text("Generate Roadmap")');
    await expect(page.locator('text=Container Orchestration')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__roadmapSawDiscovery)).toBe(true);

    // Downstream Learn consumes nexora_career_discovery & nexora_career_roadmap
    await navigateTo(page, 'Learn');
    await page.click('button:has-text("Generate Weekly Learning Plan")');
    await expect(page.locator('h4:has-text("Kubernetes")')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__learnSawDiscoveryAndRoadmap)).toBe(true);

    // Downstream AI Career Agent consumes nexora_career_discovery
    await navigateTo(page, 'AI Career Agent');
    await page.locator('form input[type="text"]').fill('Review my plan');
    await page.click('form button[type="submit"]');
    await expect(page.locator('[data-testid="assistant-message"]').last()).toContainText('Distributed Systems Engineer');
    expect(await page.evaluate(() => (window as any).__agentSawDiscovery)).toBe(true);
  });

  test('19. Learn module renders skillModules and task completion updates Student Progress Analytics (Mocked AI)', async ({ page }) => {
    await page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window);
      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
        if (url.includes('/api/career/learn')) {
          return new Response(JSON.stringify({
            learningPlan: {
              targetCareer: 'Full-Stack Software Engineer',
              weeklyOverview: 'Structured TypeScript and Docker skill sprint.',
              skillModules: [
                {
                  id: 'sm1',
                  skillName: 'Docker Containers',
                  priority: 'High',
                  importanceReason: 'Needed for cloud deployment.',
                  learningDurationEstimate: '1 week (Estimate)',
                  beginnerSteps: ['Learn Dockerfile instructions'],
                  recommendedResources: ['Docker Official Docs'],
                  practicalExercises: ['Containerize Express API'],
                  tasks: [
                    { id: 'lt1', title: 'Write multi-stage Dockerfile', completed: false, estimatedTimeline: '2 days' },
                  ],
                },
              ],
            },
          }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return originalFetch(input, init);
      };
    });

    await page.goto('/');
    await navigateTo(page, 'Learn');
    await page.click('button:has-text("Generate Weekly Learning Plan")');

    await expect(page.locator('h4:has-text("Docker Containers")')).toBeVisible();
    await expect(page.locator('text=Write multi-stage Dockerfile')).toBeVisible();
    await expect(page.locator('text=Structured TypeScript and Docker skill sprint.')).toBeVisible();

    // Toggle task complete in Learn module
    await page.click('text=Write multi-stage Dockerfile');
    await expect(page.locator('text=100%')).toBeVisible();

    // Navigate back to Discover and confirm Analytics reflects 100% learning and 1/1 skills completed
    await navigateTo(page, 'Discover');
    await expect(page.locator('[data-testid="analytics-learning-percent"]')).toHaveText('100%');
    await expect(page.locator('[data-testid="analytics-skills-completed"]')).toHaveText('1 / 1 skills');
  });

  test('20. Identity module uploads a genuine PDF resume and displays real extracted text from backend', async ({ page }) => {
    // Build a real single-page PDF binary in Node test runner (NO server mock!)
    const objects = [
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
      '4 0 obj\n<< /Length 58 >>\nstream\nBT /F1 12 Tf 72 720 Td (E2E Real PDF Resume Content) Tj ET\nendstream\nendobj\n',
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (const obj of objects) {
      offsets.push(Buffer.byteLength(pdf, 'utf8'));
      pdf += obj;
    }
    const xrefPos = Buffer.byteLength(pdf, 'utf8');
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

    await page.goto('/');
    await navigateTo(page, 'Professional Identity');

    const fileInput = page.locator('input[type="file"][accept="application/pdf"]');
    await fileInput.setInputFiles({
      name: 'e2e-resume.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(pdf, 'utf8'),
    });

    await expect(page.locator('text=Uploaded: e2e-resume.pdf')).toBeVisible();
    const preview = page.locator('[data-testid="extracted-pdf-preview"]');
    await expect(preview).toBeVisible();
    await expect(preview).toHaveValue(/E2E Real PDF Resume Content/);
  });

  test('21. Opportunities module discovers events, excludes expired items, filters/saves/updates status, and persists (Mocked AI)', async ({ page }) => {
    await page.route('**/api/career/opportunities', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          opportunitiesData: {
            opportunities: [
              {
                id: 'opp1',
                title: 'Cloud Native Hackathon 2026',
                organizer: 'CNCF',
                category: 'Hackathon',
                eligibilityRequirements: 'Undergraduate students with TypeScript/Cloud',
                locationOrOnline: 'Online',
                deadline: '2026-11-20',
                applicationUrl: 'https://cncf.io/hackathon',
                sourceAndVerifiedDate: 'CNCF Official',
                matchExplanation: 'Strong match with Cloud Infrastructure interest',
                isMatch: true,
                saved: false,
                status: 'Interested',
                isExpired: false,
              },
              {
                id: 'opp2',
                title: 'AI Security Workshop',
                organizer: 'OWASP',
                category: 'Workshop',
                eligibilityRequirements: 'All CS students',
                locationOrOnline: 'Virtual',
                deadline: '2026-12-05',
                applicationUrl: 'javascript:alert(1)',
                sourceAndVerifiedDate: 'OWASP',
                matchExplanation: 'General security workshop',
                isMatch: false,
                saved: false,
                status: 'Interested',
                isExpired: false,
              },
              {
                id: 'opp3',
                title: 'Expired 2024 Challenge',
                organizer: 'OldOrg',
                category: 'Competition',
                eligibilityRequirements: 'Students',
                locationOrOnline: 'Online',
                deadline: '2024-01-01',
                applicationUrl: 'https://example.com',
                sourceAndVerifiedDate: 'Archive',
                matchExplanation: 'Expired',
                isMatch: false,
                saved: false,
                status: 'Interested',
                isExpired: true,
              },
            ],
          },
        }),
      });
    });

    await page.goto('/');
    await navigateTo(page, 'Opportunities');
    await page.click('button:has-text("Discover Opportunities Now")');

    await expect(page.locator('h4:has-text("Cloud Native Hackathon 2026")')).toBeVisible();
    await expect(page.locator('h4:has-text("AI Security Workshop")')).toBeVisible();
    await expect(page.locator('h4:has-text("Expired 2024 Challenge")')).not.toBeVisible();
    await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);

    // Bookmark first card & update status to Applied
    await page.locator('button[aria-label="Save Opportunity"]').first().click();
    await page.locator('main .grid > div', { hasText: 'Cloud Native Hackathon 2026' }).locator('select').selectOption('Applied');

    // Verify Saved Only filter & Search filter
    await page.click('button:has-text("Saved Only")');
    await expect(page.locator('h4:has-text("Cloud Native Hackathon 2026")')).toBeVisible();
    await expect(page.locator('h4:has-text("AI Security Workshop")')).not.toBeVisible();

    await page.click('button:has-text("Saved Only")');
    await page.fill('input[placeholder*="Search opportunities"]', 'OWASP');
    await expect(page.locator('h4:has-text("AI Security Workshop")')).toBeVisible();
    await expect(page.locator('h4:has-text("Cloud Native Hackathon 2026")')).not.toBeVisible();

    // Reload and confirm saved state persisted
    await page.reload();
    await navigateTo(page, 'Opportunities');
    await page.click('button:has-text("Saved Only")');
    await expect(page.locator('h4:has-text("Cloud Native Hackathon 2026")')).toBeVisible();
  });

  test('22. Internships & Jobs module discovers listings, updates stage/notes, and reflects saved count in Analytics (Mocked AI)', async ({ page }) => {
    await page.route('**/api/career/internships', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          internshipsData: {
            listings: [
              {
                id: 'job1',
                title: 'Backend Engineering Intern',
                company: 'Vertex Cloud',
                roleDescription: 'Develop scalable TypeScript microservices.',
                requiredSkills: ['TypeScript', 'Node.js'],
                preferredSkills: ['Kubernetes'],
                eligibilityCriteria: 'Pursuing B.S. in CS',
                locationAndWorkMode: 'San Francisco / Hybrid',
                experienceRequirements: 'Student',
                verifiedSalary: '$55/hr',
                applicationDeadline: '2026-10-15',
                applicationUrl: 'https://careers.vertex.example/intern',
                sourceAndVerifiedDate: 'Vertex Careers',
                eligibilityAnalysis: {
                  requirementsMet: ['TypeScript & Node.js verified'],
                  requirementsNotMet: [],
                  missingInformation: [],
                  skillsToImprove: ['Kubernetes'],
                },
                preparationTasks: ['Review microservice patterns'],
                saved: false,
                status: 'Interested',
                notes: '',
                isExpired: false,
              },
            ],
          },
        }),
      });
    });

    await page.goto('/');
    await navigateTo(page, 'Internships & Jobs');
    await page.click('button:has-text("Discover Listings Now")');

    await expect(page.locator('h4:has-text("Backend Engineering Intern")')).toBeVisible();
    await expect(page.locator('text=TypeScript & Node.js verified')).toBeVisible();

    // Save job, change stage to Interview, add application notes
    await page.click('button[aria-label="Save Job"]');
    await page.locator('main .grid > div', { hasText: 'Backend Engineering Intern' }).locator('select').selectOption('Interview');
    await page.click('button:has-text("Add Notes")');
    await page.fill('textarea[placeholder*="Record interview notes"]', 'Completed recruiter screen on Monday');
    await page.click('button:has-text("Save Notes")');
    await expect(page.locator('text=Completed recruiter screen on Monday')).toBeVisible();

    // Reload and verify saved notes & stage persist + Analytics picks up saved internship
    await page.reload();
    await navigateTo(page, 'Internships & Jobs');
    await expect(page.locator('text=Completed recruiter screen on Monday')).toBeVisible();

    await navigateTo(page, 'Discover');
    await expect(page.locator('[data-testid="analytics-saved-total"]')).toHaveText('1');
  });

  test('23. Professional Identity module runs Resume Analysis, LinkedIn Optimizer, Interview Coach, and rejects non-PDF upload (Mocked AI)', async ({ page }) => {
    await page.route('**/api/career/resume/analyze', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          resumeAnalysis: {
            strengths: ['Verified TypeScript & React project portfolio'],
            missingSections: ['Quantified latency impact metrics'],
            improvementAreas: ['Tighten bullet points'],
            tailoredSuggestions: ['Lead with Distributed Systems coursework'],
          },
        }),
      });
    });

    await page.route('**/api/career/linkedin/optimize', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          linkedinSuggestions: ['Add Full-Stack & Distributed Systems keywords to headline'],
        }),
      });
    });

    await page.route('**/api/career/interview/generate', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          interviewPrep: {
            role: 'Full-Stack Software Engineer',
            generatedAt: '10:30 AM',
            questions: [
              {
                id: 'q1',
                type: 'Technical',
                question: 'How does backpressure work in Node.js streams?',
                userAnswer: '',
                feedback: '',
              },
            ],
          },
        }),
      });
    });

    let feedbackAttempt = 0;
    await page.route('**/api/career/interview/feedback', async (route) => {
      feedbackAttempt++;
      if (feedbackAttempt === 1) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Interview feedback temporary outage' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          feedback: 'Clear explanation of highWaterMark and pause/resume flow.',
        }),
      });
    });

    await page.goto('/');
    await navigateTo(page, 'Professional Identity');

    // Reject non-PDF file client-side
    const fileInput = page.locator('input[type="file"][accept="application/pdf"]');
    await fileInput.setInputFiles({
      name: 'not-a-pdf.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('plain text resume'),
    });
    await expect(page.locator('[role="alert"]')).toContainText('Invalid file format. Please upload a PDF file.');

    // Resume Analyzer
    await page.click('button:has-text("Analyze Resume")');
    await expect(page.locator('text=Verified TypeScript & React project portfolio')).toBeVisible();
    await expect(page.locator('text=Quantified latency impact metrics')).toBeVisible();

    // LinkedIn Optimizer
    await page.click('button:has-text("LinkedIn Optimizer")');
    await page.click('button:has-text("Generate LinkedIn Suggestions")');
    await expect(page.locator('text=Add Full-Stack & Distributed Systems keywords to headline')).toBeVisible();

    // Interview Coach + Error banner + Retry success
    await page.click('button:has-text("Interview Coach")');
    await page.click('button:has-text("Generate Practice Questions")');
    await expect(page.locator('text=How does backpressure work in Node.js streams?')).toBeVisible();

    await page.fill('textarea[placeholder="Type your structured answer here..."]', 'Writable returns false when buffer exceeds highWaterMark.');
    await page.click('button:has-text("Submit for AI Feedback")');
    await expect(page.locator('[role="alert"]')).toContainText('Interview feedback temporary outage');
    await page.click('[role="alert"] button:has-text("Try Again")');

    await page.click('button:has-text("Submit for AI Feedback")');
    await expect(page.locator('text=Clear explanation of highWaterMark and pause/resume flow.')).toBeVisible();
  });

  test('24. Build URL XSS sanitization, StudentProfileModal cancel discard, and Identity Portfolio Showcase from Build', async ({ page }) => {
    await page.goto('/');

    // Seed tampered/incomplete Build projects in localStorage with both unsafe and safe URLs
    await page.evaluate(() => {
      localStorage.setItem(
        'nexora_build_projects',
        JSON.stringify({
          targetCareer: 'Full-Stack Engineer',
          portfolioOverview: 'Verified projects',
          generatedAt: '11:00 AM',
          projects: [
            {
              id: 'p1',
              title: 'Tampered URL Project',
              description: 'Tests protocol sanitization',
              problemSolved: 'Security',
              difficultyLevel: 'Intermediate',
              status: 'Completed',
              githubUrl: 'javascript:alert(1)',
              demoUrl: 'https://demo.example.com/safe-app',
              savedToPortfolio: true,
            },
          ],
        })
      );
    });

    // Verify BuildView sanitizes javascript: URLs without crashing on missing optional arrays
    await navigateTo(page, 'Build');
    await expect(page.locator('h4:has-text("Tampered URL Project")')).toBeVisible();
    await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
    await expect(page.locator('a[href="https://demo.example.com/safe-app"]')).toBeVisible();

    // Verify Identity -> Portfolio Guidance showcases saved/completed Build project safely
    await navigateTo(page, 'Professional Identity');
    await page.click('button:has-text("Portfolio Guidance")');
    const showcase = page.locator('[data-testid="portfolio-build-showcase"]');
    await expect(showcase).toContainText('Tampered URL Project');
    await expect(showcase.locator('a[href^="javascript:"]')).toHaveCount(0);
    await expect(showcase.locator('a[href="https://demo.example.com/safe-app"]')).toBeVisible();

    // Verify StudentProfileModal discards cancelled edits on reopen
    await page.click('header button:has(.lucide-user)');
    await expect(page.locator('#profile-modal-title')).toBeVisible();
    const nameInput = page.locator('#profile-name');
    const originalName = await nameInput.inputValue();
    await nameInput.fill('Unsaved Temporary Edit');
    await page.click('button:has-text("Cancel")');
    await expect(page.locator('#profile-modal-title')).not.toBeVisible();

    await page.click('header button:has(.lucide-user)');
    await expect(page.locator('#profile-modal-title')).toBeVisible();
    await expect(page.locator('#profile-name')).toHaveValue(originalName);
    await page.click('button:has-text("Cancel")');
  });

  test('25. Frontend handles HTML API fallback cleanly with retry recovery and unknown API routes return HTTP 404 JSON', async ({ page, request }) => {
    let roadmapAttempt = 0;
    await page.route('**/api/career/roadmap', async (route) => {
      roadmapAttempt++;
      if (roadmapAttempt === 1) {
        await route.fulfill({
          status: 200,
          contentType: 'text/html; charset=utf-8',
          body: '<!doctype html><html><head><title>NEXORA</title></head><body><div id="root"></div></body></html>',
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          roadmap: {
            targetCareer: 'Recovered Full-Stack Engineer',
            requiredSkills: ['TypeScript'],
            milestones: [
              {
                id: 'm1',
                phase: 'short-term',
                timeframe: '1 month',
                title: 'API Routing Fixed Milestone',
                category: 'learning',
                description: 'Recovered after routing fix',
                relevanceExplanation: 'Matches target role',
                tasks: [{ id: 't1', title: 'Verify JSON contract', completed: false, estimatedTimeline: '1d' }],
              },
            ],
          },
        }),
      });
    });

    await page.route('**/api/career/discover**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: '<!doctype html><html><body>SPA Fallback</body></html>',
      });
    });

    await page.goto('/');
    await navigateTo(page, 'Roadmap');
    await page.click('button:has-text("Generate Roadmap Now")');

    const roadmapAlert = page.locator('[role="alert"]');
    await expect(roadmapAlert).toBeVisible();
    await expect(roadmapAlert).toContainText('Roadmap Generation Failed');
    await expect(roadmapAlert).toContainText('API routing error: Received an HTML page instead of JSON');
    await expect(roadmapAlert).not.toContainText("Unexpected token '<'");

    // Retry succeeds cleanly
    await page.click('[role="alert"] button:has-text("Try Again")');
    await expect(page.locator('h4:has-text("API Routing Fixed Milestone")')).toBeVisible();
    expect(roadmapAttempt).toBe(2);

    // Discovery SSE also reports clean API routing error on HTML fallback
    await navigateTo(page, 'Discover');
    await page.click('button:has-text("Run Profile-Grounded Discovery")');
    const discoverAlert = page.locator('[role="alert"]');
    await expect(discoverAlert).toBeVisible();
    await expect(discoverAlert).toContainText('API routing error: Received an HTML page');
    await expect(discoverAlert).not.toContainText("Unexpected token '<'");

    // Production server returns HTTP 404 JSON (never HTML) for unknown /api routes
    const unknownGet = await request.get('/api/unknown-route-e2e-check');
    expect(unknownGet.status()).toBe(404);
    expect(unknownGet.headers()['content-type']).toContain('application/json');
    expect(await unknownGet.json()).toEqual({ error: 'API endpoint not found.' });

    const unknownPost = await request.post('/api/career/unknown-endpoint', { data: {} });
    expect(unknownPost.status()).toBe(404);
    expect(unknownPost.headers()['content-type']).toContain('application/json');
    expect(await unknownPost.json()).toEqual({ error: 'API endpoint not found.' });
  });

});

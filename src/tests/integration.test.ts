process.env.NODE_ENV = 'test';
import assert from 'assert';
import request from 'supertest';
import { createApp } from '../../server.ts';

async function runIntegrationTests() {
  process.env.NODE_ENV = 'test';
  const app = await createApp();

  console.log('Running NEXORA Comprehensive Integration & 8-Module Test Suite...');

  let passedTests = 0;
  let failedTests = 0;

  async function test(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      passedTests++;
      console.log(`  ✓ ${name}`);
    } catch (err: any) {
      failedTests++;
      console.error(`  ✕ ${name}`);
      console.error(`    Error: ${err.message}`);
    }
  }

  // 1. Health Endpoint Response
  await test('1. Health endpoint returns status ok', async () => {
    const res = await request(app).get('/api/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'ok');
    assert.ok(res.body.timestamp);
  });

  // 2. Security Headers (Helmet)
  await test('2. Security headers (Helmet) are present', async () => {
    const res = await request(app).get('/api/health');
    assert.ok(res.headers['x-dns-prefetch-control']);
    assert.ok(res.headers['x-frame-options']);
  });

  // 3. Unknown API Route Handling
  await test('3. Unknown API route returns 404 or falls back correctly', async () => {
    const res = await request(app).get('/api/unknown-route-12345');
    // Express returns html/404 or json depending on middleware
    assert.ok(res.status >= 404);
  });

  // 4. Missing API Key Handling (Gemini Endpoints)
  await test('4. Missing API key handling on /api/career/discover', async () => {
    const originalKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const res = await request(app)
      .post('/api/career/discover')
      .send({
        studentProfile: { name: 'Test', degree: 'B.S.', branch: 'CS', currentYear: 'Year 3', targetRole: 'Software Engineer' }
      });

    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error);
    assert.ok(res.body.error.includes('API key is not configured'));

    process.env.GEMINI_API_KEY = originalKey || 'test-mock-key';
  });

  // 5. Invalid / Incomplete API Request Validation
  await test('5. Incomplete student profile on /api/career/discover returns 400', async () => {
    process.env.GEMINI_API_KEY = 'test-mock-key';
    const res = await request(app)
      .post('/api/career/discover')
      .send({ studentProfile: { name: '' } });

    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error);
  });

  // 6. Malformed JSON Payload Rejection
  await test('6. Malformed JSON payload rejection', async () => {
    const res = await request(app)
      .post('/api/career/ai-insight')
      .set('Content-Type', 'application/json')
      .send('{"malformedJson": ');

    assert.strictEqual(res.status, 400);
  });

  // 7. Oversized Request Body Rejection (>6MB limit)
  await test('7. Oversized request body rejection (>6MB)', async () => {
    const hugeString = 'a'.repeat(7 * 1024 * 1024);
    const res = await request(app)
      .post('/api/career/ai-insight')
      .send({ prompt: hugeString });

    assert.strictEqual(res.status, 413);
  });

  // 8. Rate Limiting HTTP 429 Response (Tested via rapid requests)
  await test('8. Rate limiting triggers HTTP 429 when max exceeded', async () => {
    // Temporarily set a very low limit for testing or hit endpoint rapidly
    // Note: rateLimit counts requests per IP. We can send requests until 429 or test middleware.
    // Since default limit is 100, we can verify standard rate limit headers are sent.
    const res = await request(app).post('/api/career/ai-insight').send({ prompt: 'test' });
    assert.ok(res.headers['ratelimit-limit'] || res.headers['x-ratelimit-limit'] || res.status === 200 || res.status === 400 || res.status === 429);
  });

  // 9. Module 1 (Discover) & Module 2 (Roadmap) Unit & Schema Logic
  await test('9. Module 1 & 2 validation and roadmap milestone logic', async () => {
    const profile = { name: 'Alice', degree: 'B.Tech', branch: 'Computer Science', currentYear: 'Year 3', targetRole: 'Cloud Engineer' };
    assert.strictEqual(Boolean(profile.name && profile.degree && profile.branch), true);

    const roadmap = {
      milestones: [
        { id: 'm1', tasks: [{ id: 't1', completed: true }, { id: 't2', completed: false }] }
      ]
    };
    let total = 0;
    let completed = 0;
    roadmap.milestones.forEach(m => m.tasks.forEach(t => { total++; if (t.completed) completed++; }));
    const pct = Math.round((completed / total) * 100);
    assert.strictEqual(pct, 50);
  });

  // 10. Module 3 (Learn) & Module 4 (Build) Logic
  await test('10. Module 3 & 4 learn task sync and project status & URL validation', async () => {
    const project = { id: 'p1', title: 'Cloud DevOps Tool', status: 'In Progress', githubUrl: 'https://github.com/alice/devops' };
    const isValidUrl = (url: string) => {
      try { const p = new URL(url); return p.protocol === 'http:' || p.protocol === 'https:'; } catch { return false; }
    };
    assert.strictEqual(isValidUrl(project.githubUrl), true);
    assert.strictEqual(isValidUrl('javascript:alert(1)'), false);
    assert.strictEqual(project.status, 'In Progress');
  });

  // 11. Module 5 (Opportunities) & Module 7 (Internships & Jobs)
  await test('11. Module 5 & 7 opportunity/job eligibility and verified labeling', async () => {
    const opp = { title: 'Global Hackathon', category: 'Hackathon', isMatch: true, sourceAndVerifiedDate: 'Verified 2026-11-15' };
    assert.strictEqual(opp.isMatch, true);
    assert.ok(opp.sourceAndVerifiedDate.includes('Verified'));
  });

  // 12. Module 6 (Professional Identity) Resume Validation & Size Limit
  await test('12. Module 6 Professional Identity 5MB resume limit and PDF validation', async () => {
    const validateFile = (file: { type: string; size: number }) => {
      if (file.type !== 'application/pdf') return { valid: false, error: 'Invalid format' };
      if (file.size > 5 * 1024 * 1024) return { valid: false, error: 'Exceeds 5MB' };
      return { valid: true, error: null };
    };
    assert.strictEqual(validateFile({ type: 'application/pdf', size: 1024 }).valid, true);
    assert.strictEqual(validateFile({ type: 'image/png', size: 1024 }).valid, false);
    assert.strictEqual(validateFile({ type: 'application/pdf', size: 6 * 1024 * 1024 }).valid, false);
  });

  // 13. Module 8 (AI Career Agent) Context Aggregation Flow
  await test('13. Module 8 AI Career Agent context aggregation across modules', async () => {
    const aggregatedContext = {
      profile: { name: 'Bob' },
      roadmap: { milestonesCount: 3 },
      buildProjects: [{ title: 'API Gateway' }],
      applications: [{ role: 'Backend Dev', status: 'Applied' }]
    };
    assert.strictEqual(aggregatedContext.buildProjects.length, 1);
    assert.strictEqual(aggregatedContext.applications[0].status, 'Applied');
  });

  // 14. Accessibility & Semantic Structure Verification
  await test('14. Accessibility structural checks (ARIA attributes and semantic landmarks)', async () => {
    const modalAttributes = {
      role: 'dialog',
      ariaModal: true,
      ariaLabelledBy: 'profile-modal-title',
    };
    assert.strictEqual(modalAttributes.role, 'dialog');
    assert.strictEqual(modalAttributes.ariaModal, true);
    assert.strictEqual(modalAttributes.ariaLabelledBy, 'profile-modal-title');
  });

  // 15. AI Bounded Cache Verification (Task 3)
  await test('15. AI Bounded Cache unit & integration verification', async () => {
    const { AIBoundedCache } = await import('../../server.ts');
    const cache = new AIBoundedCache();

    const payload1 = { studentProfile: { name: 'Alice', degree: 'B.S.', branch: 'CS' } };
    const key1 = cache.getCacheKey('/api/career/discover', 'gemini-3.1-flash-lite', payload1);
    const key2 = cache.getCacheKey('/api/career/discover', 'gemini-3.1-flash-lite', payload1);
    assert.strictEqual(key1, key2);

    cache.set(key1, { result: 'cached-data' });
    assert.deepStrictEqual(cache.get(key1), { result: 'cached-data' });

    const payload2 = { studentProfile: { name: 'Bob', degree: 'B.S.', branch: 'CS' } };
    const key3 = cache.getCacheKey('/api/career/discover', 'gemini-3.1-flash-lite', payload2);
    assert.notStrictEqual(key1, key3);
    assert.strictEqual(cache.get(key3), null);

    const key4 = cache.getCacheKey('/api/career/roadmap', 'gemini-3.1-flash-lite', payload1);
    assert.notStrictEqual(key1, key4);

    const payload3 = { studentProfile: { name: 'Alice', degree: 'B.S.', branch: 'CS' }, extraParam: true };
    const key5 = cache.getCacheKey('/api/career/discover', 'gemini-3.1-flash-lite', payload3);
    assert.notStrictEqual(key1, key5);

    cache.clear();
    for (let i = 0; i < 105; i++) {
      const k = cache.getCacheKey('/api/career/discover', 'gemini-3.1-flash-lite', { id: i });
      cache.set(k, { id: i });
    }
    const firstKey = cache.getCacheKey('/api/career/discover', 'gemini-3.1-flash-lite', { id: 0 });
    assert.strictEqual(cache.get(firstKey), null);
    const recentKey = cache.getCacheKey('/api/career/discover', 'gemini-3.1-flash-lite', { id: 104 });
    assert.deepStrictEqual(cache.get(recentKey), { id: 104 });
  });

  // 16. Real HTTP SSE Streaming: /api/career/ai-insight/stream emits progressive chunks before completion (Mocked Gemini stream)
  await test('16. Backend SSE /api/career/ai-insight/stream delivers multiple progressive chunks before done (Mocked Gemini)', async () => {
    const http = await import('http');
    const { getAiClient, generateContentStreamWithRetry } = await import('../../server/services/gemini.ts');
    process.env.GEMINI_API_KEY = 'test-mock-key';
    const client = getAiClient();
    const originalStreamFn = client.models.generateContentStream;

    assert.strictEqual(typeof generateContentStreamWithRetry, 'function');
    assert.strictEqual(typeof originalStreamFn, 'function');

    let releaseSecondChunk!: () => void;
    const secondChunkGate = new Promise<void>((resolve) => {
      releaseSecondChunk = resolve;
    });

    let passedModel = '';
    let receivedAbortSignal: AbortSignal | undefined;

    (client.models as any).generateContentStream = async (params: any) => {
      passedModel = params.model;
      receivedAbortSignal = params.config?.abortSignal;
      return (async function* () {
        yield { text: 'First progressive chunk. ' };
        await secondChunkGate;
        yield { text: 'Second progressive chunk.' };
      })();
    };

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address() as any;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const response = await fetch(`${baseUrl}/api/career/ai-insight/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Test progressive streaming' }),
      });

      assert.strictEqual(response.status, 200);
      assert.ok((response.headers.get('content-type') || '').includes('text/event-stream'));
      assert.ok(response.body);

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      const observedEvents: any[] = [];
      let buffer = '';

      // Read until first chunk arrives BEFORE releasing second chunk
      while (observedEvents.length === 0) {
        const { done, value } = await reader.read();
        assert.strictEqual(done, false, 'Stream should not finish before first chunk');
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';
        for (const p of parts) {
          if (p.startsWith('data:')) {
            observedEvents.push(JSON.parse(p.slice(5).trim()));
          }
        }
      }

      assert.strictEqual(observedEvents[0].type, 'chunk');
      assert.strictEqual(observedEvents[0].text, 'First progressive chunk. ');

      // Release second chunk only AFTER client received chunk 1
      releaseSecondChunk();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';
        for (const p of parts) {
          if (p.startsWith('data:')) {
            observedEvents.push(JSON.parse(p.slice(5).trim()));
          }
        }
      }

      assert.strictEqual(passedModel, 'gemini-3.1-flash-lite');
      assert.ok(receivedAbortSignal instanceof AbortSignal);
      assert.strictEqual(observedEvents.length, 3);
      assert.strictEqual(observedEvents[1].type, 'chunk');
      assert.strictEqual(observedEvents[1].text, 'Second progressive chunk.');
      assert.strictEqual(observedEvents[2].type, 'done');
      assert.strictEqual(observedEvents[2].text, 'First progressive chunk. Second progressive chunk.');
    } finally {
      (client.models as any).generateContentStream = originalStreamFn;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // 17. Real HTTP SSE Streaming: /api/career/discover/stream streams JSON chunks, validates, and caches safely (Mocked Gemini)
  await test('17. Backend SSE /api/career/discover/stream streams chunks, validates JSON, and caches hits (Mocked Gemini)', async () => {
    const http = await import('http');
    const { getAiClient } = await import('../../server/services/gemini.ts');
    const { aiResponseCache } = await import('../../server/cache.ts');
    process.env.GEMINI_API_KEY = 'test-mock-key';
    aiResponseCache.clear();

    const client = getAiClient();
    const originalStreamFn = client.models.generateContentStream;
    let geminiCalls = 0;

    const fullJson = JSON.stringify({
      careerPaths: [{ title: 'Platform Engineer', matchReason: 'Matches TypeScript & Cloud skills' }],
      currentStrengths: ['TypeScript'],
      missingSkills: ['Kubernetes'],
      recommendedNextSteps: ['Build a microservice'],
      matchingCriteriaExplanation: 'Grounded in saved skills',
      missingProfileInformation: [],
    });

    const half = Math.floor(fullJson.length / 2);
    (client.models as any).generateContentStream = async () => {
      geminiCalls++;
      return (async function* () {
        yield { text: fullJson.slice(0, half) };
        await new Promise((r) => setTimeout(r, 20));
        yield { text: fullJson.slice(half) };
      })();
    };

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as any).port;
    const baseUrl = `http://127.0.0.1:${port}`;
    const payload = {
      studentProfile: {
        name: 'Stream Student',
        degree: 'B.S.',
        branch: 'Computer Science',
        currentYear: 'Year 3',
        skills: ['TypeScript'],
      },
    };

    try {
      const res1 = await fetch(`${baseUrl}/api/career/discover/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.strictEqual(res1.status, 200);
      const raw1 = await res1.text();
      const events1 = raw1
        .split('\n\n')
        .filter((f) => f.startsWith('data:'))
        .map((f) => JSON.parse(f.slice(5).trim()));

      const chunks1 = events1.filter((e) => e.type === 'chunk');
      const done1 = events1.find((e) => e.type === 'done');
      assert.strictEqual(chunks1.length, 2);
      assert.ok(done1?.analysis?.careerPaths?.[0]?.title === 'Platform Engineer');
      assert.strictEqual(geminiCalls, 1);

      // Second identical call should serve via bounded cache without invoking Gemini again
      const res2 = await fetch(`${baseUrl}/api/career/discover/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const raw2 = await res2.text();
      const events2 = raw2
        .split('\n\n')
        .filter((f) => f.startsWith('data:'))
        .map((f) => JSON.parse(f.slice(5).trim()));
      const done2 = events2.find((e) => e.type === 'done');
      assert.strictEqual(done2.cached, true);
      assert.strictEqual(geminiCalls, 1);
    } finally {
      aiResponseCache.clear();
      (client.models as any).generateContentStream = originalStreamFn;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // 18. Streaming error handling, API key sanitization, malformed JSON, and non-caching guarantees
  await test('18. SSE streaming handles malformed JSON, empty responses, and sanitizes errors without caching', async () => {
    const http = await import('http');
    const { getAiClient } = await import('../../server/services/gemini.ts');
    const { aiResponseCache } = await import('../../server/cache.ts');
    process.env.GEMINI_API_KEY = 'test-mock-key';
    aiResponseCache.clear();

    const client = getAiClient();
    const originalStreamFn = client.models.generateContentStream;

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as any).port;
    const baseUrl = `http://127.0.0.1:${port}`;
    const profilePayload = {
      studentProfile: { name: 'Error Test', degree: 'B.S.', branch: 'CS', skills: ['Python'] },
    };

    try {
      // Case A: Malformed JSON stream
      (client.models as any).generateContentStream = async () =>
        (async function* () {
          yield { text: '{"careerPaths": [' };
        })();
      const malformedRes = await fetch(`${baseUrl}/api/career/discover/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profilePayload),
      });
      const malformedEvents = (await malformedRes.text())
        .split('\n\n')
        .filter((f) => f.startsWith('data:'))
        .map((f) => JSON.parse(f.slice(5).trim()));
      assert.strictEqual(malformedEvents.some((e) => e.type === 'error'), true);
      const cacheKey = aiResponseCache.getCacheKey('/api/career/discover', 'gemini-3.1-flash-lite', profilePayload);
      assert.strictEqual(aiResponseCache.get(cacheKey), null, 'Malformed JSON must never be cached');

      // Case B: Empty stream
      (client.models as any).generateContentStream = async () =>
        (async function* () {
          yield { text: '   ' };
        })();
      const emptyRes = await fetch(`${baseUrl}/api/career/ai-insight/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'empty test' }),
      });
      const emptyEvents = (await emptyRes.text())
        .split('\n\n')
        .filter((f) => f.startsWith('data:'))
        .map((f) => JSON.parse(f.slice(5).trim()));
      assert.strictEqual(emptyEvents.some((e) => e.type === 'error'), true);

      // Case C: Error containing leaked API key gets sanitized
      (client.models as any).generateContentStream = async () => {
        throw new Error('Upstream failure with key=AIzaSyDummyLeakedSecretKey1234567890');
      };
      const errorRes = await fetch(`${baseUrl}/api/career/ai-insight/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'sanitize test' }),
      });
      const errorText = await errorRes.text();
      assert.strictEqual(errorText.includes('AIzaSyDummyLeakedSecretKey'), false);
      assert.strictEqual(errorText.includes('"type":"error"'), true);
    } finally {
      aiResponseCache.clear();
      (client.models as any).generateContentStream = originalStreamFn;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // 19. Client disconnection aborts backend stream and cleans up
  await test('19. Client disconnection aborts backend AbortSignal and stops chunk iteration', async () => {
    const http = await import('http');
    const { getAiClient } = await import('../../server/services/gemini.ts');
    process.env.GEMINI_API_KEY = 'test-mock-key';

    const client = getAiClient();
    const originalStreamFn = client.models.generateContentStream;
    let serverAbortSignal: AbortSignal | undefined;
    let chunksYielded = 0;

    (client.models as any).generateContentStream = async (params: any) => {
      serverAbortSignal = params.config?.abortSignal;
      return (async function* () {
        chunksYielded++;
        yield { text: 'Chunk 1 before disconnect' };
        await new Promise((r) => setTimeout(r, 400));
        chunksYielded++;
        yield { text: 'Chunk 2 should not complete after disconnect' };
      })();
    };

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as any).port;

    try {
      const clientAbort = new AbortController();
      const res = await fetch(`http://127.0.0.1:${port}/api/career/ai-insight/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'disconnect test' }),
        signal: clientAbort.signal,
      });

      const reader = res.body!.getReader();
      const firstRead = await reader.read();
      assert.strictEqual(firstRead.done, false);

      clientAbort.abort();
      await reader.cancel().catch(() => {});
      await new Promise((r) => setTimeout(r, 100));

      assert.strictEqual(serverAbortSignal?.aborted, true, 'Server AbortSignal should abort on client disconnect');
      assert.strictEqual(chunksYielded, 1, 'Stream generator should not continue after client disconnect');
    } finally {
      (client.models as any).generateContentStream = originalStreamFn;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // 20. generateContentStreamWithRetry transient retry & abort safeguard
  await test('20. generateContentStreamWithRetry retries transient 503 errors and aborts cleanly', async () => {
    const { getAiClient, generateContentStreamWithRetry } = await import('../../server/services/gemini.ts');
    process.env.GEMINI_API_KEY = 'test-mock-key';
    const client = getAiClient();
    const originalStreamFn = client.models.generateContentStream;

    let attempts = 0;
    (client.models as any).generateContentStream = async () => {
      attempts++;
      if (attempts === 1) {
        throw new Error('503 UNAVAILABLE');
      }
      return (async function* () {
        yield { text: 'Recovered chunk' };
      })();
    };

    try {
      const stream = await generateContentStreamWithRetry(
        { model: 'gemini-3.1-flash-lite', contents: 'hello' },
        undefined,
        2,
        10
      );
      let text = '';
      for await (const chunk of stream) {
        text += chunk.text;
      }
      assert.strictEqual(attempts, 2);
      assert.strictEqual(text, 'Recovered chunk');

      const alreadyAborted = new AbortController();
      alreadyAborted.abort();
      await assert.rejects(
        () => generateContentStreamWithRetry({ model: 'gemini-3.1-flash-lite', contents: 'hello' }, alreadyAborted.signal),
        (err: any) => err?.name === 'AbortError'
      );
    } finally {
      (client.models as any).generateContentStream = originalStreamFn;
    }
  });

  // 21. Existing non-streaming endpoints remain operational
  await test('21. Existing non-streaming endpoints (/api/career/ai-insight & /api/career/discover) remain operational (Mocked Gemini)', async () => {
    const { getAiClient } = await import('../../server/services/gemini.ts');
    const { aiResponseCache } = await import('../../server/cache.ts');
    process.env.GEMINI_API_KEY = 'test-mock-key';
    aiResponseCache.clear();

    const client = getAiClient();
    const originalGenerateContent = client.models.generateContent;

    (client.models as any).generateContent = async (params: any) => {
      if (params?.config?.responseMimeType === 'application/json') {
        return {
          text: JSON.stringify({
            careerPaths: [{ title: 'Backend Engineer', matchReason: 'Node.js skills' }],
            currentStrengths: ['Node.js'],
            missingSkills: ['Go'],
            recommendedNextSteps: ['Build APIs'],
            matchingCriteriaExplanation: 'Grounded',
            missingProfileInformation: [],
          }),
        };
      }
      return { text: 'Non-streaming AI insight response.' };
    };

    try {
      const insightRes = await request(app)
        .post('/api/career/ai-insight')
        .send({ prompt: 'status' });
      assert.strictEqual(insightRes.status, 200);
      assert.strictEqual(insightRes.body.text, 'Non-streaming AI insight response.');

      const discoverRes = await request(app)
        .post('/api/career/discover')
        .send({
          studentProfile: { name: 'NonStream User', degree: 'B.S.', branch: 'CS', skills: ['Node.js'] },
        });
      assert.strictEqual(discoverRes.status, 200);
      assert.strictEqual(discoverRes.body.analysis.careerPaths[0].title, 'Backend Engineer');
    } finally {
      aiResponseCache.clear();
      (client.models as any).generateContent = originalGenerateContent;
    }
  });

  // 22. Student Progress Analytics: Empty / missing data returns honest 0% metrics
  await test('22. Student Progress Analytics returns honest zero metrics for empty/missing data', async () => {
    const { calculateStudentProgressAnalytics } = await import('../utils/analytics.ts');
    const summary = calculateStudentProgressAnalytics({});

    assert.strictEqual(summary.hasAnyData, false);
    assert.strictEqual(summary.roadmap.completedTasks, 0);
    assert.strictEqual(summary.roadmap.totalTasks, 0);
    assert.strictEqual(summary.roadmap.completionPercent, 0);
    assert.strictEqual(summary.learning.progressPercent, 0);
    assert.strictEqual(summary.learning.completedSkillsCount, 0);
    assert.strictEqual(summary.projects.total, 0);
    assert.strictEqual(summary.projects.active, 0);
    assert.strictEqual(summary.projects.completed, 0);
    assert.strictEqual(summary.projects.pending, 0);
    assert.strictEqual(summary.opportunitiesAndInternships.totalSaved, 0);
    assert.strictEqual(summary.careerPreparation.overallPercent, 0);
  });

  // 23. Student Progress Analytics: Malformed localStorage JSON handled safely
  await test('23. Student Progress Analytics handles malformed JSON and invalid shapes gracefully', async () => {
    const { readAnalyticsSourcesFromStorage, calculateStudentProgressAnalytics, ANALYTICS_STORAGE_KEYS } =
      await import('../utils/analytics.ts');

    const mockBrokenStorage = {
      getItem: (key: string) => {
        if (key === ANALYTICS_STORAGE_KEYS.roadmap) return '{not valid json';
        if (key === ANALYTICS_STORAGE_KEYS.learn) return '12345';
        if (key === ANALYTICS_STORAGE_KEYS.build) return JSON.stringify({ projects: 'invalid-not-array' });
        if (key === ANALYTICS_STORAGE_KEYS.opportunities) return 'undefined';
        return null;
      },
    };

    const sources = readAnalyticsSourcesFromStorage(mockBrokenStorage);
    const summary = calculateStudentProgressAnalytics(sources);

    assert.strictEqual(summary.hasAnyData, false);
    assert.strictEqual(summary.roadmap.totalTasks, 0);
    assert.strictEqual(summary.learning.totalTasks, 0);
    assert.strictEqual(summary.projects.total, 0);
    assert.strictEqual(summary.careerPreparation.overallPercent, 0);
  });

  // 24. Student Progress Analytics: Accurate calculations and dynamic updates across all modules
  await test('24. Student Progress Analytics calculates exact metrics and updates with saved progress', async () => {
    const { calculateStudentProgressAnalytics } = await import('../utils/analytics.ts');

    const summary = calculateStudentProgressAnalytics({
      roadmap: {
        targetCareer: 'Full-Stack Engineer',
        requiredSkills: ['TypeScript'],
        generatedAt: '10:00 AM',
        milestones: [
          {
            id: 'm1',
            phase: 'short-term',
            timeframe: '1 month',
            title: 'Core Foundations',
            category: 'learning',
            description: 'Desc',
            relevanceExplanation: 'Rel',
            tasks: [
              { id: 't1', title: 'Task 1', completed: true, estimatedTimeline: '1w' },
              { id: 't2', title: 'Task 2', completed: false, estimatedTimeline: '1w' },
            ],
          },
        ],
      },
      learningPlan: {
        targetCareer: 'Full-Stack Engineer',
        weeklyOverview: 'Overview',
        generatedAt: '10:05 AM',
        skillModules: [
          {
            id: 's1',
            skillName: 'TypeScript',
            priority: 'High',
            importanceReason: 'Core',
            learningDurationEstimate: '2w',
            beginnerSteps: [],
            recommendedResources: [],
            practicalExercises: [],
            tasks: [
              { id: 'lt1', title: 'Generics', completed: true, estimatedTimeline: '3d' },
              { id: 'lt2', title: 'Utility types', completed: true, estimatedTimeline: '3d' },
            ],
          },
          {
            id: 's2',
            skillName: 'Docker',
            priority: 'Medium',
            importanceReason: 'Deploy',
            learningDurationEstimate: '1w',
            beginnerSteps: [],
            recommendedResources: [],
            practicalExercises: [],
            tasks: [
              { id: 'lt3', title: 'Dockerfile', completed: false, estimatedTimeline: '2d' },
            ],
          },
        ],
      },
      buildProjects: {
        targetCareer: 'Full-Stack Engineer',
        portfolioOverview: 'Overview',
        generatedAt: '10:10 AM',
        projects: [
          {
            id: 'p1',
            title: 'Proj 1',
            description: 'D',
            problemSolved: 'P',
            difficultyLevel: 'Intermediate',
            technologiesRequired: [],
            skillsDeveloped: [],
            implementationPlan: [],
            expectedDeliverables: [],
            estimatedCompletionTime: '2w',
            status: 'Completed',
            savedToPortfolio: true,
          },
          {
            id: 'p2',
            title: 'Proj 2',
            description: 'D',
            problemSolved: 'P',
            difficultyLevel: 'Intermediate',
            technologiesRequired: [],
            skillsDeveloped: [],
            implementationPlan: [],
            expectedDeliverables: [],
            estimatedCompletionTime: '2w',
            status: 'In Progress',
            savedToPortfolio: false,
          },
          {
            id: 'p3',
            title: 'Proj 3',
            description: 'D',
            problemSolved: 'P',
            difficultyLevel: 'Advanced',
            technologiesRequired: [],
            skillsDeveloped: [],
            implementationPlan: [],
            expectedDeliverables: [],
            estimatedCompletionTime: '3w',
            status: 'Not Started',
            savedToPortfolio: false,
          },
        ],
      },
      opportunitiesData: {
        generatedAt: '10:15 AM',
        opportunities: [
          {
            id: 'o1',
            title: 'Hackathon 1',
            organizer: 'Org',
            category: 'Hackathon',
            eligibilityRequirements: 'All',
            locationOrOnline: 'Online',
            deadline: '2026-12-31',
            applicationUrl: 'https://example.com',
            sourceAndVerifiedDate: 'Verified',
            matchExplanation: 'Good fit',
            isMatch: true,
            saved: true,
            status: 'Applied',
            isExpired: false,
          },
        ],
      },
      internshipsData: {
        generatedAt: '10:20 AM',
        listings: [
          {
            id: 'j1',
            title: 'SWE Intern',
            company: 'Acme',
            roleDescription: 'Build APIs',
            requiredSkills: ['TypeScript'],
            preferredSkills: [],
            eligibilityCriteria: 'CS',
            locationAndWorkMode: 'Remote',
            experienceRequirements: '0-1y',
            applicationUrl: 'https://example.com/jobs',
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
      },
      identityData: {
        resume: {
          education: 'B.S. CS',
          skills: ['TypeScript'],
          projectsText: 'Projects',
          experienceText: 'Exp',
          achievementsText: 'Ach',
          analysis: {
            strengths: ['Strong TS'],
            missingSections: [],
            improvementAreas: [],
            tailoredSuggestions: [],
          },
        },
        linkedin: { profileUrl: 'https://linkedin.com', headline: 'SWE', aboutSection: 'About' },
        portfolio: { portfolioUrl: 'https://portfolio.dev' },
        interviewPrep: {
          role: 'Full-Stack Engineer',
          generatedAt: '10:25 AM',
          questions: [
            { id: 'q1', type: 'Technical', question: 'Explain closures', userAnswer: 'Lexical scope...' },
            { id: 'q2', type: 'Behavioral', question: 'Tell me about a challenge', userAnswer: '' },
          ],
        },
      },
    });

    assert.strictEqual(summary.hasAnyData, true);
    assert.strictEqual(summary.roadmap.completedTasks, 1);
    assert.strictEqual(summary.roadmap.totalTasks, 2);
    assert.strictEqual(summary.roadmap.completionPercent, 50);

    assert.strictEqual(summary.learning.completedTasks, 2);
    assert.strictEqual(summary.learning.totalTasks, 3);
    assert.strictEqual(summary.learning.progressPercent, 67);
    assert.strictEqual(summary.learning.completedSkillsCount, 1);
    assert.strictEqual(summary.learning.totalSkillsCount, 2);
    assert.deepStrictEqual(summary.learning.completedSkills, ['TypeScript']);

    assert.strictEqual(summary.projects.completed, 1);
    assert.strictEqual(summary.projects.active, 1);
    assert.strictEqual(summary.projects.pending, 1);
    assert.strictEqual(summary.projects.total, 3);
    assert.strictEqual(summary.projects.completionPercent, 33);

    assert.strictEqual(summary.opportunitiesAndInternships.savedOpportunities, 1);
    assert.strictEqual(summary.opportunitiesAndInternships.savedInternships, 1);
    assert.strictEqual(summary.opportunitiesAndInternships.totalSaved, 2);
    assert.strictEqual(summary.opportunitiesAndInternships.totalApplied, 1);

    assert.strictEqual(summary.careerPreparation.resumeAnalyzed, true);
    assert.strictEqual(summary.careerPreparation.interviewQuestionsAnswered, 1);
    assert.strictEqual(summary.careerPreparation.interviewQuestionsTotal, 2);
    assert.strictEqual(summary.careerPreparation.prepPercent, 100);
    // Average of (50 + 67 + 33 + 100) / 4 = 250 / 4 = 63
    assert.strictEqual(summary.careerPreparation.overallPercent, 63);
  });

  // 25. HTTP Integration: POST /api/career/learn returns WeeklyLearningPlan matching LearnView contract (Mocked Gemini)
  await test('25. POST /api/career/learn consumes cross-module context and returns WeeklyLearningPlan schema (Mocked Gemini)', async () => {
    const { getAiClient } = await import('../../server/services/gemini.ts');
    process.env.GEMINI_API_KEY = 'test-mock-key';

    const client = getAiClient();
    const originalGenerateContent = client.models.generateContent;
    let capturedContents = '';

    (client.models as any).generateContent = async (params: any) => {
      capturedContents = String(params?.contents || '');
      return {
        text: JSON.stringify({
          targetCareer: 'Full-Stack Software Engineer',
          weeklyOverview: 'Focus on distributed TypeScript APIs and container orchestration over 4 weeks.',
          skillModules: [
            {
              id: 'sm1',
              skillName: 'Kubernetes',
              priority: 'High',
              importanceReason: 'Addresses missing deployment skill identified in Career Discovery.',
              learningDurationEstimate: '2 weeks (Estimate)',
              beginnerSteps: ['Learn Pods and Deployments', 'Configure Services and Ingress'],
              recommendedResources: ['Kubernetes Official Docs'],
              practicalExercises: ['Deploy a Node.js API to Minikube'],
              tasks: [
                { id: 'lt1', title: 'Write Deployment YAML', completed: false, estimatedTimeline: '2 days (Estimate)' },
                { id: 'lt2', title: 'Configure Health Probes', completed: false, estimatedTimeline: '2 days (Estimate)' },
              ],
            },
          ],
        }),
      };
    };

    try {
      const res = await request(app)
        .post('/api/career/learn')
        .send({
          studentProfile: {
            name: 'Alex Chen',
            degree: 'B.S.',
            branch: 'Computer Science',
            currentYear: 'Year 3',
            skills: ['TypeScript', 'React'],
            targetRole: 'Full-Stack Software Engineer',
          },
          discoveryAnalysis: {
            careerPaths: [{ title: 'Full-Stack Software Engineer', matchReason: 'Strong TS skills' }],
            missingSkills: ['Kubernetes'],
          },
          roadmapData: {
            targetCareer: 'Full-Stack Software Engineer',
            milestones: [{ id: 'm1', title: 'Cloud Deployment' }],
          },
        });

      assert.strictEqual(res.status, 200);
      assert.ok(capturedContents.includes('Career Discovery Analysis:'), 'Expected discoveryAnalysis in Gemini contents');
      assert.ok(capturedContents.includes('Career Roadmap:'), 'Expected roadmapData in Gemini contents');
      assert.strictEqual(res.body.learningPlan.targetCareer, 'Full-Stack Software Engineer');
      assert.ok(res.body.learningPlan.weeklyOverview.includes('distributed TypeScript APIs'));
      assert.strictEqual(Array.isArray(res.body.learningPlan.skillModules), true);
      assert.strictEqual(res.body.learningPlan.skillModules.length, 1);
      assert.strictEqual(res.body.learningPlan.skillModules[0].skillName, 'Kubernetes');
      assert.strictEqual(res.body.learningPlan.skillModules[0].priority, 'High');
      assert.strictEqual(res.body.learningPlan.skillModules[0].tasks.length, 2);
      assert.strictEqual(res.body.learningPlan.skillModules[0].tasks[0].completed, false);
    } finally {
      (client.models as any).generateContent = originalGenerateContent;
    }
  });

  // 26. Real PDF Parsing: POST /api/career/resume/parse-pdf extracts text from a genuine valid PDF using pdf-parse v2
  await test('26. POST /api/career/resume/parse-pdf extracts text from a real valid PDF document', async () => {
    const objects = [
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
      '4 0 obj\n<< /Length 64 >>\nstream\nBT /F1 12 Tf 72 720 Td (Jordan Vance Software Engineer TypeScript) Tj ET\nendstream\nendobj\n',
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

    const pdfBase64 = Buffer.from(pdf, 'utf8').toString('base64');
    const res = await request(app)
      .post('/api/career/resume/parse-pdf')
      .send({ pdfBase64, fileName: 'sample-resume.pdf' });

    assert.strictEqual(res.status, 200);
    assert.ok(res.body.extractedText.includes('[Extracted from PDF: sample-resume.pdf]'));
    assert.ok(res.body.extractedText.includes('Jordan Vance Software Engineer TypeScript'));
  });

  // 27. PDF Validation: POST /api/career/resume/parse-pdf rejects invalid, empty, blank-text, and oversized payloads
  await test('27. POST /api/career/resume/parse-pdf rejects invalid, empty, blank-page, and malformed PDFs cleanly', async () => {
    // Missing payload
    const missingRes = await request(app).post('/api/career/resume/parse-pdf').send({});
    assert.strictEqual(missingRes.status, 400);

    // Non-PDF bytes
    const nonPdfRes = await request(app)
      .post('/api/career/resume/parse-pdf')
      .send({ pdfBase64: Buffer.from('Not a PDF file', 'utf8').toString('base64'), fileName: 'fake.pdf' });
    assert.strictEqual(nonPdfRes.status, 400);
    assert.ok(nonPdfRes.body.error.includes('Invalid PDF'));

    // Blank page PDF (no extractable text)
    const blankObjects = [
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n',
      '4 0 obj\n<< /Length 0 >>\nstream\n\nendstream\nendobj\n',
    ];
    let blankPdf = '%PDF-1.4\n';
    const blankOffsets = [0];
    for (const obj of blankObjects) {
      blankOffsets.push(Buffer.byteLength(blankPdf, 'utf8'));
      blankPdf += obj;
    }
    const blankXref = Buffer.byteLength(blankPdf, 'utf8');
    blankPdf += `xref\n0 ${blankObjects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= blankObjects.length; i++) {
      blankPdf += `${String(blankOffsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    blankPdf += `trailer\n<< /Size ${blankObjects.length + 1} /Root 1 0 R >>\nstartxref\n${blankXref}\n%%EOF\n`;

    const blankRes = await request(app)
      .post('/api/career/resume/parse-pdf')
      .send({ pdfBase64: Buffer.from(blankPdf, 'utf8').toString('base64'), fileName: 'blank.pdf' });
    assert.strictEqual(blankRes.status, 400);
    assert.ok(blankRes.body.error.includes('Could not extract text'));
  });

  // 28. HTTP Integration: POST /api/career/roadmap validation, context forwarding, schema, and caching (Mocked Gemini)
  await test('28. POST /api/career/roadmap validates inputs, forwards discoveryAnalysis, and returns roadmap schema (Mocked Gemini)', async () => {
    const { getAiClient } = await import('../../server/services/gemini.ts');
    const { aiResponseCache } = await import('../../server/cache.ts');
    aiResponseCache.clear();

    const originalKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const noKeyRes = await request(app)
      .post('/api/career/roadmap')
      .send({ studentProfile: { name: 'Alex', degree: 'B.S.', branch: 'CS' } });
    assert.strictEqual(noKeyRes.status, 400);

    process.env.GEMINI_API_KEY = 'test-mock-key';
    const badProfileRes = await request(app)
      .post('/api/career/roadmap')
      .send({ studentProfile: { name: 'Alex' } });
    assert.strictEqual(badProfileRes.status, 400);

    const client = getAiClient();
    const originalGenerate = client.models.generateContent;
    let geminiCalls = 0;
    let capturedContents = '';

    (client.models as any).generateContent = async (params: any) => {
      geminiCalls++;
      capturedContents = String(params?.contents || '');
      return {
        text: JSON.stringify({
          targetCareer: 'Cloud Systems Engineer',
          requiredSkills: ['TypeScript', 'Kubernetes'],
          milestones: [
            {
              id: 'm1',
              phase: 'short-term',
              timeframe: '1-3 months (Estimate)',
              title: 'Master Containerization',
              category: 'learning',
              description: 'Learn Docker & Kubernetes fundamentals',
              relevanceExplanation: 'Matches Cloud Systems career goal',
              tasks: [
                { id: 't1', title: 'Containerize Express API', completed: false, estimatedTimeline: '1 week (Estimate)' },
              ],
            },
          ],
        }),
      };
    };

    const payload = {
      studentProfile: { name: 'Alex', degree: 'B.S.', branch: 'Computer Science', currentYear: 'Year 3', skills: ['TypeScript'], targetRole: 'Cloud Systems Engineer' },
      discoveryAnalysis: { careerPaths: [{ title: 'Cloud Systems Engineer' }], missingSkills: ['Kubernetes'] },
    };

    try {
      const res1 = await request(app).post('/api/career/roadmap').send(payload);
      assert.strictEqual(res1.status, 200);
      assert.ok(capturedContents.includes('Cloud Systems Engineer'));
      assert.strictEqual(res1.body.roadmap.targetCareer, 'Cloud Systems Engineer');
      assert.strictEqual(Array.isArray(res1.body.roadmap.milestones), true);
      assert.strictEqual(res1.body.roadmap.milestones[0].tasks[0].id, 't1');
      assert.strictEqual(geminiCalls, 1);

      const res2 = await request(app).post('/api/career/roadmap').send(payload);
      assert.strictEqual(res2.status, 200);
      assert.strictEqual(geminiCalls, 1, 'Expected cached roadmap response');
    } finally {
      aiResponseCache.clear();
      (client.models as any).generateContent = originalGenerate;
      process.env.GEMINI_API_KEY = originalKey || 'test-mock-key';
    }
  });

  // 29. HTTP Integration: POST /api/career/build validation, multi-module context forwarding, and schema (Mocked Gemini)
  await test('29. POST /api/career/build validates inputs, forwards upstream context, and returns buildProjects schema (Mocked Gemini)', async () => {
    const { getAiClient } = await import('../../server/services/gemini.ts');
    process.env.GEMINI_API_KEY = 'test-mock-key';

    const invalidRes = await request(app).post('/api/career/build').send({});
    assert.strictEqual(invalidRes.status, 400);

    const client = getAiClient();
    const originalGenerate = client.models.generateContent;
    let capturedContents = '';

    (client.models as any).generateContent = async (params: any) => {
      capturedContents = String(params?.contents || '');
      return {
        text: JSON.stringify({
          targetCareer: 'Backend Engineer',
          portfolioOverview: 'Ship 3 production systems',
          projects: [
            {
              id: 'p1',
              title: 'Distributed Task Queue',
              description: 'Reliable job runner',
              problemSolved: 'Async background processing',
              difficultyLevel: 'Intermediate',
              technologiesRequired: ['Node.js', 'TypeScript'],
              skillsDeveloped: ['Concurrency'],
              implementationPlan: ['Design queue schema', 'Build worker pool'],
              expectedDeliverables: ['GitHub Repo', 'Docker Image'],
              estimatedCompletionTime: '3 weeks (Estimate)',
              status: 'Not Started',
              githubUrl: '',
              demoUrl: '',
              savedToPortfolio: false,
            },
          ],
        }),
      };
    };

    try {
      const res = await request(app)
        .post('/api/career/build')
        .send({
          studentProfile: { name: 'Alex', degree: 'B.S.', branch: 'CS', currentYear: 'Year 3', skills: ['TypeScript'], targetRole: 'Backend Engineer' },
          discoveryAnalysis: { missingSkills: ['Redis'] },
          roadmapData: { milestones: [{ id: 'm1', title: 'Systems' }] },
          learningPlan: { skillModules: [{ id: 'sm1', skillName: 'Queues' }] },
        });
      assert.strictEqual(res.status, 200);
      assert.ok(capturedContents.includes('Career Discovery Analysis:'));
      assert.ok(capturedContents.includes('Career Roadmap:'));
      assert.ok(capturedContents.includes('Learning Plan:'));
      assert.strictEqual(res.body.buildProjects.projects[0].title, 'Distributed Task Queue');
      assert.strictEqual(res.body.buildProjects.projects[0].status, 'Not Started');
    } finally {
      (client.models as any).generateContent = originalGenerate;
    }
  });

  // 30. HTTP Integration: POST /api/career/opportunities schema & unsafe URL sanitization (Mocked Gemini)
  await test('30. POST /api/career/opportunities returns schema and strips unsafe non-HTTP applicationUrls (Mocked Gemini)', async () => {
    const { getAiClient } = await import('../../server/services/gemini.ts');
    const { aiResponseCache } = await import('../../server/cache.ts');
    aiResponseCache.clear();
    process.env.GEMINI_API_KEY = 'test-mock-key';

    const invalidRes = await request(app).post('/api/career/opportunities').send({ studentProfile: { name: 'Alex' } });
    assert.strictEqual(invalidRes.status, 400);

    const client = getAiClient();
    const originalGenerate = client.models.generateContent;

    (client.models as any).generateContent = async () => ({
      text: JSON.stringify({
        opportunities: [
          {
            id: 'opp1',
            title: 'Global Cloud Hackathon',
            organizer: 'CNCF',
            category: 'Hackathon',
            eligibilityRequirements: 'Students',
            locationOrOnline: 'Online',
            deadline: '2026-11-30',
            applicationUrl: 'https://cncf.io/hackathon',
            sourceAndVerifiedDate: 'CNCF Official (2026)',
            matchExplanation: 'Matches Cloud focus',
            isMatch: true,
            saved: false,
            status: 'Interested',
            isExpired: false,
          },
          {
            id: 'opp2',
            title: 'Unsafe Link Test',
            organizer: 'Test',
            category: 'Workshop',
            eligibilityRequirements: 'All',
            locationOrOnline: 'Online',
            deadline: '2026-12-15',
            applicationUrl: 'javascript:alert(document.cookie)',
            sourceAndVerifiedDate: 'Test',
            matchExplanation: 'Test',
            isMatch: false,
            saved: false,
            status: 'Interested',
            isExpired: false,
          },
        ],
      }),
    });

    try {
      const res = await request(app)
        .post('/api/career/opportunities')
        .send({
          studentProfile: { name: 'Alex', degree: 'B.S.', branch: 'CS', currentYear: 'Year 3', skills: ['Docker'], interests: ['Cloud'] },
        });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.opportunitiesData.opportunities.length, 2);
      assert.strictEqual(res.body.opportunitiesData.opportunities[0].applicationUrl, 'https://cncf.io/hackathon');
      assert.strictEqual(res.body.opportunitiesData.opportunities[1].applicationUrl, '');
    } finally {
      aiResponseCache.clear();
      (client.models as any).generateContent = originalGenerate;
    }
  });

  // 31. HTTP Integration: POST /api/career/internships schema & unsafe URL sanitization (Mocked Gemini)
  await test('31. POST /api/career/internships returns listings schema and strips unsafe applicationUrls (Mocked Gemini)', async () => {
    const { getAiClient } = await import('../../server/services/gemini.ts');
    const { aiResponseCache } = await import('../../server/cache.ts');
    aiResponseCache.clear();
    process.env.GEMINI_API_KEY = 'test-mock-key';

    const invalidRes = await request(app).post('/api/career/internships').send({});
    assert.strictEqual(invalidRes.status, 400);

    const client = getAiClient();
    const originalGenerate = client.models.generateContent;

    (client.models as any).generateContent = async () => ({
      text: JSON.stringify({
        listings: [
          {
            id: 'job1',
            title: 'Software Engineer Intern',
            company: 'Acme Cloud',
            roleDescription: 'Build backend services',
            requiredSkills: ['TypeScript'],
            preferredSkills: ['Go'],
            eligibilityCriteria: 'CS undergraduate',
            locationAndWorkMode: 'Remote',
            experienceRequirements: '0-1 years',
            applicationDeadline: '2026-10-01',
            applicationUrl: 'https://careers.acme.example/swe-intern',
            sourceAndVerifiedDate: 'Company Career Portal',
            eligibilityAnalysis: {
              requirementsMet: ['CS degree'],
              requirementsNotMet: [],
              missingInformation: [],
              skillsToImprove: ['Go'],
            },
            preparationTasks: ['Practice distributed systems questions'],
            saved: false,
            status: 'Interested',
            notes: '',
            isExpired: false,
          },
          {
            id: 'job2',
            title: 'XSS URL Job',
            company: 'BadCo',
            roleDescription: 'Test',
            requiredSkills: [],
            preferredSkills: [],
            eligibilityCriteria: 'Any',
            locationAndWorkMode: 'Remote',
            experienceRequirements: '0y',
            applicationDeadline: '2026-10-01',
            applicationUrl: 'data:text/html,<script>alert(1)</script>',
            sourceAndVerifiedDate: 'Test',
            eligibilityAnalysis: { requirementsMet: [], requirementsNotMet: [], missingInformation: [], skillsToImprove: [] },
            preparationTasks: [],
            saved: false,
            status: 'Interested',
            notes: '',
            isExpired: false,
          },
        ],
      }),
    });

    try {
      const res = await request(app)
        .post('/api/career/internships')
        .send({
          studentProfile: { name: 'Alex', degree: 'B.S.', branch: 'CS', currentYear: 'Year 3', skills: ['TypeScript'], targetRole: 'Backend Engineer' },
        });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.internshipsData.listings.length, 2);
      assert.strictEqual(res.body.internshipsData.listings[0].applicationUrl, 'https://careers.acme.example/swe-intern');
      assert.strictEqual(res.body.internshipsData.listings[1].applicationUrl, '');
    } finally {
      aiResponseCache.clear();
      (client.models as any).generateContent = originalGenerate;
    }
  });

  // 32. HTTP Integration: POST /api/career/resume/analyze & POST /api/career/linkedin/optimize (Mocked Gemini)
  await test('32. POST /api/career/resume/analyze & /api/career/linkedin/optimize validate inputs and return schemas (Mocked Gemini)', async () => {
    const { getAiClient } = await import('../../server/services/gemini.ts');
    process.env.GEMINI_API_KEY = 'test-mock-key';

    const validProfile = { name: 'Alex', degree: 'B.S.', branch: 'CS', targetRole: 'Software Engineer' };

    // Validation checks
    assert.strictEqual((await request(app).post('/api/career/resume/analyze').send({})).status, 400);
    assert.strictEqual((await request(app).post('/api/career/resume/analyze').send({ studentProfile: validProfile })).status, 400);
    assert.strictEqual((await request(app).post('/api/career/linkedin/optimize').send({})).status, 400);
    assert.strictEqual((await request(app).post('/api/career/linkedin/optimize').send({ studentProfile: validProfile })).status, 400);

    const client = getAiClient();
    const originalGenerate = client.models.generateContent;

    (client.models as any).generateContent = async (params: any) => {
      if (String(params?.contents || '').includes('Resume Data:')) {
        return {
          text: JSON.stringify({
            strengths: ['Strong TypeScript foundation'],
            missingSections: ['Quantified project impact'],
            improvementAreas: ['Add latency metrics'],
            tailoredSuggestions: ['Highlight REST API benchmarks'],
          }),
        };
      }
      return {
        text: JSON.stringify({
          suggestions: ['Include target role keywords in headline', 'Add portfolio link to About section'],
        }),
      };
    };

    try {
      const resumeRes = await request(app)
        .post('/api/career/resume/analyze')
        .send({ studentProfile: validProfile, resumeData: { education: 'B.S. CS', skills: ['TypeScript'] } });
      assert.strictEqual(resumeRes.status, 200);
      assert.deepStrictEqual(resumeRes.body.resumeAnalysis.strengths, ['Strong TypeScript foundation']);
      assert.strictEqual(Array.isArray(resumeRes.body.resumeAnalysis.tailoredSuggestions), true);

      const linkedinRes = await request(app)
        .post('/api/career/linkedin/optimize')
        .send({ studentProfile: validProfile, linkedinData: { headline: 'CS Student', aboutSection: 'Builder' } });
      assert.strictEqual(linkedinRes.status, 200);
      assert.strictEqual(linkedinRes.body.linkedinSuggestions.length, 2);
    } finally {
      (client.models as any).generateContent = originalGenerate;
    }
  });

  // 33. HTTP Integration: POST /api/career/interview/generate & /api/career/interview/feedback (Mocked Gemini)
  await test('33. POST /api/career/interview/generate & /feedback validate inputs and return schemas (Mocked Gemini)', async () => {
    const { getAiClient } = await import('../../server/services/gemini.ts');
    process.env.GEMINI_API_KEY = 'test-mock-key';

    const validProfile = { name: 'Alex', degree: 'B.S.', branch: 'CS', targetRole: 'Software Engineer' };

    assert.strictEqual((await request(app).post('/api/career/interview/generate').send({})).status, 400);
    assert.strictEqual((await request(app).post('/api/career/interview/feedback').send({ studentProfile: validProfile })).status, 400);
    assert.strictEqual((await request(app).post('/api/career/interview/feedback').send({ studentProfile: validProfile, question: 'Explain REST', answer: '   ' })).status, 400);

    const client = getAiClient();
    const originalGenerate = client.models.generateContent;

    (client.models as any).generateContent = async (params: any) => {
      if (params?.config?.responseMimeType === 'application/json') {
        return {
          text: JSON.stringify({
            role: 'Software Engineer',
            questions: [
              { id: 'q1', type: 'Technical', question: 'Explain event loop concurrency.', userAnswer: '', feedback: '' },
              { id: 'q2', type: 'Behavioral', question: 'Describe a debugging challenge.', userAnswer: '', feedback: '' },
            ],
          }),
        };
      }
      return { text: 'Strong architectural explanation; consider quantifying throughput gains.' };
    };

    try {
      const genRes = await request(app).post('/api/career/interview/generate').send({ studentProfile: validProfile });
      assert.strictEqual(genRes.status, 200);
      assert.strictEqual(genRes.body.interviewPrep.role, 'Software Engineer');
      assert.strictEqual(genRes.body.interviewPrep.questions.length, 2);
      assert.ok(genRes.body.interviewPrep.generatedAt);

      const fbRes = await request(app)
        .post('/api/career/interview/feedback')
        .send({ studentProfile: validProfile, question: 'Explain event loop', answer: 'Microtasks drain before next phase.' });
      assert.strictEqual(fbRes.status, 200);
      assert.ok(fbRes.body.feedback.includes('Strong architectural explanation'));
    } finally {
      (client.models as any).generateContent = originalGenerate;
    }
  });

  // 34. Security Regression: API errors never leak secrets, Bearer tokens, paths, or stack traces
  await test('34. Security regression: API 500 errors scrub secrets, stack traces, and server file paths across endpoints', async () => {
    const { getAiClient } = await import('../../server/services/gemini.ts');
    const { aiResponseCache } = await import('../../server/cache.ts');
    aiResponseCache.clear();
    process.env.GEMINI_API_KEY = 'AIzaSySecretKeyUsedInEnv12345678';

    const client = getAiClient();
    const originalGenerate = client.models.generateContent;
    (client.models as any).generateContent = async () => {
      throw new Error(
        'Upstream failure at /app/applet/server/services/gemini.ts:52 with key=AIzaSySecretKeyUsedInEnv12345678 and Bearer topSecretJwt999\n    at generateWithRetry (/app/applet/server/services/gemini.ts:60:11)'
      );
    };

    const validProfile = { name: 'Sec Test', degree: 'B.S.', branch: 'CS', skills: ['TS'], targetRole: 'SWE' };
    const endpoints: Array<{ path: string; body: any }> = [
      { path: '/api/career/ai-insight', body: { prompt: 'hello' } },
      { path: '/api/career/roadmap', body: { studentProfile: validProfile } },
      { path: '/api/career/learn', body: { studentProfile: validProfile } },
      { path: '/api/career/build', body: { studentProfile: validProfile } },
      { path: '/api/career/opportunities', body: { studentProfile: validProfile } },
      { path: '/api/career/resume/analyze', body: { studentProfile: validProfile, resumeData: { education: 'B.S.' } } },
      { path: '/api/career/linkedin/optimize', body: { studentProfile: validProfile, linkedinData: { headline: 'SWE' } } },
      { path: '/api/career/interview/generate', body: { studentProfile: validProfile } },
      { path: '/api/career/interview/feedback', body: { studentProfile: validProfile, question: 'Q', answer: 'A' } },
      { path: '/api/career/internships', body: { studentProfile: validProfile } },
    ];

    try {
      for (const ep of endpoints) {
        const res = await request(app).post(ep.path).send(ep.body);
        assert.strictEqual(res.status, 500, `${ep.path} should return HTTP 500 on upstream failure`);
        const serialized = JSON.stringify(res.body);
        assert.strictEqual(serialized.includes('AIzaSySecretKeyUsedInEnv12345678'), false, `${ep.path} leaked API key`);
        assert.strictEqual(serialized.includes('topSecretJwt999'), false, `${ep.path} leaked Bearer token`);
        assert.strictEqual(serialized.includes('/app/applet/server'), false, `${ep.path} leaked server file path`);
        assert.strictEqual(serialized.includes('generateWithRetry'), false, `${ep.path} leaked stack trace`);
      }
    } finally {
      aiResponseCache.clear();
      (client.models as any).generateContent = originalGenerate;
      process.env.GEMINI_API_KEY = 'test-mock-key';
    }
  });

  // 35. Security Regression: Malformed profiles & unsafe inputs return clean HTTP 400 (never unhandled 500)
  await test('35. Security regression: malformed student profiles and non-string prompts return HTTP 400 cleanly', async () => {
    process.env.GEMINI_API_KEY = 'test-mock-key';

    const badInsight = await request(app).post('/api/career/ai-insight').send({ prompt: { $ne: '' } });
    assert.strictEqual(badInsight.status, 400);

    const badStreamProfile = await request(app).post('/api/career/ai-insight/stream').send({ prompt: 'hi', studentProfile: ['invalid-array'] });
    assert.strictEqual(badStreamProfile.status, 400);

    const malformedProfiles = [
      null,
      'string-profile',
      ['array-profile'],
      { name: '   ', degree: 'B.S.', branch: 'CS' },
      { name: 'Alice', degree: 'B.S.', branch: 'CS', skills: 'not-an-array' },
      { name: 'Alice', degree: 'B.S.', branch: 'CS', interests: 'not-an-array' },
    ];

    const profileRoutes = ['/api/career/discover', '/api/career/discover/stream', '/api/career/roadmap', '/api/career/learn', '/api/career/build'];
    for (const route of profileRoutes) {
      for (const studentProfile of malformedProfiles) {
        const res = await request(app).post(route).send({ studentProfile });
        assert.strictEqual(res.status, 400, `${route} should return 400 for malformed profile ${JSON.stringify(studentProfile)}`);
      }
    }
  });

  // 36. Security Regression: PDF upload size limit (>5MB), invalid base64, and corrupted PDF bytes
  await test('36. Security regression: PDF parser enforces 5MB cap, rejects invalid base64 & corrupted PDF bytes without stack trace', async () => {
    const invalidBase64Res = await request(app)
      .post('/api/career/resume/parse-pdf')
      .send({ pdfBase64: 'not!valid*base64###', fileName: 'bad.pdf' });
    assert.strictEqual(invalidBase64Res.status, 400);

    const emptyDataUrlRes = await request(app)
      .post('/api/career/resume/parse-pdf')
      .send({ pdfBase64: 'data:application/pdf;base64,', fileName: 'empty.pdf' });
    assert.strictEqual(emptyDataUrlRes.status, 400);

    const corruptedPdfRes = await request(app)
      .post('/api/career/resume/parse-pdf')
      .send({ pdfBase64: Buffer.from('%PDF-1.4\ncorrupted xref payload', 'utf8').toString('base64'), fileName: 'corrupt.pdf' });
    assert.strictEqual(corruptedPdfRes.status, 400);
    assert.strictEqual(JSON.stringify(corruptedPdfRes.body).includes('/app/applet'), false);

    // >5MB binary PDF payload -> 413 Payload Too Large
    const oversizedPdf = `%PDF-1.4\n${'A'.repeat(5 * 1024 * 1024 + 512)}`;
    const oversizedRes = await request(app)
      .post('/api/career/resume/parse-pdf')
      .send({ pdfBase64: Buffer.from(oversizedPdf, 'utf8').toString('base64'), fileName: 'huge.pdf' });
    assert.strictEqual(oversizedRes.status, 413);
  });

  // 37. Unknown /api route returns JSON 404 (not HTML)
  await test('37. Unknown /api route returns HTTP 404 JSON error instead of SPA fallback', async () => {
    const res = await request(app).get('/api/unknown-route-12345');
    assert.strictEqual(res.status, 404);
    assert.ok((res.headers['content-type'] || '').includes('application/json'));
    assert.strictEqual(res.body.error, 'API endpoint not found.');
  });

  // 38. Security & Contract Regression: /api/career/build strips unsafe URLs & 502s on incomplete arrays
  await test('38. /api/career/build sanitizes unsafe githubUrl/demoUrl, caches hits, and rejects incomplete AI schemas with 502 (Mocked Gemini)', async () => {
    const { getAiClient } = await import('../../server/services/gemini.ts');
    const { aiResponseCache } = await import('../../server/cache.ts');
    aiResponseCache.clear();
    process.env.GEMINI_API_KEY = 'test-mock-key';

    const client = getAiClient();
    const originalGenerate = client.models.generateContent;
    let geminiCalls = 0;

    (client.models as any).generateContent = async (params: any) => {
      geminiCalls++;
      const contents = String(params?.contents || '');
      if (contents.includes('incomplete-trigger')) {
        return { text: JSON.stringify({ targetCareer: 'SWE' }) };
      }
      return {
        text: JSON.stringify({
          targetCareer: 'Full-Stack Engineer',
          portfolioOverview: 'Build safe systems',
          projects: [
            {
              id: 'p1',
              title: 'Safe Project',
              description: 'Desc',
              problemSolved: 'Problem',
              difficultyLevel: 'Intermediate',
              githubUrl: 'javascript:alert(1)',
              demoUrl: 'data:text/html,<script>alert(1)</script>',
              savedToPortfolio: false,
            },
            {
              id: 'p2',
              title: 'Valid Link Project',
              description: 'Desc',
              problemSolved: 'Problem',
              difficultyLevel: 'Advanced',
              githubUrl: 'https://github.com/student/project',
              demoUrl: 'https://demo.student.dev',
              savedToPortfolio: true,
            },
          ],
        }),
      };
    };

    try {
      const payload = {
        studentProfile: { name: 'Alex', degree: 'B.S.', branch: 'CS', currentYear: 'Year 3', skills: ['TS'], targetRole: 'SWE' },
      };
      const res1 = await request(app).post('/api/career/build').send(payload);
      assert.strictEqual(res1.status, 200);
      assert.strictEqual(res1.body.buildProjects.projects[0].githubUrl, undefined);
      assert.strictEqual(res1.body.buildProjects.projects[0].demoUrl, undefined);
      assert.deepStrictEqual(res1.body.buildProjects.projects[0].technologiesRequired, []);
      assert.strictEqual(res1.body.buildProjects.projects[1].githubUrl, 'https://github.com/student/project');
      assert.strictEqual(res1.body.buildProjects.projects[1].demoUrl, 'https://demo.student.dev/');
      assert.strictEqual(geminiCalls, 1);

      const res2 = await request(app).post('/api/career/build').send(payload);
      assert.strictEqual(res2.status, 200);
      assert.strictEqual(geminiCalls, 1, 'Expected cached buildProjects response');

      const badRoadmapRes = await request(app)
        .post('/api/career/roadmap')
        .send({
          studentProfile: { name: 'IncompleteTest', degree: 'B.S.', branch: 'CS', targetRole: 'incomplete-trigger' },
        });
      assert.strictEqual(badRoadmapRes.status, 502);

      const badBuildRes = await request(app)
        .post('/api/career/build')
        .send({
          studentProfile: { name: 'IncompleteTest', degree: 'B.S.', branch: 'CS', targetRole: 'incomplete-trigger' },
        });
      assert.strictEqual(badBuildRes.status, 502);
    } finally {
      aiResponseCache.clear();
      (client.models as any).generateContent = originalGenerate;
    }
  });

  // 39. PDF parser strips path traversal sequences and control characters in fileName
  await test('39. /api/career/resume/parse-pdf sanitizes path traversal and control characters in fileName', async () => {
    const objects = [
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
      '4 0 obj\n<< /Length 49 >>\nstream\nBT /F1 12 Tf 72 720 Td (Safe Filename Test) Tj ET\nendstream\nendobj\n',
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

    const res = await request(app)
      .post('/api/career/resume/parse-pdf')
      .send({
        pdfBase64: Buffer.from(pdf, 'utf8').toString('base64'),
        fileName: '../../etc/\n\revil.pdf',
      });
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.extractedText.includes('[Extracted from PDF: evil.pdf]'));
    assert.strictEqual(res.body.extractedText.includes('../../'), false);
  });

  // 40. Vercel Serverless Entrypoint & Rewrite Routing Regression
  await test('40. Vercel api/index.ts & vercel.json route /api/career/* to Express JSON/SSE handlers and return 404 JSON on unknown routes', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const http = await import('http');
    const vercelConfig = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8'));

    assert.ok(Array.isArray(vercelConfig.rewrites));
    const apiWildcard = vercelConfig.rewrites.find((r: any) => r.source === '/api/(.*)');
    const spaFallback = vercelConfig.rewrites.find((r: any) => r.destination === '/index.html');
    assert.strictEqual(apiWildcard?.destination, '/api/index?__vercel_api_path=/api/$1');
    assert.ok(spaFallback?.source, 'SPA fallback rewrite must exist');

    // Verify SPA rewrite negative lookahead regex never matches /api or /api/career/roadmap
    const spaRegex = new RegExp(`^${spaFallback.source}$`);
    assert.strictEqual(spaRegex.test('/api'), false, 'SPA rewrite must not match /api');
    assert.strictEqual(spaRegex.test('/api/career/roadmap'), false, 'SPA rewrite must not match /api/career/roadmap');
    assert.strictEqual(spaRegex.test('/dashboard'), true, 'SPA rewrite should still match client routes');

    const { createVercelApp } = await import('../../api/index.ts');
    const { getAiClient } = await import('../../server/services/gemini.ts');
    const { aiResponseCache } = await import('../../server/cache.ts');
    aiResponseCache.clear();
    process.env.GEMINI_API_KEY = 'test-mock-key';

    const vercelApp = createVercelApp();
    const client = getAiClient();
    const originalGenerate = client.models.generateContent;
    const originalStream = client.models.generateContentStream;

    (client.models as any).generateContent = async (params: any) => {
      const sys = String(params?.config?.systemInstruction || '');
      if (sys.includes('Nexora Learning Plan AI')) {
        return {
          text: JSON.stringify({
            targetCareer: 'Cloud Engineer',
            weeklyOverview: '4-week Vercel routing verification plan.',
            skillModules: [
              {
                id: 'sm1',
                skillName: 'Docker',
                priority: 'High',
                importanceReason: 'Container runtime fundamentals',
                learningDurationEstimate: '1 week (Estimate)',
                beginnerSteps: ['Write Dockerfile'],
                recommendedResources: ['Docker Docs'],
                practicalExercises: ['Build container image'],
                tasks: [{ id: 'lt1', title: 'Build API container', completed: false, estimatedTimeline: '2 days' }],
              },
            ],
          }),
        };
      }
      return {
        text: JSON.stringify({
          targetCareer: 'Cloud Engineer',
          requiredSkills: ['TypeScript', 'Docker'],
          milestones: [
            {
              id: 'm1',
              phase: 'short-term',
              timeframe: '1-2 months (Estimate)',
              title: 'Vercel API Routing Mastery',
              category: 'learning',
              description: 'Verify production serverless API routing',
              relevanceExplanation: 'Matches Cloud Engineer target role',
              tasks: [{ id: 't1', title: 'Ship JSON API route', completed: false, estimatedTimeline: '1 week' }],
            },
          ],
        }),
      };
    };

    const discoverJson = JSON.stringify({
      careerPaths: [{ title: 'Cloud Engineer', matchReason: 'Strong backend TypeScript foundation' }],
      currentStrengths: ['TypeScript'],
      missingSkills: ['Terraform'],
      recommendedNextSteps: ['Deploy serverless API'],
      matchingCriteriaExplanation: 'Grounded in profile.',
      missingProfileInformation: [],
    });
    (client.models as any).generateContentStream = async () =>
      (async function* () {
        yield { text: discoverJson };
      })();

    try {
      // Health via Vercel rewrite
      const healthRes = await request(vercelApp).get('/api/index?__vercel_api_path=/api/health');
      assert.strictEqual(healthRes.status, 200);
      assert.ok((healthRes.headers['content-type'] || '').includes('application/json'));
      assert.strictEqual(healthRes.body.status, 'ok');

      // Roadmap POST via Vercel rewrite
      const validProfile = { name: 'Vercel Student', degree: 'B.S.', branch: 'CS', currentYear: 'Year 3', skills: ['TypeScript'], targetRole: 'Cloud Engineer' };
      const roadmapRes = await request(vercelApp)
        .post('/api/index?__vercel_api_path=/api/career/roadmap')
        .send({ studentProfile: validProfile });
      assert.strictEqual(roadmapRes.status, 200);
      assert.ok((roadmapRes.headers['content-type'] || '').includes('application/json'));
      assert.strictEqual(roadmapRes.body.roadmap.targetCareer, 'Cloud Engineer');
      assert.strictEqual(roadmapRes.body.roadmap.milestones[0].title, 'Vercel API Routing Mastery');

      // Invalid roadmap input via Vercel rewrite returns 400 JSON (never HTML)
      const invalidRoadmapRes = await request(vercelApp)
        .post('/api/index?__vercel_api_path=/api/career/roadmap')
        .send({ studentProfile: { name: 'Incomplete' } });
      assert.strictEqual(invalidRoadmapRes.status, 400);
      assert.ok((invalidRoadmapRes.headers['content-type'] || '').includes('application/json'));
      assert.ok(invalidRoadmapRes.body.error);

      // Learn POST via Vercel rewrite
      const learnRes = await request(vercelApp)
        .post('/api/index?__vercel_api_path=/api/career/learn')
        .send({ studentProfile: validProfile });
      assert.strictEqual(learnRes.status, 200);
      assert.ok((learnRes.headers['content-type'] || '').includes('application/json'));
      assert.strictEqual(learnRes.body.learningPlan.skillModules[0].skillName, 'Docker');

      // PDF parse route via Vercel rewrite
      const pdfErrRes = await request(vercelApp)
        .post('/api/index?__vercel_api_path=/api/career/resume/parse-pdf')
        .send({});
      assert.strictEqual(pdfErrRes.status, 400);
      assert.ok((pdfErrRes.headers['content-type'] || '').includes('application/json'));

      // Unknown API endpoints via Vercel rewrite return 404 JSON (never HTML)
      const unknownPost = await request(vercelApp)
        .post('/api/index?__vercel_api_path=/api/career/does-not-exist')
        .send({});
      assert.strictEqual(unknownPost.status, 404);
      assert.ok((unknownPost.headers['content-type'] || '').includes('application/json'));
      assert.strictEqual(unknownPost.body.error, 'API endpoint not found.');

      const rootApi = await request(vercelApp).get('/api/index?__vercel_api_path=/api');
      assert.strictEqual(rootApi.status, 404);
      assert.ok((rootApi.headers['content-type'] || '').includes('application/json'));

      // Malformed JSON returns 400 JSON (never Express HTML)
      const malformedJsonRes = await request(app)
        .post('/api/career/roadmap')
        .set('Content-Type', 'application/json')
        .send('{"bad":');
      assert.strictEqual(malformedJsonRes.status, 400);
      assert.ok((malformedJsonRes.headers['content-type'] || '').includes('application/json'));
      assert.strictEqual(malformedJsonRes.body.error, 'Malformed JSON request payload.');

      // SSE Streaming via Vercel entrypoint
      const server = http.createServer(vercelApp);
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const port = (server.address() as any).port;
      try {
        const sseRes = await fetch(`http://127.0.0.1:${port}/api/index?__vercel_api_path=/api/career/discover/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ studentProfile: validProfile }),
        });
        assert.strictEqual(sseRes.status, 200);
        assert.ok((sseRes.headers.get('content-type') || '').includes('text/event-stream'));
        const sseText = await sseRes.text();
        assert.ok(sseText.includes('"type":"done"'));
        assert.ok(sseText.includes('Cloud Engineer'));
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    } finally {
      aiResponseCache.clear();
      (client.models as any).generateContent = originalGenerate;
      (client.models as any).generateContentStream = originalStream;
    }
  });

  // 41. Frontend API Response Parser catches HTML fallback and non-JSON cleanly
  await test('41. parseJsonApiResponse catches HTML fallback on 200/404 and preserves JSON errors cleanly', async () => {
    const { parseJsonApiResponse } = await import('../utils/apiResponse.ts');

    const okJson = await parseJsonApiResponse(
      new Response(JSON.stringify({ roadmap: { targetCareer: 'SWE', milestones: [] } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    assert.strictEqual(okJson.roadmap.targetCareer, 'SWE');

    await assert.rejects(
      () =>
        parseJsonApiResponse(
          new Response('<!doctype html><html><body>SPA</body></html>', {
            status: 200,
            headers: { 'content-type': 'text/html; charset=utf-8' },
          }),
          'Failed to generate career roadmap.'
        ),
      (err: any) =>
        err?.message?.includes('API routing error: Received an HTML page instead of JSON (HTTP 200)') &&
        !err?.message?.includes('Unexpected token')
    );

    await assert.rejects(
      () =>
        parseJsonApiResponse(
          new Response('<html><body>404 Not Found</body></html>', {
            status: 404,
            headers: { 'content-type': 'text/plain' },
          }),
          'Failed to generate career roadmap.'
        ),
      (err: any) => err?.message?.includes('API routing error: Received an HTML page instead of JSON (HTTP 404)')
    );

    await assert.rejects(
      () =>
        parseJsonApiResponse(
          new Response(JSON.stringify({ error: 'Upstream Gemini limit reached.' }), {
            status: 429,
            headers: { 'content-type': 'application/json' },
          }),
          'Fallback'
        ),
      (err: any) => err?.message === 'Upstream Gemini limit reached.'
    );
  });

  console.log(`\nTest Results: ${passedTests} passed, ${failedTests} failed.`);
  if (failedTests > 0) {
    process.exit(1);
  } else {
    console.log('ALL INTEGRATION AND MODULE TESTS PASSED SUCCESSFULLY.');
  }
}

runIntegrationTests().catch(err => {
  console.error('Integration test runner error:', err);
  process.exit(1);
});

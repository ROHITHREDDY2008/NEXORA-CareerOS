# Security Summary

## Scope & Dependencies Audited
- Dependency security audit via `bun audit`: **0 vulnerabilities** across 306 installed packages.
- Audited server entry points, security middleware, AI service wrappers, API route handlers, and all client views rendering stored or AI-generated URLs and HTML.

### Reviewed Files
- `/server.ts`, `/server/config/config.ts`, `/server/middleware/security.ts`, `/server/services/gemini.ts`, `/server/routes/api.ts`, `/server/cache.ts`
- `/src/components/BuildView.tsx`, `/src/components/OpportunitiesView.tsx`, `/src/components/InternshipsView.tsx`, `/src/components/IdentityView.tsx`, `/src/components/RoadmapView.tsx`, `/src/components/DiscoverView.tsx`, `/src/components/LearnView.tsx`, `/src/components/StudentProfileModal.tsx`, `/src/components/AiCareerAgentView.tsx`
- `/src/tests/integration.test.ts`, `/src/tests/audit.test.ts`, `/src/tests/nexora.e2e.spec.ts`

### Issues Resolved
1. **Project Link Protocol Validation (`BuildView.tsx` & `server/routes/api.ts`)**:
   - Added server-side URL scheme sanitization (`normalizeHttpUrl`) on `githubUrl` and `demoUrl` in `POST /api/career/build` so only `http:` and `https:` URLs pass through.
   - Added client-side hydration normalization and render-time protocol checks (`/^https?:\/\//i`) in `BuildView.tsx` and the Portfolio Showcase in `IdentityView.tsx`, blocking unsafe URL schemes such as `javascript:` or `data:` from tampered `localStorage` or malformed AI outputs.
2. **Production API 404 Boundary (`server/routes/api.ts`)**:
   - Added `app.use('/api', ...)` JSON 404 catch-all handler inside `registerRoutes` so unknown `/api/*` paths return HTTP `404` JSON instead of matching the production SPA wildcard and returning `200 text/html`.
3. **Structured AI Schema & Hydration Hardening (`server/routes/api.ts`, `BuildView.tsx`, `RoadmapView.tsx`, `OpportunitiesView.tsx`, `InternshipsView.tsx`, `IdentityView.tsx`)**:
   - Added server-side schema verification (`HTTP 502` on missing core arrays) and array normalization across `/discover`, `/discover/stream`, `/roadmap`, `/build`, `/opportunities`, `/internships`, `/resume/analyze`, `/linkedin/optimize`, and `/interview/generate`, plus client `localStorage` shape guards so partial/malformed payloads never trigger unhandled runtime exceptions.
4. **PDF Upload Filename Sanitization (`server/routes/api.ts`)**:
   - Normalized uploaded PDF filenames in `POST /api/career/resume/parse-pdf` using `path.basename(...)`, stripping control/newline characters and bounding length to 120 characters.

### Safeguards Verified
- Gemini API key (`GEMINI_API_KEY`) stays isolated on the Express backend (`/api/career/*`); zero client `VITE_*` secrets exist.
- Helmet CSP (`script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), JSON payload limit (`6mb`), PDF binary size cap (`5MB` + `%PDF-` magic-byte check + `finally` parser cleanup), and API rate limiting remain enforced.
- API error responses scrub leaked keys, bearer tokens, server file paths, and stack traces across all 10 AI endpoints (verified by Integration Test 34).

## PoC Verification

### Unsafe Project URL Neutralization (`POST /api/career/build` & `BuildView`)
1. **Attack Vector**: Injecting `"githubUrl": "javascript:alert(1)"` and `"demoUrl": "data:text/html,<script>alert(1)</script>"` either in a mocked/malformed `/api/career/build` response or directly in `localStorage.nexora_build_projects`.
2. **Server & Client Result**:
   - `POST /api/career/build` strips both non-HTTP URLs via `normalizeHttpUrl()` before caching and returning `buildProjects` (Integration Test 38).
   - `BuildView` and `IdentityView` reject `javascript:` links on hydration and render, displaying `"No GitHub link recorded"` and keeping `a[href^="javascript:"]` count at `0` while rendering valid `https://` links cleanly (Playwright E2E Test 24).

### Unknown `/api/*` Route Guard
1. **Vector**: Requesting `GET /api/unknown-route-12345` under `NODE_ENV=test` or production static serving.
2. **Result**: Express responds with HTTP `404` and JSON body `{"error":"API endpoint not found."}` instead of serving `index.html` with HTTP `200` (Integration Test 37).

import express from 'express';
import { registerRoutes } from '../server/routes/api.js';

export function createVercelApp() {
  const app = express();

  // Restore original /api/... path when invoked via Vercel rewrite (?__vercel_api_path=...)
  app.use((req, _res, next) => {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const rewrittenPath = parsedUrl.searchParams.get('__vercel_api_path');
    if (rewrittenPath) {
      parsedUrl.searchParams.delete('__vercel_api_path');
      const remainingQuery = parsedUrl.searchParams.toString();
      const normalizedPath = rewrittenPath.startsWith('/') ? rewrittenPath : `/${rewrittenPath}`;
      if (normalizedPath === '/api' || normalizedPath.startsWith('/api/')) {
        req.url = remainingQuery ? `${normalizedPath}?${remainingQuery}` : normalizedPath;
      }
    }
    next();
  });

  registerRoutes(app);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}

const app = createVercelApp();

export default app;

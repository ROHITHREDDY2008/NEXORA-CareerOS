import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './server/config/config.js';
import { registerRoutes } from './server/routes/api.js';
export { AIBoundedCache } from './server/cache.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function createApp() {
  const app = express();

  // Register all API routes and core middleware
  registerRoutes(app);

  // Vite development middleware setup or production static serving
  const isProduction = config.nodeEnv === 'production';
  const isTest = config.nodeEnv === 'test';

  if (!isProduction && !isTest) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found.' });
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return app;
}

async function startServer() {
  const app = await createApp();
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`NEXORA server running on http://localhost:${config.port}`);
  });
}

if (config.nodeEnv !== 'test') {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
  });
}

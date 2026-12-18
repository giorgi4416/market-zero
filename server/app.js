import { fileURLToPath } from 'node:url';

import express from 'express';

import { loadWorld } from './world-service.js';

/** The web app: static game files plus two read-only endpoints. No sessions, no saves. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));

  app.get('/api/world', async (_req, res) => {
    try {
      res.json(await loadWorld());
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get('/api/health', async (_req, res) => {
    const { source, reason } = await loadWorld();
    res.json({ status: 'ok', worldSource: source, reason });
  });

  return app;
}

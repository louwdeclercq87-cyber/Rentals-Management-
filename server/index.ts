import path from 'node:path';
import express from 'express';
import { initDb } from './db.ts';
import { attachUser } from './middleware.ts';
import { authRouter } from './routes/auth.ts';
import { dashboardRouter } from './routes/dashboard.ts';
import { propertiesRouter } from './routes/properties.ts';
import { applicationsRouter } from './routes/applications.ts';
import { leasesRouter } from './routes/leases.ts';
import { financialsRouter } from './routes/financials.ts';
import { maintenanceRouter } from './routes/maintenance.ts';
import { inspectionsRouter } from './routes/inspections.ts';
import { communicationsRouter } from './routes/communications.ts';
import { leadsRouter } from './routes/leads.ts';
import { agencyRouter } from './routes/agency.ts';
import { marketingRouter } from './routes/marketing.ts';
import { workRouter } from './routes/work.ts';
import { shareLinksRouter } from './routes/shareLinks.ts';
import { formsRouter } from './routes/forms.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  initDb();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'PropPulse SA', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/share-links', shareLinksRouter);

  // Protected / Role-Scoped API routes
  app.use('/api/dashboard', attachUser, dashboardRouter);
  app.use('/api/properties', attachUser, propertiesRouter);
  app.use('/api/applications', attachUser, applicationsRouter);
  app.use('/api/leases', attachUser, leasesRouter);
  app.use('/api/financials', attachUser, financialsRouter);
  app.use('/api/maintenance', attachUser, maintenanceRouter);
  app.use('/api/inspections', attachUser, inspectionsRouter);
  app.use('/api/communications', attachUser, communicationsRouter);
  app.use('/api/leads', attachUser, leadsRouter);
  app.use('/api/agency', attachUser, agencyRouter);
  app.use('/api/marketing', attachUser, marketingRouter);
  app.use('/api/work', attachUser, workRouter);
  app.use('/api/forms', attachUser, formsRouter);

  // API 404 JSON guard so missing API routes never fall through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PropPulse SA running at http://localhost:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PropPulse SA server:', err);
  process.exit(1);
});

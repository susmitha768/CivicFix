import dotenv from 'dotenv';
import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { fileURLToPath } from 'node:url';
import { getDatabasePool } from './config/database.js';
import complaintsRouter from './routes/complaints.js';
import authRouter from './routes/auth.js';
import adminRouter from './routes/admin.js';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const app = express();
const port = Number(process.env.PORT ?? 4000);

app.use(express.json({ limit: '1mb' }));
app.use('/api/complaints', complaintsRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'civicfix-api' });
});

app.get('/api/health/ready', async (_request, response) => {
  try {
    await getDatabasePool().query('SELECT 1');
    response.json({ status: 'ok', service: 'civicfix-api', database: 'connected' });
  } catch {
    response.status(503).json({
      status: 'error',
      service: 'civicfix-api',
      database: 'unavailable',
    });
  }
});

const apiErrorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  console.error('Unhandled API error:', error);
  response.status(500).json({ error: 'The server could not complete your request. Please try again.' });
};
app.use(apiErrorHandler);

app.listen(port, () => {
  console.log(`CivicFix API listening on http://localhost:${port}`);
});

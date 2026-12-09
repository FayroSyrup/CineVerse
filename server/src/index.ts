// CineVerse API entry point.
import cors from 'cors';
import express from 'express';
import { env } from './env';
import { query, startPool, stopPool } from './db';
import { errorHandler, HttpError } from './http';
import { auditRouter } from './routes/audit';
import { authRouter } from './routes/auth';
import { moviesRouter } from './routes/movies';
import { provenanceRouter } from './routes/provenance';
import { userActionsRouter } from './routes/user-actions';

const app = express();
app.use(cors({ origin: env.clientOrigin }));
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  await query('SELECT 1 AS ok FROM dual');
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/movies', moviesRouter);
app.use('/api', userActionsRouter);
app.use('/api/audit', auditRouter);
app.use('/api/provenance', provenanceRouter);

app.use(() => {
  throw new HttpError(404, 'Not found');
});
app.use(errorHandler);

async function main(): Promise<void> {
  await startPool();
  await query('SELECT 1 FROM dual'); // stop early if the database cannot be reached
  const server = app.listen(env.port, () => {
    console.log(`CineVerse API running on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close();
    await stopPool();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Could not start the API:', err.message);
  process.exit(1);
});
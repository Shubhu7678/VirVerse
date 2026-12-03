import 'dotenv/config';
import './config/instrument.js';
import { createServer } from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import connectDB from './config/db.js';
import { attachExpressErrorHandler, flushMonitoring } from './config/monitoring.js';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import guideRoutes from './routes/guideRoutes.js';
import executeRoutes from './routes/executeRoutes.js';
import submissionRoutes from './routes/submissionRoutes.js';
import leaderboardRoutes from './routes/leaderboardRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import webDevelopmentRoutes from './routes/webDevelopmentRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import userRoutes from './routes/userRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';
import practiceRoutes from './routes/practiceRoutes.js';
import contestRoutes from './routes/contestRoutes.js';
import { apiLimiter } from './middleware/rateLimits.js';
import { attachInteractiveExecution } from './services/executor/interactiveSocket.js';

const app = express();
const server = createServer(app);
attachInteractiveExecution(server);

// Behind Vercel's proxy: take the visitor's address from the proxy, so limits count per visitor.
app.set('trust proxy', 1);
app.use(helmet());
app.use(compression());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '64kb' }));
app.use(cookieParser());
app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/guides', guideRoutes);
app.use('/api/execute', executeRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/web-development', webDevelopmentRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/users', userRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/practice', practiceRoutes);
app.use('/api/contest', contestRoutes);

app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));

// Sentry sees the error first (server errors only), then we answer with a plain 500.
attachExpressErrorHandler(app);
// eslint-disable-next-line no-unused-vars
app.use(async (err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Something went wrong' });
  await flushMonitoring(); // a serverless function can freeze right after the response
});

const port = process.env.PORT || 5001;

connectDB()
  .then(() => server.listen(port, () => console.log(`API running on http://localhost:${port}`)))
  .catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });

import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import authRoutes from './routes/auth.routes.js';
import accessRoutes from './routes/access.routes.js';
import adminRoutes from './routes/admin.routes.js';
import workspaceRoutes from './routes/workspace.routes.js';
import accountRoutes from './routes/account.routes.js';
import contentRoutes from './routes/content.routes.js';
import meetingRoutes from './routes/meeting.routes.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // real visitor IPs behind load balancer / reverse proxy

// Distributed request correlation & lightweight security headers
app.use((req, res, next) => {
  const incomingId = req.get('x-request-id');
  const requestId =
    incomingId && incomingId.length <= 128 ? incomingId : crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Allowed frontend origins
const allowedOrigins = [
  'https://vynex-where-people-connect-meet-ikckubag6-vynex.vercel.app',
  'https://vynex-where-people-connect-meet.vercel.app',
  'http://localhost:5173',
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .filter(Boolean)
];

console.log('Allowed CORS origins:', allowedOrigins);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.error('Blocked CORS origin:', origin);
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    optionsSuccessStatus: 204
  })
);
app.use(express.json({ limit: '32kb' }));

// Liveness & readiness probes for load balancers / Kubernetes / orchestrators
app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    status: 'ok',
    pid: process.pid,
    uptimeSec: Math.floor(process.uptime())
  });
});

app.get('/api/ready', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ready' : 'unavailable',
    dbState: mongoose.connection.readyState,
    pid: process.pid
  });
});

// Rate limits tuned per surface (swap store to Redis in multi-node production)
const makeLimiter = (windowMs, max, skip) =>
  rateLimit({
    windowMs,
    max,
    skip,
    standardHeaders: true,
    legacyHeaders: false
  });

app.use('/api/auth', makeLimiter(15 * 60 * 1000, 30, (req) => req.path === '/me'), authRoutes);
app.use('/api/access', makeLimiter(60 * 60 * 1000, 10), accessRoutes);
app.use('/api/admin', makeLimiter(15 * 60 * 1000, 120), adminRoutes);
app.use('/api/account', makeLimiter(15 * 60 * 1000, 60), accountRoutes);
app.use('/api/workspace', makeLimiter(60 * 1000, 240));
app.use('/api/workspace', workspaceRoutes);
app.use('/api/workspace/meetings', meetingRoutes);
app.use('/api/workspace', contentRoutes);

app.use((err, req, res, _next) => {
  console.error(`[${req?.id || 'no-id'}]`, err);
  res.status(err.status || 500).json({
    message: err.status ? err.message : 'Internal server error.',
    requestId: req?.id
  });
});

const port = Number(process.env.PORT) || 5000;
const mongoOptions = {
  maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE) || 50,
  minPoolSize: Number(process.env.MONGO_MIN_POOL_SIZE) || 5,
  serverSelectionTimeoutMS: 8000,
  socketTimeoutMS: 45000
};

let server;
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received — draining connections…`);

  const forceTimer = setTimeout(() => {
    console.error('Forced exit after shutdown timeout');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close(false);
    console.log('Graceful shutdown complete');
    process.exit(0);
  } catch (err) {
    console.error('Shutdown error:', err.message);
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

mongoose
  .connect(process.env.MONGODB_URI, mongoOptions)
  .then(() => {
    console.log(`MongoDB connected (worker ${process.pid})`);
    server = app.listen(port, "0.0.0.0", () => console.log(`VYNEX API running on ${port} (pid ${process.pid})`));
    server.keepAliveTimeout = 65000; // slightly above typical ALB 60s idle timeout
    server.headersTimeout = 66000;
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });

import 'dotenv/config';
import path from 'path';
import fs from 'fs';
import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { Server as SocketIOServer } from 'socket.io';

import authRoutes from './routes/auth';
import dashboardRoutes from './routes/dashboard';
import patientRoutes from './routes/patients';
import alertRoutes from './routes/alerts';
import analyticsRoutes from './routes/analytics';
import iotRoutes from './routes/iot';
import doctorRoutes from './routes/doctors';
import adminRoutes from './routes/admin';
import reportRoutes from './routes/reports';
import cloudRoutes from './routes/cloud';

import { iotSimulator } from './services/iotSimulator';
import { setSocketClientCount } from './services/cloudAdapters';
import { prisma } from './lib/prisma';

const app = express();
const server = http.createServer(app);

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const PORT = Number(process.env.PORT || 4000);

const allowedOrigins = [
  ...FRONTEND_URL.split(',').map((u) => u.trim()).filter(Boolean),
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

const corsOriginCheck = (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
  if (!origin) return callback(null, true);
  if (allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
    return callback(null, true);
  }
  return callback(null, false);
};

const io = new SocketIOServer(server, {
  cors: {
    origin: corsOriginCheck,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  },
});

app.set('io', io);

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: corsOriginCheck,
    credentials: true,
  })
);
app.use(express.json({ limit: '4mb' }));
app.use(morgan('dev'));

// Downloadable Complete Master Guide PDF
app.get('/api/docs/master-guide.pdf', (_req, res) => {
  const pdfPath = path.resolve(__dirname, '../../docs/PRANAYU_Complete_Master_Guide_InDepth.pdf');
  if (!fs.existsSync(pdfPath)) {
    res.status(404).json({ error: 'Master guide PDF not found.' });
    return;
  }
  res.download(pdfPath, 'PRANAYU_Complete_Master_Guide_InDepth.pdf');
});

// Public health probe
app.get('/api/health', async (_req, res) => {
  try {
    const patientCount = await prisma.patient.count();
    res.json({
      service: 'PRANAYU Backend API',
      status: 'CONNECTED',
      environment: 'DEMO / SIMULATION',
      patientCount,
      simulatorRunning: iotSimulator.getStatus().running,
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({ service: 'PRANAYU Backend API', status: 'DISCONNECTED' });
  }
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/iot', iotRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/cloud', cloudRoutes);

// Socket.IO connection handling
io.on('connection', (socket) => {
  setSocketClientCount(io.engine.clientsCount);
  socket.emit('simulator:status', iotSimulator.getStatus());

  socket.on('patient:subscribe', (patientId: string) => {
    if (typeof patientId === 'string' && patientId.length > 0) {
      socket.join(`patient:${patientId}`);
    }
  });

  socket.on('patient:unsubscribe', (patientId: string) => {
    if (typeof patientId === 'string' && patientId.length > 0) {
      socket.leave(`patient:${patientId}`);
    }
  });

  socket.on('disconnect', () => {
    setSocketClientCount(io.engine.clientsCount);
  });
});

// Attach Socket.IO to the IoT Sensor Simulation Engine
iotSimulator.attachIO(io);

server.listen(PORT, () => {
  console.log(`\n=============================================================`);
  console.log(`  PRANAYU — Intelligent Patient Monitoring & Telehealth API`);
  console.log(`  Environment : DEMO / SIMULATION (Synthetic Data Only)`);
  console.log(`  REST API    : http://localhost:${PORT}/api`);
  console.log(`  WebSocket   : ws://localhost:${PORT}`);
  console.log(`=============================================================\n`);

  if (process.env.SIMULATION_ENABLED !== 'false') {
    const interval = Number(process.env.SIMULATION_INTERVAL_MS || 3000);
    iotSimulator.start(interval);
  }
});

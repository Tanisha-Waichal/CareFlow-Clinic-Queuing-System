import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import authRoutes from './routes/auth.js';
import patientRoutes from './routes/patients.js';
import queueRoutes from './routes/queue.js';
import dashboardRoutes from './routes/dashboard.js';
import reportRoutes from './routes/reports.js';

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'Clinic Queuing API' }));
app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/queue', queueRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.code === 11000) return res.status(409).json({ message: 'Duplicate record. Please retry.' });
  if (err.name === 'ValidationError') return res.status(400).json({ message: err.message });
  res.status(500).json({ message: 'Server error. Check backend terminal for details.' });
});
const port = process.env.PORT || 4000;
try {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) throw new Error('Set MONGODB_URI and JWT_SECRET in backend/.env');
  await mongoose.connect(process.env.MONGODB_URI);
  const username = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
  if (!(await User.exists({ username }))) {
    await User.create({
      fullname: process.env.ADMIN_NAME || 'Clinic Administrator',
      username,
      password: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'ChangeMe123!', 12),
      role: 'admin', status: 'active'
    });
    console.log(`Starter admin created: ${username} (change the default password before deployment).`);
  }
  app.listen(port, () => console.log(`Clinic Queuing API running at http://localhost:${port}`));
} catch (error) {
  console.error('Startup failed:', error.message);
  process.exit(1);
}

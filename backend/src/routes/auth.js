import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
const router = Router();
const publicUser = user => ({ id: user._id, fullname: user.fullname, username: user.username, role: user.role, status: user.status });
router.post('/login', async (req, res, next) => {
  try {
    const username = String(req.body.username || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await User.findOne({ username });
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: 'Invalid username or password.' });
    if (user.status !== 'active') return res.status(403).json({ message: user.status === 'pending' ? 'Account awaiting approval.' : 'This account is blocked.' });
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '12h' });
    res.json({ token, user: publicUser(user) });
  } catch (e) { next(e); }
});
router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));
router.post('/register', async (req, res, next) => {
  try {
    const fullname = String(req.body.fullname || '').trim();
    const username = String(req.body.username || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!fullname || !username || password.length < 8) return res.status(400).json({ message: 'Name, username, and password (at least 8 characters) are required.' });
    if (await User.exists({ username })) return res.status(409).json({ message: 'Username already exists.' });
    await User.create({ fullname, username, password: await bcrypt.hash(password, 12), role: 'staff', status: 'pending' });
    res.status(201).json({ message: 'Registration submitted. An administrator must activate the account.' });
  } catch (e) { next(e); }
});
export default router;

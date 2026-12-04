import { Router } from 'express';
import Patient from '../models/Patient.js';
import { protect } from '../middleware/auth.js';
const router = Router();
router.use(protect);
router.get('/', async (_req, res, next) => {
  try {
    const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const [total, waiting, serving, completed, recent] = await Promise.all([
      Patient.countDocuments({ queueDate: day }),
      Patient.countDocuments({ queueDate: day, status: 'waiting' }),
      Patient.countDocuments({ queueDate: day, status: 'serving' }),
      Patient.countDocuments({ queueDate: day, status: 'completed' }),
      Patient.find({ queueDate: day }).sort({ createdAt: -1 }).limit(6)
    ]);
    res.json({ stats: { total, waiting, serving, completed }, recent });
  } catch (e) { next(e); }
});
export default router;

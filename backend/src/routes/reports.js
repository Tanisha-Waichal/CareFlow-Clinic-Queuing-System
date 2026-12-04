import { Router } from 'express';
import Patient from '../models/Patient.js';
import { protect } from '../middleware/auth.js';
const router = Router();
router.use(protect);
router.get('/summary', async (_req, res, next) => {
  try {
    const summary = await Patient.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    res.json({ summary: Object.fromEntries(summary.map(x => [x._id, x.count])) });
  } catch (e) { next(e); }
});
export default router;

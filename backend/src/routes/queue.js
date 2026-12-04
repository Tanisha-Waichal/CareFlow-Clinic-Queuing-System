import { Router } from 'express';
import Patient from '../models/Patient.js';
import { protect } from '../middleware/auth.js';
const router = Router();
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
router.get('/current', async (_req, res, next) => {
  try {
    const patient = await Patient.findOne({ status: 'serving' }).sort({ calledAt: -1 });
    res.json({ patient });
  } catch (e) { next(e); }
});
router.get('/waiting', async (_req, res, next) => {
  try {
    const patients = await Patient.find({ queueDate: today(), status: 'waiting' }).sort({ priorityScore: -1, createdAt: 1 }).limit(100);
    res.json({ patients });
  } catch (e) { next(e); }
});
router.use(protect);
router.post('/next', async (_req, res, next) => {
  try {
    const current = await Patient.findOne({ status: 'serving' });
    if (current) { current.status = 'completed'; current.completedAt = new Date(); await current.save(); }
    const nextPatient = await Patient.findOneAndUpdate(
      { queueDate: today(), status: 'waiting' },
      { $set: { status: 'serving', calledAt: new Date(), notify: false } },
      { new: true, sort: { priorityScore: -1, createdAt: 1 } }
    );
    res.json({ patient: nextPatient, message: nextPatient ? `Now serving token ${nextPatient.queueNo}.` : 'No patients are waiting.' });
  } catch (e) { next(e); }
});
router.post('/:id/complete', async (req, res, next) => {
  try {
    const patient = await Patient.findByIdAndUpdate(req.params.id, { status: 'completed', completedAt: new Date() }, { new: true });
    if (!patient) return res.status(404).json({ message: 'Patient not found.' });
    res.json({ patient, message: 'Patient marked as completed.' });
  } catch (e) { next(e); }
});
router.post('/:id/skip', async (req, res, next) => {
  try {
    // Emergency patients can never be skipped; they must be called or completed.
    const patient = await Patient.findOneAndUpdate({ _id: req.params.id, isEmergency: { $ne: true } }, { status: 'skipped' }, { new: true });
    if (!patient) {
      const exists = await Patient.exists({ _id: req.params.id });
      if (exists) return res.status(403).json({ message: 'Emergency patients cannot be skipped.' });
      return res.status(404).json({ message: 'Patient not found.' });
    }
    res.json({ patient, message: 'Patient skipped.' });
  } catch (e) { next(e); }
});
export default router;
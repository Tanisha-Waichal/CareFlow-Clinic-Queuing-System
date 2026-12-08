import { Router } from 'express';
import Patient from '../models/Patient.js';
import Counter from '../models/Counter.js';
import { protect } from '../middleware/auth.js';
const router = Router();
router.use(protect);
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
router.get('/', async (req, res, next) => {
  try {
    // New day, new queue: close entries left over from earlier days (records are kept).
    await Patient.updateMany(
      { queueDate: { $lt: today() }, status: { $in: ['waiting', 'serving'] } },
      { $set: { status: 'skipped' } }
    );
    const filter = {};
    if (req.query.status && ['waiting','serving','completed','skipped'].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.search) {
      const q = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ fullname: { $regex: q, $options: 'i' } }, { queueNo: { $regex: q, $options: 'i' } }, { contact: { $regex: q, $options: 'i' } }];
    }
    const patients = await Patient.find(filter).sort({ queueDate: -1, createdAt: 1 }).limit(500);
    res.json({ patients });
  } catch (e) { next(e); }
});
router.post('/', async (req, res, next) => {
  try {
    const fullname = String(req.body.fullname || '').trim();
    const contact = String(req.body.contact || '').trim();
    const age = Number(req.body.age);
    if (!fullname || !contact || !Number.isFinite(age) || age < 0 || age > 120) return res.status(400).json({ message: 'Name, contact number, and a valid age are required.' });
    const queueDate = today();
    const counter = await Counter.findOneAndUpdate({ _id: `queue-${queueDate}` }, { $inc: { seq: 1 } }, { upsert: true, new: true, setDefaultsOnInsert: true });
    const queueNo = String(counter.seq).padStart(4, '0');
    const patient = await Patient.create({
      queueNo, queueDate, fullname, contact, age,
      address: String(req.body.address || '').trim(),
      weight: Math.max(0, Number(req.body.weight) || 0),
      bpRate: String(req.body.bpRate || '').trim(), status: 'waiting', isEmergency: false, priority: 'routine', priorityScore: 0
    });
    res.status(201).json({ patient, message: `Patient added to queue. Token: ${queueNo}` });
  } catch (e) { next(e); }
});
// Quick emergency intake: staff may register a patient before identity/contact details are known.
router.post('/emergency', async (req, res, next) => {
  try {
    const identityUnknown = req.body.identityUnknown === true || req.body.identityUnknown === 'true';
    const fullnameInput = String(req.body.fullname || '').trim();
    const fullname = identityUnknown || !fullnameInput ? 'Unknown patient' : fullnameInput;
    if (!identityUnknown && !fullnameInput) {
      return res.status(400).json({ message: 'Enter the patient name or mark the identity as unknown.' });
    }

    const ageRaw = req.body.age;
    const age = ageRaw === '' || ageRaw === null || ageRaw === undefined ? null : Number(ageRaw);
    if (age !== null && (!Number.isFinite(age) || age < 0 || age > 120)) {
      return res.status(400).json({ message: 'Age must be between 0 and 120, or left blank if unknown.' });
    }

    const priority = String(req.body.priority || '').toLowerCase();
    const priorityScores = { critical: 3, urgent: 2, routine: 0 };
    if (!Object.hasOwn(priorityScores, priority)) {
      return res.status(400).json({ message: 'A staff member must assign a priority before saving the emergency record.' });
    }
    const arrivalModes = ['Ambulance', 'Brought by another person', 'Walk-in'];
    const companionStatuses = ['Companion available', 'No companion available'];
    const arrivalMode = arrivalModes.includes(req.body.arrivalMode) ? req.body.arrivalMode : 'Ambulance';
    const companionStatus = companionStatuses.includes(req.body.companionStatus) ? req.body.companionStatus : 'No companion available';
    const reportedCondition = String(req.body.reportedCondition || 'Emergency - details not yet available').trim().slice(0, 300);
    const triageNotes = String(req.body.triageNotes || '').trim().slice(0, 1000);
    const queueDate = today();
    const counter = await Counter.findOneAndUpdate(
      { _id: `emergency-${queueDate}` },
      { $inc: { seq: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    const temporaryId = `EMG-${queueDate.replace(/-/g, '')}-${String(counter.seq).padStart(3, '0')}`;
    const patient = await Patient.create({
      queueNo: temporaryId,
      queueDate,
      fullname,
      identityUnknown: identityUnknown || !fullnameInput,
      temporaryId,
      contact: String(req.body.contact || '').trim(),
      age,
      address: String(req.body.address || '').trim(),
      arrivalMode,
      companionStatus,
      reportedCondition,
      triageNotes,
      isEmergency: true,
      priority,
      priorityScore: priorityScores[priority],
      priorityAssignedBy: req.user._id,
      priorityAssignedAt: new Date(),
      status: 'waiting'
    });
    res.status(201).json({
      patient,
      message: `Emergency record created. Temporary ID: ${temporaryId}. Staff-assigned priority: ${priority.toUpperCase()}.`
    });
  } catch (e) { next(e); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const allowed = ['fullname','address','contact','age','weight','bpRate','status','identityUnknown','arrivalMode','companionStatus','reportedCondition','triageNotes','priority'];
    const updates = {};
    for (const key of allowed) if (req.body[key] !== undefined) updates[key] = req.body[key];
    if (updates.status && !['waiting','serving','completed','skipped'].includes(updates.status)) return res.status(400).json({ message: 'Invalid status.' });
    if (updates.status === 'completed') updates.completedAt = new Date();
    if (updates.priority !== undefined) {
      const scores = { critical: 3, urgent: 2, routine: 0 };
      if (!Object.hasOwn(scores, updates.priority)) return res.status(400).json({ message: 'Invalid priority.' });
      updates.priorityScore = scores[updates.priority];
      updates.priorityAssignedBy = req.user._id;
      updates.priorityAssignedAt = new Date();
    }
    const patient = await Patient.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!patient) return res.status(404).json({ message: 'Patient not found.' });
    res.json({ patient, message: 'Patient updated.' });
  } catch (e) { next(e); }
});
router.delete('/:id', async (req, res, next) => {
  try {
    const patient = await Patient.findByIdAndDelete(req.params.id);
    if (!patient) return res.status(404).json({ message: 'Patient not found.' });
    res.json({ message: 'Patient deleted.' });
  } catch (e) { next(e); }
});
export default router;
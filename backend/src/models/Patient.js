import mongoose from 'mongoose';
const patientSchema = new mongoose.Schema({
  queueNo: { type: String, required: true, index: true },
  queueDate: { type: String, required: true, index: true },
  fullname: { type: String, required: true, trim: true, default: 'Unknown patient' },
  address: { type: String, default: '' },
  contact: { type: String, trim: true, default: '' },
  age: { type: Number, min: 0, max: 120, default: null },
  weight: { type: Number, min: 0, default: 0 },
  bpRate: { type: String, default: '' },
  status: { type: String, enum: ['waiting', 'serving', 'completed', 'skipped'], default: 'waiting', index: true },
  notify: { type: Boolean, default: true },
  // Emergency intake can be created before the patient's identity is known.
  isEmergency: { type: Boolean, default: false, index: true },
  identityUnknown: { type: Boolean, default: false },
  temporaryId: { type: String, default: '', index: true },
  arrivalMode: { type: String, enum: ['Ambulance', 'Brought by another person', 'Walk-in'], default: 'Walk-in' },
  companionStatus: { type: String, enum: ['Companion available', 'No companion available'], default: 'Companion available' },
  reportedCondition: { type: String, default: '' },
  triageNotes: { type: String, default: '' },
  priority: { type: String, enum: ['routine', 'urgent', 'critical'], default: 'routine', index: true },
  priorityScore: { type: Number, default: 0, index: true },
  priorityAssignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  priorityAssignedAt: { type: Date, default: null },
  legacyId: Number,
  calledAt: Date,
  completedAt: Date
}, { timestamps: true });
patientSchema.index({ queueDate: 1, queueNo: 1 }, { unique: true });
patientSchema.index({ queueDate: 1, status: 1, priorityScore: -1, createdAt: 1 });
export default mongoose.model('Patient', patientSchema);
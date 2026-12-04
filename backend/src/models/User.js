import mongoose from 'mongoose';
const userSchema = new mongoose.Schema({
  fullname: { type: String, required: true, trim: true },
  username: { type: String, required: true, unique: true, trim: true, lowercase: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'staff', 'patient'], default: 'staff' },
  status: { type: String, enum: ['active', 'pending', 'blocked'], default: 'active' },
  legacyId: Number
}, { timestamps: true });
export default mongoose.model('User', userSchema);

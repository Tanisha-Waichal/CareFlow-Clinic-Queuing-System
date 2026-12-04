import 'dotenv/config';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../src/models/User.js';
import Patient from '../src/models/Patient.js';

const dbPath = new URL('../data/clinic_queuing_db.db', import.meta.url).pathname;
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env');
const db = await open({ filename: decodeURIComponent(dbPath), driver: sqlite3.Database });
await mongoose.connect(process.env.MONGODB_URI);
try {
  const users = await db.all('SELECT * FROM user_list');
  const patients = await db.all('SELECT * FROM patient_list');
  let importedUsers = 0, importedPatients = 0;
  for (const u of users) {
    const username = String(u.username || `legacy-${u.user_id}`).toLowerCase();
    const exists = await User.findOne({ $or: [{ username }, { legacyId: u.user_id }] });
    if (exists) continue;
    // Legacy password hashes are kept as strings for record preservation but are not guaranteed to be bcrypt-compatible.
    await User.create({
      fullname: String(u.fullname || 'Imported User'), username,
      password: String(u.password || await bcrypt.hash('reset-required', 10)),
      role: Number(u.type) === 1 ? 'admin' : Number(u.type) === 2 ? 'staff' : 'staff',
      status: Number(u.status) === 1 ? 'active' : Number(u.status) === 0 ? 'pending' : 'blocked',
      legacyId: Number(u.user_id)
    });
    importedUsers++;
  }
  for (const p of patients) {
    if (await Patient.exists({ legacyId: p.patient_id })) continue;
    const created = p.date_created ? new Date(p.date_created) : new Date();
    const queueDate = Number.isNaN(created.getTime()) ? new Date().toISOString().slice(0,10) : created.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    await Patient.create({
      legacyId: Number(p.patient_id), queueNo: String(p.queue_no || '0000').padStart(4, '0'), queueDate,
      fullname: String(p.fullname || 'Imported Patient'), address: String(p.address || ''),
      contact: String(p.contact || 'N/A'), age: Math.max(0, Number(p.age) || 0), weight: Math.max(0, Number(p.weight) || 0),
      bpRate: String(p.bp_rate || ''), status: Number(p.status) === 1 ? 'completed' : 'waiting',
      notify: Number(p.notify) !== 0, createdAt: created
    });
    importedPatients++;
  }
  console.log(`Migration complete. Imported ${importedUsers} users and ${importedPatients} patients. Existing matching legacy IDs/usernames were skipped.`);
} finally {
  await db.close();
  await mongoose.disconnect();
}

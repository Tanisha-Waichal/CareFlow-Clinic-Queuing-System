# Clinic Queuing System — MERN conversion

A React + Bootstrap frontend and Express + MongoDB backend inspired by the supplied Kashipara PHP/SQLite Clinic Queuing System. The project preserves the core clinic workflow (patient registration, patient list, FIFO queue, calling the next patient, completion/skipping, dashboard metrics, and a public queue monitor) and adds a SQLite-to-MongoDB migration script.

## Requirements
- Node.js 18+ (20 LTS recommended)
- MongoDB Community running locally, or a MongoDB Atlas connection string

## 1. Configure backend
```bash
cd backend
copy .env.example .env
npm install
```
On macOS/Linux, use `cp .env.example .env` instead of `copy`.
Edit `.env` and set `MONGODB_URI`, `JWT_SECRET`, and the initial admin credentials.

## 2. Start the backend
```bash
npm run dev
```
API runs at `http://localhost:4000`. On first startup, a starter admin is created from `ADMIN_NAME`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` if that username does not already exist.

## 3. Start the frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the Vite URL printed in the terminal (usually `http://localhost:5173`).

## 4. Optional: migrate the original SQLite data
The source ZIP's SQLite file is **not automatically imported**. First copy it from the original ZIP into `backend/data/clinic_queuing_db.db` (create the `data` folder). Then, from `backend`:
```bash
npm run migrate:sqlite
```
The migration script imports `user_list` and `patient_list` into MongoDB. It keeps original IDs in `legacyId` fields and maps PHP statuses (0 = waiting, 1 = completed) to the new status names. Review imported users before using the app; legacy password hashes may not match the new login setup. Create a fresh admin using the environment variables if needed.

## Queue / DSA notes
- The queue uses FIFO ordering: oldest waiting patient is called first.
- `Enqueue`: registering a patient adds them to the waiting queue.
- `Dequeue`: calling the next patient transitions the first waiting patient to `serving`.
- `Peek`: the API exposes the current serving patient.
- `Display/Search`: patient table supports listing and token/name search.
- MongoDB stores patient records; the API applies queue-order rules. This is a practical queue-based application, not a claim that MongoDB itself is a native queue data structure.

## Main API
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/dashboard`
- `GET /api/patients?search=...&status=waiting`
- `POST /api/patients`
- `PATCH /api/patients/:id`
- `DELETE /api/patients/:id`
- `POST /api/queue/next`
- `POST /api/queue/:id/complete`
- `POST /api/queue/:id/skip`
- `GET /api/queue/current`
- `GET /api/queue/waiting`
- `GET /api/reports/summary`
- `POST /api/auth/register` (creates a pending staff account; admin approval workflow is not implemented in this starter)

## Important limitations
This is a runnable conversion scaffold based on the actual source archive, not a line-by-line recreation of every PHP screen. It replaces PHP session-based auth with JWT and simplifies user administration/reporting. Test with sample data before using it for real clinic operations. Do not put real patient medical information into a demo deployment.

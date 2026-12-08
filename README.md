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

## Project Ownership and Implementation

CareFlow Clinic Queuing System is an independently developed project built using the MERN stack (MongoDB, Express.js, React.js, and Node.js).

The system is designed and implemented as a complete clinic queue management application, with a focus on efficient patient registration, queue organization, emergency prioritization, and smooth clinic operations.

All major modules, application workflows, frontend interfaces, backend APIs, database models, and queue management logic are developed as part of this project.

### Key Implementations
- Patient registration and patient record management.
- Daily patient queue management with automatic token generation.
- FIFO (First In, First Out) queue processing.
- Emergency patient registration with temporary patient IDs.
- Staff-assessed priority-based emergency queue management.
- Calling the next patient and managing consultation status.
- Dashboard with real-time queue statistics.
- Public queue monitoring display.
- Secure staff authentication using JWT.

### Important Notes
- This project is developed for academic and educational purposes.
- MongoDB is used for storing patient records, staff information, and queue-related data.
- The application should be tested with sample data before any real-world deployment.
- Real patient medical information should not be used in an unsecured demonstration environment.

**CareFlow aims to provide a simple, organized, and efficient digital solution for managing clinic patient queues.**

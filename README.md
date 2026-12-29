# CivicFix

Smart Public Grievance Management System.

## Current scope

The project includes a React + TypeScript frontend, an Express API, PostgreSQL, citizen complaint submission/tracking, administrator sign-in, and a protected summary dashboard. Citizen accounts and complaint assignment/status-management screens are not implemented yet. Complaint submissions are guest reports; no contact details are collected.

## Prerequisites

- Node.js 20.19 or newer with npm
- PostgreSQL 13 or newer

## Setup

1. Copy `.env.example` to `.env` and replace the database URL with your local PostgreSQL connection. Generate a unique signing key by running the Node command shown beside `JWT_SECRET` in `.env.example`, then paste its output into `.env`. Keep `.env` private and untracked.
2. Create a PostgreSQL database named `civicfix`.
3. Apply the SQL migrations in order: `001_initial_schema.sql`, `002_complaint_reporting.sql`, then `003_complaint_reporting.sql`. Apply each migration as a separate committed step; PostgreSQL requires the new status enum value in migration 002 to be committed before migration 003 uses it.
4. From the repository root, install dependencies with `npm install`.
5. Start both development servers with `npm run dev`.
6. Create the first administrator using `npm run create-admin` in a private terminal. Enter a name and email, then enter the password when hidden. This command works only before the first administrator exists.
7. Restart or keep the API running, then open `/admin/login` in the Vite application.

## Useful scripts

- `npm run dev` — start frontend and API in development mode.
- `npm run typecheck` — check TypeScript in both workspaces.
- `npm run build` — build the frontend and compile the API.
- `npm test` — run complaint tracking and authentication security tests.
- `npm run create-admin` — interactively create the first administrator. Do not pass a password as a command-line argument.

## Database tables

- `users`: accounts, password hash, role, and optional department membership.
- `departments`: service groups that receive grievance work.
- `categories`: reusable issue categories.
- `complaints`: report details and current status.
- `assignments`: department/staff assignment records, including ended assignments for reassignment history.
- `complaint_updates`: chronological notes and status changes for the audit timeline.
- `attachments`: image metadata and storage references; image bytes are stored outside PostgreSQL.

Foreign keys preserve relationships, unique constraints protect identifiers, checks reject invalid values, and indexes support common complaint/status/assignment lookups. A status update and its history row must later be written in one database transaction.

## API

| Method | Path | Purpose | Current state |
|---|---|---|---|
| GET | `/api/health` | Basic API liveness check | Implemented; confirms the API process responds |
| GET | `/api/health/ready` | PostgreSQL readiness check | Implemented; runs `SELECT 1`, returns 503 if the database is not configured or cannot be reached |
| POST | `/api/complaints` | Submit a complaint with an optional image | Implemented; validates required fields, stores complaint and image metadata in PostgreSQL, and returns a unique complaint reference |
| GET | `/api/complaints/:reference` | Look up a complaint by its reference | Implemented; returns public tracking details and status timeline without citizen details or internal notes |
| POST | `/api/auth/login` | Sign in as an administrator | Implemented; accepts email/password and sets a short-lived HttpOnly session cookie |
| GET | `/api/auth/me` | Check the current admin session | Implemented; returns the active administrator profile only |
| POST | `/api/auth/logout` | End the current browser session | Implemented; clears the session cookie |
| GET | `/api/admin/summary` | Read dashboard totals and breakdowns | Implemented; requires an active administrator session |

Open `/report` in the frontend to submit a complaint, `/track` to look up its progress, or `/admin/login` for administrator sign-in. Images are limited to JPEG, PNG, or WebP up to 5 MB; uploaded image files are stored under the server's ignored `uploads/` directory, while their metadata is stored in PostgreSQL. Back up that directory along with the database if retaining uploaded images is important.

## Security notes

- Never put credentials, passwords, or JWT signing secrets in Git. `.env.example` contains no live secret.
- Administrator passwords are hashed with Node.js `scrypt`; signed sessions expire after 15 minutes, use HttpOnly/SameSite cookies, and require a production HTTPS Secure cookie.
- Protected admin routes check both the signed session and the user's current active role in PostgreSQL. Login attempts are rate-limited per server process.
- Complaint assignment, review actions, and legal status transitions are not yet exposed in the admin dashboard.

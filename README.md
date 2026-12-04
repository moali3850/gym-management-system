# Gym Management System

A full-stack gym management application: members, trainers, subscriptions, payments, attendance, classes and bookings, equipment, discounts, reports and notifications, with role-based access control and an Arabic (RTL) / English (LTR) interface.

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, JavaScript (JSX), Tailwind CSS 3, React Router, Axios, Lucide icons, React-Toastify, Recharts |
| Backend | Node.js (≥ 18), Express, mysql2, JWT, bcrypt, Multer, Joi, Helmet, express-rate-limit |
| Database | MySQL-compatible: **TiDB Cloud (free tier)** over TLS |

> **Status, read this first.** This project was written and checked in an environment with **no network access**: dependencies could not be installed and no database was reachable. What was verified there, and what was **not**, is listed in [Verification status](#verification-status). Please run `npm run test:integration` against your own TiDB database before relying on the system. It is the real proof for the business rules.

---

## Contents
1. [Features](#features)
2. [Project structure](#project-structure)
3. [Quick start](#quick-start)
4. [TiDB Cloud setup](#tidb-cloud-setup)
5. [Environment variables](#environment-variables)
6. [Database: migrations and seed](#database-migrations-and-seed)
7. [First Super Admin](#first-super-admin)
8. [Roles and permissions](#roles-and-permissions)
9. [Business rules](#business-rules)
10. [API overview](#api-overview)
11. [Testing](#testing)
12. [Security](#security)
13. [Production deployment](#production-deployment)
14. [Verification status](#verification-status)
15. [Known limitations](#known-limitations)

---

## Features

* **Authentication**: login, logout, JWT with expiry and sliding renewal, bcrypt hashing, change password, password-reset by email link, optional public registration (off by default), per-device-wide session revocation (password change / deactivation / role change invalidates old tokens).
* **RBAC**: 5 roles enforced on the API; row-level rules (members see only their own records, trainers only their assigned members).
* **Dashboard**: all figures come from SQL (members, active/expired, new members, revenue, monthly revenue, today's attendance, who is inside, upcoming expirations, recent payments and registrations, plan distribution, 12-month revenue chart, 14-day attendance chart). Trainers and members get their own overview.
* **Members**: CRUD, photo upload, search/filter/sort/pagination, deactivate (history kept), subscription/payment/attendance history, optional member login.
* **Trainers**: CRUD, photo, specialization, salary (admins only), assigned members, weekly availability, upcoming schedule.
* **Plans, discounts, subscriptions**: percentage/fixed discounts with validity window, plan restriction and usage limit, all validated server-side; assign, renew, freeze/unfreeze (end date extends by the days actually frozen, capped), cancel, history, automatic expiry, expiring-soon list.
* **Payments**: manual recording, methods, status, link to subscription, overpayment protection, full/partial refunds (admins), net-revenue summaries.
* **Attendance**: check-in/out by member code, membership validated, duplicate/concurrent check-ins blocked at database level, stale open visits auto-closed, statistics.
* **Classes**: classes, recurring sessions, capacity, booking/cancel, no overbooking even under concurrency, no duplicate bookings, seats left, attendance marking, session cancellation notifies members.
* **Equipment**: inventory, categories, images, condition, status, maintenance log, scheduled maintenance, "due soon" alerts.
* **Reports**: members, attendance, revenue, subscriptions, trainers, classes, maintenance; date filters; CSV export (formula-injection safe, Excel-friendly UTF-8); print/save-as-PDF via the browser.
* **Notifications**: expiry, payment, booking, class reminder, maintenance, announcements; read/unread; localized in Arabic/English.
* **Activity log**: who did what (Super Admin only).
* **UI**: dark premium theme (#080808 / #121212 / #1A1A1A, neon red #FF1744 accents), Cairo font, Arabic RTL and English LTR, responsive, loading skeletons, empty and error states, accessible dialogs.

## Project structure

```
gym-management-system/
├── README.md
├── docs/API.md                      # endpoint reference
├── package.json                     # convenience scripts for the whole repo
├── backend/
│   ├── server.js                    # starts HTTP server + background jobs
│   ├── app.js                       # Express app (exported for tests)
│   ├── config/                      # env.js, db.js (TiDB TLS pool), permissions.js (RBAC matrix)
│   ├── routes/index.js              # every route + its permission + validation
│   ├── controllers/index.js         # thin HTTP layer
│   ├── services/                    # business logic + SQL (one file per module)
│   ├── validators/                  # Joi schemas
│   ├── middleware/                  # auth, validate, upload, rate limit, error handler
│   ├── utils/                       # dates, money, pricing, csv, sql helpers
│   ├── migrations/001_initial_schema.sql
│   ├── scripts/                     # migrate.js, seed.js, create-super-admin.js
│   ├── tests/unit, tests/integration
│   └── uploads/                     # member / trainer / equipment images (git-ignored)
└── frontend/
    ├── index.html, vite.config.js, tailwind.config.js
    └── src/
        ├── main.jsx, App.jsx, index.css
        ├── components/{common,layout,forms,tables,charts,domain}
        ├── pages/{auth,dashboard,members,trainers,subscriptions,payments,attendance,classes,equipment,reports,settings,notifications}
        ├── contexts/ (Auth, I18n)   hooks/   services/api.js   utils/   locales/{en,ar}.js
```

There is no separate `models/` folder: SQL lives in the service files next to the rules that use it (routes → controllers → services → database).

## Quick start

Requirements: **Node.js 18+** (20 or 22 recommended), a TiDB Cloud (or MySQL 8) database.

```bash
# 1. install everything
npm run install:all                     # or: cd backend && npm install; cd ../frontend && npm install

# 2. configure the backend
cp backend/.env.example backend/.env    # then edit it: DB_* and JWT_SECRET (see below)

# 3. create the tables
npm run migrate

# 4. (optional) demo data. Requires SEED_PASSWORD in backend/.env
npm run seed

# 5. create your first Super Admin (skip if you seeded)
npm run create-super-admin

# 6. run (two terminals)
npm run dev:backend                     # http://localhost:5000
npm run dev:frontend                    # http://localhost:5173
```

Open http://localhost:5173. In development Vite proxies `/api` and `/uploads` to port 5000, so no CORS setup is needed.

Generate a JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

If you seeded, sign in with `superadmin@gym.test` (all seeded accounts use the `SEED_PASSWORD` you chose): `admin@gym.test`, `reception@gym.test`, `trainer1@gym.test`, `member@gym.test`.

## TiDB Cloud setup

1. Create a free **TiDB Cloud Starter** cluster at https://tidbcloud.com (choose the region nearest to your server).
2. Open the cluster → **Connect**. Choose connection type **Public**, connect with **General / Node.js**. Note the **host**, **port (4000)**, **user** (looks like `xxxxxxxx.root`) and click **Generate Password**. Save it somewhere safe; it is shown once.
3. Under **Networking / IP access list**, add the public IP of your computer or server (for quick tests you can allow all addresses, but restrict this for production).
4. Create the database. In TiDB Cloud **SQL Editor** (or any MySQL client over TLS):
   ```sql
   CREATE DATABASE gym_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
5. Put the values in `backend/.env`:
   ```ini
   DB_HOST=gateway01.<region>.prod.aws.tidbcloud.com
   DB_PORT=4000
   DB_USER=xxxxxxxx.root
   DB_PASSWORD=<generated password>
   DB_NAME=gym_management
   DB_SSL=true
   ```
   TLS is mandatory on TiDB Cloud and is enabled by `DB_SSL=true` (TLS ≥ 1.2, certificate verified against Node's trusted CAs; set `DB_SSL_CA` only if your cluster requires a custom CA file).
6. `npm run migrate`. Then check connectivity with `curl http://localhost:5000/api/health` after starting the backend.

**Foreign keys.** The schema relies on foreign keys. They are enforced by TiDB **v8.5 and newer** (and by MySQL). Check your version with `SELECT tidb_version();`. On older TiDB versions the constraints are accepted but *not enforced*; the API still validates references, and the nullable-flag unique indexes (`attendance.is_open`, `class_bookings.active_flag`) still guard duplicates, but upgrade or choose a newer cluster if you can.

**A separate database for tests.** Create `gym_management_test`, copy `backend/.env.test.example` to `backend/.env.test`, fill it in and run `npm run migrate` with that env (`NODE_ENV=test npm --prefix backend run migrate`). The integration tests **wipe every table** and refuse to run unless the database name contains `test`.

## Environment variables

`backend/.env` (full list with comments in `backend/.env.example`):

| Variable | Purpose |
|---|---|
| `PORT`, `NODE_ENV`, `CORS_ORIGINS`, `TRUST_PROXY`, `FRONTEND_URL`, `APP_TIMEZONE` | server behaviour. `APP_TIMEZONE` decides what "today" means for subscriptions and attendance |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, `DB_SSL_CA`, `DB_POOL_SIZE` | TiDB Cloud connection |
| `JWT_SECRET` (≥ 32 chars, required), `JWT_EXPIRES_IN`, `BCRYPT_ROUNDS`, `ALLOW_PUBLIC_REGISTRATION` | security |
| `MAX_FREEZE_DAYS`, `EXPIRY_NOTICE_DAYS` | business rules |
| `MAX_UPLOAD_MB` | image size limit |
| `SMTP_*`, `MAIL_FROM` | reset emails (see below) |
| `SEED_PASSWORD` | password for demo users created by `npm run seed` |

`frontend/.env` (optional): `VITE_API_URL` (public API URL in production, e.g. `https://api.example.com/api`) and `VITE_CURRENCY` (ISO code, default `EGP`).

**Password-reset emails** need SMTP settings. Without them the reset flow is fully implemented but no email is sent: in development the link is printed to the server console (clearly labelled, development only), and in production a clear error is logged and nothing is printed. Do not assume email works until `SMTP_*` is configured and tested.

## Database: migrations and seed

* Schema: `backend/migrations/001_initial_schema.sql` (20 tables; the migration runner adds a 21st, `schema_migrations`). Add new changes as `002_*.sql`, `003_*.sql`; they are applied in order and recorded in `schema_migrations`.
* `npm run migrate`: apply pending migrations. `npm --prefix backend run migrate -- --reset` drops **all** tables first (refused in production).
* `npm run seed`: demo data (3 staff, 3 trainers, 12 members with active/expiring/expired subscriptions, payments, 2 weeks of attendance, classes and sessions with bookings, equipment with maintenance history). Refuses to run on a database that already has users unless `--force`, and refuses on production.

Main tables: `users`, `password_resets`, `members`, `trainers`, `trainer_members`, `trainer_availability`, `subscription_plans`, `discounts`, `subscriptions`, `subscription_freezes`, `payments`, `attendance`, `classes`, `class_sessions`, `class_bookings`, `equipment_categories`, `equipment`, `equipment_maintenance`, `notifications`, `activity_logs`, `schema_migrations`.

Design notes: money is `DECIMAL(10,2)` (computed in integer cents in code); timestamps are UTC, business dates (`start_date`, `check_in_date`) are plain `DATE`s in the gym's time zone; financial rows use `ON DELETE RESTRICT` (history can't be orphaned), operational child rows cascade; indexes cover search, status, date and foreign-key columns.

## First Super Admin

```bash
npm run create-super-admin
# Email: owner@yourgym.com
# Full name: Your Name
# Password (hidden): ********
```

Non-interactive: `SUPERADMIN_EMAIL=… SUPERADMIN_NAME="…" SUPERADMIN_PASSWORD=… npm run create-super-admin`. Running it for an existing email promotes that user and resets the password (useful for recovery). The Super Admin then creates admins/receptionists under **Staff accounts**, and trainers/members from their own pages.

## Roles and permissions

The single source of truth is `backend/config/permissions.js`; every route declares the permission it needs. The UI hides what you cannot do, but **only the API decides**.

| Capability | Super Admin | Admin | Receptionist | Trainer | Member |
|---|:-:|:-:|:-:|:-:|:-:|
| Dashboard (gym-wide) | ✔ | ✔ | ✔ | own overview | own overview |
| Members: view | all | all | all | assigned only | self only |
| Members: create / edit | ✔ | ✔ | ✔ | | |
| Members: deactivate | ✔ | ✔ | | | |
| Members: permanent delete | ✔ (only if no financial history) | | | | |
| Trainers: view | ✔ | ✔ | ✔ | self | |
| Trainers: manage, salary | ✔ | ✔ | | | |
| Plans / discounts: manage | ✔ | ✔ | view | plans view | plans view |
| Subscriptions: assign, renew, freeze, cancel | ✔ | ✔ | ✔ | | own (view) |
| Payments: record | ✔ | ✔ | ✔ | | own (view) |
| Payments: refund | ✔ | ✔ | | | |
| Attendance: check-in/out | ✔ | ✔ | ✔ | view assigned | own (view) |
| Classes: manage | ✔ | ✔ | | | |
| Bookings | all | all | all | mark attendance on own classes | book/cancel own |
| Equipment | manage | manage | view | view | |
| Reports, announcements | ✔ | ✔ | | | |
| Staff accounts | all | receptionists | | | |
| Activity log | ✔ | | | | |

## Business rules

* A plan of *N* days starting on day *D* is valid through *D + N − 1* (inclusive). Existing subscriptions keep their price and dates when a plan changes.
* A member cannot have overlapping subscriptions; renewals start the day after the current one ends. Frozen subscriptions must be unfrozen before renewal.
* Freezing extends the end date by the days actually frozen, capped at `MAX_FREEZE_DAYS` in total per subscription; a freeze that hits the cap is ended automatically.
* **Check-in** requires an active member, an `active` subscription covering today, and no open visit. Concurrent check-ins for one member produce exactly one record (row lock + unique index). Forgotten check-outs from earlier days are closed automatically.
* **Class booking** locks the session row, so concurrent bookings queue and capacity is never exceeded; duplicates are rejected (and also by a unique index); booking needs an active membership; members can only book for themselves.
* **Payments**: a payment linked to a subscription cannot exceed its remaining balance; refunds cannot exceed the refundable amount; net revenue = payments received − refunds. Subscription + initial payment + discount usage + notification are one transaction (all or nothing).
* **Discounts** are re-validated on the server at creation time (active, date window, usage limit, plan restriction) and the usage counter is incremented atomically.
* Background job (hourly and at start-up): activates pending subscriptions, marks ended ones expired, sends expiry/class/maintenance notifications once each, unfreezes capped freezes, closes stale visits.

## API overview

Base URL `/api`; JSON; `Authorization: Bearer <token>`. Success: `{ "success": true, "data": …, "meta": { page, limit, total, totalPages } }`. Error: `{ "success": false, "error": { "code", "message", "details?" } }`. Lists accept `page`, `limit` (≤ 100), `search`, `sort`, `order` plus module-specific filters. Full reference: [`docs/API.md`](docs/API.md).

Key endpoints: `POST /auth/login`, `GET /auth/me`, `GET|POST /members`, `GET|PUT|DELETE /members/:id`, `GET /trainers`, `GET|POST /subscriptions`, `POST /subscriptions/:id/{renew,freeze,unfreeze,cancel}`, `GET|POST /payments`, `POST /payments/:id/refund`, `POST /attendance/check-in`, `POST /attendance/check-out`, `GET /sessions`, `POST /sessions/:id/bookings`, `GET /reports/:type?format=csv`.

## Testing

```bash
npm test                    # unit tests: dates, money, discounts, CSV, SQL helpers, RBAC matrix (no database needed)
npm run test:integration    # needs backend/.env.test (disposable database)
```

Integration tests (Node's built-in test runner + supertest) cover: authentication (wrong credentials, tampered/expired tokens, password change revokes tokens, deactivated users), authorization (each role against restricted endpoints, object-level access for trainers/members, SQL-injection attempts), members CRUD and validation, subscription pricing/overlap/discounts/freeze/renew, check-in rules (expired, frozen, duplicate, concurrent), payments (overpayment, partial/full refunds, net revenue, rollback on failure), class booking (capacity, duplicates, cancel/re-book, **concurrent** bookings, membership requirement) and referential integrity.

## Security

Implemented: bcrypt (cost 12), JWT (HS256, algorithm pinned, expiry, `token_version` revocation checked against the database on every request, so deactivated users lose access immediately), Joi validation with unknown-field stripping, parameterized SQL only (sort columns come from whitelists), Helmet, CORS allow-list, rate limiting (strict on login/forgot/reset/register/change-password), centralized error handler that never leaks stack traces in production, no request bodies/headers/tokens in logs, upload validation (MIME allow-list **and** magic-byte check, size limit, random server-generated names, path-traversal-safe deletes, `nosniff`), uniform login errors and constant-time-ish password check to avoid account enumeration, password-reset tokens stored only as SHA-256 hashes (30-minute expiry, single use), CSV formula-injection protection, ownership checks on every member-scoped record, activity log.

Remaining limitations are listed [below](#known-limitations).

## Production deployment

**Backend** (any Node host: VPS, Render, Railway, Fly…)
1. `NODE_ENV=production`, strong `JWT_SECRET`, `CORS_ORIGINS=https://your-frontend`, `FRONTEND_URL=https://your-frontend`, `TRUST_PROXY=1` behind a proxy/load balancer, SMTP settings, TiDB settings. Never commit `.env`.
2. `cd backend && npm ci --omit=dev && npm run migrate && node server.js` (use PM2 or systemd to keep it running: `pm2 start server.js --name gym-api`).
3. Put it behind HTTPS (Nginx/Caddy or the platform's TLS). Allow your server's IP in the TiDB IP access list.
4. **Uploads** are stored on local disk (`backend/uploads`). Many platforms have ephemeral disks: mount a persistent volume there, or move uploads to object storage before scaling beyond one instance.
5. Create the Super Admin with `npm run create-super-admin` on the server.

**Frontend**
1. `cd frontend && echo "VITE_API_URL=https://api.your-domain.com/api" > .env.production && npm ci && npm run build`.
2. Serve `frontend/dist` from any static host with an SPA fallback to `index.html` (Netlify, Vercel, Cloudflare Pages, or Nginx):
   ```nginx
   server {
     server_name gym.example.com;
     root /var/www/gym/dist;
     location / { try_files $uri /index.html; }
   }
   ```
3. Images are requested from the API origin (`/uploads/...`), already allowed by the API's CORP header.

**Single-domain alternative:** Nginx serves `dist/` and proxies `/api` and `/uploads` to `localhost:5000`; leave `VITE_API_URL` empty.

## Verification status

Checked in the build environment (no network, no database):

| Check | Result |
|---|---|
| Unit tests (`npm test`) | ✔ 20 / 20 pass |
| Syntax check of every backend file | ✔ |
| Backend wiring check: whole app loaded with stubbed packages; 104 routes register and every route handler resolves to a function | ✔ |
| All 51 frontend source files compile (esbuild/JSX) and the whole app bundles with all local imports and named exports resolved | ✔ |
| English/Arabic dictionaries: every key used in the code exists, both files have identical key sets (515) | ✔ |
| Server-side render smoke test of all 22 pages/shell components as 4 roles × 2 languages (106 renders) with fixture data: no exceptions, no `undefined`/`NaN`/`Invalid Date` in output | ✔ |

**Not verified (could not be run here):**
* `npm install` of third-party packages (versions are pinned by range only; there is no `package-lock.json`; run `npm install` and commit the lock files).
* Anything touching a real database: the SQL schema and every SQL statement were reviewed by hand but **never executed**; the integration tests were written but **never run**; migration/seed/create-super-admin scripts were not executed.
* The real Vite build, real browser rendering, charts, file uploads, and email sending.

Expect to fix small issues on first run (typical candidates: a SQL detail on your TiDB version, a library version nuance). The integration suite is designed to surface them quickly.

## Known limitations

* **No real payment gateway** (by design): payments are recorded manually.
* The JWT is kept in `localStorage` (XSS would expose it). A strict CSP on the frontend host and httpOnly-cookie sessions would be a stronger setup.
* Logout is client-side plus an audit entry; a stolen token stays valid until it expires, the user is deactivated, or the password changes.
* Uploaded images are served unauthenticated at unguessable URLs (needed for `<img>` tags); they are not virus-scanned or re-encoded.
* Rate limiting is in-memory per process: use a shared store (Redis) if you run several API instances. The background job also runs per instance (notifications are de-duplicated; run one instance or move the job to a scheduler for strict single execution).
* Notification times in messages are shown in the viewer's locale; class session times are entered in the browser's time zone and stored in UTC.
* PDF export is via the browser's print dialog ("Save as PDF"); CSV is generated by the server.
* Foreign-key enforcement depends on the TiDB version (see above).

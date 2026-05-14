# AASTU Innovation & Incubation Center (IIC) Platform

A full-stack web platform that manages the complete lifecycle of student innovation projects at **Addis Ababa Science & Technology University** — from initial application through prototyping, competition, incubation, grant management, and graduation.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
  - [1. Clone the Repository](#1-clone-the-repository)
  - [2. Backend Setup](#2-backend-setup)
  - [3. Database Setup](#3-database-setup)
  - [4. Frontend Setup](#4-frontend-setup)
  - [5. Run the Application](#5-run-the-application)
- [User Roles](#user-roles)
- [Test Accounts](#test-accounts)
- [Innovation Pipeline (7 Stages)](#innovation-pipeline-7-stages)
- [API Overview](#api-overview)
- [Database Migrations](#database-migrations)
- [Environment Variables](#environment-variables)
- [Contributing](#contributing)

---

## Features

- **Multi-role authentication** — 7 user roles with JWT + Google OAuth 2.0
- **Innovation application system** — Multi-step form with drafts, file uploads, and mentor review
- **7-stage startup pipeline** — Application → Prototyping → Competition → Proposal Review → Incubation → Business → Graduated
- **Evaluation & rubrics** — Coordinator-defined weighted rubrics, mentor scoring, evaluation periods
- **Incubation documents** — Detailed proposals, agreement letters, budget lists with multi-party digital signatures
- **Grant management** — Up to 500,000 ETB per startup with evidence verification
- **Competition management** — Create competitions, add participants, select winners
- **Advisor system** — Invite-based registration, profile management, startup connections
- **Event management** — Trainings, workshops, demo days with registration
- **Resource requests** — Lab access, materials, equipment requests with mentor approval
- **Notification system** — In-app notifications with read tracking
- **PDF generation** — Award letters, proposal templates via PDFKit
- **Role-based dashboards** — Each role has a tailored dashboard

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, TypeScript, Vite 7, Tailwind CSS, shadcn/ui |
| **Backend** | Node.js, Express 5 |
| **Database** | PostgreSQL |
| **Auth** | JWT (access + refresh tokens), Google OAuth 2.0, bcrypt |
| **Email** | Nodemailer (Gmail SMTP) |
| **File Upload** | Multer |
| **PDF** | PDFKit, jsPDF |
| **Animations** | GSAP, Framer Motion, Vanta.js |
| **Charts** | Recharts |

---

## Project Structure

```
AASTU_Innovation_Hub/
├── backend/
│   ├── src/
│   │   ├── config/          # Database & Passport config
│   │   ├── controllers/     # Route handlers (12 modules)
│   │   ├── middleware/       # Auth, role guard, file upload
│   │   ├── migrations/      # SQL schema files (001–021)
│   │   ├── models/          # (reserved for future ORM)
│   │   ├── routes/          # API route definitions (12 modules)
│   │   ├── scripts/         # Migration runner & seed scripts
│   │   ├── services/        # Email, token blacklist
│   │   ├── utils/           # Validators, tokens, logger
│   │   ├── app.js           # Express app setup
│   │   └── server.js        # HTTP server entry point
│   ├── uploads/             # Uploaded files (gitignored)
│   ├── .env.example         # Environment variable template
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/      # Reusable components + shadcn/ui
│   │   ├── context/         # Auth, Toast, Notification providers
│   │   ├── hooks/           # Custom React hooks
│   │   ├── lib/             # Axios client, utilities
│   │   ├── pages/           # 24 page components
│   │   ├── sections/        # Landing page sections
│   │   ├── services/        # API service modules (13 files)
│   │   ├── types/           # TypeScript interfaces
│   │   ├── App.tsx          # Router & route definitions
│   │   └── main.tsx         # Entry point
│   ├── .env.example         # Environment variable template
│   └── package.json
│
└── README.md
```

---

## Prerequisites

Make sure you have the following installed:

- **Node.js** v18 or higher — [Download](https://nodejs.org/)
- **PostgreSQL** v14 or higher — [Download](https://www.postgresql.org/download/)
- **npm** (comes with Node.js)
- **Git** — [Download](https://git-scm.com/)

---

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/seelneas/AASTU_Innovation_Hub.git
cd AASTU_Innovation_Hub
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Open `.env` and fill in your values:

- **`DATABASE_URL`** — Your PostgreSQL connection string (see [Database Setup](#3-database-setup))
- **`JWT_SECRET`** / **`JWT_REFRESH_SECRET`** — Generate random strings (e.g., `openssl rand -hex 32`)
- **`SMTP_USER`** / **`SMTP_PASS`** — Gmail address and [App Password](https://myaccount.google.com/apppasswords)
- **`GOOGLE_CLIENT_ID`** / **`GOOGLE_CLIENT_SECRET`** — From [Google Cloud Console](https://console.cloud.google.com/) (optional for local dev)

### 3. Database Setup

#### a) Create the PostgreSQL database

```bash
# Connect to PostgreSQL
psql -U postgres

# Inside psql:
CREATE DATABASE aastu_db;
CREATE USER your_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE aastu_db TO your_user;
\q
```

#### b) Update your `.env`

Set the `DATABASE_URL` to match your credentials:

```
DATABASE_URL=postgresql://your_user:your_password@localhost:5432/aastu_db
```

> **Note:** If your password has special characters (`@`, `&`, etc.), URL-encode them.  
> For example: `@` → `%40`, `&` → `%26`

#### c) Run migrations

This will create all the database tables:

```bash
npm run migrate
```

You should see output like:

```
✅ Connected to database

▶ Running: 001_initial_schema.sql
  ✅ Success

▶ Running: 002_password_history.sql
  ✅ Success

... (all 22 migration files)

📊 Summary: 22 applied, 0 skipped, 22 total
```

#### d) Seed test users

```bash
npm run seed
```

This creates test accounts for all 7 roles (see [Test Accounts](#test-accounts)).

#### One-command setup (migrations + seed)

```bash
npm run setup
```

#### Reset the database (drop everything and re-run)

```bash
npm run migrate:fresh
npm run seed
```

### 4. Frontend Setup

```bash
cd ../frontend
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

The defaults should work for local development.

### 5. Run the Application

You need **two terminals** running simultaneously:

**Terminal 1 — Backend:**

```bash
cd backend
npm run dev
```

The API server starts at `http://localhost:3000`.

**Terminal 2 — Frontend:**

```bash
cd frontend
npm run dev
```

The app opens at `http://localhost:5173`.

---

## User Roles

| Code | Role | Access Level |
|------|------|-------------|
| `STU` | Innovator | Submit applications, manage startup, request resources/grants |
| `MTR` | Mentor | Review applications, evaluate startups, review documents |
| `CRD` | Coordinator | Full admin — manage pipeline, users, events, rubrics, windows |
| `ADV` | Advisor | Review proposals, provide feedback, sign documents |
| `UIL` | UIL Manager | Approve budgets (≤100k), sign agreements |
| `VP` | VP Academic | Approve budgets (>100k), sign agreements |
| `PRES` | President | View-only dashboards for impact metrics |

---

## Test Accounts

After running `npm run seed`, the following accounts are available:

| Email | Password | Role |
|-------|----------|------|
| `innovator@aastu.edu.et` | `Password123` | Innovator |
| `innovator2@aastu.edu.et` | `Password123` | Innovator |
| `mentor@aastu.edu.et` | `Password123` | Mentor |
| `coordinator@aastu.edu.et` | `Password123` | Coordinator |
| `advisor@aastu.edu.et` | `Password123` | Advisor |
| `uil@aastu.edu.et` | `Password123` | UIL Manager |
| `vp@aastu.edu.et` | `Password123` | VP Academic |
| `president@aastu.edu.et` | `Password123` | President |

---

## Innovation Pipeline (7 Stages)

```
Stage 1: Application Selection
    └─ Student submits application → Mentor reviews → Approve/Reject/Revise

Stage 2: Prototyping (12 months)
    └─ Milestone tracking, rubric evaluations, resource requests, events

Stage 3: Competition
    └─ Demo days, competitions → Top winners advance

Stage 4: Proposal Review
    └─ Detailed proposal + agreement letter → Advisor & mentor review

Stage 5: Incubation
    └─ Advisor connections, grants (up to 500k ETB), evidence submission

Stage 6: Business
    └─ Quarterly profit reports, 10% university share

Stage 7: Graduated
    └─ Startup exits the incubator
```

---

## API Overview

Base URL: `http://localhost:3000/api/v1`

| Module | Prefix | Description |
|--------|--------|-------------|
| Auth | `/auth` | Register, login, logout, OTP, OAuth, password reset |
| Users | `/users` | Profile management, user CRUD (admin) |
| Applications | `/applications` | Submit, draft, review, resubmit |
| Coordinator | `/coordinator` | Pipeline, competitions, budget, advisors, windows |
| Evaluation | `/evaluation` | Rubrics, assessments, periods, milestones |
| Events | `/events` | CRUD events, registration, demo day results |
| Resources | `/resources` | Resource requests and review |
| Advisor | `/advisor` | Invites, profiles, connections |
| Incubation | `/incubation` | Documents, PDF upload, signatures, award letters |
| Grants | `/grants` | Grant requests, approval, evidence |
| Notifications | `/notifications` | Get, create, mark read |
| Documents | `/documents` | General file upload/download |

---

## Database Migrations

All migrations live in `backend/src/migrations/` and are run in filename order:

| File | Description |
|------|-------------|
| `001_initial_schema.sql` | Users, tokens, OTPs, refresh tokens, blacklist |
| `002_password_history.sql` | Password reuse prevention |
| `003_rename_student_id_to_college.sql` | Schema adjustment |
| `004_innovation_applications.sql` | Application form table |
| `005_notifications_documents_drafts.sql` | Notifications, documents, drafts |
| `006_seed_innovator_data.sql` | Sample innovator data |
| `007_coordinator_tables.sql` | Startups, competitions, budget requests, profit reports |
| `008_seed_coordinator_data.sql` | Sample coordinator data |
| `009_phase1_selection.sql` | Application windows, mentor assignments |
| `010_phase2_prototyping.sql` | Rubrics, assessments, events, resources, demo day |
| `011_seed_phase1_phase2.sql` | Sample phase 1-2 data |
| `012_add_exited_status.sql` | Add exited status to pipeline |
| `013_swap_stage4_stage5.sql` | Reorder pipeline stages |
| `014_evaluation_periods.sql` | Evaluation periods, milestones, progress reports |
| `015_resource_needs_revision.sql` | Resource request revisions |
| `016_phase3_incubation.sql` | Advisors, documents, grants, evidence |
| `017_agreement_signatures.sql` | VP + UIL signature fields |
| `017_seed_phase3.sql` | Sample phase 3 data |
| `018_proposal_pdf_upload.sql` | PDF upload fields |
| `019_proposal_revision_tracking.sql` | Revision count tracking |
| `020_granular_proposal_statuses.sql` | Expanded document workflow statuses |
| `021_award_letters.sql` | Award letter table |

### Available Commands

```bash
npm run migrate        # Run all pending migrations
npm run migrate:fresh  # Drop everything and re-run all migrations
npm run seed           # Create test user accounts
npm run setup          # Run migrate + seed in one command
```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Example |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment | `development` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/aastu_db` |
| `JWT_SECRET` | Access token signing key | Random 32+ char string |
| `JWT_REFRESH_SECRET` | Refresh token signing key | Random 32+ char string |
| `BCRYPT_ROUNDS` | Password hash rounds | `10` |
| `ACCESS_TOKEN_EXPIRY` | Access token TTL (seconds) | `900` (15 min) |
| `REFRESH_TOKEN_EXPIRY` | Refresh token TTL (seconds) | `604800` (7 days) |
| `SMTP_HOST` | Email SMTP host | `smtp.gmail.com` |
| `SMTP_PORT` | Email SMTP port | `587` |
| `SMTP_USER` | Email sender address | `your-email@gmail.com` |
| `SMTP_PASS` | Gmail app password | [Generate here](https://myaccount.google.com/apppasswords) |
| `FRONTEND_URL` | Frontend URL for CORS/links | `http://localhost:5173` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | From Google Cloud Console |
| `GOOGLE_CALLBACK_URL` | OAuth callback URL | `http://localhost:3000/api/v1/auth/google/callback` |

### Frontend (`frontend/.env`)

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_API_URL` | Backend API base URL | `http://localhost:3000/api/v1` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID | Same as backend |

---

## Contributing

1. Create a new branch from `main`:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. Make your changes and commit:
   ```bash
   git add .
   git commit -m "feat: description of your changes"
   ```

3. Push and create a Pull Request:
   ```bash
   git push -u origin feature/your-feature-name
   ```

4. Open a PR on GitHub and request review.

### Commit Message Convention

- `feat:` — New feature
- `fix:` — Bug fix
- `docs:` — Documentation
- `refactor:` — Code refactoring
- `style:` — Formatting changes
- `test:` — Adding tests

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
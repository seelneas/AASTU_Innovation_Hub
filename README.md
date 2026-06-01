# AASTU Innovation & Incubation Center Automation Platform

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
  - [5. AI Service Setup](#5-ai-service-setup)
  - [6. Run the Application](#6-run-the-application)
- [User Roles](#user-roles)
- [Test Accounts](#test-accounts)
- [Innovation Pipeline (7 Stages)](#innovation-pipeline-7-stages)
- [AI Microservice](#ai-microservice)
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
- **Opportunities board** — Coordinators and mentors scan live hackathons and grants; innovators view posted opportunities
- **Real-time messaging** — In-app chat between roles
- **Notification system** — In-app notifications with read tracking
- **Investor portal** — Browse incubating startups, express interest, track introductions
- **PDF generation** — Award letters, proposal templates via PDFKit
- **AI-powered features** — Mentor application audit (Gemini + web search), innovator guide chatbot, live opportunity scraping
- **Role-based dashboards** — Each role has a tailored dashboard

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, TypeScript, Vite 7, Tailwind CSS, shadcn/ui, Framer Motion |
| **Backend** | Node.js, Express 5 |
| **AI Microservice** | Python 3.13, FastAPI, Google Gemini API, BeautifulSoup4, httpx |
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
│   │   ├── controllers/     # Route handlers (21 modules)
│   │   ├── middleware/       # Auth, role guard, file upload
│   │   ├── migrations/      # SQL schema files (001–055)
│   │   ├── routes/          # API route definitions (21 modules)
│   │   ├── scripts/         # Migration runner & seed scripts
│   │   ├── services/        # Email, token blacklist
│   │   ├── utils/           # Validators, tokens, logger
│   │   ├── app.js           # Express app setup
│   │   └── server.js        # HTTP server entry point
│   ├── uploads/             # Uploaded files (gitignored)
│   ├── .env.example         # Environment variable template
│   ├── API.md               # Full API reference
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/      # Reusable components + shadcn/ui
│   │   ├── context/         # Auth, Toast, Notification providers
│   │   ├── hooks/           # Custom React hooks
│   │   ├── lib/             # Axios client, utilities
│   │   ├── pages/           # Page components (one per role/feature)
│   │   ├── sections/        # Landing page sections
│   │   ├── services/        # API service modules
│   │   ├── types/           # TypeScript interfaces
│   │   ├── App.tsx          # Router & route definitions
│   │   └── main.tsx         # Entry point
│   ├── .env.example         # Environment variable template
│   └── package.json
│
└── ai_service/
    ├── main.py              # FastAPI app entry point
    ├── requirements.txt     # Python dependencies
    ├── models/
    │   └── schemas.py       # Pydantic request/response models
    ├── routers/
    │   ├── audit.py         # POST /audit/run
    │   ├── guide.py         # POST /guide/chat
    │   └── opportunities.py # POST /opportunities/scrape
    ├── services/
    │   ├── scraper_service.py  # Direct website scrapers (Devpost, RSS feeds)
    │   ├── search_service.py   # DuckDuckGo search wrapper (used by audit)
    │   └── gemini_service.py   # Google Gemini API wrapper
    └── utils/
        └── text_utils.py    # Text cleaning helpers
```

---

## Prerequisites

Make sure you have the following installed:

- **Node.js** v18 or higher — [Download](https://nodejs.org/)
- **PostgreSQL** v14 or higher — [Download](https://www.postgresql.org/download/)
- **Python** 3.11 or higher — [Download](https://www.python.org/downloads/)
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
- **`AI_SERVICE_URL`** — URL of the AI microservice (default: `http://localhost:8000`)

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

```
DATABASE_URL=postgresql://your_user:your_password@localhost:5432/aastu_db
```

> **Note:** If your password has special characters (`@`, `&`, etc.), URL-encode them.
> For example: `@` → `%40`, `&` → `%26`

#### c) Run migrations

```bash
npm run migrate
```

#### d) Seed test users

```bash
npm run seed
```

#### One-command setup

```bash
npm run setup
```

#### Reset the database

```bash
npm run migrate:fresh
npm run seed
```

### 4. Frontend Setup

```bash
cd ../frontend
npm install
cp .env.example .env
```

The defaults work for local development.

### 5. AI Service Setup

The AI microservice is a separate Python FastAPI application. It handles mentor application audits, the innovator guide chatbot, and opportunity scraping.

```bash
cd ../ai_service
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Create an environment file:

```bash
# ai_service/.env
GEMINI_API_KEY=your-google-gemini-api-key
```

Get a Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey).

### 6. Run the Application

You need **three terminals** running simultaneously:

**Terminal 1 — Backend:**

```bash
cd backend
npm run dev
```

API server starts at `http://localhost:3000`.

**Terminal 2 — Frontend:**

```bash
cd frontend
npm run dev
```

App opens at `http://localhost:5173`.

**Terminal 3 — AI Service:**

```bash
cd ai_service
source .venv/bin/activate
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

AI service starts at `http://localhost:8000`.
Interactive API docs available at `http://localhost:8000/docs`.

---

## User Roles

| Code | Role | Access Level |
|------|------|-------------|
| `STU` | Innovator | Submit applications, manage startup, request resources/grants |
| `MTR` | Mentor | Review applications, evaluate startups, review documents |
| `CRD` | Coordinator | Full admin — manage pipeline, users, events, rubrics, windows |
| `ADV` | Advisor | Review proposals, provide feedback, sign documents |
| `UIL` | UIL Manager | Approve budgets (≤100k), sign agreements, manage investors |
| `VP` | VP Academic | Approve budgets (>100k), sign agreements |
| `PRES` | President | View-only dashboards for impact metrics |
| `INV` | Investor | Browse startups, express investment interest |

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

## AI Microservice

The AI microservice (`ai_service/`) is a FastAPI app that runs alongside the backend. The Node.js backend proxies AI-related requests to it.

| Feature | Endpoint | Description |
|---------|----------|-------------|
| Mentor Application Audit | `POST /audit/run` | Searches for similar existing projects (DuckDuckGo), then uses Gemini to generate a structured novelty/feasibility report |
| Innovator Guide Chat | `POST /guide/chat` | Chatbot that answers questions about the AASTU IIC program using Gemini |
| Opportunity Scraping | `POST /opportunities/scrape` | Scrapes Devpost (JSON API), Opportunity Desk (RSS), Opportunities For Africans (RSS), and UN.org (RSS) for open hackathons and grants with upcoming deadlines |

### Opportunity Scraper Details

The scraper is entirely dependency-free from third-party search APIs:
- **Devpost** — Uses Devpost's official JSON API (`/api/hackathons?open-to=public`) — returns only currently open hackathons
- **Opportunity Desk** — Parses RSS feed, extracts actual deadlines from article text
- **Opportunities For Africans** — Parses RSS feed, extracts deadlines from descriptions
- **UN.org** — Parses RSS feed for social-impact and development opportunities

All results are deadline-filtered (past-deadline items are dropped), relevance-scored (Ethiopia/Africa/university keywords boost score), and deduplicated by URL.

---

## API Overview

Full documentation is in [`backend/API.md`](backend/API.md).

Base URL: `http://localhost:3000/api/v1`

| Module | Prefix | Roles |
|--------|--------|-------|
| Auth | `/auth` | Public + authenticated |
| Users | `/users` | All roles |
| Applications | `/applications` | STU, MTR, CRD, ADV, UIL, VP, PRES |
| Coordinator | `/coordinator` | CRD |
| Evaluation | `/evaluation` | STU, MTR, CRD |
| Events | `/events` | All roles |
| Resources | `/resources` | STU, MTR |
| Advisor | `/advisor` | STU, ADV |
| Incubation | `/incubation` | STU, MTR, ADV, UIL, VP |
| Grants | `/grants` | STU, MTR, CRD, UIL, VP |
| Opportunities | `/opportunities` | All roles (scrape: CRD, MTR only) |
| Notifications | `/notifications` | All roles |
| Chat | `/chat` | All roles |
| Tasks | `/tasks` | STU, ADV |
| Investor | `/investor` | INV (public apply) |
| UIL | `/uil` | UIL, CRD, VP, PRES |
| VP | `/vp` | VP |
| President | `/president` | PRES |
| Admin | `/admin` | CRD |
| Projects | `/projects` | Public |
| AI | `/ai` | MTR, STU |

AI Service Base URL: `http://localhost:8000`

| Module | Prefix |
|--------|--------|
| Audit | `/audit` |
| Guide | `/guide` |
| Opportunities Scraper | `/opportunities` |

---

## Database Migrations

All migrations live in `backend/src/migrations/` and are run in filename order.

### Schema Migrations

| File | Description |
|------|-------------|
| `001_initial_schema.sql` | Users, tokens, OTPs, refresh tokens, token blacklist |
| `002_password_history.sql` | Password reuse prevention |
| `003_rename_student_id_to_college.sql` | Schema column rename |
| `004_innovation_applications.sql` | Application form table |
| `005_notifications_documents_drafts.sql` | Notifications, documents, drafts |
| `007_coordinator_tables.sql` | Startups, competitions, budget requests, profit reports |
| `009_phase1_selection.sql` | Application windows, mentor assignments |
| `010_phase2_prototyping.sql` | Rubrics, assessments, events, resources, demo day |
| `012_add_exited_status.sql` | Pipeline exited status |
| `013_swap_stage4_stage5.sql` | Pipeline stage reorder |
| `014_evaluation_periods.sql` | Evaluation periods, milestones, progress reports |
| `015_resource_needs_revision.sql` | Resource request revision flow |
| `016_phase3_incubation.sql` | Advisors, incubation docs, grants, evidence |
| `017_agreement_signatures.sql` | VP + UIL signature fields |
| `018_proposal_pdf_upload.sql` | Proposal PDF upload fields |
| `019_proposal_revision_tracking.sql` | Revision count tracking |
| `020_granular_proposal_statuses.sql` | Expanded document workflow statuses |
| `020_startups_unique_application_id.sql` | Startup unique constraint |
| `021_award_letters.sql` | Award letters table |
| `022_grant_status_workflow.sql` | Grant forwarding/approval workflow |
| `023_president_data.sql` | President analytics views |
| `024_uil_partners_introductions.sql` | UIL partner and introduction tables |
| `025_superadmin.sql` | Superadmin role |
| `026_competition_grant_limit.sql` | Competition grant limits |
| `027_mentor_resource_listings.sql` | Mentor resource listings |
| `028_window_form_config.sql` | Application window form configuration |
| `029_proposal_signing_flow.sql` | Multi-party proposal signing |
| `030_evaluation_criteria_snapshot.sql` | Evaluation criteria snapshot in periods |
| `031_grant_evidence_files.sql` | Multiple evidence files per grant |
| `032_evaluation_cycles.sql` | Evaluation cycle grouping |
| `033_workflow_restructure.sql` | Workflow cleanup |
| `035_applicant_type.sql` | Individual vs. team applicant type |
| `036_investor_system.sql` | Investor applications, companies, interests |
| `037_application_ai_audits.sql` | AI audit results storage |
| `038_events_audience_attendance.sql` | Event audience targeting and attendance tracking |
| `040_users_invited_by.sql` | User invite tracking |
| `041_drop_advisor_invites.sql` | Remove old invite system |
| `042_chat_messaging.sql` | Real-time messaging tables |
| `043_advisor_meetings.sql` | Advisor meeting scheduling |
| `044_startup_tasks.sql` | Startup task management |
| `045_competition_incubation_graduation.sql` | Competition to incubation pathway |
| `046_business_development.sql` | Business development review |
| `047_advisor_resources_video_link.sql` | Advisor resource links and video |
| `048_area_based_mentor_evaluation.sql` | Area-based multi-mentor evaluation |
| `049_startup_journey_mentor.sql` | Journey mentor assignment |
| `051_window_num_evaluators.sql` | Configurable evaluator count per window |
| `052_advisor_assignment_requests.sql` | Student-initiated advisor help requests |
| `053_advisor_connections_superseded.sql` | Connection supersede tracking |
| `054_urgent_events.sql` | Urgent event flag |
| `055_opportunities.sql` | Opportunities board table |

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
| `EMAIL_FROM` | From address in sent emails | `noreply@aastu-edu.et` |
| `FRONTEND_URL` | Frontend URL for CORS/links | `http://localhost:5173` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window in ms | `900000` |
| `RATE_LIMIT_MAX` | Max requests per window | `100` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | From Google Cloud Console |
| `GOOGLE_CALLBACK_URL` | OAuth callback URL | `http://localhost:3000/api/v1/auth/google/callback` |
| `AI_SERVICE_URL` | AI microservice base URL | `http://localhost:8000` |

### Frontend (`frontend/.env`)

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_API_URL` | Backend API base URL | `http://localhost:3000/api/v1` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID | Same as backend |

### AI Service (`ai_service/.env`)

| Variable | Description | Example |
|----------|-------------|---------|
| `GEMINI_API_KEY` | Google Gemini API key | From [Google AI Studio](https://aistudio.google.com/app/apikey) |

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

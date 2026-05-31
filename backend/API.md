# AASTU Innovation Hub — API Reference

**Base URL:** `http://localhost:3000/api/v1`

All endpoints that require authentication expect a `Bearer` token in the `Authorization` header:
```
Authorization: Bearer <access_token>
```

Access tokens expire after 15 minutes. Use `POST /auth/refresh-token` with the refresh token cookie to renew.

---

## Role Abbreviations

| Code | Role |
|------|------|
| `STU` | Innovator / Student |
| `MTR` | Mentor |
| `CRD` | Coordinator |
| `ADV` | Advisor |
| `UIL` | UIL / Business Development Manager |
| `VP` | Vice President Academic |
| `PRES` | President |
| `INV` | Investor |

---

## Table of Contents

1. [Auth](#1-auth)
2. [Users](#2-users)
3. [Applications](#3-applications)
4. [Coordinator](#4-coordinator)
5. [Evaluation](#5-evaluation)
6. [Events](#6-events)
7. [Resources](#7-resources)
8. [Advisor](#8-advisor)
9. [Incubation Documents](#9-incubation-documents)
10. [Grants](#10-grants)
11. [Opportunities](#11-opportunities)
12. [Notifications](#12-notifications)
13. [Chat](#13-chat)
14. [Tasks](#14-tasks)
15. [Investor](#15-investor)
16. [UIL](#16-uil)
17. [VP](#17-vp)
18. [President](#18-president)
19. [Admin](#19-admin)
20. [Projects (Public)](#20-projects-public)
21. [AI](#21-ai)
22. [AI Microservice](#22-ai-microservice)

---

## 1. Auth

**Prefix:** `/auth`

### POST `/auth/register`
Register a new user account. Sends an email verification link.

**Body:**
```json
{
  "full_name": "Abebe Girma",
  "email": "abebe@aastu.edu.et",
  "password": "Password123",
  "role": "STU"
}
```

**Response `201`:**
```json
{ "success": true, "message": "Registration successful. Check your email to verify your account." }
```

---

### GET `/auth/verify-email/:token`
Verify email address from the link sent after registration.

**Response `200`:** Redirects or returns verification success.

---

### POST `/auth/resend-verification`
Resend the email verification link.

**Body:** `{ "email": "abebe@aastu.edu.et" }`

---

### POST `/auth/verify-otp`
Verify a one-time password sent by email.

**Body:** `{ "email": "abebe@aastu.edu.et", "otp": "123456" }`

---

### POST `/auth/resend-otp`
Resend OTP to the given email.

**Body:** `{ "email": "abebe@aastu.edu.et" }`

---

### POST `/auth/login`
Login and receive access + refresh tokens.

**Body:**
```json
{ "email": "abebe@aastu.edu.et", "password": "Password123" }
```

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "user": { "id": "uuid", "full_name": "Abebe Girma", "email": "...", "role": "STU" },
    "accessToken": "eyJ..."
  }
}
```
Refresh token is set as an HTTP-only cookie.

---

### POST `/auth/refresh-token`
Exchange a refresh token cookie for a new access token.

**Response `200`:** `{ "accessToken": "eyJ..." }`

---

### POST `/auth/logout` `[auth]`
Invalidate the current session.

---

### POST `/auth/forgot-password`
Send a password reset email.

**Body:** `{ "email": "abebe@aastu.edu.et" }`

---

### POST `/auth/reset-password`
Reset password using the token from the email link.

**Body:** `{ "token": "reset-token", "password": "NewPassword123" }`

---

### POST `/auth/change-password` `[auth]`
Change password while logged in.

**Body:** `{ "current_password": "...", "new_password": "..." }`

---

### GET `/auth/google`
Redirect to Google OAuth consent screen.

---

### GET `/auth/google/callback`
OAuth callback — handled automatically; redirects to frontend with token.

---

## 2. Users

**Prefix:** `/users` · **Auth required**

### GET `/users/me`
Get the currently authenticated user's profile.

**Response:** `{ "success": true, "data": { "id": "...", "full_name": "...", "email": "...", "role": "...", ... } }`

---

### PUT `/users/me`
Update own profile (name, phone, department, etc.).

**Body:** `{ "full_name": "...", "phone": "...", "department": "..." }`

---

### GET `/users/competitions`
List open competitions the current user can register for.

---

### POST `/users/competitions/:id/register`
Register for a competition.

---

### DELETE `/users/competitions/:id/register`
Cancel competition registration.

---

### GET `/users` `[CRD]`
List all users in the system.

**Query params:** `?role=MTR`, `?page=1`, `?limit=20`

---

### POST `/users` `[CRD]`
Create a new user account directly (no email verification required).

**Body:** `{ "full_name": "...", "email": "...", "password": "...", "role": "MTR" }`

---

### PUT `/users/:id` `[CRD]`
Update any user's profile or role.

---

## 3. Applications

**Prefix:** `/applications` · **Auth required**

### POST `/applications/draft`
Save a new application draft.

**Body:** `multipart/form-data` — all application form fields + optional `gantt_chart`, `budget_table` files.

---

### GET `/applications/draft`
Get the current user's latest draft.

---

### GET `/applications/dashboard-stats`
Get application stats for the currently logged-in innovator's dashboard.

---

### GET `/applications/window-status`
Check whether the application window is currently open.

---

### POST `/applications`
Submit a completed application (or convert a draft to a submission).

**Body:** `multipart/form-data` — all application fields + optional `draft_id`.

---

### GET `/applications/my`
Get all applications belonging to the current innovator.

---

### GET `/applications/mentor-stats` `[MTR]`
Get the mentor's dashboard stats — pending queue, reviewed count, recent items.

---

### GET `/applications` `[MTR, CRD, ADV, UIL, VP, PRES]`
List all applications with optional filters.

**Query params:** `?status=submitted`, `?page=1`, `?limit=20`

---

### GET `/applications/:id`
Get full detail of a single application.

---

### GET `/applications/:id/download/:fileType`
Download an uploaded file. `fileType` is `gantt_chart` or `budget_table`.

---

### PUT `/applications/:id/draft`
Update an existing draft.

---

### DELETE `/applications/:id/draft`
Delete a draft.

---

### PATCH `/applications/:id/status` `[CRD, ADV, UIL, VP, PRES]`
Update the review status of an application.

**Body:**
```json
{ "status": "approved", "reviewer_notes": "Strong proposal." }
```

Valid statuses: `under_review`, `approved`, `rejected`, `revision_requested`

---

### POST `/applications/:id/resubmit`
Allow an innovator to resubmit an application after a revision request. Resets status to `submitted`.

---

## 4. Coordinator

**Prefix:** `/coordinator` · **Auth required · CRD only**

### GET `/coordinator/dashboard-stats`
Get coordinator dashboard statistics — counts by pipeline stage, pending reviews, recent activity.

---

### GET `/coordinator/pipeline`
List all startups in the pipeline with their current stage and status.

---

### POST `/coordinator/startups`
Manually create a startup record (typically done automatically on application approval).

**Body:** `{ "application_id": "uuid", "name": "...", "mentor_id": "uuid" }`

---

### PATCH `/coordinator/startups/:id/advance`
Advance a startup to the next pipeline stage.

---

### PATCH `/coordinator/startups/:id/graduate`
Mark a startup as graduated.

---

### PATCH `/coordinator/startups/:id/seeking-investment`
Toggle whether a startup is flagged as seeking investment (visible to investors).

**Body:** `{ "seeking_investment": true }`

---

### GET `/coordinator/competitions`
List all competitions.

---

### POST `/coordinator/competitions`
Create a new competition.

**Body:** `{ "name": "...", "description": "...", "date": "2026-06-15", "grant_limit": 50000 }`

---

### PATCH `/coordinator/competitions/:id`
Update a competition.

---

### DELETE `/coordinator/competitions/:id`
Delete a competition.

---

### PATCH `/coordinator/competitions/:id/grant-limit`
Set or update the grant limit for a competition.

**Body:** `{ "grant_limit": 100000 }`

---

### PATCH `/coordinator/competitions/:id/add-participant`
Add a startup as a participant in a competition.

**Body:** `{ "startup_id": "uuid" }`

---

### PATCH `/coordinator/competitions/:id/select-winners`
Select the competition winners and advance them to the next stage.

**Body:** `{ "winner_ids": ["uuid1", "uuid2"] }`

---

### GET `/coordinator/advisors`
List all registered advisors.

---

### POST `/coordinator/advisors/assign`
Assign an advisor to a startup.

**Body:** `{ "advisor_id": "uuid", "startup_id": "uuid" }`

---

### POST `/coordinator/advisors/unassign`
Remove an advisor assignment from a startup.

**Body:** `{ "startup_id": "uuid" }`

---

### GET `/coordinator/advisor-assignment-requests`
List pending student requests for coordinator help with advisor assignment.

---

### PATCH `/coordinator/advisor-assignment-requests/:id/dismiss`
Dismiss an advisor assignment request.

---

### GET `/coordinator/application-window`
Get the current (or most recent) application window configuration.

---

### POST `/coordinator/application-window`
Create a new application window.

**Body:**
```json
{
  "title": "2026 Spring Cohort",
  "start_date": "2026-06-01",
  "end_date": "2026-08-31",
  "num_evaluators": 2
}
```

---

### PATCH `/coordinator/application-window/extend`
Extend the end date of the active window.

**Body:** `{ "end_date": "2026-09-30" }`

---

### PATCH `/coordinator/application-window/close`
Close the active application window immediately.

---

### PATCH `/coordinator/application-window/form-config`
Update the custom form fields configuration for the window.

**Body:** `{ "form_config": { "sections": [...] } }`

---

### GET `/coordinator/mentor-assignments`
List all current mentor–application assignments.

---

### PATCH `/coordinator/mentor-assignments/:applicationId`
Reassign the mentor for an application.

**Body:** `{ "mentor_id": "uuid" }`

---

## 5. Evaluation

**Prefix:** `/evaluation` · **Auth required**

### GET `/evaluation/rubrics`
List all evaluation rubrics. Optionally filter by `?phase=prototyping`.

---

### POST `/evaluation/rubrics` `[CRD]`
Create a new rubric.

**Body:**
```json
{
  "name": "Prototype Evaluation Q2",
  "phase": "prototyping",
  "criteria": [
    { "name": "Technical Feasibility", "weight": 30, "max_score": 5 },
    { "name": "Innovation", "weight": 25, "max_score": 5 }
  ]
}
```

---

### GET `/evaluation/rubrics/:id`
Get a single rubric with all criteria.

---

### PATCH `/evaluation/rubrics/:id` `[CRD]`
Update a rubric's name, criteria, or active status.

---

### GET `/evaluation/my-startups` `[MTR]`
List all startups assigned to the current mentor.

---

### GET `/evaluation/mentor-action-summary` `[MTR]`
Get a count of pending actions across all assigned startups (pending evaluations, unsigned documents, etc.).

---

### POST `/evaluation/rubrics/:id/assess` `[MTR]`
Submit a rubric assessment for a startup.

**Body:**
```json
{
  "startup_id": "uuid",
  "evaluation_period_id": "uuid",
  "progress_report_id": "uuid",
  "scores": [
    { "criterion": "Technical Feasibility", "score": 4 }
  ],
  "overall_comment": "Strong prototype progress."
}
```

---

### GET `/evaluation/startups/:startupId/assessments`
Get all rubric assessments for a startup.

---

### GET `/evaluation/startups/:startupId/progress`
Get progress reports and milestone history for a startup.

---

### POST `/evaluation/cycles` `[CRD]`
Create an evaluation cycle (groups multiple periods).

---

### GET `/evaluation/cycles`
List all evaluation cycles.

---

### GET `/evaluation/cycles/:cycleId/eligibility`
Get eligibility status of startups within a cycle.

---

### POST `/evaluation/periods` `[CRD]`
Create a new evaluation period.

**Body:**
```json
{
  "cycle_id": "uuid",
  "label": "Month 3 Check-in",
  "start_date": "2026-07-01",
  "end_date": "2026-07-31",
  "rubric_id": "uuid"
}
```

---

### PATCH `/evaluation/periods/:periodId` `[CRD]`
Update a period's dates, label, or rubric.

---

### GET `/evaluation/periods`
List all evaluation periods. Filter by `?phase=prototyping`.

---

### GET `/evaluation/periods/:periodId/compliance` `[CRD]`
Get the compliance dashboard for a period — which startups submitted reports, which are overdue.

---

### GET `/evaluation/periods/:periodId/pending` `[MTR]`
Get all startups with submitted progress reports pending the mentor's evaluation for this period.

---

### POST `/evaluation/periods/:periodId/milestones` `[STU]`
Set or update the startup's milestone for this period.

**Body:** `{ "description": "Completed PCB prototype", "status": "on_track" }`

---

### POST `/evaluation/periods/:periodId/progress-report` `[STU]`
Submit a progress report for the current period.

**Body:**
```json
{
  "completed": "Built and tested the backend API.",
  "blockers": "Waiting for hardware components.",
  "next_steps": "Integrate hardware and run end-to-end tests."
}
```

---

### GET `/evaluation/periods/:periodId/my-status` `[STU]`
Get the current innovator's submission status for a period.

---

### GET `/evaluation/my-assessments` `[STU]`
Get all rubric assessment results received by the current innovator's startup.

---

### GET `/evaluation/my-progress-reports` `[STU]`
Get all progress reports submitted by the current innovator.

---

### GET `/evaluation/criteria`
Get the application evaluation criteria (used for the initial application review scoring).

---

### GET `/evaluation/my-assigned-applications` `[MTR]`
Get all applications assigned to the current mentor for initial review.

---

### POST `/evaluation/applications/:applicationId/evaluate` `[MTR]`
Submit a scored evaluation for an application.

**Body:**
```json
{
  "scores": [
    { "criterion": "Innovation", "score": 80 },
    { "criterion": "Feasibility", "score": 75 }
  ],
  "general_comment": "Promising idea with clear methodology."
}
```

---

### GET `/evaluation/applications/:applicationId/evaluations` `[MTR, CRD, ADV, UIL, VP, PRES]`
Get all mentor evaluations submitted for an application.

---

### GET `/evaluation/coordinator/application-scores` `[CRD, ADV, UIL, VP, PRES]`
Get an overview of all application evaluation scores.

---

### POST `/evaluation/applications/:applicationId/assign-journey-mentor` `[CRD]`
Assign a journey mentor to guide a startup through the full incubation lifecycle.

**Body:** `{ "mentor_id": "uuid" }`

---

## 6. Events

**Prefix:** `/events` · **Auth required**

### GET `/events`
List all events. Filters by audience based on the current user's role.

**Query params:** `?type=training`, `?upcoming=true`

---

### POST `/events` `[CRD, MTR]`
Create a new event.

**Body:**
```json
{
  "title": "Prototype Demo Day",
  "description": "...",
  "event_date": "2026-07-20T10:00:00Z",
  "location": "AASTU Auditorium",
  "type": "demo_day",
  "audience": ["STU", "MTR"],
  "is_urgent": false
}
```

---

### GET `/events/:id`
Get event details.

---

### GET `/events/:id/attendance-roster` `[CRD, MTR]`
Get the attendance list for an event.

---

### PATCH `/events/:id/attendance` `[CRD, MTR]`
Update attendance records for an event.

**Body:** `{ "attendees": [{ "user_id": "uuid", "attended": true }] }`

---

### POST `/events/:id/acknowledge`
Mark an urgent event as acknowledged by the current user.

---

### POST `/events/:id/register`
Register for an event.

---

### DELETE `/events/:id/register`
Cancel registration for an event.

---

## 7. Resources

**Prefix:** `/resources` · **Auth required**

### GET `/resources/requests`
List resource requests. Innovators see their own; mentors see incoming requests.

---

### POST `/resources/requests` `[STU]`
Submit a resource request.

**Body:**
```json
{
  "resource_type": "lab_access",
  "description": "Need access to electronics lab for circuit testing.",
  "quantity": 1,
  "urgency": "normal"
}
```

---

### GET `/resources/requests/incoming` `[MTR]`
Get all resource requests assigned to the current mentor for review.

---

### PATCH `/resources/requests/:id/resubmit` `[STU]`
Resubmit a resource request after revision.

---

### PATCH `/resources/requests/:id` `[MTR]`
Review a resource request (approve, reject, or request revision).

**Body:** `{ "status": "approved", "notes": "Approved for lab use on Tuesdays." }`

---

### GET `/resources/listings`
List all mentor resource listings (available resources).

---

### GET `/resources/listings/mine` `[MTR]`
Get the current mentor's own resource listings.

---

### POST `/resources/listings` `[MTR]`
Create a resource listing.

**Body:** `{ "title": "Electronics Lab Access", "description": "...", "resource_type": "lab", "availability": "weekdays" }`

---

### PUT `/resources/listings/:id` `[MTR]`
Update a resource listing.

---

### DELETE `/resources/listings/:id` `[MTR]`
Delete a resource listing.

---

## 8. Advisor

**Prefix:** `/advisor` · **Auth required**

### GET `/advisor/profile` `[ADV]`
Get the current advisor's profile.

---

### PUT `/advisor/profile` `[ADV]`
Update advisor profile (expertise, bio, LinkedIn, etc.).

**Body:** `{ "bio": "...", "expertise": ["AI", "Fintech"], "linkedin_url": "..." }`

---

### GET `/advisor/available`
List all advisors available for connection.

---

### POST `/advisor/connections/request` `[STU]`
Submit a connection request to an advisor.

**Body:** `{ "advisor_id": "uuid", "message": "We would love your expertise in AI." }`

---

### GET `/advisor/connections/incoming` `[ADV]`
Get incoming connection requests from startups.

---

### PATCH `/advisor/connections/:id` `[ADV]`
Accept or decline a connection request.

**Body:** `{ "status": "accepted" }`

---

### GET `/advisor/connections/mine` `[STU]`
Get the current innovator's active advisor connections.

---

### GET `/advisor/my-startups` `[ADV]`
List all startups the advisor is connected to.

---

### GET `/advisor/projects` `[ADV]`
Browse all incubation projects available for advising.

---

### POST `/advisor/connections/offer` `[ADV]`
Offer to advise a startup (advisor-initiated).

**Body:** `{ "startup_id": "uuid", "message": "I can help with your go-to-market strategy." }`

---

### POST `/advisor/meetings` `[ADV]`
Schedule a meeting with a connected startup.

**Body:** `{ "startup_id": "uuid", "title": "Q2 Strategy Review", "meeting_date": "2026-07-15T14:00:00Z", "location": "Zoom" }`

---

### GET `/advisor/meetings` `[ADV]`
Get all meetings scheduled by the current advisor.

---

### PATCH `/advisor/meetings/:id/cancel` `[ADV]`
Cancel a scheduled meeting.

---

### GET `/advisor/meetings/my-startup` `[STU]`
Get all meetings scheduled for the current innovator's startup.

---

### GET `/advisor/connections/offers` `[STU]`
Get advisor-initiated connection offers for the current startup.

---

### PATCH `/advisor/connections/:id/respond` `[STU]`
Accept or decline an advisor-initiated offer.

**Body:** `{ "status": "accepted" }`

---

### POST `/advisor/resources` `[ADV]`
Upload a resource file for connected startups.

**Body:** `multipart/form-data` — `file`, `title`, `startup_id`

---

### POST `/advisor/resources/link` `[ADV]`
Add a video or external link as a resource.

**Body:** `{ "startup_id": "uuid", "title": "Market Research Video", "url": "https://..." }`

---

### GET `/advisor/resources` `[ADV]`
Get all resources shared by the current advisor.

---

### GET `/advisor/resources/startup` `[STU]`
Get all resources shared with the current innovator's startup.

---

### DELETE `/advisor/resources/:id` `[ADV]`
Delete a shared resource.

---

### POST `/advisor/assignment-request` `[STU]`
Request coordinator help finding an advisor.

**Body:** `{ "message": "We need an advisor with hardware experience." }`

---

### GET `/advisor/assignment-request/mine` `[STU]`
Get the current innovator's assignment request status.

---

### GET `/advisor/bd-reviews` `[ADV]`
Get business development document review submissions assigned to the advisor.

---

### POST `/advisor/bd-reviews/:id/comment` `[ADV]`
Add a comment to a business development review.

**Body:** `{ "comment": "Consider revising your revenue projections." }`

---

### POST `/advisor/bd-reviews` `[STU]`
Submit a business document for advisor review.

**Body:** `{ "document_type": "business_plan", "description": "..." }`

---

### GET `/advisor/bd-reviews/mine` `[STU]`
Get all advisor reviews received by the current innovator.

---

### POST `/advisor/bd-reviews/:id/reply` `[STU]`
Reply to an advisor comment on a review.

**Body:** `{ "reply": "We have updated the revenue model accordingly." }`

---

## 9. Incubation Documents

**Prefix:** `/incubation` · **Auth required (except templates)**

### GET `/incubation/template/proposal`
Download the proposal document template (PDF).

### GET `/incubation/template/award-letter`
Download the award letter template (PDF).

---

### GET `/incubation/review-queue` `[MTR]`
Get all incubation documents in the mentor's review queue.

---

### GET `/incubation/reviewed-docs` `[MTR]`
Get all documents already reviewed by the current mentor.

---

### GET `/incubation/completed-agreements` `[MTR]`
Get all fully signed agreements for the mentor's startups.

---

### GET `/incubation/mentor-agreement-startups` `[MTR]`
Get startups eligible for mentor-generated agreement letters.

---

### GET `/incubation/documents/:startupId/agreement-letter/can-generate` `[MTR]`
Check whether the mentor can generate an agreement letter for a startup.

---

### POST `/incubation/documents/:startupId/agreement-letter/mentor-generate` `[MTR]`
Generate and save an agreement letter for a startup.

---

### GET `/incubation/agreement-letters/pending-signature` `[VP, UIL]`
Get all agreement letters awaiting VP or UIL signature.

---

### GET `/incubation/documents/:startupId`
Get all incubation documents for a startup.

---

### PUT `/incubation/documents/:startupId/:docType`
Save (create or update) a document. `docType` is `proposal`, `agreement`, or `budget_list`.

**Body:** `{ "content": { ... } }` — document data in JSON.

---

### POST `/incubation/documents/:startupId/:docType/submit` `[STU]`
Submit a document for review.

---

### PATCH `/incubation/documents/:startupId/:docType/sign` `[STU, ADV, VP, UIL]`
Add a digital signature to a document.

**Body:** `{ "signature_data": "base64..." }`

---

### PATCH `/incubation/documents/:id/review` `[MTR]`
Review a submitted document (approve, reject, or request revision).

**Body:** `{ "status": "approved", "comments": "Well structured." }`

---

### POST `/incubation/documents/:startupId/proposal/upload` `[STU]`
Upload a proposal PDF file.

**Body:** `multipart/form-data` — `proposal_pdf` file.

---

### GET `/incubation/documents/:startupId/proposal/pdf`
Download the proposal PDF.

---

### POST `/incubation/documents/:startupId/proposal/submit-to-advisor` `[STU]`
Submit the proposal to the assigned advisor for review.

---

### PATCH `/incubation/documents/:startupId/proposal/comments` `[ADV]`
Save advisor comments on a proposal.

**Body:** `{ "comments": "..." }`

---

### POST `/incubation/documents/:startupId/agreement/upload-pdf` `[STU]`
Upload a signed agreement PDF.

---

### GET `/incubation/documents/:startupId/agreement/pdf`
Download the agreement PDF.

---

### GET `/incubation/award-letters`
List all award letters. Scope depends on role.

---

### GET `/incubation/documents/:startupId/award-letter/prefill` `[MTR]`
Get pre-filled data for generating an award letter.

---

### POST `/incubation/documents/:startupId/award-letter` `[MTR]`
Issue an award letter for a startup.

**Body:**
```json
{
  "recipient_name": "Abebe Girma",
  "startup_name": "EduTech Solutions",
  "award_amount": 250000,
  "award_date": "2026-07-01"
}
```

---

### GET `/incubation/documents/:startupId/award-letter`
Get the award letter record for a startup.

---

### GET `/incubation/documents/:startupId/award-letter/pdf`
Download the award letter as a PDF.

---

## 10. Grants

**Prefix:** `/grants` · **Auth required**

### GET `/grants/all` `[CRD]`
List all grant requests across all startups.

---

### PATCH `/grants/:id/forward` `[CRD]`
Forward a grant request to UIL or VP for approval.

**Body:** `{ "forward_to": "UIL" }`

---

### GET `/grants/startup-profile/:startupId` `[UIL, VP]`
Get startup profile and grant history for the approver's context.

---

### GET `/grants/pending` `[UIL, VP]`
Get all grant requests pending the current approver's action.

---

### PATCH `/grants/:id/approve` `[UIL, VP]`
Approve or reject a grant request.

**Body:** `{ "status": "approved", "notes": "Approved as requested." }`

---

### GET `/grants/evidence-queue` `[MTR]`
Get grant evidence submissions pending mentor verification.

---

### GET `/grants/evidence-completed` `[MTR]`
Get grant evidence already verified by the current mentor.

---

### PATCH `/grants/evidence/:evidenceId/verify` `[MTR]`
Verify or reject a grant evidence submission.

**Body:** `{ "status": "verified", "notes": "Equipment purchased as specified." }`

---

### GET `/grants/:startupId`
Get all grant requests for a startup.

---

### POST `/grants/:startupId/request` `[STU]`
Submit a new grant request.

**Body:**
```json
{
  "amount": 50000,
  "purpose": "Purchase PCB components for prototype",
  "breakdown": "Components: 30,000 | Assembly: 20,000"
}
```

---

### GET `/grants/evidence/:evidenceId/file/:fileIndex`
Download an evidence file. `fileIndex` is 0-based index of the uploaded files.

---

### POST `/grants/:requestId/evidence` `[STU]`
Submit evidence for a disbursed grant.

**Body:** `multipart/form-data` — up to 5 evidence files + `description`.

---

### GET `/grants/:requestId/evidence`
Get all evidence submissions for a grant request.

---

## 11. Opportunities

**Prefix:** `/opportunities` · **Auth required**

### GET `/opportunities`
List all published opportunities. Visible to all authenticated users.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "title": "...",
      "description": "...",
      "type": "hackathon",
      "deadline": "June 30, 2026",
      "url": "https://...",
      "source": "devpost.com",
      "posted_by_name": "...",
      "created_at": "..."
    }
  ]
}
```

---

### GET `/opportunities/scrape` `[CRD, MTR]`
Scrape live opportunities from trusted websites (Devpost, Opportunity Desk, Opportunities For Africans, UN.org). Only returns opportunities with open/upcoming deadlines.

**Query params:** `?keywords=AI,Ethiopia` (optional relevance filter)

**Response:**
```json
{
  "success": true,
  "data": {
    "opportunities": [
      {
        "title": "...",
        "type": "hackathon",
        "description": "...",
        "deadline": "Jun 15, 2026",
        "url": "https://...",
        "source": "devpost.com",
        "relevance_score": 7.5
      }
    ],
    "total": 34
  }
}
```

---

### POST `/opportunities/publish` `[CRD, MTR]`
Publish a scraped opportunity to the board (visible to all innovators).

**Body:**
```json
{
  "title": "...",
  "description": "...",
  "type": "hackathon",
  "deadline": "Jun 15, 2026",
  "url": "https://...",
  "source": "devpost.com"
}
```

Valid types: `hackathon`, `grant`, `competition`, `conference`, `other`

---

### DELETE `/opportunities/:id` `[CRD, MTR]`
Remove a published opportunity.

---

## 12. Notifications

**Prefix:** `/notifications` · **Auth required**

### GET `/notifications`
Get the current user's notifications (recent + unread count).

**Query params:** `?limit=20`

---

### PATCH `/notifications/read-all`
Mark all notifications as read.

---

### PATCH `/notifications/:id/read`
Mark a single notification as read.

---

### POST `/notifications`
Create a notification (internal use / admin).

**Body:** `{ "user_id": "uuid", "type": "info", "title": "...", "message": "...", "link": "/dashboard" }`

---

## 13. Chat

**Prefix:** `/chat` · **Auth required**

### GET `/chat/eligible-users`
Get the list of users the current user can message (based on role relationships).

---

### GET `/chat/unread-count`
Get the total count of unread messages.

---

### GET `/chat/conversations`
List all conversations for the current user.

---

### GET `/chat/conversations/:id/messages`
Get messages in a conversation, paginated.

**Query params:** `?page=1&limit=50`

---

### POST `/chat/conversations`
Start a new conversation or find an existing one with a user.

**Body:** `{ "user_id": "uuid" }`

---

### PATCH `/chat/conversations/:id/read`
Mark all messages in a conversation as read.

---

## 14. Tasks

**Prefix:** `/tasks` · **Auth required · STU and ADV**

### GET `/tasks`
Get all tasks for the current user's startup.

---

### POST `/tasks`
Create a new task.

**Body:** `{ "title": "...", "description": "...", "due_date": "2026-07-01", "assigned_to": "uuid" }`

---

### PUT `/tasks/:id`
Update a task.

---

### PATCH `/tasks/:id/complete`
Toggle a task's completion status.

---

### DELETE `/tasks/:id`
Delete a task.

---

## 15. Investor

**Prefix:** `/investor`

### POST `/investor/apply` (Public)
Submit an investor application (no auth required).

**Body:**
```json
{
  "company_name": "Alpha Ventures",
  "contact_name": "Sara Ahmed",
  "contact_email": "sara@alphaventures.com",
  "phone": "+251911000000",
  "investment_focus": ["Technology", "Healthcare"],
  "message": "We focus on early-stage East African startups."
}
```

---

### GET `/investor/me/company` `[auth, INV]`
Get the current investor's company profile.

---

### PUT `/investor/me/company` `[auth, INV]`
Update the investor's company profile.

---

### GET `/investor/startups` `[auth, INV]`
Browse startups that are seeking investment.

**Query params:** `?stage=5`, `?area=Technology`

---

### POST `/investor/interests` `[auth, INV]`
Express interest in a startup.

**Body:**
```json
{
  "startup_id": "uuid",
  "interest_type": "equity",
  "message": "We are interested in a seed round.",
  "investment_range": "$50k–$100k"
}
```

Valid interest types: `equity`, `grant`, `partnership`, `mentorship`

---

### GET `/investor/interests` `[auth, INV]`
Get all interests expressed by the current investor.

---

### GET `/investor/interests/:id` `[auth, INV]`
Get detail of a specific interest, including coordinator notes.

---

## 16. UIL

**Prefix:** `/uil` · **Auth required**

### GET `/uil/dashboard-stats` `[UIL]`
Get UIL dashboard statistics — pending approvals, partner count, introductions.

---

### GET `/uil/partners` `[UIL, CRD, VP, PRES]`
List all industry/investment partners.

---

### POST `/uil/partners` `[UIL]`
Add a new partner.

**Body:** `{ "name": "...", "type": "investor", "contact_email": "...", "notes": "..." }`

---

### PATCH `/uil/partners/:id/status` `[UIL]`
Update a partner's status (active, inactive, etc.).

---

### DELETE `/uil/partners/:id` `[UIL]`
Remove a partner.

---

### GET `/uil/introductions` `[UIL, CRD, VP]`
List all startup–investor introductions facilitated by UIL.

---

### POST `/uil/introductions` `[UIL]`
Record a new introduction.

**Body:** `{ "startup_id": "uuid", "partner_id": "uuid", "notes": "..." }`

---

### PATCH `/uil/introductions/:id/status` `[UIL]`
Update the status of an introduction (e.g., `meeting_scheduled`, `partnership_formed`).

---

### DELETE `/uil/introductions/:id` `[UIL]`
Delete an introduction record.

---

### GET `/uil/incubating-startups` `[UIL, CRD]`
List all startups currently in the incubation stage.

---

### GET `/uil/investor-applications` `[UIL]`
List all investor portal applications.

---

### GET `/uil/investor-applications/:id` `[UIL]`
Get detail of a single investor application.

---

### PATCH `/uil/investor-applications/:id/review` `[UIL]`
Approve or reject an investor application (grants or revokes INV access).

**Body:** `{ "status": "approved", "notes": "Verified." }`

---

### GET `/uil/investor-interests` `[UIL]`
List all investment interest expressions across all startups.

---

### PATCH `/uil/investor-interests/:id` `[UIL]`
Update the status of an investor interest.

**Body:** `{ "status": "introduced", "notes": "Introduced at demo day." }`

Valid statuses: `pending`, `introduced`, `meeting_scheduled`, `partnership_formed`, `declined`

---

## 17. VP

**Prefix:** `/vp` · **Auth required · VP only**

### GET `/vp/dashboard-stats`
Get VP dashboard statistics — pending approvals, incubation counts, budget totals.

---

### GET `/vp/incubation-cohorts`
Get a summary of incubation cohorts grouped by intake year/stage.

---

## 18. President

**Prefix:** `/president` · **Auth required · PRES only**

### GET `/president/overview-stats`
Get high-level platform impact statistics — total applications, startups, grants disbursed, graduates.

---

### GET `/president/quarterly-performance`
Get quarterly performance metrics for reporting purposes.

---

### GET `/president/success-stories`
Get a curated list of graduated startup success stories.

---

### GET `/president/graduation-cohorts`
Get graduation statistics grouped by cohort year.

---

### GET `/president/testimonials`
Get testimonials from graduated startups.

---

## 19. Admin

**Prefix:** `/admin` · **Auth required · CRD only**

### GET `/admin/users`
List all users in the system.

**Query params:** `?role=MTR`, `?page=1`, `?limit=20`

---

### POST `/admin/users`
Create a user account bypassing email verification.

**Body:** `{ "full_name": "...", "email": "...", "password": "...", "role": "MTR" }`

---

### PUT `/admin/users/:id`
Update any user's details.

---

### PATCH `/admin/users/:id/role`
Change a user's role.

**Body:** `{ "role": "CRD" }`

---

### GET `/admin/audit-logs`
Get platform audit logs.

---

## 20. Projects (Public)

**Prefix:** `/projects` · **No auth required**

### GET `/projects`
List all incubating and graduated startups (public-facing project showcase).

**Query params:** `?stage=7` (graduated only)

---

### GET `/projects/:id`
Get public details of a single project.

---

## 21. AI

**Prefix:** `/ai` · **Auth required** · Proxied to the AI microservice at `http://localhost:8000`.

### GET `/ai/audit/:applicationId` `[MTR]`
Get a previously saved AI audit result for an application.

---

### POST `/ai/audit` `[MTR]`
Run an AI audit for an application. Searches the web for similar projects, then uses Gemini to generate a novelty and feasibility report.

**Body:** `{ "application_id": "uuid" }`

**Response:** `{ "success": true, "data": { "similar_projects": [...], "novelty_score": 7, "analysis": "..." } }`

---

### POST `/ai/guide/chat` `[STU]`
Send a message to the innovator guide chatbot.

**Body:** `{ "message": "What are the requirements for Stage 3?" }`

**Response:** `{ "success": true, "data": { "reply": "..." } }`

---

## 22. AI Microservice

**Base URL:** `http://localhost:8000`

The AI microservice is a standalone FastAPI application. The Node.js backend proxies to it for AI features, but it can also be called directly.

Interactive API docs: `http://localhost:8000/docs`

---

### POST `/audit/run`
Run a full mentor audit for an application proposal.

**Body:**
```json
{
  "application_id": "uuid",
  "project_title": "Smart Irrigation System",
  "short_summary": "An IoT-based irrigation controller...",
  "application_area": "Agriculture",
  "methodology": "...",
  "expected_output": "..."
}
```

**Response:**
```json
{
  "application_id": "uuid",
  "similar_projects": [
    { "title": "...", "url": "...", "snippet": "..." }
  ],
  "novelty_score": 7,
  "feasibility_score": 8,
  "analysis": "...",
  "recommendation": "Approve with minor revisions."
}
```

---

### POST `/guide/chat`
Innovator guide chatbot.

**Body:** `{ "message": "How long is the prototyping stage?", "history": [] }`

**Response:** `{ "reply": "The prototyping stage lasts 12 months..." }`

---

### POST `/opportunities/scrape`
Scrape live opportunities from trusted websites and return only those with open or upcoming deadlines.

**Sources scraped:**
- **Devpost** — JSON API, only `open_state=open` hackathons
- **Opportunity Desk** — RSS feed (`opportunitydesk.org/feed/`)
- **Opportunities For Africans** — RSS feed (`opportunitiesforafricans.com/feed/`)
- **UN.org** — RSS feed

**Deadline filtering:** Any item whose extracted deadline is already in the past is dropped. RSS items use a 60-day freshness window on their publication date as a proxy.

**Body:**
```json
{ "keywords": ["Ethiopia", "AI"] }
```

If keywords are provided, results are filtered to those containing at least one keyword. If none match, all results are returned as a fallback.

**Response:**
```json
{
  "opportunities": [
    {
      "title": "AlgoFest Hackathon 2026",
      "type": "hackathon",
      "description": "Themes: ML/AI, Social Good. Organized by CSE Society. Prize pool: $5,000.",
      "deadline": "May 30 - Jun 01, 2026",
      "url": "https://algofest-hackathon2026.devpost.com/",
      "source": "devpost.com",
      "relevance_score": 5.8
    }
  ],
  "total": 34
}
```

**Relevance scoring:** Items mentioning Ethiopia/AASTU/East Africa score higher. Maximum score is 10.0.

---

## Error Responses

All errors follow this shape:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "title is required."
  }
}
```

| HTTP Status | Code | Meaning |
|-------------|------|---------|
| `400` | `VALIDATION_ERROR` | Missing or invalid request fields |
| `401` | `UNAUTHORIZED` | Missing or invalid token |
| `403` | `FORBIDDEN` | Role does not have permission |
| `404` | `NOT_FOUND` | Resource does not exist |
| `409` | `CONFLICT` | Duplicate resource (e.g., already registered) |
| `429` | `RATE_LIMITED` | Too many requests |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected server error |
| `503` | `AI_UNAVAILABLE` | AI microservice is not reachable |

---

## Pagination

Paginated endpoints accept `?page=1&limit=20` and return:

```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "total": 150,
    "page": 1,
    "limit": 20,
    "totalPages": 8
  }
}
```

# SkillSwap – Skill Exchange Platform: Project Overview

## 1. Project Title
**SkillSwap** – Decentralized Community Time-Bank & Peer-to-Peer Skill Exchange Platform.

---

## 2. Project Introduction
SkillSwap is a full-stack web application designed to facilitate peer-to-peer learning and skill sharing within a collaborative community. Instead of using fiat currency, SkillSwap utilizes an egalitarian time-banking economy where time is the primary medium of exchange: **one hour of teaching equals one hour of credit**, regardless of the skill being taught. Every member's time and effort are valued equally.

---

## 3. Problem Statement
Traditional avenues for learning new skills (e.g., private tutoring, academies, bootcamps, and subscription platforms) present several friction points:
- **Financial Barriers**: High hourly rates for specialized coaching or tutoring make continuous skill acquisition unaffordable for many students and hobbyists.
- **Monetization Imbalance**: People possess valuable skills (such as conversational languages, acoustic guitar, cooking, or introductory programming) but lack structured platforms to trade their expertise without setting up a commercial business.
- **Lack of Trust & Accountability**: Informal learning exchanges often struggle with scheduling flakiness, undefined expectations, and asymmetric effort where one participant benefits while the other receives nothing in return.

---

## 4. Project Objectives
- **Establish a True Time Economy**: Create a closed-loop, reciprocal exchange system where time is the sole currency.
- **Lower Barriers to Entry**: Gift every newly registered community member **2 free initial hours** to kickstart learning without demanding upfront teaching.
- **Ensure Financial Integrity via Double-Entry Ledgering**: Never store mutable balances directly on user profiles; instead, dynamically compute balances through an immutable, auditable transaction ledger.
- **Enforce Deterministic Session Lifecycle**: Maintain a strict finite state machine for session requests (`pending` → `accepted` → `completed` or `declined` / `cancelled`) with server-side access controls preventing race conditions and double completion.
- **Deliver Responsive & Accessible User Experience**: Provide an intuitive web interface functioning smoothly from mobile viewports (360px) to full desktop displays.

---

## 5. Proposed Solution
SkillSwap delivers a clean, modern web-based single-page application (SPA) backed by a robust RESTful API and document database:
- **Equal Hour Valuation**: Teaching 1 hour earns 1 hour credit; learning 1 hour spends 1 hour credit.
- **Skill Directory**: Users can browse and publish categorized skill offers (Music, Languages, Tech, Cooking, Crafts, Fitness, Academic, Other) with case-insensitive search and category filters.
- **Session Request Pipeline**: Learners can request 1, 2, or 3-hour sessions with personalized introductory notes, subject to sufficient balance checks.
- **Two-Party Authorization**: Instructors accept or decline requests; learners confirm session completion to trigger time transfers.
- **Zero Mutable Balance Storage**: Balances are calculated dynamically through MongoDB aggregation over ledger entries, rendering ledger forgery or out-of-sync balance drift mathematically impossible.

---

## 6. How SkillSwap Works: The Time-Credit Mechanism

### The Core Economic Rules
1. **Initial Credit Grant**:
   - Upon registration, every user is granted **2 initial hours**.
   - This is recorded as a `type: 'signup'` entry in the ledger with `to: newUser._id` and `hours: 2`. Fields `from` and `request` are completely omitted.
2. **Earning Hours**:
   - When a user hosts and teaches an accepted session, and the learner confirms completion, the teacher receives the agreed session hours (`hours: 1..3`).
   - This creates a `type: 'session'` entry with `from: learner._id`, `to: teacher._id`, `hours: N`, and `request: sessionRequest._id`.
3. **Consuming Hours**:
   - When a user learns from an instructor, their account is debited by the session duration upon completion.
4. **Session Durations**:
   - Sessions are restricted to integer durations of **1, 2, or 3 hours** to prevent fractional micro-transactions or excessive time commitments per session.
5. **Dynamic Ledger Balance Calculation**:
   - User balances are **NEVER stored** in the `Users` document.
   - The user's active balance is computed dynamically on demand using an aggregation pipeline over the `LedgerEntries` collection:
     $$\text{Balance} = \sum (\text{hours where to } == \text{userId}) - \sum (\text{hours where from } == \text{userId})$$
   - Total hours earned counts only completed teaching sessions (`type == 'session'` and `to == userId`), explicitly excluding initial signup grants.
   - Total hours spent counts all sessions where the user was the learner (`from == userId`).

---

## 7. User Roles and Permissions

SkillSwap uses a symmetric peer-to-peer role model where any registered user can act as both an **Instructor (Provider)** and a **Student (Requester)** across different offers and sessions:

| Capability / Action | Visitor (Unauthenticated) | Student (Requester) | Instructor (Provider) | Third-Party User |
|---|:---:|:---:|:---:|:---:|
| View Landing Page & Register / Login | ✅ | ✅ | ✅ | ✅ |
| Browse & Search Public Offers | ❌ (Redirects to Login) | ✅ | ✅ | ✅ |
| Create Skill Offer | ❌ | ✅ (Becomes Provider) | ✅ (Becomes Provider) | ✅ |
| Edit / Delete Skill Offer | ❌ | ❌ | ✅ (Owner only) | ❌ (403 Forbidden) |
| Request Session on an Offer | ❌ | ✅ (If balance $\ge$ hours) | ❌ (Cannot request own offer - 403) | ✅ |
| Accept / Decline Session Request | ❌ | ❌ (403 Forbidden) | ✅ (Assigned Provider only) | ❌ (403 Forbidden) |
| Cancel Session Request (Pending) | ❌ | ✅ (Requester only) | ❌ (Provider cannot cancel pending; must decline) | ❌ (403 Forbidden) |
| Cancel Session Request (Accepted) | ❌ | ✅ | ✅ | ❌ (403 Forbidden) |
| Confirm Session Complete | ❌ | ✅ (Requester only) | ❌ (Provider cannot confirm completion - 403) | ❌ (403 Forbidden) |
| View Personal Ledger & Dashboard | ❌ | ✅ (Own data only) | ✅ (Own data only) | ❌ (401/403) |

---

## 8. Functional Requirements

- **FR-1: User Registration**: Users register with full name, unique email, password (min 8 characters), and optional bio. Password is hashed with bcrypt (10 rounds). Registration automatically triggers a 2-hour signup ledger entry.
- **FR-2: User Authentication**: Login validates credentials and issues a stateless JSON Web Token (JWT) with `{ sub: userId }`.
- **FR-3: Authenticated Context & Me Endpoint**: `GET /api/auth/me` returns the current user profile (excluding `passwordHash`) along with real-time computed time-bank balance.
- **FR-4: Create & Manage Skill Offers**: Authenticated users create offers with title (max 100 chars), description (max 1000 chars), and category from an enumerated list. Owners can update details or delete offers.
- **FR-5: Protected Offer Deletion**: Deleting an offer is refused with `409 Conflict` if any session request on that offer is currently `pending` or `accepted`.
- **FR-6: Filtered Offer Browsing**: `GET /api/offers` excludes the authenticated user's own offers, filters by `?category=`, and performs case-insensitive regex searches on titles with `?q=` (properly escaping regex metacharacters).
- **FR-7: Single Offer Details**: Retrieve offer details populated with owner's public profile (name, email, bio).
- **FR-8: Session Duration Limits**: Requests specify integer durations between 1 and 3 hours.
- **FR-9: Pre-request Balance Check**: Requesting a session is rejected with `409 Conflict` if the learner's computed balance is less than requested hours.
- **FR-10: Single Active Request Guard**: A learner cannot submit a request on an offer if they already have an active (`pending` or `accepted`) request on that same offer (`409 Conflict`).
- **FR-11: Session State Transitions**: Strict enforcement of state moves:
  - `pending` $\rightarrow$ `accepted` (Provider only)
  - `pending` $\rightarrow$ `declined` (Provider only)
  - `pending` $\rightarrow$ `cancelled` (Requester only)
  - `accepted` $\rightarrow$ `cancelled` (Requester or Provider)
  - `accepted` $\rightarrow$ `completed` (Requester only)
- **FR-12: Atomic State Updates**: Session status updates use atomic conditional updates (`findOneAndUpdate({ _id, status: currentStatus })`) to eliminate race conditions.
- **FR-13: Idempotent Session Completion**: Completion inserts a unique session ledger entry linking `request: requestId`. Duplicate completion attempts are blocked by a unique partial index on `request`, returning `409 Conflict`.
- **FR-14: Post-session Completion Balance Verification**: Upon confirming completion, the system re-verifies that the requester's balance is still $\ge$ session hours before inserting the debit/credit entry.
- **FR-15: Two-way Request Role Filtering**: `GET /api/requests?role=incoming|outgoing` lists populated requests for teaching and learning respectively.
- **FR-16: Ledger Audit Trail**: `GET /api/me/ledger` delivers chronological transaction records labelled for the user as `signup`, `earned`, or `spent`.
- **FR-17: Comprehensive Dashboard**: `GET /api/me/dashboard` provides metrics including current balance, total hours earned, total hours spent, incoming pending requests count, and upcoming accepted sessions.

---

## 9. Non-Functional Requirements

- **Security & Integrity**: Passwords never stored in plaintext. JWT tokens carry minimal claims without sensitive data. Sensitive properties (`passwordHash`) excluded from Mongoose queries by default and removed in serialization.
- **Deterministic Concurrency Control**: Zero multi-document transactions required; idempotency and double-spend prevention achieved using atomic queries and unique partial MongoDB indexes.
- **Input Validation**: All incoming requests strictly parsed and sanitized using Zod schemas on the backend, complemented by client-side form validations.
- **Standardized Error Architecture**: Standardized JSON error response shape `{ error: { message: string, details?: Array } }` across all status codes (400, 401, 403, 404, 409, 500).
- **Client Responsiveness**: Mobile-first CSS styling ensuring fluid presentation from 360px viewport widths to high-resolution desktop screens without horizontal scroll.
- **Fault Tolerance & Feedback**: Informative client states for loading spinners, empty lists, validation banners, and a distinct offline notice (`Can't reach the server`) when the backend is offline.

---

## 10. Core Features

### 1. Authentication & Time-Bank Initiation
- Secure sign up with instant 2-hour onboarding credit.
- Session persistence via JWT token stored in browser localStorage.
- Real-time navbar time-bank balance pill (`X hrs`).

### 2. Skill Discovery & Catalog
- Multi-category skill browsing (Music, Languages, Tech, Cooking, Crafts, Fitness, Academic, Other).
- Live keyword search across skill titles.
- Automatic exclusion of own offers so users browse only external learning opportunities.

### 3. Session Request Management
- Interactive session duration selector (1, 2, or 3 hours) that automatically disables options exceeding user balance.
- Dual-tab request portal:
  - **Incoming (Teaching)**: Action buttons to Accept or Decline pending requests; Cancel accepted sessions.
  - **Outgoing (Learning)**: Action buttons to Cancel pending requests; Confirm Complete or Cancel accepted sessions.

### 4. Financial Audit & History
- Complete chronological ledger table displaying transaction timestamps, transaction types, counterparties, session topics, and hour deltas ($+1\text{ hr}$, $-2\text{ hrs}$).

### 5. Instructor & Learner Dashboard
- High-level metric cards: Time Bank Balance, Total Hours Earned, Total Hours Spent, and Pending Requests.
- Direct notification callout when incoming student requests require teacher review.
- Upcoming accepted sessions schedule table.

---

## 11. Technology Stack

### Backend Stack
- **Runtime**: Node.js LTS (ES Modules)
- **Framework**: Express.js
- **Database**: MongoDB (Local instance at `mongodb://127.0.0.1:27017/skillswap`)
- **ODM**: Mongoose 8.x
- **Authentication**: JSON Web Tokens (`jsonwebtoken`) & `bcryptjs`
- **Validation**: Zod 3.x
- **Development Utility**: Nodemon

### Frontend Stack
- **Library**: React 18
- **Build Tool**: Vite 5
- **Routing**: React Router DOM v6
- **State Management**: React Context API (`AuthContext`)
- **API Client**: Native `fetch` wrapped in custom normalized helper (`src/api/client.js`)
- **Styling**: Vanilla mobile-first CSS with CSS variables (no heavy UI libraries)

---

## 12. System Architecture Overview

```
+-------------------------------------------------------------------------+
|                           CLIENT (React + Vite)                         |
|  [Pages: Landing, Auth, BrowseOffers, OfferDetail, MyOffers, Requests,  |
|          History, Dashboard]                                            |
|  [Context: AuthContext (token, user, balance, login, register, refresh)]|
|  [API Layer: client.js (Normalised fetch + Bearer auth + Error parser)]  |
+-------------------------------------------------------------------------+
                                    |
                           HTTP REST / JSON
                           (Bearer JWT Auth)
                                    v
+-------------------------------------------------------------------------+
|                           SERVER (Express.js)                           |
|  [Middleware: cors, json, authenticate, validate(Zod), errorHandler]    |
|  [Routers: /api/auth, /api/offers, /api/requests, /api/me]             |
|  [Controllers: auth, offers, requests, me]                              |
|  [Business Logic: stateMachine.js, balance.js (Aggregation)]            |
+-------------------------------------------------------------------------+
                                    |
                           Mongoose ODM Driver
                                    v
+-------------------------------------------------------------------------+
|                           DATABASE (MongoDB)                            |
|  Collections:                                                           |
|    - users            (Profile & credentials)                           |
|    - skilloffers      (Marketplace offerings)                           |
|    - sessionrequests  (State machine records)                           |
|    - ledgerentries    (Immutable double-entry time transactions)        |
+-------------------------------------------------------------------------+
```

---

## 13. User Journey / Application Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Learner as Learner (Mia)
    actor Teacher as Teacher (Raj)
    participant Client as Frontend (React SPA)
    participant API as Backend (Express API)
    participant DB as Database (MongoDB)

    Note over Learner,DB: Phase 1: Onboarding
    Learner->>Client: Registers Account (name, email, password)
    Client->>API: POST /api/auth/register
    API->>DB: Insert User & Signup LedgerEntry (+2 hrs)
    API-->>Client: 201 Created { token, user }

    Note over Learner,DB: Phase 2: Discovery & Request
    Teacher->>API: POST /api/offers ("Acoustic Guitar Lessons")
    Learner->>Client: Browses offers, selects Guitar (1 hr)
    Client->>API: POST /api/requests { offerId, hours: 1, message }
    API->>DB: Check balance >= 1 & no active duplicate
    API->>DB: Insert SessionRequest (status: 'pending')
    API-->>Client: 201 Created (Request pending)

    Note over Learner,DB: Phase 3: Teacher Review
    Teacher->>Client: Opens Incoming Requests
    Client->>API: GET /api/requests?role=incoming
    Teacher->>Client: Clicks "Accept"
    Client->>API: POST /api/requests/:id/accept
    API->>DB: Update SessionRequest (status: 'accepted')
    API-->>Client: 200 OK (Status: accepted)

    Note over Learner,DB: Phase 4: Session Completion & Settlement
    Learner->>Client: Attends session & clicks "Confirm Complete"
    Client->>API: POST /api/requests/:id/complete
    API->>DB: Re-verify Learner balance >= 1 hr
    API->>DB: Insert LedgerEntry (from: Learner, to: Teacher, hours: 1, request: id)
    Note over API,DB: Unique partial index guarantees single execution
    API->>DB: Update SessionRequest (status: 'completed')
    API-->>Client: 200 OK
    Client->>API: GET /api/auth/me (Refresh balance)
    API-->>Client: Learner balance: 1 hr, Teacher balance: 3 hrs
```

---

## 14. Current Implementation Status

| Component / Feature | Brief Specification | Implementation Status | Notes |
|---|---|:---:|---|
| **User Registration & 2-Hour Bonus** | FR-1 | **Implemented** | Working in production code (`/api/auth/register`); verified by tests. |
| **Authentication & JWT Issuance** | FR-2 | **Implemented** | Working; stateless JWT with 7-day expiration. |
| **Dynamic Balance Computation** | FR-3, Rule 1 | **Implemented** | Computed via MongoDB aggregation; never stored on `Users`. |
| **Offers CRUD & Search** | FR-4, FR-5, FR-6 | **Implemented** | Filtering by `category`, case-insensitive `?q=`, and active-request deletion guard working. |
| **Offer Requests Creation** | FR-8, FR-9, FR-10 | **Implemented** | Enforces 1–3 hours integer, balance check, and duplicate request check. |
| **Request Action State Machine** | FR-11, Rule 8 | **Implemented** | Provider accepts/declines; Requester/Provider cancels; atomic transitions. |
| **Idempotent Session Completion** | FR-13, Rule 9 | **Implemented** | Partial unique index on `LedgerEntries.request` catches race conditions with 409. |
| **Audit Ledger Listing** | FR-16, Rule 12 | **Implemented** | Formatted labels (`signup`, `earned`, `spent`) with counterparty names. |
| **Dashboard Metrics & Sessions** | FR-17, Rule 13 | **Implemented** | Returns balance, totalEarned, totalSpent, pendingCount, and upcoming sessions. |
| **Frontend UI Pages** | Pages List | **Implemented** | All 9 pages operational: Landing, Login, Register, BrowseOffers, OfferDetail, MyOffers, Requests, History, Dashboard. |
| **Nested URL Structure (`/api/offers/:id/requests`)** | Alternative REST style | **Planned / Alias** | Standard endpoint implemented as `POST /api/requests` with `offerId` in body. |

---

## 15. Future Scope
1. **Direct Messaging & Chat**: In-app real-time chat between learner and teacher prior to session confirmation using WebSockets.
2. **Scheduling Calendar**: Visual date/time slot picker for session scheduling rather than text-based messages.
3. **Ratings & Reviews**: Post-completion peer feedback with 1–5 star ratings and written testimonials.
4. **Push & Email Notifications**: Real-time alerts when a request is received, accepted, or completed.
5. **Session Disputes & Moderation**: Admin arbitration portal to handle cases where a session did not occur as agreed.

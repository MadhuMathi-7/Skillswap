# SkillSwap – REST API Specification & Documentation

## 1. API Architecture Overview

The SkillSwap API is built with **Node.js** and **Express.js**, following standard RESTful design principles. 

- **Base URL**: `http://localhost:5000/api`
- **Content Type**: `application/json`
- **Authentication**: Stateless JSON Web Token (JWT) sent via HTTP header:
  ```
  Authorization: Bearer <token>
  ```

---

## 2. Global Error Response Standard

Every error response adheres strictly to the standardized envelope:
```json
{
  "error": {
    "message": "Human-readable description of error",
    "details": [
      {
        "field": "propertyName",
        "message": "Specific validation failure message"
      }
    ]
  }
}
```
*(The `details` array is included whenever Zod schema validation fails).*

### HTTP Status Code Reference

| Status Code | Meaning | When It Is Returned |
|---|---|---|
| **200 OK** | Success | Standard successful retrieval, update, or action completion. |
| **201 Created** | Resource Created | Successful account registration, offer creation, or session request creation. |
| **400 Bad Request** | Validation Failure | Zod schema validation failure (e.g., password < 8 chars, invalid email, hours not 1..3, invalid role param). |
| **401 Unauthorized** | Authentication Missing / Invalid | Missing `Authorization` header, expired JWT, invalid token signature, or invalid login credentials. |
| **403 Forbidden** | Authorization Violation | Authenticated user lacks permission (e.g., requesting own offer, editing another's offer, non-participant acting on session). |
| **404 Not Found** | Resource Missing | Non-existent user, offer, or session request; invalid MongoDB `ObjectId` in URL parameter. |
| **409 Conflict** | Business Rule / State Conflict | Duplicate email; duplicate active request; deleting offer with active requests; insufficient hours; invalid state transition; duplicate completion. |
| **500 Server Error** | Unexpected Failure | Uncaught internal exceptions (logged server-side; client receives generic message). |

---

## 3. Authentication & Security Middleware

### 3.1 JWT Token Workflow
1. The client registers or logs in via `/api/auth/register` or `/api/auth/login`.
2. The server signs a JWT containing only `{ sub: userId }` using secret `JWT_SECRET` with an expiry of `7d`.
3. The client saves this token in `localStorage` under `skillswap_token`.
4. Subsequent authenticated requests attach `Authorization: Bearer <token>`.

### 3.2 `authenticate` Middleware
- Extracts token from `Authorization` header.
- Rejects missing or malformed tokens with `401 Unauthorized`.
- Verifies signature via `jwt.verify()`.
- Resolves the user document from MongoDB via `User.findById(decoded.sub)`.
- Attaches the resolved user to `req.user`.

### 3.3 `validate` Middleware (Zod)
- Compares request body, query parameters, or route parameters against a pre-compiled Zod schema.
- If invalid, formats all validation errors into `{ field, message }` objects and halts execution with `400 Bad Request`.

---

## 4. Session Request State Transition Machine

All session request state transitions are governed by a centralized state machine (`src/utils/stateMachine.js`):

```mermaid
stateDiagram-v2
    [*] --> Pending : Requester creates request
    
    Pending --> Accepted : Provider calls /accept
    Pending --> Declined : Provider calls /decline
    Pending --> Cancelled : Requester calls /cancel
    
    Accepted --> Cancelled : Requester OR Provider calls /cancel
    Accepted --> Completed : Requester calls /complete (Transfers hours)
    
    Declined --> [*]
    Cancelled --> [*]
    Completed --> [*]
```

### Transition Permission Matrix

| Current Status | Allowed Action | Endpoint | Permitted Role | Target Status |
|---|---|---|---|---|
| `pending` | **accept** | `POST /api/requests/:id/accept` | Provider only | `accepted` |
| `pending` | **decline** | `POST /api/requests/:id/decline` | Provider only | `declined` |
| `pending` | **cancel** | `POST /api/requests/:id/cancel` | Requester only | `cancelled` |
| `accepted` | **cancel** | `POST /api/requests/:id/cancel` | Requester or Provider | `cancelled` |
| `accepted` | **complete** | `POST /api/requests/:id/complete` | Requester only | `completed` |

---

## 5. Detailed API Endpoints Specification

---

### 5.1 Authentication Endpoints

#### 5.1.1 Register User
- **Method / URL**: `POST /api/auth/register`
- **Purpose**: Create a new member account and immediately provision **2 initial hours** via a ledger signup entry.
- **Authentication**: Public
- **Request Body**:
  ```json
  {
    "name": "Mia Jenkins",
    "email": "mia@example.com",
    "password": "password123",
    "bio": "Enthusiastic Spanish learner and novice acoustic guitarist."
  }
  ```
- **Response `201 Created`**:
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "_id": "67484a1e9c1d2e3f4a5b6c01",
      "name": "Mia Jenkins",
      "email": "mia@example.com",
      "bio": "Enthusiastic Spanish learner and novice acoustic guitarist.",
      "createdAt": "2026-11-28T07:15:00.000Z",
      "updatedAt": "2026-11-28T07:15:00.000Z"
    }
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: Validation failure (e.g., password < 8 characters, invalid email format).
  - `409 Conflict`: `"An account with this email already exists"`.
  - `500 Internal Server Error`: Ledger entry failed to write (new user is deleted to prevent orphan accounts).

---

#### 5.1.2 Login User
- **Method / URL**: `POST /api/auth/login`
- **Purpose**: Authenticate user credentials and return a signed JWT.
- **Authentication**: Public
- **Request Body**:
  ```json
  {
    "email": "mia@example.com",
    "password": "password123"
  }
  ```
- **Response `200 OK`**:
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "_id": "67484a1e9c1d2e3f4a5b6c01",
      "name": "Mia Jenkins",
      "email": "mia@example.com",
      "bio": "Enthusiastic Spanish learner and novice acoustic guitarist."
    }
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: Missing email or password.
  - `401 Unauthorized`: `"Invalid email or password"`.

---

#### 5.1.3 Get Authenticated Profile & Balance
- **Method / URL**: `GET /api/auth/me`
- **Purpose**: Retrieve the current user's profile and dynamically computed time-bank balance.
- **Authentication**: Required (`Bearer <token>`)
- **Response `200 OK`**:
  ```json
  {
    "user": {
      "_id": "67484a1e9c1d2e3f4a5b6c01",
      "name": "Mia Jenkins",
      "email": "mia@example.com",
      "bio": "Enthusiastic Spanish learner and novice acoustic guitarist."
    },
    "balance": 2
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: Missing, expired, or invalid token.

---

### 5.2 Skill Offers Endpoints

#### 5.2.1 Create Skill Offer
- **Method / URL**: `POST /api/offers`
- **Purpose**: Publish a new skill that the user is offering to teach.
- **Authentication**: Required (`Bearer <token>`)
- **Request Body**:
  ```json
  {
    "title": "Acoustic Guitar Lessons for Beginners",
    "description": "Learn fingerpicking and chord transitions in a relaxed setting.",
    "category": "Music"
  }
  ```
- **Response `201 Created`**:
  ```json
  {
    "_id": "67484b2a9c1d2e3f4a5b6c02",
    "title": "Acoustic Guitar Lessons for Beginners",
    "description": "Learn fingerpicking and chord transitions in a relaxed setting.",
    "category": "Music",
    "owner": {
      "_id": "67484a1e9c1d2e3f4a5b6c05",
      "name": "Raj Patel",
      "email": "raj@example.com",
      "bio": "Guitarist with 10 years experience."
    },
    "createdAt": "2026-11-28T07:20:00.000Z",
    "updatedAt": "2026-11-28T07:20:00.000Z"
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: Title empty or > 100 chars, description empty or > 1000 chars, or invalid category.
  - `401 Unauthorized`: Missing or invalid token.

---

#### 5.2.2 Browse Skill Offers
- **Method / URL**: `GET /api/offers`
- **Purpose**: Browse marketplace skill offers. Excludes the authenticated user's own offers. Supports category filtering and title search.
- **Authentication**: Required (`Bearer <token>`)
- **Query Parameters**:
  - `category` *(optional)*: Must match one of 8 allowed categories (e.g. `Music`, `Tech`).
  - `q` *(optional)*: Search keyword matched case-insensitively against the title.
- **Example Request**: `GET /api/offers?category=Music&q=guitar`
- **Response `200 OK`**:
  ```json
  [
    {
      "_id": "67484b2a9c1d2e3f4a5b6c02",
      "title": "Acoustic Guitar Lessons for Beginners",
      "description": "Learn fingerpicking and chord transitions in a relaxed setting.",
      "category": "Music",
      "owner": {
        "_id": "67484a1e9c1d2e3f4a5b6c05",
        "name": "Raj Patel",
        "email": "raj@example.com",
        "bio": "Guitarist with 10 years experience."
      },
      "createdAt": "2026-11-28T07:20:00.000Z"
    }
  ]
  ```

---

#### 5.2.3 Get Current User's Own Offers
- **Method / URL**: `GET /api/offers/my` *(or brief alias `GET /api/offers/mine`)*
- **Purpose**: Retrieve all skill offers published by the authenticated user.
- **Authentication**: Required (`Bearer <token>`)
- **Response `200 OK`**:
  ```json
  [
    {
      "_id": "67484b2a9c1d2e3f4a5b6c02",
      "title": "Acoustic Guitar Lessons for Beginners",
      "description": "Learn fingerpicking and chord transitions in a relaxed setting.",
      "category": "Music",
      "owner": {
        "_id": "67484a1e9c1d2e3f4a5b6c05",
        "name": "Raj Patel",
        "email": "raj@example.com"
      },
      "createdAt": "2026-11-28T07:20:00.000Z"
    }
  ]
  ```

---

#### 5.2.4 Get Single Offer By ID
- **Method / URL**: `GET /api/offers/:offerId`
- **Purpose**: Retrieve full details of a specific offer including the instructor's profile.
- **Authentication**: Required (`Bearer <token>`)
- **Route Parameters**:
  - `offerId`: Valid MongoDB ObjectId.
- **Response `200 OK`**:
  ```json
  {
    "_id": "67484b2a9c1d2e3f4a5b6c02",
    "title": "Acoustic Guitar Lessons for Beginners",
    "description": "Learn fingerpicking and chord transitions in a relaxed setting.",
    "category": "Music",
    "owner": {
      "_id": "67484a1e9c1d2e3f4a5b6c05",
      "name": "Raj Patel",
      "email": "raj@example.com",
      "bio": "Guitarist with 10 years experience."
    },
    "createdAt": "2026-11-28T07:20:00.000Z"
  }
  ```
- **Error Responses**:
  - `404 Not Found`: Invalid ObjectId format or offer does not exist.

---

#### 5.2.5 Update Skill Offer
- **Method / URL**: `PATCH /api/offers/:offerId`
- **Purpose**: Update title, description, or category of an existing offer.
- **Authentication**: Required (`Bearer <token>`)
- **Authorization**: Owner only.
- **Request Body** *(partial allowed)*:
  ```json
  {
    "description": "Updated syllabus covering intermediate fingerstyle techniques."
  }
  ```
- **Response `200 OK`**: Returns updated offer document.
- **Error Responses**:
  - `400 Bad Request`: Validation failure.
  - `403 Forbidden`: Authenticated user is not the owner of this offer.
  - `404 Not Found`: Offer not found.

---

#### 5.2.6 Delete Skill Offer
- **Method / URL**: `DELETE /api/offers/:offerId`
- **Purpose**: Permanently remove a skill offer from the directory.
- **Authentication**: Required (`Bearer <token>`)
- **Authorization**: Owner only.
- **Business Rule (FR-5)**: Deletion is rejected if any session request for this offer is currently in `pending` or `accepted` status.
- **Response `200 OK`**:
  ```json
  {
    "message": "Offer deleted successfully"
  }
  ```
- **Error Responses**:
  - `403 Forbidden`: Authenticated user is not the owner.
  - `404 Not Found`: Offer does not exist.
  - `409 Conflict`: `"Cannot delete offer with active (pending or accepted) session requests"`.

---

### 5.3 Session Requests Endpoints

#### 5.3.1 Create Session Request
- **Method / URL**: `POST /api/requests` *(or nested style `POST /api/offers/:offerId/requests`)*
- **Purpose**: Submit a session request to learn from an instructor.
- **Authentication**: Required (`Bearer <token>`)
- **Request Body**:
  ```json
  {
    "offerId": "67484b2a9c1d2e3f4a5b6c02",
    "hours": 1,
    "message": "Hi Raj, I am excited to learn acoustic guitar chords!"
  }
  ```
- **Business Rules Enforced**:
  - `403 Forbidden`: User cannot request their own skill offer.
  - `409 Conflict`: Learner's computed balance is less than requested `hours` (FR-9).
  - `409 Conflict`: Learner already has an active (`pending` or `accepted`) request on this offer (FR-10).
- **Response `201 Created`**:
  ```json
  {
    "_id": "67484c3b9c1d2e3f4a5b6c03",
    "offer": {
      "_id": "67484b2a9c1d2e3f4a5b6c02",
      "title": "Acoustic Guitar Lessons for Beginners",
      "category": "Music"
    },
    "requester": {
      "_id": "67484a1e9c1d2e3f4a5b6c01",
      "name": "Mia Jenkins",
      "email": "mia@example.com"
    },
    "provider": {
      "_id": "67484a1e9c1d2e3f4a5b6c05",
      "name": "Raj Patel",
      "email": "raj@example.com"
    },
    "hours": 1,
    "message": "Hi Raj, I am excited to learn acoustic guitar chords!",
    "status": "pending",
    "createdAt": "2026-11-28T07:30:00.000Z",
    "updatedAt": "2026-11-28T07:30:00.000Z"
  }
  ```
- **Error Responses**:
  - `400 Bad Request`: Hours not an integer 1..3, message empty or > 500 characters.
  - `403 Forbidden`: `"You cannot request your own skill offer"`.
  - `404 Not Found`: Offer ID does not exist.
  - `409 Conflict`: Insufficient balance or active request already exists.

---

#### 5.3.2 List Session Requests (Role Filtered)
- **Method / URL**: `GET /api/requests?role=incoming` or `GET /api/requests?role=outgoing`
- **Purpose**: Retrieve sessions where user is instructor (`incoming`) or student (`outgoing`).
- **Authentication**: Required (`Bearer <token>`)
- **Query Parameters**:
  - `role`: Must be strictly `'incoming'` or `'outgoing'`. Any other value returns `400 Bad Request`.
- **Response `200 OK`**:
  ```json
  [
    {
      "_id": "67484c3b9c1d2e3f4a5b6c03",
      "offer": {
        "_id": "67484b2a9c1d2e3f4a5b6c02",
        "title": "Acoustic Guitar Lessons for Beginners",
        "category": "Music"
      },
      "requester": {
        "_id": "67484a1e9c1d2e3f4a5b6c01",
        "name": "Mia Jenkins",
        "email": "mia@example.com"
      },
      "provider": {
        "_id": "67484a1e9c1d2e3f4a5b6c05",
        "name": "Raj Patel",
        "email": "raj@example.com"
      },
      "hours": 1,
      "message": "Hi Raj, I am excited to learn acoustic guitar chords!",
      "status": "pending",
      "createdAt": "2026-11-28T07:30:00.000Z"
    }
  ]
  ```
- **Error Responses**:
  - `400 Bad Request`: Query parameter `role` missing or not equal to `incoming` or `outgoing`.

---

#### 5.3.3 Accept Session Request
- **Method / URL**: `POST /api/requests/:requestId/accept`
- **Purpose**: Instructor accepts a pending session request.
- **Authentication**: Required (`Bearer <token>`)
- **Authorization**: Provider only (`403 Forbidden` if requester or third party).
- **Valid Transition**: `pending` $\rightarrow$ `accepted`.
- **Response `200 OK`**: Returns updated request object with `"status": "accepted"`.
- **Error Responses**:
  - `403 Forbidden`: Authenticated user is not the provider.
  - `409 Conflict`: Request is not in `pending` status.

---

#### 5.3.4 Decline Session Request
- **Method / URL**: `POST /api/requests/:requestId/decline`
- **Purpose**: Instructor declines a pending session request.
- **Authentication**: Required (`Bearer <token>`)
- **Authorization**: Provider only (`403 Forbidden` if requester or third party).
- **Valid Transition**: `pending` $\rightarrow$ `declined`.
- **Response `200 OK`**: Returns updated request object with `"status": "declined"`.
- **Error Responses**:
  - `403 Forbidden`: Authenticated user is not the provider.
  - `409 Conflict`: Request is not in `pending` status.

---

#### 5.3.5 Cancel Session Request
- **Method / URL**: `POST /api/requests/:requestId/cancel`
- **Purpose**: Cancel a session request.
- **Authentication**: Required (`Bearer <token>`)
- **Authorization Rules**:
  - If current status is `pending`: Requester only (`403` for provider or third party).
  - If current status is `accepted`: Both Requester and Provider may cancel (`403` for third party).
- **Valid Transitions**: `pending` $\rightarrow$ `cancelled`, `accepted` $\rightarrow$ `cancelled`.
- **Response `200 OK`**: Returns updated request object with `"status": "cancelled"`.
- **Error Responses**:
  - `403 Forbidden`: Unauthorized role for the current status.
  - `409 Conflict`: Request is already `completed`, `declined`, or `cancelled`.

---

#### 5.3.6 Confirm Session Completion
- **Method / URL**: `POST /api/requests/:requestId/complete`
- **Purpose**: Student confirms that the learning session took place, triggering the immutable ledger entry that transfers time credits from learner to teacher.
- **Authentication**: Required (`Bearer <token>`)
- **Authorization**: Requester only (`403 Forbidden` if provider or third party).
- **Valid Transition**: `accepted` $\rightarrow$ `completed`.
- **Execution Logic**:
  1. Verifies that `status === 'accepted'`.
  2. Re-verifies that learner has `balance >= hours` (`409 Conflict` if balance dropped).
  3. Inserts `LedgerEntry` `{ type: 'session', from: requester, to: provider, hours, request: requestId }`.
  4. If duplicate key collision code `11000` is encountered, returns `409 Conflict: "Session already completed"`.
  5. Atomically transitions `SessionRequest.status` to `'completed'`.
- **Response `200 OK`**: Returns updated request object with `"status": "completed"`.
- **Error Responses**:
  - `403 Forbidden`: Only the requester can confirm session completion.
  - `409 Conflict`: Request is not in `accepted` status, requester has insufficient hours, or session has already been completed.

---

### 5.4 Ledger and Dashboard Endpoints

#### 5.4.1 Get Personal Ledger History
- **Method / URL**: `GET /api/me/ledger`
- **Purpose**: Retrieve full chronological audit history of time credits and debits for the authenticated user.
- **Authentication**: Required (`Bearer <token>`)
- **Response `200 OK`**:
  ```json
  [
    {
      "_id": "67484e5f9c1d2e3f4a5b6c20",
      "type": "session",
      "label": "spent",
      "sign": "-",
      "hours": 1,
      "from": {
        "_id": "67484a1e9c1d2e3f4a5b6c01",
        "name": "Mia Jenkins"
      },
      "to": {
        "_id": "67484a1e9c1d2e3f4a5b6c05",
        "name": "Raj Patel"
      },
      "offerTitle": "Acoustic Guitar Lessons for Beginners",
      "createdAt": "2026-11-28T08:00:00.000Z"
    },
    {
      "_id": "67484a1e9c1d2e3f4a5b6c10",
      "type": "signup",
      "label": "signup",
      "sign": "+",
      "hours": 2,
      "from": null,
      "to": {
        "_id": "67484a1e9c1d2e3f4a5b6c01",
        "name": "Mia Jenkins"
      },
      "offerTitle": null,
      "createdAt": "2026-11-28T07:15:00.000Z"
    }
  ]
  ```

---

#### 5.4.2 Get Dashboard Summary Metrics
- **Method / URL**: `GET /api/me/dashboard`
- **Purpose**: Retrieve high-level metrics for dashboard cards and upcoming accepted sessions.
- **Authentication**: Required (`Bearer <token>`)
- **Response `200 OK`**:
  ```json
  {
    "balance": 3,
    "totalEarned": 1,
    "totalSpent": 0,
    "incomingPendingCount": 1,
    "upcomingSessions": [
      {
        "_id": "67484f9a9c1d2e3f4a5b6c50",
        "offer": {
          "_id": "67484b2a9c1d2e3f4a5b6c02",
          "title": "Conversational French",
          "category": "Languages"
        },
        "provider": {
          "_id": "67484a1e9c1d2e3f4a5b6c05",
          "name": "Raj Patel",
          "email": "raj@example.com"
        },
        "requester": {
          "_id": "67484a1e9c1d2e3f4a5b6c01",
          "name": "Mia Jenkins",
          "email": "mia@example.com"
        },
        "hours": 1,
        "status": "accepted",
        "updatedAt": "2026-11-28T08:10:00.000Z"
      }
    ]
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: Token missing or invalid.

# Skillswap 🎓 Learning & Study Guide

Welcome to the comprehensive beginner-friendly architecture guide for **Skillswap**. This guide explains every engineering decision, design pattern, and underlying mechanism used across the stack.

---

## 1. Technologies Used: What They Do & Why They Are Here

| Technology | What It Does | Why It Is In Skillswap |
|---|---|---|
| **Node.js LTS** | JavaScript runtime executing code outside browsers. | High-performance asynchronous non-blocking I/O ideal for REST APIs. |
| **Express** | Minimalist web application and routing framework for Node.js. | Clean middleware chaining, request routing, and central error handling without heavy magic. |
| **MongoDB & Mongoose** | Document database & Object Data Modeling (ODM) library. | Flexible JSON-like document storage, schema validation, hooks, indexing, and aggregation pipelines. |
| **bcryptjs** | Password hashing library using adaptive Blowfish cipher. | Irreversible salted hashing of user passwords to protect credentials against database leaks. |
| **jsonwebtoken (JWT)** | Compact, URL-safe means of representing claims between two parties. | Stateless authentication: the server verifies signatures without database session lookups on every request. |
| **Zod** | TypeScript/JavaScript schema declaration and validation library. | Strict parsing of incoming request bodies, query params, and route params with detailed error reporting. |
| **Vite** | Next-generation frontend build tool and development server. | Extremely fast hot-module replacement (HMR) and optimized rollup production bundles. |
| **React** | Component-based UI library. | Declarative state management, reactive view updates, and reusable component hierarchy. |
| **React Router** | Client-side routing library for single-page applications (SPA). | Synchronizes browser URL with React components without full page reloads; protects private routes. |
| **Context API** | Native React state propagation mechanism. | Clean application-wide auth state (user, token, balance) without bulky external state libraries like Redux. |

---

## 2. Data Models, References, and Field Justification

### `User` Model
- `name`: Human-readable name displayed on offers and session rows.
- `email`: Unique identifier for sign-in; lowercased and trimmed to avoid duplicate accounts differing only in casing.
- `passwordHash`: Salted hash of user password. Configured with `select: false` and removed in `toJSON` so credentials are never inadvertently sent to clients or logged.
- `bio`: Short description of user's skills and interests.

### `SkillOffer` Model
- `title` & `description`: Clear description of what the user is offering to teach.
- `category`: Restricts skills to a curated list (`Music`, `Languages`, `Tech`, etc.) for clean filtering.
- `owner`: Reference to `User._id`. Identifies the instructor.

### `SessionRequest` Model
- `offer`: Reference to `SkillOffer._id`. Connects the request to the specific skill being taught.
- `requester`: Reference to `User._id`. The student learning the skill.
- `provider`: Reference to `User._id`. **Why is provider copied here instead of populating through offer.owner?**
  - **Denormalization for Integrity & Performance**: If an offer is updated or deleted in the future, the session request still needs to know definitively who the instructor was. Furthermore, queries filtering incoming requests (`provider: userId`) execute in $O(1)$ index time without requiring expensive `$lookup` joins across collections.
- `hours`: Integer value (1–3). The duration of the session.
- `message`: Requester's introduction and proposed session times.
- `status`: Enum track record (`pending`, `accepted`, `declined`, `cancelled`, `completed`).

### `LedgerEntry` Model
- `type`: Either `'signup'` or `'session'`.
- `from`: Reference to `User._id`. The person paying hours (omitted for signup entries).
- `to`: Reference to `User._id`. The person receiving hours (always required).
- `hours`: The number of hours transferred.
- `request`: Reference to `SessionRequest._id`. Links the transaction to the session (omitted for signup entries).

---

## 3. Security: JWT & Password Hashing vs Encryption

### What is Inside the JWT and What is NOT
- **Inside**: Only `{ sub: userId, iat: <issued_at>, exp: <expiry> }`.
- **NOT Inside**: Passwords, email, names, roles, or balance.
- **Why**: JWT payloads are Base64URL-encoded, not encrypted. Anyone who intercepts the token can decode and read the payload. Therefore, sensitive information must never be put inside the JWT.

### Hashing vs Encrypting
- **Hashing (One-way)**: `bcrypt.hash(password, 10)` generates a mathematical fingerprint that **cannot be decrypted back** to the original password. Verification works by hashing the incoming password with the stored salt and comparing hashes. If a database is breached, the attacker cannot read users' passwords.
- **Encryption (Two-way)**: Uses a key to scramble text that can later be decrypted back to plaintext with the corresponding key. Passwords must never be encrypted—only hashed.

---

## 4. Authorization: 401 Unauthorized vs 403 Forbidden

| HTTP Status | Meaning | Real Skillswap Example |
|---|---|---|
| **401 Unauthorized** | "Who are you?" The client did not provide valid authentication credentials. | 1. Accessing `/api/offers` with no `Authorization` header.<br>2. Providing an expired or altered JWT token.<br>3. Providing an email/password that does not match any user on `/login`. |
| **403 Forbidden** | "I know who you are, but you aren't allowed to do that." Authentication is valid, but the user lacks permissions. | 1. Requesting a session on your own skill offer (`offer.owner == user._id`).<br>2. Updating or deleting another user's skill offer.<br>3. A third user trying to accept or decline a request between Mia and Raj.<br>4. Provider trying to call `/complete` (only requester can confirm completion). |

---

## 5. State Machine Table & UI Security

### Full State Machine Matrix

| Action | Current Status | Allowed Role | Target Status | Server Enforcement |
|---|---|---|---|---|
| **accept** | `pending` | Provider only | `accepted` | 403 if requester or third-party; 409 if not pending |
| **decline** | `pending` | Provider only | `declined` | 403 if requester or third-party; 409 if not pending |
| **cancel** | `pending` | Requester only | `cancelled` | 403 if provider or third-party; 409 if not pending |
| **cancel** | `accepted` | Requester or Provider | `cancelled` | 403 if third-party; 409 if not accepted |
| **complete** | `accepted` | Requester only | `completed` | 403 if provider or third-party; 409 if not accepted |

### Why a Hidden Button is NOT Security
In client-side applications, hiding a button with `display: none` or conditional rendering in React is purely for user experience. Any user or attacker can open browser DevTools, inspect the network tab, or run a `curl` / `fetch` command in console sending `POST /api/requests/:id/accept` with their bearer token.
The server **must** always enforce permission checks independently of the UI.

---

## 6. How the Balance Aggregation Works (Stage by Stage)

The time-bank balance is dynamically calculated using a MongoDB aggregation pipeline:

```javascript
[
  // Stage 1: Filter entries relevant to this user
  {
    $match: {
      $or: [
        { to: userObjectId },
        { from: userObjectId }
      ]
    }
  },
  // Stage 2: Group and calculate net balance and metrics
  {
    $group: {
      _id: null,
      balance: {
        $sum: {
          $cond: [
            { $eq: ['$to', userObjectId] },
            '$hours',                      // Credit (+hours) if hours paid to user
            { $multiply: ['$hours', -1] }  // Debit (-hours) if hours paid from user
          ]
        }
      },
      totalEarned: {
        $sum: {
          $cond: [
            {
              $and: [
                { $eq: ['$to', userObjectId] },
                { $eq: ['$type', 'session'] }
              ]
            },
            '$hours',
            0
          ]
        }
      },
      totalSpent: {
        $sum: {
          $cond: [
            { $eq: ['$from', userObjectId] },
            '$hours',
            0
          ]
        }
      }
    }
  }
]
```

### Stage Walkthrough:
1. `$match`: Scans the `ledgerentries` collection and selects only documents where the user is either the recipient (`to`) or the sender (`from`).
2. `$group`: Merges all matched records into a single summary accumulator:
   - For `balance`: If `to == userId`, it adds `hours`; if `from == userId`, it adds `-hours`.
   - For `totalEarned`: Only counts sessions taught by the user (`type == 'session'` and `to == userId`), ignoring the initial signup credit.
   - For `totalSpent`: Counts all sessions where user spent hours (`from == userId`).

---

## 7. How Double Completion is Prevented Without Transactions

1. **Partial Unique Index on `request`**:
   ```javascript
   ledgerEntrySchema.index(
     { request: 1 },
     { unique: true, partialFilterExpression: { request: { $type: 'objectId' } } }
   );
   ```
   This ensures that while signup entries (which omit `request`) do not collide, only **one** `LedgerEntry` can ever exist pointing to a specific `SessionRequest._id`.
2. **Execution Sequence**:
   - The requester calls `POST /api/requests/:id/complete`.
   - The server verifies status is `accepted` and requester has sufficient balance.
   - The server attempts `LedgerEntry.create({ type: 'session', from, to, hours, request })`.
   - If two requests arrive simultaneously, the first write succeeds; the second write triggers a duplicate key error (MongoDB error code `11000`).
   - The error handler catches code `11000` and immediately responds with `409 Conflict: Session already completed`.
   - After the ledger entry is safely locked in, an atomic `SessionRequest.findOneAndUpdate({ _id, status: 'accepted' }, { status: 'completed' })` updates the document status.

---

## 8. Step-by-Step Trace of One Click

**Action**: Requester clicks "Confirm Complete" button on an accepted session request.

```
1. Browser (User Action)
   └── User clicks "Confirm Complete" button in RequestRow component.

2. React State & Event Handler
   └── onClick fires handleAction(requestId, 'complete').
   └── Button changes to disabled state ("Processing...") to prevent accidental local double-click.

3. API Helper Layer (client.js)
   └── apiRequest('/requests/123/complete', { method: 'POST' }) is called.
   └── Helper retrieves JWT token from localStorage ('skillswap_token').
   └── Helper attaches headers: { 'Authorization': 'Bearer <token>', 'Content-Type': 'application/json' }.

4. Network Fetch
   └── Native fetch() transmits HTTP POST request to http://localhost:5000/api/requests/123/complete.

5. Express Routing
   └── Express routes request through CORS middleware -> express.json() parser.
   └── Matches route /api/requests/:id/complete in requests router.

6. Middleware Pipeline
   ├── authenticate middleware:
   │   ├── Extracts Bearer token from Authorization header.
   │   ├── Verifies signature using jwt.verify() with JWT_SECRET.
   │   ├── Looks up user in MongoDB by decoded.sub; attaches User document to req.user.
   └── validate middleware:
       └── Validates route parameter :id as valid MongoDB ObjectId using Zod.

7. Controller Logic (completeRequest in requests.js)
   ├── Finds SessionRequest by id.
   ├── Checks: Is req.user the requester? Yes.
   ├── Checks: Is status === 'accepted'? Yes.
   ├── Checks: Does requester have balance >= hours? Calls computeBalance(requester); Yes.
   ├── Inserts LedgerEntry { type: 'session', from, to, hours, request: id }.
   │   └── Unique partial index checks if request: id already exists. (Succeeds).
   └── Atomically updates SessionRequest status from 'accepted' to 'completed'.

8. HTTP Response
   └── Controller returns res.status(200).json(updatedSessionRequest).

9. React Promise Resolution
   └── apiRequest resolves with JSON payload.
   └── Requests.jsx receives success -> triggers await refreshMe() in AuthContext.
   └── AuthContext fetches fresh balance via /api/auth/me and updates state.
   └── Requests.jsx re-fetches request list to reflect the 'completed' badge.

10. DOM Re-render
    └── Navbar balance badge animates to new reduced balance.
    └── RequestRow updates to show green "Completed" status badge and hides action buttons.
```

---

## 9. What the User Sees When the Server is Down

1. **Centralized Error Handling in `client.js`**:
   When the backend server is unreachable or offline, the native browser `fetch` rejects with a network error (`TypeError: Failed to fetch`).
2. The `apiRequest` helper intercepts this catch block and formats a normalized error object:
   ```javascript
   {
     status: 0,
     message: "Can't reach the server. Please check your connection or server status.",
     details: null
   }
   ```
3. **User View**:
   - The active page displays the `<ErrorMessage />` component featuring an alert icon (`⚠️`), the text *"Can't reach the server. Please check your connection or server status."*, and a **"Try Again"** button to retry when the server recovers.
   - The user is not left with an infinite loading spinner or a blank white screen.

---

## 10. 20 Likely Review "What-If" Questions with Short Answers

1. **What if a user registers with uppercase or mixed-case email?**
   The server sanitizes the email with `.toLowerCase().trim()` before checking duplicates and creating the user, ensuring unique case-insensitive accounts.
2. **What if two users register with the same email simultaneously?**
   MongoDB's unique index on `email` rejects the second write with error code `11000`, which our error handler returns as a `409 Conflict`.
3. **What if the signup ledger entry fails to insert during registration?**
   Because multi-document transactions are disabled, the server's catch block deletes the newly created User document and returns 500, preventing orphaned users with 0 hours.
4. **What if an attacker tries to change the JWT payload?**
   The HMAC-SHA256 signature will no longer match the secret key; `jwt.verify()` throws `JsonWebTokenError`, and the middleware returns `401 Unauthorized`.
5. **What if a user tries to delete their skill offer while a session is accepted?**
   `DELETE /offers/:id` checks for active requests (`pending` or `accepted`) and rejects the deletion with `409 Conflict`.
6. **What if a user submits a session request with 0 or 4 hours?**
   Zod schema validation rejects the request before it reaches the controller, returning `400 Bad Request` with field validation details.
7. **What if a user's balance drops to 0 after sending a request, but before the session is completed?**
   When the requester attempts to confirm completion, `completeRequest` computes the balance on the fly; if `balance < hours`, it rejects completion with `409 Conflict`.
8. **What if a provider tries to complete a session instead of the requester?**
   The controller strictly enforces `sessionRequest.requester.toString() === req.user._id.toString()`; providers receive a `403 Forbidden`.
9. **What if a user tries to confirm completion twice in rapid succession?**
   The first insert succeeds; the second triggers MongoDB duplicate key error `11000` on the partial unique index, returning `409 Conflict: Session already completed`.
10. **What if a user tries to cancel an already completed session?**
    The state transition map specifies `cancel` is only valid `from: ['pending', 'accepted']`; attempting it on `completed` returns `409 Conflict`.
11. **What if a user queries `/api/requests?role=admin`?**
    The Zod query schema restricts `role` to `'incoming' | 'outgoing'`; any other value returns `400 Bad Request`.
12. **What if a requester requests their own skill offer?**
    The server checks `offer.owner.toString() === req.user._id.toString()` and returns `403 Forbidden`.
13. **What if an offer ID passed in the URL route is not a valid MongoDB ObjectId?**
    The `validate` middleware and `CastError` handler catch invalid ObjectIds and return `404 Not Found`.
14. **What if a user changes their password in the future?**
    Because JWT is stateless, existing tokens remain valid until expiration unless a token version/revocation list is implemented.
15. **What if regex special characters are entered in the offer search bar (`?q=*` or `?q=[`)?**
    The backend uses `escapeRegex(q)` to escape regex meta-characters (`.*+?^${}()|[]\`), preventing regex injection or crashes.
16. **What if a user creates an offer with no title?**
    Zod catches the empty string and returns `400 Bad Request` with `{ field: 'title', message: 'Title is required' }`.
17. **What if an unauthenticated user navigates to `/dashboard`?**
    `<ProtectedRoute>` intercepts the render and redirects them to `/login`, preserving `state: { from: location }` for post-login return.
18. **What if a user with 1 hour opens an offer details page?**
    The React `RequestForm` automatically disables the 2-hour and 3-hour radio buttons; the backend also verifies `balance >= hours` on submission.
19. **What if MongoDB is restarted?**
    The app reconnects via Mongoose connection pooling; indexes are synchronized on boot via `LedgerEntry.syncIndexes()`.
20. **What if a malicious user inspects the User document in local state?**
    `User.passwordHash` is configured with `select: false` in Mongoose and purged in schema `toJSON`, meaning the password hash is never transmitted across the wire.

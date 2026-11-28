# Skillswap ⏳

Skillswap is a full-stack MERN time-bank web application where hours are the currency. Community members share skills peer-to-peer: teach a skill to earn hours, spend hours to learn from others. Everyone's time is valued equally.

---

## 🚀 Prerequisites

- **Node.js**: LTS (v20+ or v22+)
- **MongoDB**: Local MongoDB instance running at `mongodb://127.0.0.1:27017/skillswap`
- **npm** (comes with Node.js)

---

## 🛠️ Setup from Clean Clone

### 1. Clone & Environment Configuration

```bash
git clone <repository_url>
cd Skillswap
```

Set up environment files from `.env.example`:

**Backend** (`/server/.env`):
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/skillswap
JWT_SECRET=supersecretjwtkey_skillswap_development_only
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

**Frontend** (`/client/.env`):
```env
VITE_API_URL=http://localhost:5000/api
```

### 2. Start MongoDB

Make sure local MongoDB is running on port 27017:
```bash
mongod --dbpath <path_to_db> --bind_ip 127.0.0.1 --port 27017
```

### 3. Install & Run Backend Server

```bash
cd server
npm install
npm run dev   # or npm start
```
The server will boot on port `5000` and sync database indexes (specifically the partial unique index on `ledgerentries.request`).

### 4. Install & Run Frontend Client

```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 📡 API Endpoints Table

All endpoints are mounted under `/api` and return standardized JSON error responses `{ error: { message, details? } }` on failure.

| Method | Endpoint | Auth | Status Codes | Description |
|---|---|---|---|---|
| `GET` | `/api/health` | Public | 200 | Health check verification |
| `POST` | `/api/auth/register` | Public | 201, 400, 409, 500 | Register account (grants 2 free hours via ledger) |
| `POST` | `/api/auth/login` | Public | 200, 400, 401 | Authenticate with email/password; returns JWT |
| `GET` | `/api/auth/me` | Bearer Token | 200, 401 | Returns current user profile and calculated balance |
| `GET` | `/api/offers` | Bearer Token | 200, 401 | Browse offers (excludes own, supports `?category=` and `?q=`) |
| `GET` | `/api/offers/my` | Bearer Token | 200, 401 | List offers created by authenticated user |
| `GET` | `/api/offers/:id` | Bearer Token | 200, 401, 404 | Get single offer details with owner populated |
| `POST` | `/api/offers` | Bearer Token | 201, 400, 401 | Create a skill offer (owner auto-assigned) |
| `PATCH` | `/api/offers/:id` | Bearer Token | 200, 400, 401, 403, 404 | Update skill offer (owner only) |
| `DELETE` | `/api/offers/:id` | Bearer Token | 200, 401, 403, 404, 409 | Delete offer (owner only; 409 if active requests exist) |
| `POST` | `/api/requests` | Bearer Token | 201, 400, 401, 403, 404, 409 | Request session (1–3 hrs; 403 own offer; 409 balance/active) |
| `GET` | `/api/requests?role=incoming\|outgoing` | Bearer Token | 200, 400, 401 | List requests (400 if invalid role) |
| `POST` | `/api/requests/:id/accept` | Bearer Token | 200, 401, 403, 404, 409 | Provider accepts pending request |
| `POST` | `/api/requests/:id/decline` | Bearer Token | 200, 401, 403, 404, 409 | Provider declines pending request |
| `POST` | `/api/requests/:id/cancel` | Bearer Token | 200, 401, 403, 404, 409 | Cancel request (requester if pending; both if accepted) |
| `POST` | `/api/requests/:id/complete` | Bearer Token | 200, 401, 403, 404, 409 | Requester completes session, creating ledger entry |
| `GET` | `/api/me/ledger` | Bearer Token | 200, 401 | Chronological audit log of time credits and debits |
| `GET` | `/api/me/dashboard` | Bearer Token | 200, 401 | Balance, totalEarned, totalSpent, pendingCount, upcoming |

---

## 🗄️ ASCII Data Model

```
+-------------------------------------------------------------+
|                            USER                             |
+-------------------------------------------------------------+
| _id: ObjectId                                               |
| name: String                                                |
| email: String (unique, lowercase, trimmed)                  |
| passwordHash: String (select: false, excluded by toJSON)    |
| bio: String                                                 |
| createdAt, updatedAt: Date                                  |
+-------------------------------------------------------------+
         | 1                                        | 1
         | owner                                    | requester / provider
         v N                                        v N
+-----------------------------------+     +-----------------------------------+
|            SKILLOFFER             |     |          SESSIONREQUEST           |
+-----------------------------------+     +-----------------------------------+
| _id: ObjectId                     |     | _id: ObjectId                     |
| title: String (max 100)           |     | offer: ObjectId -> SkillOffer     |
| description: String (max 1000)    |<----+ requester: ObjectId -> User       |
| category: Enum (8 categories)     |     | provider: ObjectId -> User        |
| owner: ObjectId -> User           |     | hours: Number (int 1..3)          |
| createdAt, updatedAt: Date        |     | message: String (max 500)         |
+-----------------------------------+     | status: Enum                      |
                                          |   [pending, accepted, declined,   |
                                          |    cancelled, completed]          |
                                          | createdAt, updatedAt: Date        |
                                          +-----------------------------------+
                                                            | 1
                                                            | request (partial unique)
                                                            v 0..1
                                          +-----------------------------------+
                                          |            LEDGERENTRY            |
                                          +-----------------------------------+
                                          | _id: ObjectId                     |
                                          | type: Enum ['signup', 'session']  |
                                          | from: ObjectId -> User (omitted   |
                                          |       for signup)                 |
                                          | to: ObjectId -> User (required)   |
                                          | hours: Number (min 1)             |
                                          | request: ObjectId -> SessionReq   |
                                          |       (omitted for signup)        |
                                          | createdAt, updatedAt: Date        |
                                          +-----------------------------------+
                                            Partial unique index on request:
                                            { request: { $type: "objectId" } }
```

---

## 📐 Design Decisions

### 1. Computing the Balance from the Ledger Instead of Storing It
- **The Problem**: In accounting and time-bank systems, storing a mutable `balance: Number` property directly on the User model creates dangerous concurrency race conditions, double-spending vulnerabilities, and state desynchronization whenever an update fails halfway through.
- **The Solution**: We treat `LedgerEntry` as an append-only immutable financial journal. The user's balance is **never stored**. It is computed dynamically on demand via a single MongoDB aggregation pipeline:
  ```javascript
  LedgerEntry.aggregate([
    { $match: { $or: [{ to: userId }, { from: userId }] } },
    { $group: {
        _id: null,
        balance: {
          $sum: {
            $cond: [{ $eq: ['$to', userId] }, '$hours', { $multiply: ['$hours', -1] }]
          }
        },
        totalEarned: {
          $sum: {
            $cond: [{ $and: [{ $eq: ['$to', userId] }, { $eq: ['$type', 'session'] }] }, '$hours', 0]
          }
        },
        totalSpent: {
          $sum: {
            $cond: [{ $eq: ['$from', userId] }, '$hours', 0]
          }
        }
    }}
  ])
  ```
- **Benefits**: Perfect audit trail, impossible for balance to drift from historical transactions, zero race conditions on stored balances, and historical ledger verification at any point in time.

### 2. Using a Partial Unique Index Plus Conditional Status Update Instead of Transactions
- **The Problem**: MongoDB multi-document transactions require replica set configurations (which are not available in standard local standalone MongoDB installations) and introduce performance locking overhead. Without transactions, a user double-clicking "Confirm Complete" could accidentally insert duplicate ledger entries and transfer multiple credits for a single session.
- **The Solution**:
  1. We enforce an indexed partial unique constraint at the database engine level:
     ```javascript
     ledgerEntrySchema.index(
       { request: 1 },
       { unique: true, partialFilterExpression: { request: { $type: 'objectId' } } }
     );
     ```
  2. When completing a session, the backend first attempts to insert the `LedgerEntry` pointing to that `request._id`.
  3. If another request already inserted an entry for this session, MongoDB's unique index immediately throws error code `11000`, which our controller catches and rejects with `409 Conflict ("Session already completed")`.
  4. Only after the ledger insertion successfully locks in the credit transfer does an atomic `findOneAndUpdate({ _id, status: 'accepted' }, { $set: { status: 'completed' } })` execute.
- **Benefits**: Guarantees strict idempotency and zero duplicate credit transfers even under high concurrent load, without needing distributed transactions or replica sets.

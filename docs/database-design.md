# SkillSwap – Database Architecture & Design Document

## 1. Database Overview
SkillSwap uses **MongoDB**, a distributed document-oriented NoSQL database, paired with **Mongoose ODM** (Object Data Modeling) in Node.js. 

The database architecture is designed around an **immutable, double-entry audit ledger model**. Rather than storing a mutable user balance field that can drift or fall out of sync during concurrent updates, the database tracks individual time transactions as ledger entries and computes user balances dynamically using aggregation.

The local MongoDB connection URI is:
```
mongodb://127.0.0.1:27017/skillswap
```

---

## 2. Collections Overview

The database contains four primary collections:

1. **`users`**: Contains member identities, authentication credentials, and optional biographical information.
2. **`skilloffers`**: Contains marketplace listings published by members describing the skills they can teach.
3. **`sessionrequests`**: Tracks two-party learning requests, scheduled hours, messages, and state transitions.
4. **`ledgerentries`**: An append-only accounting ledger recording all credit infusions (signups) and transfers (completed sessions).

---

## 3. Field Descriptions and Data Types

### 3.1 `Users` Collection

| Field | BSON / Mongoose Type | Required | Constraints & Defaults | Description |
|---|---|:---:|---|---|
| `_id` | `ObjectId` | Yes | Auto-generated | Unique identifier for the user document. |
| `name` | `String` | Yes | `trim: true` | Full name of the user displayed across the application. |
| `email` | `String` | Yes | `unique: true, lowercase: true, trim: true` | Primary login credential. Unique index prevents duplicate accounts. |
| `passwordHash` | `String` | Yes | `select: false` | Irreversible bcrypt hash (10 salt rounds). Excluded from default queries. |
| `bio` | `String` | No | `trim: true, default: ''` | Optional self-introduction describing user interests and expertise. |
| `createdAt` | `Date` | Yes | Auto-generated (`timestamps: true`) | Document creation timestamp. |
| `updatedAt` | `Date` | Yes | Auto-generated (`timestamps: true`) | Timestamp of last document modification. |

> **Privacy Rule**: The `User` schema defines a `toJSON` transform that strips `passwordHash` and `__v` prior to sending any user document to the client.

---

### 3.2 `SkillOffers` Collection

| Field | BSON / Mongoose Type | Required | Constraints & Defaults | Description |
|---|---|:---:|---|---|
| `_id` | `ObjectId` | Yes | Auto-generated | Unique identifier for the skill offer. |
| `title` | `String` | Yes | `trim: true, maxlength: 100` | Title of the skill offered (e.g., "Conversational Spanish Practice"). |
| `description` | `String` | Yes | `trim: true, maxlength: 1000` | In-depth description of session curriculum, prerequisites, or topics. |
| `category` | `String` | Yes | `enum: CATEGORIES` | Must match one of 8 valid categories: `Music`, `Languages`, `Tech`, `Cooking`, `Crafts`, `Fitness`, `Academic`, `Other`. |
| `owner` | `ObjectId` | Yes | `ref: 'User'` | Reference to the `User` document of the instructor offering the skill. |
| `createdAt` | `Date` | Yes | Auto-generated (`timestamps: true`) | Timestamp when the offer was published. |
| `updatedAt` | `Date` | Yes | Auto-generated (`timestamps: true`) | Timestamp when the offer was last updated. |

---

### 3.3 `SessionRequests` Collection

| Field | BSON / Mongoose Type | Required | Constraints & Defaults | Description |
|---|---|:---:|---|---|
| `_id` | `ObjectId` | Yes | Auto-generated | Unique identifier for the session request. |
| `offer` | `ObjectId` | Yes | `ref: 'SkillOffer'` | Reference to the `SkillOffer` being requested. |
| `requester` | `ObjectId` | Yes | `ref: 'User'` | Reference to the `User` requesting the learning session (the learner). |
| `provider` | `ObjectId` | Yes | `ref: 'User'` | Reference to the `User` teaching the skill (the instructor). |
| `hours` | `Number` | Yes | `min: 1, max: 3, integer` | Duration of the session in whole hours (1, 2, or 3). |
| `message` | `String` | Yes | `trim: true, maxlength: 500` | Introductory message and proposed session timing from the requester. |
| `status` | `String` | Yes | `enum: REQUEST_STATUS, default: 'pending'` | Current state: `pending`, `accepted`, `declined`, `cancelled`, or `completed`. |
| `createdAt` | `Date` | Yes | Auto-generated (`timestamps: true`) | Timestamp when the request was initiated. |
| `updatedAt` | `Date` | Yes | Auto-generated (`timestamps: true`) | Timestamp when status was last transitioned. |

---

### 3.4 `LedgerEntries` Collection

| Field | BSON / Mongoose Type | Required | Constraints & Defaults | Description |
|---|---|:---:|---|---|
| `_id` | `ObjectId` | Yes | Auto-generated | Unique identifier for the ledger transaction. |
| `type` | `String` | Yes | `enum: ['signup', 'session']` | Indicates the source of hours: `signup` (grant) or `session` (transfer). |
| `from` | `ObjectId` | No | `ref: 'User'` | User debit account. **Omitted on signup entries; never null**. |
| `to` | `ObjectId` | Yes | `ref: 'User'` | User credit account receiving the hours. |
| `hours` | `Number` | Yes | `min: 1, integer` | Number of hours transferred in this transaction. |
| `request` | `ObjectId` | No | `ref: 'SessionRequest'` | Linked session request ID. **Omitted on signup entries; never null**. |
| `createdAt` | `Date` | Yes | Auto-generated (`timestamps: true`) | Timestamp when the ledger entry was written. |
| `updatedAt` | `Date` | Yes | Auto-generated (`timestamps: true`) | Timestamp of ledger write. |

---

## 4. Relationships Between Collections

1. **User to SkillOffers (1:N)**:
   - A single `User` can publish multiple `SkillOffer` documents.
   - Each `SkillOffer` belongs to exactly one `owner` (`User`).
2. **SkillOffer to SessionRequests (1:N)**:
   - A `SkillOffer` can have multiple `SessionRequest` interactions over time.
   - Each `SessionRequest` references the specific `SkillOffer` for which it was created.
3. **User to SessionRequests (1:N, Dual Association)**:
   - Each `SessionRequest` references two distinct users:
     - `requester`: The student spending hours.
     - `provider`: The instructor earning hours.
4. **SessionRequest to LedgerEntry (1:0..1)**:
   - An accepted `SessionRequest` produces **at most one** `LedgerEntry` upon completion.
   - Cancelled or declined requests produce zero ledger entries.
5. **User to LedgerEntries (1:N, Dual Association)**:
   - A `User` appears as `to` on all ledger entries where they received hours.
   - A `User` appears as `from` on all ledger entries where they spent hours.

---

## 5. MongoDB References and Denormalization Strategy

### Why `provider` is Copied onto `SessionRequest`
In a normalized schema, one could omit `provider` from `SessionRequest` and look up the instructor via `request.offer.owner`. SkillSwap intentionally denormalizes and stores `provider: offer.owner` directly on the request document for two critical reasons:
1. **Historical Immutability**: If an instructor later transfers ownership or deletes/modifies the original `SkillOffer`, the session request preserves an immutable record of who the instructor was.
2. **Query Performance ($O(1)$ Indexing)**: Fetching incoming requests requires querying `{ provider: userId }`. By having `provider` indexed directly on `SessionRequests`, MongoDB fulfills incoming request lookups in $O(1)$ indexed time without needing expensive `$lookup` joins across the `SkillOffers` collection.

---

## 6. Collection Relationship Diagram (Mermaid ERD)

```mermaid
erDiagram
    USERS ||--o{ SKILL_OFFERS : "publishes (owner)"
    USERS ||--o{ SESSION_REQUESTS : "creates (requester)"
    USERS ||--o{ SESSION_REQUESTS : "receives (provider)"
    SKILL_OFFERS ||--o{ SESSION_REQUESTS : "is requested for"
    USERS ||--o{ LEDGER_ENTRIES : "pays hours (from)"
    USERS ||--o{ LEDGER_ENTRIES : "earns hours (to)"
    SESSION_REQUESTS ||--o| LEDGER_ENTRIES : "generates upon completion"

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string bio
        date createdAt
        date updatedAt
    }

    SKILL_OFFERS {
        ObjectId _id PK
        string title
        string description
        string category
        ObjectId owner FK
        date createdAt
        date updatedAt
    }

    SESSION_REQUESTS {
        ObjectId _id PK
        ObjectId offer FK
        ObjectId requester FK
        ObjectId provider FK
        int hours
        string message
        string status
        date createdAt
        date updatedAt
    }

    LEDGER_ENTRIES {
        ObjectId _id PK
        string type
        ObjectId from FK "optional"
        ObjectId to FK
        int hours
        ObjectId request FK "optional, partial unique"
        date createdAt
        date updatedAt
    }
```

---

## 7. Example JSON Documents for Each Collection

### 7.1 `Users` Document
```json
{
  "_id": { "$oid": "67484a1e9c1d2e3f4a5b6c01" },
  "name": "Mia Jenkins",
  "email": "mia.jenkins@example.com",
  "bio": "Enthusiastic beginner in Spanish and Acoustic Guitar.",
  "createdAt": { "$date": "2026-11-28T07:15:00.000Z" },
  "updatedAt": { "$date": "2026-11-28T07:15:00.000Z" }
}
```
*(Note: `passwordHash` is excluded via schema projection).*

### 7.2 `SkillOffers` Document
```json
{
  "_id": { "$oid": "67484b2a9c1d2e3f4a5b6c02" },
  "title": "Acoustic Guitar Lessons for Beginners",
  "description": "Learn basic chords, fingerpicking patterns, and rhythm fundamentals in a relaxed setting.",
  "category": "Music",
  "owner": { "$oid": "67484a1e9c1d2e3f4a5b6c05" },
  "createdAt": { "$date": "2026-11-28T07:20:00.000Z" },
  "updatedAt": { "$date": "2026-11-28T07:20:00.000Z" }
}
```

### 7.3 `SessionRequests` Document
```json
{
  "_id": { "$oid": "67484c3b9c1d2e3f4a5b6c03" },
  "offer": { "$oid": "67484b2a9c1d2e3f4a5b6c02" },
  "requester": { "$oid": "67484a1e9c1d2e3f4a5b6c01" },
  "provider": { "$oid": "67484a1e9c1d2e3f4a5b6c05" },
  "hours": 1,
  "message": "Hi Raj, I would love to learn acoustic guitar chords this weekend!",
  "status": "completed",
  "createdAt": { "$date": "2026-11-28T07:30:00.000Z" },
  "updatedAt": { "$date": "2026-11-28T08:00:00.000Z" }
}
```

### 7.4 `LedgerEntries` Documents

#### Example A: Initial Registration Grant (`signup`)
Notice that `from` and `request` are completely omitted from the document:
```json
{
  "_id": { "$oid": "67484a1e9c1d2e3f4a5b6c10" },
  "type": "signup",
  "to": { "$oid": "67484a1e9c1d2e3f4a5b6c01" },
  "hours": 2,
  "createdAt": { "$date": "2026-11-28T07:15:00.000Z" },
  "updatedAt": { "$date": "2026-11-28T07:15:00.000Z" }
}
```

#### Example B: Session Completion Settlement (`session`)
```json
{
  "_id": { "$oid": "67484e5f9c1d2e3f4a5b6c20" },
  "type": "session",
  "from": { "$oid": "67484a1e9c1d2e3f4a5b6c01" },
  "to": { "$oid": "67484a1e9c1d2e3f4a5b6c05" },
  "hours": 1,
  "request": { "$oid": "67484c3b9c1d2e3f4a5b6c03" },
  "createdAt": { "$date": "2026-11-28T08:00:00.000Z" },
  "updatedAt": { "$date": "2026-11-28T08:00:00.000Z" }
}
```

---

## 8. Balance Calculation Logic

The balance is calculated dynamically via MongoDB aggregation over the `ledgerentries` collection:

```javascript
export const computeBalance = async (userId) => {
  const userObjectId = typeof userId === 'string' 
    ? new mongoose.Types.ObjectId(userId) 
    : userId;

  const results = await LedgerEntry.aggregate([
    // Stage 1: Match all entries where the user is either sender or recipient
    {
      $match: {
        $or: [
          { to: userObjectId },
          { from: userObjectId }
        ]
      }
    },
    // Stage 2: Group and calculate net balance and sub-totals
    {
      $group: {
        _id: null,
        balance: {
          $sum: {
            $cond: [
              { $eq: ['$to', userObjectId] },
              '$hours',
              { $multiply: ['$hours', -1] }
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
  ]);

  if (!results || results.length === 0) {
    return { balance: 0, totalEarned: 0, totalSpent: 0 };
  }

  return {
    balance: results[0].balance || 0,
    totalEarned: results[0].totalEarned || 0,
    totalSpent: results[0].totalSpent || 0,
  };
};
```

---

## 9. Ledger Transaction Workflow

```mermaid
flowchart TD
    Start([User Registration]) --> GrantSignup[Insert User Document]
    GrantSignup --> WriteSignupLedger["Insert LedgerEntry (type: 'signup', to: user, hours: 2)"]
    WriteSignupLedger --> Ready([User has 2 Available Hours])

    Ready --> ReqSession["User Requests Session (hours: H)"]
    ReqSession --> PreCheck{"User Balance >= H?"}
    PreCheck -- No --> RejectReq[Return 409 Conflict]
    PreCheck -- Yes --> SaveReq["Create SessionRequest (status: 'pending')"]

    SaveReq --> ProviderAction{"Provider Action"}
    ProviderAction -- Decline --> DeclineStatus["Update status: 'declined'"]
    ProviderAction -- Accept --> AcceptStatus["Update status: 'accepted'"]

    AcceptStatus --> CompleteAction{"Requester Confirms Completion"}
    CompleteAction --> CheckBalanceAgain{"Requester Balance >= H?"}
    CheckBalanceAgain -- No --> RejectComplete[Return 409 Conflict]
    CheckBalanceAgain -- Yes --> WriteSessionLedger["Insert LedgerEntry (type: 'session', from: req, to: prov, hours: H, request: reqId)"]
    
    WriteSessionLedger -- Duplicate Key 11000 --> RejectDuplicate[Return 409: Already Completed]
    WriteSessionLedger -- Success --> MarkComplete["Update SessionRequest status: 'completed'"]
    MarkComplete --> End([Balances Updated Automatically via Ledger])
```

---

## 10. Important Validation Rules and Indexes

### Database Indexes

1. **`users.email` Index**:
   ```javascript
   userSchema.index({ email: 1 }, { unique: true });
   ```
   Guarantees that no two accounts share the same email address at the database engine level.

2. **`ledgerentries.request` Partial Unique Index**:
   ```javascript
   ledgerEntrySchema.index(
     { request: 1 },
     {
       unique: true,
       partialFilterExpression: { request: { $type: 'objectId' } },
     }
   );
   ```
   **Why this index is critical**:
   - For `type: 'signup'`, `request` is omitted. Without the `partialFilterExpression`, MongoDB would index multiple `null` values and fail with duplicate key collisions on the second user registration.
   - For `type: 'session'`, `request` contains a valid `ObjectId`. This index ensures that **only one ledger entry can ever point to a given session request**, preventing accidental double credit transfers even if double-clicks occur.

3. **Startup Synchronization**:
   On application startup, `src/server.js` executes:
   ```javascript
   await LedgerEntry.syncIndexes();
   ```
   Ensuring that indexes are built and synchronized before handling traffic.

---

## 11. Database Integrity Considerations

1. **Absence of Multi-Document Transactions**:
   Local standalone MongoDB instances do not support replica set transactions. SkillSwap achieves strict ACID-like transactional safety through:
   - **Rollback on Registration**: If writing the initial signup ledger entry fails, the application catch block explicitly deletes the newly inserted user and responds with 500.
   - **Atomic Conditional Updates**: `findOneAndUpdate({ _id, status: 'accepted' }, ...)` ensures that concurrent requests cannot both transition a request state.
   - **Engine-Level Unique Indexes**: The unique partial index on `LedgerEntry.request` serves as an atomic lock against duplicate settlements.
2. **Field Omission vs Null**:
   For `signup` ledger entries, the fields `from` and `request` are completely omitted rather than set to `null` to comply cleanly with MongoDB partial index expressions.
3. **No Cascading Deletion of Completed Sessions**:
   Deleting a `SkillOffer` is blocked if any active (`pending` or `accepted`) request exists. Completed session records and ledger entries remain preserved forever as historical financial audits.

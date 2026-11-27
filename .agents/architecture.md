# PassEntry System Architecture — Approved

**Project:** Ascent Labs Level 3, Option B — PassEntry  
**Status:** Approved by the user with the change to use plain JavaScript instead of TypeScript; the frontend foundation and backend foundation are implemented, while responsive browser verification and later workflow phases remain pending.  
**Requirements basis:** `AGENTS.md`, `.agents/project-spec.md`, and `docs/requirements-checklist.md`.

## 1. Architecture goals and constraints

- Deliver a responsive event ticketing application using the required React, Node.js, and MongoDB stack.
- Keep payment, ticket issuance, event capacity, and check-in decisions authoritative on the server.
- Make duplicate registration and concurrent capacity/check-in races safe.
- Keep secrets outside source control; use payment test mode only.
- Deploy an actual HTTPS application with production-suitable image storage.
- Keep provider-specific code behind small adapters so the payment and image storage choices can be finalized independently.

## 2. Proposed technology choices

| Area | Proposal | Status / rationale |
|---|---|---|
| Frontend | React + JavaScript (ES modules) + Vite; React Router; feature-oriented components; query/cache layer for API data | Proposed supporting stack; React is mandatory. Use plain JavaScript, not TypeScript. |
| Backend | Node.js + JavaScript (ES modules) + Express; REST JSON API; runtime schema validation middleware | Proposed supporting stack; Node.js is mandatory. Use plain JavaScript, not TypeScript. |
| Database | MongoDB + Mongoose; managed MongoDB deployment configured as a replica set | MongoDB is mandatory. Replica set enables transactions for capacity/payment state coordination. |
| Authentication | Mongo-backed server sessions in HttpOnly cookies; Argon2id password hashes; CSRF protection | Proposed. Avoids browser-accessible bearer tokens and supports revocation. |
| Payment | Provider adapter with Razorpay test mode as the initial candidate | PDF gives Razorpay as an example; `AGENTS.md` says subject to approval. No gateway is selected yet. |
| Event images | API validates and streams image files to a production object-storage adapter; CDN/public read URL stored with event | Provider and cost are unresolved. Do not store image bytes in MongoDB. |
| QR | Cryptographically random opaque ticket token; QR encodes a versioned verification URL/token; database stores token hash | Proposed design prevents trusting QR claims and avoids exposing personal/payment data. |
| Deployment | Static React build + Node API behind same-origin HTTPS routing; managed MongoDB and object storage | Provider/domain are unresolved. Same-origin `/api` routing simplifies secure cookie and CSRF handling. |

Supporting libraries remain subject to dependency review when implementation begins. These are architecture decisions, not claims of installed dependencies.

## 3. Folder structure

Proposed monorepo layout:

```text
PassEntry/
├── apps/
│   ├── web/
│   │   └── src/
│   │       ├── app/                 # router, providers, global error boundary
│   │       ├── components/          # shared accessible UI components
│   │       ├── features/
│   │       │   ├── auth/
│   │       │   ├── events/          # discovery, detail, event cards
│   │       │   ├── registrations/   # checkout and payment status
│   │       │   ├── tickets/         # My Tickets, QR display
│   │       │   └── admin/           # dashboard, event and registration tools
│   │       ├── lib/                 # API client, config, formatters
│   │       ├── routes/
│   │       └── styles/
│   └── api/
│       └── src/
│           ├── app.js               # Express composition
│           ├── config/              # validated environment configuration
│           ├── middleware/           # auth, roles, CSRF, validation, errors
│           ├── modules/
│           │   ├── auth/
│           │   ├── events/
│           │   ├── registrations/
│           │   ├── payments/
│           │   ├── tickets/
│           │   ├── uploads/
│           │   └── admin/
│           ├── models/               # Mongoose models and indexes
│           ├── providers/
│           │   ├── payments/         # provider interface + selected gateway
│           │   └── storage/          # object storage interface + adapter
│           ├── jobs/                 # expire unpaid reservations
│           └── lib/                  # logger, errors, crypto, database
├── packages/
│   └── shared/                       # shared runtime validation schemas and constants
├── docs/
│   ├── api-documentation.md
│   ├── requirements-checklist.md
│   ├── testing-report.md
│   └── deployment-guide.md
├── .agents/
│   ├── architecture.md
│   ├── project-spec.md
│   └── progress.md
├── .env.example                      # names and safe placeholders only
├── README.md
└── package.json                      # workspace scripts (to be created during implementation)
```

Use JavaScript source files (`.js`/`.jsx`) across frontend and backend; do not introduce TypeScript files or a TypeScript build step. Share runtime validation schemas and constants where practical, and use JSDoc for editor hints without compiling types. The layout is a proposal; no directories or source files above have been created by this architecture task.

## 4. React frontend architecture

- Use route-level pages composed from feature modules; keep admin and student layouts distinct while reusing accessible controls, forms, event cards, status banners, and loading/empty/error states.
- Suggested routes:
  - Public: `/`, `/events`, `/events/:slug`, `/login`, `/register`.
  - Student (authenticated): `/checkout/:eventId`, `/payment/:registrationId`, `/my-tickets`, `/tickets/:ticketId`.
  - Admin (authenticated and role-guarded for navigation): `/admin`, `/admin/events/new`, `/admin/events/:eventId`, `/admin/registrations`, `/admin/scan`.
- Route guards improve navigation only; every protected operation is independently authorized by the API.
- A centralized API client uses same-origin `/api/v1`, includes credentials, handles JSON/error envelopes, and fetches/attaches a CSRF token for state-changing requests.
- Treat the payment provider checkout as an external interaction. Its client callback only asks the backend to refresh status; it never establishes payment success.
- QR display is generated from the server-issued ticket token/verification URL and is shown only after ticket issuance. Do not include user email, payment details, or mutable event claims in the QR.
- Use accessible labels, keyboard-operable controls, responsive layouts, and camera-permission fallback for manual token entry.

## 5. Node.js backend architecture

Layer requests as **router → authentication/authorization → request validation → controller → domain service → repository/model/provider**. Use runtime validation schemas for request and response boundaries. Domain services own state transitions and transactions; controllers translate HTTP input/output and do not contain payment or capacity rules.

- `auth`: registration/login/logout/current-session and CSRF-token handling.
- `events`: public listing/detail and admin create/edit/publish/archive operations.
- `registrations`: reserve one seat, prevent duplicate active registration, expose the current student's status.
- `payments`: create provider checkout/order, process signed webhooks, verify return state, and reconcile idempotently.
- `tickets`: issue after eligibility, list/display a student's tickets, validate QR and perform atomic check-in.
- `uploads`: validate image type/content/size and store through an object-storage adapter.
- `admin`: registration lists, pagination/filters, dashboard counts, and scan workflow.
- Global middleware: security headers, request size limits, rate limits on auth/payment/scan, structured request IDs, schema validation, safe error responses, and centralized logging without secrets or QR tokens.
- API version prefix: `/api/v1`. Health endpoints expose service readiness without leaking configuration.

## 6. MongoDB schema and relationships

All documents use MongoDB `ObjectId` IDs, `createdAt`/`updatedAt`, and explicit enum/state validation. Store money as integer minor units (for INR, paise) and currency as an ISO currency code; the currency choice must be confirmed before implementation.

### `User`

```text
_id, name, email (normalized, unique), passwordHash,
role: "student" | "admin", status: "active" | "disabled",
createdAt, updatedAt, lastLoginAt
```

Public sign-up always assigns `student`; it cannot accept `role`. Admin accounts are provisioned outside public sign-up (operator-controlled seed/invite process to be defined). Do not expose password hashes.

### `Event`

```text
_id, title, slug (unique), description, venue,
startsAt, endsAt, timezone, registrationOpensAt?, registrationClosesAt?,
capacity, reservedCount, confirmedCount,
priceMinor, currency, image { storageKey, publicUrl, contentType },
status: "draft" | "published" | "cancelled" | "archived",
createdBy -> User, createdAt, updatedAt, version
```

`reservedCount` covers active unpaid reservations; `confirmedCount` covers paid/free confirmed registrations. Enforce `reservedCount + confirmedCount <= capacity` in a MongoDB transaction. The exact reservation expiry and event field rules remain open.

### `Registration`

```text
_id, eventId -> Event, userId -> User,
status: "pending_payment" | "confirmed" | "cancelled" | "expired" | "refunded",
quantity (initial proposal: 1), amountMinor, currency,
reservationExpiresAt, paymentId? -> Payment,
ticketId? -> Ticket, createdAt, updatedAt
```

Create a unique compound index on `{ eventId, userId }` for the single-registration-per-student assumption. If multiple tickets/registrations per event are desired, that key and quantity semantics must be revised before implementation. Reservation expiry worker atomically marks still-pending records expired and releases capacity.

### `Payment`

```text
_id, registrationId -> Registration, provider, providerOrderId,
providerPaymentId?, amountMinor, currency,
status: "created" | "authorized" | "captured" | "failed" | "refunded",
signatureVerifiedAt?, webhookEventIds[], failureCode?,
createdAt, updatedAt
```

Unique indexes on `{ provider, providerOrderId }` and, when present, `{ provider, providerPaymentId }`. Never store card data or provider secrets. Webhook event identifiers are deduplicated for idempotency.

### `Ticket`

```text
_id, registrationId -> Registration (unique), eventId -> Event, userId -> User,
tokenHash (unique), status: "valid" | "checked_in" | "revoked",
issuedAt, checkedInAt?, checkedInBy? -> User, revokedAt?, createdAt
```

Generate a high-entropy random token at issuance and store only a one-way hash. Unique `tokenHash` index enables lookup. The QR contains an opaque token/versioned verification URL only; server-side lookup is authoritative.

### `Session` and image metadata

- Session records are stored in a Mongo-backed session collection with TTL expiry; cookies carry only an unguessable session identifier.
- Event image metadata stays on `Event`; bytes live in object storage. If image ownership/reuse is needed later, a separate `MediaAsset` collection can be added.

### Relationship diagram

```mermaid
erDiagram
  USER ||--o{ EVENT : creates
  USER ||--o{ REGISTRATION : places
  EVENT ||--o{ REGISTRATION : receives
  REGISTRATION ||--o| PAYMENT : has
  REGISTRATION ||--o| TICKET : issues
  USER ||--o{ TICKET : owns
  EVENT ||--o{ TICKET : admits
  USER ||--o{ TICKET : checks_in
  USER {
    ObjectId id
    string email
    string role
  }
  EVENT {
    ObjectId id
    string slug
    int capacity
    int reservedCount
    int confirmedCount
    int priceMinor
  }
  REGISTRATION {
    ObjectId id
    ObjectId eventId
    ObjectId userId
    string status
    int amountMinor
  }
  PAYMENT {
    ObjectId id
    ObjectId registrationId
    string providerOrderId
    string status
  }
  TICKET {
    ObjectId id
    ObjectId registrationId
    string tokenHash
    string status
  }
```

### Transaction boundaries and indexes

- Registration reservation transaction: verify event is published/open, available capacity, and no duplicate active registration; increment `reservedCount`; create pending registration. MongoDB replica-set transactions are required for this strategy.
- Successful payment transaction: verify provider payment/signature and amount; idempotently mark payment captured and registration confirmed; decrement reserved/increment confirmed; create one ticket. A retry must return the same outcome without issuing another ticket.
- Expiry transaction: conditionally expire a still-pending registration whose reservation deadline elapsed; decrement reserved count once.
- Check-in operation: a single conditional update from valid to checked-in; only one concurrent request can match and succeed.
- Add indexes for public event discovery (`status`, `startsAt`), unique event slug, registration event/user uniqueness, registration event/status pagination, payment provider IDs, ticket token hash, and TTL sessions.

## 7. Authentication and admin authorization

1. Registration accepts name, email, and password; normalize email, validate input, hash password with Argon2id, and always assign `student` server-side.
2. Login verifies the hash and creates a fresh server-side session. Send the session ID in a `Secure`, `HttpOnly`, `SameSite=Lax` cookie (use `Strict` if provider checkout and navigation allow it); rotate session ID after login/privilege change.
3. Protect state-changing requests with a CSRF token plus same-origin `Origin`/`Referer` validation. Configure exact trusted origins; do not use wildcard credentialed CORS.
4. Logout invalidates the server session and clears cookie. Disabled users cannot create new sessions or use existing sessions.
5. Authentication middleware resolves the session to an active user. Admin routes then require `role === "admin"` on the server.
6. Public registration never accepts a role. Admin provisioning must use an explicit operator-controlled process, not a client form or public endpoint.
7. Rate-limit login, registration, password attempts, payment actions, and ticket scans; return generic auth failure messages and log security events without passwords/session IDs.

## 8. Event management

- Public users can browse published, non-cancelled events and view event detail.
- An authenticated admin may create drafts, edit event details/image/capacity/price, publish, cancel, and archive.
- Validate start/end times, nonnegative price, positive capacity, slug uniqueness, permitted status transitions, and image ownership.
- Do not reduce capacity below already reserved plus confirmed registrations. Cancellation/refund handling is an open product policy; architecture records status but does not automate refunds unless approved.
- Admin registration lists are paginated and filterable by event/status; student contact data is restricted to authorized admins and necessary UI fields.

## 9. Student registration and capacity

- Student must be authenticated; only one active registration per student/event under the proposed unique constraint.
- Create a pending reservation transactionally. If sold out or closed, return a conflict response without creating a payment order.
- Reservation has a finite expiry window; checkout start, reservation duration, and release policy require approval.
- Free-event path (if supported): confirm registration and issue ticket within one transaction; whether free events are allowed is unresolved.
- Paid-event path: create provider order for the server-calculated amount and link it to the pending registration. Never trust a client-supplied amount or successful return URL.

## 10. Image upload

- Admin-only upload endpoint accepts a bounded multipart image, validates extension, declared MIME, file signature, dimensions, and size; reject SVG/HTML and unsupported formats to reduce script risks.
- Stream to object storage using a server-side adapter; use random storage keys, prevent path traversal, and do not persist file bytes in MongoDB.
- Return metadata only after successful storage, then attach to the event through a validated event edit/create request. Clean up orphaned uploads by a controlled retention job.
- Serve through HTTPS/CDN with safe content headers. Storage provider, size/dimension limits, and image retention policy remain to be chosen.

## 11. Payment processing

Proposed state flow:

```text
Registration pending_payment
  -> Payment created + provider test order
  -> provider checkout
  -> signed webhook / server-side verification
  -> Payment captured + Registration confirmed + Ticket issued (transaction)
```

- The browser callback is only a user experience signal. Server verifies webhook signature over the exact raw request body using a test secret, and validates order ID, payment ID, amount, currency, and expected registration.
- Webhook processing is idempotent by provider event/payment ID. A browser status endpoint reads the backend's persisted state; it cannot mark success.
- Failed/abandoned/expired payments do not receive a ticket. Pending reservation expires and capacity is released once.
- Store provider IDs, status, amount, currency, signature verification time, and safe failure codes only. Never collect or store card details.
- Start in test mode and keep live mode disabled. Razorpay is a candidate pending the user approval required by `AGENTS.md`.
- Reconciliation/manual recovery procedures and refund behavior are not yet specified.

### Payment workflow

```mermaid
sequenceDiagram
  actor Student
  participant Web as React web
  participant API as Node API
  participant DB as MongoDB
  participant PG as Payment provider (test)
  Student->>Web: Select event and register
  Web->>API: POST registration
  API->>DB: Reserve capacity + create pending registration (transaction)
  API-->>Web: Registration ID and expiry
  Web->>API: POST payment order
  API->>PG: Create test order using server amount
  PG-->>API: Provider order ID
  API->>DB: Save payment/order mapping
  API-->>Web: Checkout details
  Web->>PG: Complete test checkout
  PG-->>API: Signed webhook
  API->>API: Verify signature and payment/order/amount
  API->>DB: Idempotent transaction: confirm, adjust counters, issue ticket
  Web->>API: GET payment/registration status
  API-->>Web: Persisted state and ticket availability
```

## 12. QR ticket generation and verification

- Issue one ticket only after a registration is confirmed; transaction and unique registration index prevent duplicates.
- Generate a cryptographically random opaque token; persist only its hash. QR rendering can be performed by the client from the one-time ticket response or server response, but raw token must not be logged. The final delivery/retrieval behavior needs a secure UX decision.
- Ticket details page requires student ownership. Admin scan endpoint accepts the opaque QR token and returns only the minimum event/ticket status necessary.
- Scanner requires an authenticated admin. Manual token entry remains available if camera access is denied/unavailable.
- Verification checks token hash, ticket state, event state/time policy, and user/admin authority. Never accept attendee/event claims from QR payload alone.
- Atomic check-in update filters on `{ tokenHash, status: "valid", checkedInAt: null }`; first request succeeds, later/concurrent requests return already-used. Record checker and timestamp.
- Invalid, revoked, unknown, expired/unissued, and already-checked-in results have explicit UI outcomes without revealing unrelated user data.

### Ticket verification workflow

```mermaid
sequenceDiagram
  actor Admin
  participant Scan as React admin scanner
  participant API as Node API
  participant DB as MongoDB
  Admin->>Scan: Open scanner (authenticated admin)
  Scan->>Scan: Read QR token or accept manual entry
  Scan->>API: POST /admin/tickets/verify with token
  API->>API: Authenticate and authorize admin
  API->>DB: Find ticket by hash; validate event/status
  alt Valid and unused
    API->>DB: Atomic valid-to-checked_in update
    DB-->>API: One record updated
    API-->>Scan: Valid; checked in with event summary
  else Already used or invalid
    API-->>Scan: Already checked in / invalid / revoked
  end
```

## 13. API endpoint documentation (proposed)

Base path: `/api/v1`. JSON responses use `{ data: ..., error: null }` on success and `{ data: null, error: { code, message, details? } }` on failure. Use standard HTTP status codes; validate request bodies/query parameters. Authenticated requests use the session cookie and CSRF token where required.

### Session and auth

| Method and path | Access | Purpose |
|---|---|---|
| `POST /auth/register` | Public, rate limited | Create student account; never allows client-selected role. |
| `POST /auth/login` | Public, rate limited | Verify credentials and create rotated session. |
| `POST /auth/logout` | Authenticated + CSRF | Revoke current session. |
| `GET /auth/me` | Public/session-aware | Return safe current-user summary or unauthenticated state. |
| `GET /auth/csrf` | Public/session-aware | Create/return CSRF token bound to the session. |

### Events and images

| Method and path | Access | Purpose |
|---|---|---|
| `GET /events` | Public | Paginated published event list; supports bounded search/date filters. |
| `GET /events/:slug` | Public | Published event detail and availability summary. |
| `POST /admin/events` | Admin + CSRF | Create event draft. |
| `PATCH /admin/events/:eventId` | Admin + CSRF | Update permitted event fields; enforce capacity rules. |
| `POST /admin/events/:eventId/publish` | Admin + CSRF | Publish validated event. |
| `POST /admin/events/:eventId/cancel` | Admin + CSRF | Cancel event; refund policy is not implied. |
| `POST /admin/uploads/event-image` | Admin + CSRF | Validate and store event image; returns safe media metadata. |

### Registrations and payments

| Method and path | Access | Purpose |
|---|---|---|
| `POST /events/:eventId/registrations` | Student + CSRF | Reserve capacity and create pending registration; duplicate/sold-out returns conflict. |
| `GET /registrations/me` | Student | List own registrations and payment/ticket state. |
| `GET /registrations/:registrationId` | Owner or admin | Read registration state; prevent IDOR by ownership check. |
| `POST /registrations/:registrationId/payment-order` | Owner + CSRF | Create test provider order for server-stored amount. |
| `GET /registrations/:registrationId/payment-status` | Owner or admin | Read persisted payment state. |
| `POST /payments/webhooks/:provider` | Provider signature verified | Process raw signed webhook idempotently; no browser auth. |

### Tickets and admin operations

| Method and path | Access | Purpose |
|---|---|---|
| `GET /tickets/me` | Student | List only tickets belonging to current student. |
| `GET /tickets/:ticketId` | Owner or admin | Retrieve safe ticket display data and QR issuance material under approved UX. |
| `GET /admin/dashboard` | Admin | Registration/event counts and bounded summary metrics. |
| `GET /admin/events/:eventId/registrations` | Admin | Paginated/filterable registration list. |
| `POST /admin/tickets/verify` | Admin + CSRF | Resolve opaque QR token and atomically check in once. |
| `GET /health/live` | Public | Process liveness only. |
| `GET /health/ready` | Public/internal | Readiness including database connectivity, with no secrets/config leakage. |

### Core request/response semantics

- Registration success returns `201` and safe registration state; duplicate active registration or unavailable capacity returns `409`.
- Payment-order endpoint returns only provider checkout fields needed by the approved frontend integration; it never returns provider secrets.
- Webhook returns success only after valid signature and durable idempotent handling; invalid signatures are rejected and logged safely.
- Ticket verification returns a typed result such as `checked_in`, `already_checked_in`, `invalid`, or `revoked`; successful check-in is `200`, malformed/unknown token may be `404` or a deliberately generic invalid result.
- Lists use bounded `limit` and cursor/page pagination; never expose password hashes, raw session values, payment secrets, or unrelated personal data.

## 14. Student workflow

1. Browse public event list/detail.
2. Register/sign in as a student.
3. Choose an event and submit registration.
4. Server validates event state, duplicate status, and capacity; reserves a seat and returns pending registration with expiry.
5. For a paid event, request a payment order and complete provider test checkout. For a free event, use the approved direct-confirmation path if free events are enabled.
6. Frontend polls/refreshes persisted payment status. Only server verification transitions registration to confirmed.
7. Open My Tickets and display the issued QR ticket; pending or failed payment has no valid ticket.

## 15. Admin workflow

1. Operator provisions an admin account through a controlled process; admin signs in.
2. Create event draft with details, schedule, venue, capacity, price, and optional image.
3. Edit and publish the event; server validates fields and capacity.
4. View dashboard and paginated/filterable registrations.
5. Open scanner, grant camera access if desired, or use manual token entry.
6. Review a bounded event/ticket result and confirm check-in; server records the first successful scan atomically.

## 16. Deployment architecture

```mermaid
flowchart LR
  Browser[Student/Admin browser]
  Edge[HTTPS edge / reverse proxy]
  Web[React static build]
  API[Node.js API service]
  Mongo[(Managed MongoDB replica set)]
  Store[Object storage + CDN]
  Pay[Payment provider test mode]
  Browser -->|HTTPS| Edge
  Edge --> Web
  Edge -->|/api/v1| API
  API --> Mongo
  API --> Store
  Pay -->|signed webhook over HTTPS| API
  API -->|create test order| Pay
```

- Use a single HTTPS origin where practical: serve the React app and proxy `/api` to Node. This simplifies secure cookies and avoids broad CORS rules.
- Keep frontend and API stateless except for Mongo-backed sessions; deploy multiple API instances only after session and job behavior is safe.
- Run reservation-expiry work as a single elected worker/managed scheduled job using conditional database updates, so multiple instances cannot release the same reservation twice.
- Use managed MongoDB with replica-set transactions, TLS, least-privilege credentials, backups, and network restrictions.
- Store images in production object storage; use a CDN for read delivery. Keep payment secrets, session secret, database URI, and storage credentials in deployment secret configuration.
- Configure separate test/staging and production environments; payment provider remains test mode for this project. Set strict trusted origins, secure cookies, HTTPS, request limits, logs/alerts, backups, and health checks.
- Hosting vendor, region, DNS/domain, object-storage vendor, and deployment topology remain undecided. Do not create paid resources or deploy production without the required approval.

## 17. Decisions still requiring confirmation

The architecture keeps these items explicit rather than treating assumptions as approved product rules:

- Payment gateway: Razorpay test mode is approved; live payments are out of scope.
- Event currency (INR assumed only in examples), free-event support, cancellation/refund policy, ticket quantity per student, and registration rules.
- Reservation timeout and behavior when a payment webhook arrives after expiry.
- Admin account provisioning and whether multiple admin roles/scopes are needed.
- Hosting vendor/domain, managed MongoDB provider, and their costs/ownership. Cloudinary free offering is selected for production images but account setup/live test is pending.
- Image formats, size/dimension limits, and event image retention policy.
- Whether QR material is returned once at issuance or re-derived through a protected ticket endpoint.
- Ascent Labs repository task-number convention and official submission form URL remain outside architecture and must not be guessed.

## 18. Approval record

The user approved the architecture with one change: use plain JavaScript, not TypeScript, for both frontend and backend. The user later approved Razorpay test mode and selected the free image-storage option (Cloudinary). Implementation is underway; deployment and live external provider checks remain pending.

## 19. Backend foundation decisions

- Free-event registration confirms one student atomically with event capacity and ticket issue. Paid registration uses the approved test-mode workflow in section 20.
- Registration is limited to one attendee per student per event, with a unique event/student index.
- Development uploads use local disk; production uploads use the Cloudinary adapter once configured.

## 20. Approved implementation decisions and current implementation

- The user approved Razorpay **test mode only**. Orders are created by the API from event price/currency and duplicate pending requests reuse the existing order. The browser callback is checked with the Razorpay order/payment signature and the API independently fetches the payment to require `captured`. Signed Razorpay webhooks use raw-body HMAC and are idempotent by event ID; a later captured event can recover an earlier failure. Checkout failure events are verified by fetching provider state. Checkout cancellation checks order payments before releasing its seat; repeated cancellation and verification are idempotent.
- Paid registrations reserve one seat for 15 minutes. A server worker expires pending reservations and releases capacity. A ticket is created only when server verification confirms capture.
- QR material contains only a random 256-bit opaque token. MongoDB stores the SHA-256 token hash for lookup and an AES-256-GCM encrypted token so the authenticated student can view the QR again. The encryption key is an environment secret.
- Ticket check-in is one conditional MongoDB update scoped by both token hash and event ID. Invalid tokens, wrong-event tokens, revoked tickets, and previously checked-in tickets return separate error codes. Concurrent valid scans produce one check-in and one duplicate response.
- The user selected a free image-storage option. Cloudinary is the production adapter; local disk remains the default for development. Production startup requires Cloudinary configuration. No account or resource was created by this implementation.
- The event, student, admin, registration, ticket, payment, and scanner pages now call the API. Camera scanning uses browser QR decoding and sends the token to the server; manual token entry remains available.

## 21. Deployment/configuration prerequisites

- Configure MongoDB, high-entropy session and ticket-encryption keys, Cloudinary free-tier credentials, and Razorpay test credentials in the deployment environment. Never commit them or place provider secrets in the browser.
- Payment provider behavior was verified through a mocked Razorpay-compatible test response. A real Razorpay test checkout/webhook has not been run because no test account credentials are configured.
- Ten API tests pass, covering successful, invalid-signature, duplicate-order, duplicate-verification, failed, duplicate-webhook, failed-then-captured, active-payment cancellation refusal, cancellation, and duplicate-cancellation scenarios. Details are in `docs/testing-report.md`.
- Cloudinary upload was not exercised against a live account. Its free-tier quota and account access must be checked before selecting it for a live deployment.
- Hosting, domain, managed MongoDB, DNS, HTTPS deployment, public repository, and final submission remain pending.
- Integration tests use an ephemeral MongoDB replica set because the capacity transaction depends on replica-set behavior.

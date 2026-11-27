# PassEntry Requirements Checklist

**Scope:** Ascent Labs Level 3, Flagship Option B — PassEntry.  
**Sources:** Ascent Labs internship PDF (pages 12–13) and repository `AGENTS.md`.  
**Status convention:** `Pending` means not implemented or verified; it does not imply a failure.

## A. PDF mandatory requirements

### Option B product requirements (PDF page 12)

- [x] Admin can create events with details, capacity, and price. API, connected form, and API tests are present.
- [x] Students can register for free and paid events. Free flow is API-tested; paid flow uses a mocked Razorpay-compatible provider test.
- [x] Each confirmed registration receives a unique QR code ticket. QR is backed by an opaque random token; paid tickets issue only after provider capture verification.
- [x] Payment works in Razorpay test-mode implementation. Signature and provider state are verified; successful, failed, cancelled, invalid, duplicate, and webhook-replay scenarios pass against mocked provider responses. Real provider checkout remains unverified.
- [x] Admin dashboard displays live registration counts; admin registration table reads live records.
- [x] Admin can scan or verify tickets. API tests cover invalid, wrong-event, duplicate and concurrent check-in cases; camera hardware/browser permission remains unverified.

### Level 3 flagship stack and delivery (PDF pages 12–13)

- [x] Build with React. API-connected frontend is implemented and production build passes.
- [x] Build with Node.js. Express API routes and services are implemented and API tests pass.
- [x] Use MongoDB. Mongoose models, indexes, transactions, and replica-set tests are implemented.
- [x] Include image upload. File signature validation and local test upload pass. Cloudinary production adapter is implemented but live account upload is unverified.
- [ ] Deploy the application online; provide a real, working live link.
- [ ] Submit a public code repository for the task.
- [ ] Provide a short reflection: what was built, what broke, and what would be done differently.
- [ ] Attend a brief walkthrough call and explain the code and implementation decisions.
- [ ] Be able to explain and demonstrate personal understanding of the work; AI assistance is allowed from Level 2 onward.
- [ ] Pass review for a verified certificate naming the completed level and exact stack used.

## B. Additional mandatory repository instructions (`AGENTS.md`)

### Student experience

- [x] Public landing page with published-event previews and role-aware navigation implemented. Desktop/mobile browser verification remains pending.
- [ ] Event discovery and event details.
- [x] Authentication. Session API is wired to forms; API auth tests pass.
- [x] Registration and payment status. Live API state integrated; paid completion requires configured Razorpay test credentials for external checkout.
- [x] My Tickets and QR ticket display. Student ticket endpoints and UI show server-issued QR data.

### Admin experience

- [x] Admin dashboard shows API-backed counts.
- [x] Event creation, editing, and management are connected to API routes; image upload is integrated.
- [x] Registration management lists API-backed attendees.
- [x] QR scanner interface and server verification are connected; camera hardware flow not yet manually verified.

### Responsive design and accessibility

- [ ] All pages responsive.
- [ ] Usability, accessibility, spacing, typography, and visual hierarchy addressed.

### Role-aware navigation and logout (`AGENTS.md` extension requested by user)

- [x] Guest navigation offers event discovery, sign in, and student account creation.
- [x] Student navigation offers event discovery, tickets, and functional logout.
- [x] Admin navigation offers overview, event management, registrations, scanner, and functional logout.
- [x] Logout calls the authenticated CSRF-protected server endpoint, clears its HttpOnly session cookie server-side, clears the client session state and cached CSRF token, and redirects to `/`.
- [x] Student and admin pages use client route guards; API authorization remains authoritative.
- [ ] Visually verify guest, student, and admin navigation plus logout/back-button behavior in a browser. Browser control could not determine the current Chrome URL in this run.

### Security and transactional correctness

- [ ] Secure password hashing.
- [ ] Authentication and server-side role-based authorization.
- [ ] Request validation and API error handling.
- [ ] Secure image upload.
- [x] Payment signatures and status are verified on the server; frontend-only success is never trusted. Webhook signatures use raw request bytes.
- [x] Failed payments are provider-verified and persisted; retry uses the existing order until it succeeds, is cancelled, or expires.
- [x] Checkout cancellation checks provider-side attempts, releases capacity only when safe, and is idempotent.
- [x] Duplicate order requests reuse the pending order; repeated verification and webhook deliveries do not duplicate tickets/state transitions.
- [ ] No paid ticket issued before verified payment success.
- [ ] Duplicate registration protection.
- [ ] Event capacity protection.
- [ ] Unique ticket identifiers.
- [ ] Server-side QR validation.
- [ ] Duplicate check-in protection, including concurrent check-in attempts.
- [ ] Secrets stored in environment/configuration, not committed to source.

### Deployment and public repository

- [ ] Deploy React frontend and Node.js backend connected to MongoDB.
- [ ] Configure production-suitable image storage, HTTPS, and secure production settings.
- [ ] Verify the actual live application before reporting successful deployment.
- [ ] Prepare public GitHub repository named `AscentLabs_Task3`; confirm the numbering convention if Ascent Labs clarifies it.
- [ ] Include complete source, README, screenshots, installation instructions, environment-variable example, verified deployment URL, and API documentation.
- [ ] Exclude `.env`, passwords, API secrets, database credentials, private keys, and sensitive personal data.

### Video and submission preparation

- [ ] Prepare an actual-app demonstration video showing introduction, problem, stack, event creation, student registration, test payment, QR generation, dashboard, scan/verification, and technical explanation.
- [ ] Prepare LinkedIn post with Ascent Labs tagged, `#AscentLabs`, and verified GitHub/live URLs.
- [ ] User reviews and publishes the post; do not publish automatically.
- [ ] Prepare live link, public repository, reflection, explanation of what broke and possible improvements, and technical walkthrough.
- [ ] Do not invent a submission form URL.

## C. Technical decisions (not fully specified by the PDF)

- [ ] Select justified supporting libraries without replacing React, Node.js, or MongoDB.
- [x] Select payment provider: user approved Razorpay test mode only. Test API behavior is mocked in integration tests; real provider credentials/checkout are pending.
- [x] Select image storage: Cloudinary free offering selected for production; credentials/account setup and live upload remain pending. Hosting remains undecided; TLS/HTTPS deployment remains pending.
- [ ] Define event and registration fields, ticket payload, API surface, data model, validation, authentication/session approach, and environment-variable names.
- [ ] Define capacity handling for concurrent registrations and pending payments.
- [ ] Define test evidence and acceptance checks for payment verification, ticket generation, QR validation, and duplicate check-in prevention.

## D. Optional enhancements

- [ ] Any additional product capability beyond the requirements above, after required work is delivered.
- [ ] Any “Level up” ideas that may appear elsewhere in the PDF; these are not required for PassEntry.
- [ ] Choice of Razorpay specifically; it is an example gateway in the PDF, not a mandated provider.
- [ ] LinkedIn publication is an `AGENTS.md` delivery instruction, not a PDF requirement. Publication remains under user control.

## E. Open questions and assumptions

- [ ] Confirm event fields, time-zone handling, registration deadlines, cancellations/refunds, free events, ticket quantity limits, attendee data, and admin provisioning.
- [ ] Choose gateway, currency, MongoDB host, app host, image storage provider, domain, and deployment owner.
- [ ] Confirm repository task-number convention with Ascent Labs if clarification is available.
- [ ] Obtain the official submission-form URL from the program; do not guess it.
- [ ] Confirm exact walkthrough scheduling and submission process when available.

**Assumptions pending approval:** “Unique QR ticket” means a distinct ticket associated with a valid registration and verified server-side. “Real deployment” means a reachable, verified HTTPS application. Test mode uses test credentials and server-side payment verification. No requirement is marked complete by the presence of UI alone; verification must be recorded after execution.

## Current state

- Backend, connected frontend flows, QR ticketing/check-in, Razorpay test-mode integration, and Cloudinary adapter are implemented.
- Ten API integration tests pass, including invalid/wrong-event/duplicate/concurrent scans and mocked Razorpay success, failure, cancellation, duplicate, and webhook scenarios. Frontend production build passes.
- Real Razorpay checkout/webhook, real Cloudinary upload, camera-device verification, deployment, and public submission are still pending. See `.agents/progress.md` for exact evidence and blockers.

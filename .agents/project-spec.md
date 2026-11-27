# PassEntry Project Specification

**Project:** PassEntry — Ascent Labs Web Development Internship, Level 3 (Advanced), Flagship Option B  
**Specification source:** `docs/Web Development Internship - Ascent Labs.pdf` (13 pages; Option B on page 12; submission on page 13)  
**Repository instructions:** `AGENTS.md`  
**Status:** Requirements approved; React frontend and Node.js/MongoDB implementation underway. Local API and UI integration checks are being recorded in `.agents/progress.md`.

## 1. PDF mandatory requirements

The following are the requirements stated for Level 3 Option B in the PDF. The flagship page says the stack for either Level 3 flagship is **React, Node.js, and MongoDB, with image upload and real deployment**.

### Option B — PassEntry: Fest ticketing & event platform (PDF page 12)

The platform is for college fests and events. The PDF requires:

1. **Event creation:** An admin can create events with details, capacity, and price.
2. **Registration and ticket:** Students can register and get a unique QR code ticket.
3. **Test payment:** Payment in test mode using a gateway such as Razorpay.
4. **Admin operations:** An admin dashboard shows registrations and lets administrators scan or verify tickets.

### Shared Level 3 flagship requirements (PDF page 12)

- Use React, Node.js, and MongoDB.
- Include image upload.
- Perform real deployment (an actually deployed online application).

### Submission and certification requirements (PDF page 13)

- For every task in the level, submit a live deployed link and a public code repository; the PDF describes these as real, working, and online.
- Write a short reflection describing what was built, what broke, and what would be done differently.
- Attend a brief walkthrough call explaining one's own code and the decisions behind it.
- AI may be used as a helper from Level 2 onward; the walkthrough confirms that the work and understanding are the learner's own.
- Clear the review to receive the verified Ascent Labs certificate, which names the completed level and exact stack used.

## 2. Repository-instruction requirements

These requirements come from `AGENTS.md`, not from the Option B feature list on PDF page 12. They are project instructions and must be retained unless the user changes them.

### Student and administrator interfaces

- Student: landing page, event discovery and details, authentication, registration, payment status, My Tickets, and QR ticket display.
- Admin: dashboard, event create/edit/management, registration management, QR scanner, and ticket verification.
- All pages responsive; prioritize usability, accessibility, spacing, typography, and visual hierarchy.

### Security and correctness

- Secure password hashing; authentication; server-side role-based authorization.
- Validate requests and securely handle image uploads.
- Verify payment signatures server-side; never trust frontend-only payment success and never issue a paid ticket before verified success.
- Prevent duplicate registrations and protect event capacity.
- Use unique ticket identifiers; verify QR tickets server-side.
- Prevent duplicate check-ins, including concurrent duplicate attempts.
- Protect environment variables and keep secrets out of source control.

### Delivery, documentation, and governance

- Test-mode payments only. Razorpay is a possible gateway, subject to approval; use test credentials only.
- Deploy React frontend and Node.js backend connected to MongoDB, with production-suitable image storage, HTTPS, and secure production configuration. Verify the live application before claiming deployment.
- Prepare a public GitHub repository named `AscentLabs_Task3` (confirm the task-number convention if Ascent Labs clarifies it). Include source, README, screenshots, install instructions, environment example, deployment URL, and API documentation. Never commit secrets or sensitive personal data.
- Prepare a demonstration video covering the introduction, problem, stack, event creation, student registration, test payment, QR ticket, admin dashboard, QR verification, and technical explanation. User reviews and publishes; tag Ascent Labs, include `#AscentLabs`, and include verified repository and live URLs.
- Prepare the live link, public repository, short reflection, built/broken/improvement explanation, and walkthrough preparation. Do not invent a submission form URL.
- Maintain `.agents/architecture.md`, `.agents/progress.md`, `docs/requirements-checklist.md`, `docs/api-documentation.md`, `docs/testing-report.md`, `docs/deployment-guide.md`, and `README.md` as implementation progresses.
- Follow the ordered phases in `AGENTS.md` (0 through 11), with a verification gate before proceeding to the next major phase. Never claim unexecuted tests or unverified functionality as complete.

## 3. Technical implementation decisions (not fixed by the PDF)

These are implementation choices or acceptance details required/allowed by `AGENTS.md`; they are not stated at this level of detail in the PDF.

- Use React, Node.js, and MongoDB as mandated. Select supporting libraries and hosting/storage providers only when technically justified.
- The user selected the free Cloudinary offering for production image storage; configure credentials outside source control and verify a live upload before deployment.
- Razorpay test mode was approved by the user; do not enable live payments.
- Design ticket identifiers and QR payloads so the server can validate tickets without trusting client-supplied QR contents.
- Implement capacity and check-in operations to remain correct under concurrent requests.
- Define API routes, data models, validation schemas, auth/session strategy, hosting topology, and environment-variable names during architecture design.
- Keep project and submission artifacts honest: document actual test and deployment evidence.

## 4. Optional enhancements

The following are optional or presentation enhancements rather than mandatory PassEntry requirements:

- Additional PassEntry functions beyond the four core PDF bullets and the repository instructions.
- Optional choices/phrases in the PDF such as using a gateway “like Razorpay”; this is an example, not a required provider.
- LinkedIn post/video is requested by `AGENTS.md` as a preparation deliverable, but the PDF itself only requires a walkthrough call, not LinkedIn publication.
- Any Level 1/Level 2 project tasks, skills-gained statements, or unrelated Level-up ideas in the PDF do not apply to the selected Level 3 Option B.

## 5. Missing information and assumptions

### Missing information to resolve before the relevant implementation/delivery stage

- No source code, dependency manifest, lockfile, environment example, or existing project documentation was present at inspection time; no installed project dependencies could be identified.
- No Git repository metadata was present in this folder, so branch, commit history, and tracked/untracked status could not be reported.
- No Ascent Labs clarification of the `Task3` repository naming convention or submission form URL is available in this workspace.
- Hosting provider, MongoDB hosting, production image storage, domain, and deployment ownership are unspecified.
- Payment gateway selection, payment currency, and account setup are unspecified; Razorpay remains a suggestion subject to approval.
- Product rules not specified in the PDF: event fields, time zone, registration cutoff, cancellation/refunds, whether free events are allowed, ticket quantity per student, attendee identity fields, capacity behavior during pending payment, and admin provisioning.
- No acceptance test cases or detailed API/data model are provided by the PDF.

### Working assumptions for requirements tracking only

- The selected project is Level 3 Option B, PassEntry, as stated in `AGENTS.md`.
- “Unique QR code ticket” means a distinct ticket per valid registration and server-side validation at scan time; exact QR format remains a design decision.
- “Test mode” means payment sandbox/test credentials only and server-side payment verification.
- “Real deployment” means a reachable, verified HTTPS production deployment; the provider is undecided.
- The user approved the project architecture before implementation began. Requirements are the baseline; implementation and verification progress is tracked in `.agents/progress.md`.

## 6. Approval gate

This specification remains the requirements baseline. The requirements and architecture approval gates have been completed; continue in the ordered phases recorded in `AGENTS.md` and `.agents/progress.md`, retaining the distinctions above.

# PassEntry Testing Report

**Run date:** 2026-11-26  
**Environment:** Local React/Vite and Node API using an isolated in-memory MongoDB replica set.  
**Scope:** Browser student/admin journeys, responsive ticket display, API behavior, QR issuance/check-in, mocked Razorpay test flows, and production frontend build.

## Local request-origin fix (2026-11-26)

- Chrome showed the frontend being opened on both `localhost:5173` and `localhost:5174`, while the API allows one configured origin. Vite had silently selected a fallback port when the configured port was occupied; that explains the `BAD_ORIGIN` response.
- Vite now binds to canonical port 5173 with `strictPort`, so it fails visibly instead of silently changing the origin. Local `.env` and `.env.example` use `http://localhost:5173`. Development CSRF validation accepts loopback host aliases only when scheme and port match the configured origin; production remains exact-origin only.
- A standalone origin-validation check passed **6 assertions** (configured localhost origin, 127.0.0.1 alias, mismatched ports, mismatched scheme, unrelated origin, and production alias rejection).
- `npm.cmd run build --workspace=@passentry/web` — **passed**; existing Vite chunk-size and React Router directive warnings remain.
- `node --check` for the origin middleware and API tests — **passed**.
- Local API startup — **blocked**: configured MongoDB SRV DNS lookup timed out (`ETIMEOUT`). This prevented the authenticated ticket/scanner and admin page checks. Shell requests to localhost were also denied by the execution environment.
- Browser checks — **pending**: user returned Chrome control, but the local API cannot connect to MongoDB while its SRV DNS lookup times out. Desktop/mobile page layouts and manual ticket check-in were not marked verified.

## Ticket and admin UI follow-up (2026-11-26)

- Authenticated ticket responses expose the same opaque code encoded in the QR as `manualCode`, including for tickets already checked in. The scanner's existing verification endpoint accepts this exact code and validates it against the selected event server-side; duplicate check-ins remain rejected.
- Student ticket list/detail screens now show the manual code; ticket detail includes a copy action. The scanner now leads with event selection and manual entry; camera scan is an optional expandable path.
- The admin overview and event list now use responsive cards and event summaries rather than plain text rows.
- Added API assertions that manualCode matches the QR token before and after check-in.
- `npm.cmd run build --workspace=@passentry/web` — **passed** after the changes; existing chunk-size and React Router directive warnings remain.
- `node --check apps/api/src/routes/tickets.js` and `node --check apps/api/test/api.test.js` — **passed**.
- Full API test suite — **attempted but failed before tests could initialize**: MongoMemoryServer received `EACCES` opening localhost port `53939` for its temporary replica set.
- Browser verification — **not performed** because browser access is unavailable in this chat. Screenshots supplied by the user were used to identify the missing displayed code and overly plain admin screens; the revised screens were not visually verified here.

## Authentication UI follow-up (2026-11-26)

- Updated the login/register layout to render the intended showcase and form columns on desktop, with a stacked mobile layout, and clarified that public signup creates student accounts while administrator accounts are assigned separately.
- Registration now checks the active session before rendering the checkout action. Signed-out visitors see a sign-in action; an administrator sees a clear student-only explanation and can switch to student sign-in.
- `npm.cmd run build --workspace=@passentry/web` — **passed** after the changes. Existing Vite chunk-size and upstream React Router directive warnings remain.
- API suite re-run — **blocked/failed before meaningful test execution**: `mongodb-memory-server` received `EACCES` when opening localhost port `54212` for its temporary MongoDB replica set. This environment limitation means the change was not API-tested.
- Browser verification — **not performed**: browser access is unavailable in this chat. The role-based screen behavior and visual appearance need a local browser check.

## Browser verification

| Journey/check | Result | Observed evidence |
|---|---|---|
| Admin authentication | Passed | Test admin signed in and reached the protected admin dashboard. |
| Event management | Passed | Published event appeared in the live admin event list. Create/publish/update/archive were also exercised by API tests. |
| Admin dashboard | Passed | After the student registration, dashboard showed 1 registration, 1 published event, and 1 confirmed registration. |
| Admin registrations | Passed | The live registrations page showed the E2E student, event, confirmed status, and ₹0.00 amount. |
| Student authentication | Passed | Test student signed in and the student account appeared in the shell. |
| Event discovery/details | Passed | Published event appeared with date, venue, price, and one available place; details page loaded. |
| Free registration | Passed | Student completed registration and was sent to the issued ticket. |
| QR generation/ticket retrieval | Passed | Ticket page displayed a QR and valid status; My Tickets listed the same event and ticket. |
| Responsive ticket view | Passed | Chrome’s simulated phone view displayed the ticket card and QR within the mobile viewport. The mobile navigation was visible at the narrow breakpoint. |
| Scanner screen | Partial | Admin scanner loaded and the published event could be selected. The simulated phone reported no playable camera, so camera capture and an actual browser scan were not completed. |
| Browser image upload | Not verified | Upload and image serving passed in the API test; the admin file-picker workflow was not exercised in this browser run. |
| Browser paid checkout | Not verified | No real Razorpay Checkout was opened; payment scenarios below use a mocked provider. |

## Automated API tests

Command: `npm.cmd test --workspace=@passentry/api -- --test-reporter=spec`  
Result: **10 passed, 0 failed** (final run; 5.9 seconds; ephemeral MongoDB replica set).

The suite verified:

- Liveness/readiness, student-only signup, CSRF/origin validation, and admin route protection.
- Admin event create, publish, update, archive, validation, and public visibility.
- A capacity-one free event accepts the first student, rejects a duplicate registration, and rejects a second student with `EVENT_FULL`.
- Student registration/ticket retrieval returns QR PNG data; wrong-event and invalid ticket tokens are rejected.
- Concurrent scans of one valid ticket yield one successful check-in and one `ALREADY_CHECKED_IN` response.
- Valid image bytes upload and are served; invalid image content is rejected.
- Mocked Razorpay success, signature rejection, order idempotency, payment failure webhook/replay, later capture, active payment cancellation refusal, cancellation, and duplicate cancellation. Tickets are issued only after verified captured status.
- Unmatched routes return the documented JSON error envelope.

An intermediate full run failed while creating the second student for the capacity case. The subsequent complete run passed. A targeted single-test run is not meaningful for this file because tests share session setup established by earlier tests.

## Build and static checks

- `npm.cmd run build` — **passed** after the responsive updates. Vite still warns about a JavaScript chunk larger than 500 kB and upstream React Router `use client` directives.
- `node --check` for backend `.js` files — **passed**.
- `git diff --check` — **passed** (no whitespace errors reported). The repository currently has no commits, so files appear untracked.

## Remaining verification limits

- Camera QR scanning is not verified in a real camera-enabled browser. Server ticket verification and concurrency are covered by API tests.
- Razorpay tests mock provider responses and signed webhook payloads. Real test-account Checkout/webhook delivery was not run. Live payments remain disabled.
- The local image-storage path is covered by API tests. Cloudinary credentials/account and production object storage were not available, so production upload/serving remains unverified.
- Full browser event creation and cover-image selection were not completed. The browser verified event discovery, details, registration, ticket issuance, admin event listing, dashboard, and attendee list.
- No deployed environment or production database was tested.

## Local browser follow-up (2026-11-26)

- Local app login: **passed** at `http://127.0.0.1:5173` using the test admin account. The existing running API still rejected `http://localhost:5173` with “Request origin is not allowed”; it appears not to have loaded the current source/config. The committed development middleware accepts loopback aliases, but that behavior was not runtime-verified against a restarted API.
- Admin overview and admin event list: **visually checked** in Chrome at desktop and simulated mobile sizes. The cards and event rows remained legible and vertically stacked at the narrow viewport.
- Student ticket: QR displayed, but the response from the existing API did not include `manualCode`. Therefore student-code retrieval, manual scanner submission, successful check-in, and duplicate scan response were **not verified in the browser** during this run.
- A fresh API could not be started from this shell because MongoDB SRV resolution timed out (`ETIMEOUT`). API tests could not be rerun here due local test-server socket denial (`EACCES`).
- Follow-up source checks: 7 origin helper assertions passed, covering exact/alias loopback origins and invalid host/port/scheme/production cases. `node --check` passed for the middleware, ticket route, and API test file. `npm.cmd run build --workspace=@passentry/web` passed; Vite reported the existing >500 kB chunk and React Router module directive warnings. `git diff --check` passed.

## Public landing and authentication navigation (2026-11-26)

- Implemented a public `/` landing page and role-specific navigation links for guests, students, and admins. Added shared session state and protected student/admin routes.
- Logout calls `POST /api/v1/auth/logout` with the CSRF token; the existing API destroys the session and clears `passentry.sid`. The frontend clears its cached CSRF token and in-memory user after success, then replaces the route with `/`. A logout error is shown and the session UI is retained if the request fails.
- `npm.cmd run build --workspace=@passentry/web` — **passed**, with existing large-chunk and React Router directive warnings.
- `npm.cmd test --workspace=@passentry/api -- --test-reporter=spec` — **failed before assertions**. The MongoDB in-memory replica-set setup was blocked by `connect EACCES 127.0.0.1:<ephemeral port>`; all 11 cases were reported failed during shared setup. The API test file already contains CSRF-protected logout coverage, but this run did not execute it.
- Browser verification of guest/student/admin navigation, logout, landing redirect, and protected-route back navigation — **not performed**. Chrome control stopped because it could not establish the current browser URL. These states are implemented but not marked browser-verified.

## Ticket status message investigation (2026-11-26)

- The ticket detail page previously displayed “This ticket has already been used for check-in” whenever `manualCode` was missing, regardless of the server's ticket status. The browser's already-running API had previously been observed omitting `manualCode`; that is sufficient to explain a false checked-in message without proving that the record was actually scanned.
- Updated the page to show checked-in only when the server returns `status: "checked_in"`, show revoked state separately, and treat a missing code on a valid ticket as a temporary code-availability issue. The checked-in message includes server timestamp when present.
- The screenshot does not reveal the record's actual server status. No ticket data was reset or changed. Live record inspection and visual confirmation remain pending because browser/API access was unavailable.
- `npm.cmd run build --workspace=@passentry/web` — **passed** after this UI correction, with the existing >500 kB bundle and React Router directive warnings. `git diff --check` — **passed**.

## Production deployment preparation (2026-11-27)

- `npm.cmd run build` — **passed** after adding production frontend serving and security headers. Existing warning: main JavaScript bundle exceeds 500 kB; upstream React Router emits `use client` directive warnings.
- Four direct production-config assertions — **passed**: valid HTTPS/Atlas/Cloudinary/test-payment/key configuration is accepted; insecure origin, 29-byte ticket key, and live-mode Razorpay key are rejected.
- `node --check apps/api/src/app.js`, `node --check apps/api/src/config.js`, and `node --check apps/api/test/deployment.test.js` — **passed**.
- `git diff --check` — **passed**.
- `node --test apps/api/test/deployment.test.js` — **failed before application assertions**: Supertest could not open its ephemeral localhost listener (`connect EACCES 127.0.0.1:<port>`). The test covers built SPA delivery, nested-route fallback, health headers, and missing asset handling; those HTTP assertions remain unverified here.
- Provider cost/limit comparison and deployment configuration are in `docs/deployment-guide.md`. Current proposal is Render Starter ($7/month) + Atlas Flex ($8–$30/month) + Cloudinary Free; no paid/free resources were created. Free Render compute is not proposed for production because Render marks it non-production and it sleeps after idle periods.
- No live application or critical workflow was verified: no repository remote, deployment services, isolated production database, or deployed URL is available. The existing local `.env` has an Atlas URI and an encryption key that decodes to 29 bytes; neither is reused in the production plan. The live production key must decode to exactly 32 bytes.
- Canonical local app origin is now `http://127.0.0.1:5173` in `.env` and `.env.example`; Vite is configured for strict port 5173. Fresh API restart and end-to-end ticket-code check-in remain pending.

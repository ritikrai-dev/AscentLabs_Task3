# PassEntry API

**Base URL:** `/api/v1`  
**Status:** API-backed student/admin flows, QR ticketing, check-in, and Razorpay test-mode implementation are present. Ten API tests pass, including successful, failed, cancelled, invalid, duplicate, and webhook-replay payment scenarios. Real Razorpay and Cloudinary credentials and deployment are not configured.

## Conventions

- Success: `{ "data": ..., "error": null }`. Error: `{ "data": null, "error": { "code": "...", "message": "..." } }`.
- Authentication uses a Mongo-backed `passentry.sid` HttpOnly cookie. Protected writes require `X-CSRF-Token` from `GET /auth/csrf`; request origin must match `APP_ORIGIN`.
- All payment amounts are integers in minor currency units. The server derives price/currency from the event; never trust browser-reported amounts or payment success.

## Authentication and health

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | `/health/live` | Public | Process liveness. |
| GET | `/health/ready` | Public | MongoDB readiness. |
| GET | `/auth/csrf` | Public/session | Returns a session-bound CSRF token. |
| POST | `/auth/register` | Public + CSRF | Creates a student, hashes password with Argon2id, and starts a session. |
| POST | `/auth/login` | Public + CSRF | Verifies credentials and rotates session. |
| GET | `/auth/me` | Authenticated | Returns safe current-user fields. |
| POST | `/auth/logout` | Authenticated + CSRF | Destroys the session. |

## Events, registration, and administration

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | `/events?q=&category=&page=1&limit=12` | Public | Lists published events with bounded pagination. |
| GET | `/events/:slug` | Public | Returns a published event. |
| POST | `/events/:slug/register` | Student + CSRF | Atomically confirms one free registration, increments confirmed capacity, and creates its QR ticket. |
| POST | `/admin/events` | Admin + CSRF | Creates a draft event with details/capacity/price. |
| GET | `/admin/events` | Admin | Lists non-archived events. |
| GET | `/admin/events/:eventId` | Admin | Reads one event. |
| PATCH | `/admin/events/:eventId` | Admin + CSRF | Updates validated event fields. |
| POST | `/admin/events/:eventId/publish` | Admin + CSRF | Publishes an event. |
| POST | `/admin/events/:eventId/archive` | Admin + CSRF | Soft archives an event. |
| GET | `/admin/dashboard` | Admin | Counts event and registration statuses and returns upcoming events. |
| GET | `/admin/registrations?eventId=&status=&page=1&limit=25` | Admin | Lists attendee/event/payment/ticket status summaries. |
| POST | `/admin/uploads/event-image` | Admin + CSRF | Multipart `image`, JPEG/PNG/WebP up to 5 MB, verified by file signature. |
| GET | `/registrations/me` | Authenticated | Lists current user's registrations. |

For event image upload, use the returned `image` metadata in event create/update. Local disk is the development default. Production requires `STORAGE_PROVIDER=cloudinary` and server-only `CLOUDINARY_URL`; Cloudinary account upload has not been live-tested.

## Payments (Razorpay test mode)

| Method | Path | Access | Behavior |
|---|---|---|---|
| POST | `/payments/events/:slug/register` | Student + CSRF | Reserves a seat for 15 minutes and creates a server-priced Razorpay order. Requires `RAZORPAY_KEY_ID` starting with `rzp_test_` and server-side secret. Repeated requests return the same active order. |
| POST | `/payments/razorpay/failure` | Student + CSRF | Fetches a Checkout failure's payment from Razorpay and persists `failed` only when provider order, amount, currency, and failure state match. |
| POST | `/payments/razorpay/verify` | Student + CSRF | Checks registration ownership, HMAC signature, provider order/payment binding, amount/currency, and provider `captured` state. Issues a ticket only after verification. |
| POST | `/payments/registrations/:registrationId/cancel` | Student owner + CSRF | Confirms the provider order has no active/successful attempts before marking checkout cancelled and releasing the reserved seat. Repeated cancellation is idempotent. |
| GET | `/payments/registrations/:registrationId` | Student owner | Returns persisted registration and payment status. |
| POST | `/payments/webhooks/razorpay` | Signed webhook | Verifies signature over raw body, processes captured/failed events, and ignores duplicate event IDs. |

Repeated order requests return the same active order. A `payment.failed` event is not terminal: the order remains retryable, and a later captured event can confirm the registration. Pending reservations expire every minute and release capacity through conditional transactional updates. A captured payment received after expiry needs provider reconciliation/refund; the API does not issue a late ticket.

## Tickets and check-in

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | `/tickets/me` | Authenticated | Lists the user's valid/checked-in tickets with QR PNG data URLs and `manualCode`, the same opaque code encoded in the QR, for manual entry by event staff. |
| GET | `/tickets/:ticketId` | Authenticated owner | Returns one ticket, its QR, and the matching `manualCode`. |
| POST | `/tickets/verify` | Admin + CSRF | Body `{ "eventId": "...", "token": "..." }`; the `token` accepts the QR payload or the student's displayed manual entry code, and atomically checks in a matching valid ticket. |

QR payload is only a 256-bit random opaque token. MongoDB stores its SHA-256 hash and an AES-256-GCM encrypted token for student display. Set `TICKET_TOKEN_ENCRYPTION_KEY` to a base64-encoded 32-byte secret. Verification hashes the submitted token server-side and checks event ownership and ticket status. Errors include `INVALID_TICKET`, `WRONG_EVENT`, `ALREADY_CHECKED_IN`, and `TICKET_REVOKED`. Only one concurrent scan can transition `valid` to `checked_in`.

## Admin provisioning and operations

Provision an administrator using `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (minimum 12 characters), then run `npm run seed:admin`. The script creates an account once and never outputs credentials. Configure database, session, ticket-encryption, Cloudinary, Razorpay test, and webhook secrets outside source control. `.env.example` contains placeholders only.

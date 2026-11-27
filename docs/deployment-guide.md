# PassEntry Deployment Guide

**Updated:** 2026-11-27  
**Status:** Deployment prepared, not provisioned. No hosting/database resources or production records were created or changed.

## Application inspection

- React 19/Vite frontend and Express 5 API are in npm workspaces. `npm run build` builds the frontend; `npm run start` starts the API.
- Frontend API requests use relative `/api/v1` paths. The deployment keeps React and API on one HTTPS origin, so browser credentials work without enabling cross-origin CORS.
- Express uses Mongo-backed sessions, `HttpOnly`, `SameSite=Strict` cookies, `trust proxy` in production, CSRF origin checking, health endpoints, and a reservation-expiry timer.
- Production image storage is implemented through Cloudinary; production refuses local uploads.
- Ticket creation/display needs a base64-encoded 32-byte `TICKET_TOKEN_ENCRYPTION_KEY`. Inspection found the value currently configured in the ignored local `.env` decodes to 29 bytes, so that local value is not suitable for production and cannot decrypt tokens through the current implementation.
- The local `.env` has existing Atlas and provider configuration. Its secrets are not copied or printed. Deployment must use a separate production database URI; this guide does not reuse or migrate the local database.
- The workspace has no Git remote, no commits, and project files are untracked. Render Git deployment requires the repository to be hosted with a supported Git provider first.

## Proposed deployment layout

```text
Browser -- HTTPS --> Render Node web service (React build + Express, same origin)
                             |--> MongoDB Atlas (separate production database)
                             |--> Cloudinary (event images and CDN)
                             `--> Razorpay (test mode only)
```

Recommended initial low-volume deployment proposal:

| Service | Proposed plan | Current listed cost | Limits and practical effect |
|---|---|---:|---|
| React + Node API | One Render Starter web service, Singapore region | $7/month; 0.5 CPU, 512 MB RAM | Always on. Single small instance; no horizontal scale at this tier. Hobby workspace includes 5 GB outbound bandwidth; overage is currently $0.15/GB. Render's free web tier is explicitly not recommended for production, sleeps after 15 idle minutes, may take about a minute to wake, and has an ephemeral filesystem. |
| MongoDB | Atlas Flex, same nearby region where available | $8–$30/month, billed by usage | Up to 5 GB, base 100 ops/sec and 500 ops/sec maximum. Daily snapshot only; no continuous point-in-time restore or private endpoint/network peering. Appropriate only for a low-volume, non-critical launch. |
| Image storage | Cloudinary Free (previously selected) | $0/month | 25 shared credits/month across transformations, current stored GB, and delivered image bandwidth (1 credit = 1,000 transformations or 1 GB storage or 1 GB bandwidth). Upload and traffic must remain within quota. |
| Domain | Render-provided `onrender.com` address | $0 | Managed HTTPS/TLS; a custom domain is optional and its registrar cost is separate. |

Estimated baseline is **$15–$37/month before taxes and any overages** for Render Starter plus Atlas Flex; Cloudinary Free and the Render URL add no listed base cost. Actual billing depends on Atlas Flex usage, bandwidth, taxes, and provider terms. Render's Free web service is not proposed for production despite its $0 price because Render itself says not to use it for production applications.

For higher assurance, Atlas Dedicated starts at about $56.94/month on the current MongoDB pricing page; combined with the $7 Render service, budget from about **$63.94/month before taxes, backups/options, and bandwidth**. Check the selected region's exact quote before provisioning. Dedicated Atlas is the stronger candidate when the event records need dedicated resources and more configurable backup/availability options.

Prices and quotas checked on 2026-11-27. Reconfirm at checkout before approval; provider prices and limits can change.

Sources: [Render pricing](https://render.com/pricing), [Render free service limits](https://render.com/docs/free), [Render outbound bandwidth](https://render.com/docs/outbound-bandwidth), [Render regions](https://render.com/docs/regions), [MongoDB Atlas pricing](https://www.mongodb.com/pricing), [Atlas Flex limits](https://www.mongodb.com/docs/atlas/reference/flex-limitations/), [Cloudinary free plan and credits](https://cloudinary.com/documentation/billing_and_plans), [Render TLS](https://render.com/docs/tls).

## Configuration prepared

`render.yaml` describes a single Render web service in Singapore. It builds the React app, starts the Node API, serves the app from that API service, checks readiness at `/api/v1/health/ready`, and has automatic deploys disabled. The service is on a paid Starter plan; the blueprint does not create anything until it is imported and applied in a Render account.

The API serves `apps/web/dist` only in production and falls through to the SPA for browser routes. Unknown `/api` requests still receive the API JSON 404. Helmet CSP permits the same-origin app, Razorpay Checkout, Cloudinary images, and the Google Fonts origins currently used by the stylesheet. `APP_ORIGIN` must exactly match the final HTTPS service origin. CORS stays disabled because the browser and API share the origin.

The production config fails fast unless:

- `APP_ORIGIN` uses HTTPS.
- `MONGODB_URI` is an Atlas `mongodb+srv://` URI.
- Cloudinary is selected and configured.
- Ticket encryption key decodes to exactly 32 bytes.
- Razorpay key ID has the `rzp_test_` prefix and both server-side test secrets are present.

Render's dashboard supplies `PORT`; the API binds to `0.0.0.0` and trusts the one proxy hop for secure cookies. Render TLS terminates HTTPS and supplies/renews the service certificate.

## Environment variable map

Enter these values in the Render service's Environment screen. Never commit them or put them in frontend `VITE_*` variables.

| Variable | Value source / handling |
|---|---|
| `NODE_ENV` | `production` (Blueprint sets this). |
| `NODE_VERSION` | `22.12.0` (Blueprint pins the supported Node line). |
| `APP_ORIGIN` | Exact `https://<service>.onrender.com` URL after Render assigns it. |
| `PORT` | Supplied by Render; do not set a local fixed port. |
| `MONGODB_URI` | New, separate Atlas production database user/URI; use TLS and a least-privilege database user. |
| `SESSION_SECRET` | Render-generated high-entropy secret (Blueprint generates it). |
| `TICKET_TOKEN_ENCRYPTION_KEY` | Generate a fresh base64 encoding of exactly 32 random bytes; keep it stable for the life of tickets. Rotating it without re-encrypting ticket tokens makes tickets unreadable. |
| `STORAGE_PROVIDER` | `cloudinary` (Blueprint sets this). |
| `CLOUDINARY_URL` | Server-only Cloudinary Free account credential. Do not paste in chat or source. |
| `RAZORPAY_KEY_ID` | Razorpay test-mode ID beginning `rzp_test_`. |
| `RAZORPAY_KEY_SECRET` | Matching Razorpay test-mode secret, server-only. |
| `RAZORPAY_WEBHOOK_SECRET` | Secret configured for the production webhook URL in Razorpay **Test Mode**. |
| `SESSION_MAX_AGE_MS` | Optional; defaults to one day. |

Example local generation command for the ticket key (prints a secret only in the user's own terminal):

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

The generated value should be entered directly into Render's secret field. Do not share it in chat.

## Database network access

Create a separate Atlas production cluster/database and a database user limited to the PassEntry database. Use TLS. In Atlas IP Access List, allow the Render service's **Singapore outbound CIDR ranges** shown in Render's service Connect → Outbound panel; do not use `0.0.0.0/0`. Render uses shared egress ranges by region and can change active addresses within those ranges. Keep the database credentials least-privileged and monitor connection/retry behavior. Atlas Flex has no private endpoints or VPC peering; stricter networking may require a dedicated tier/network design.

## Payment, images, and admin setup

- Keep Razorpay in **Test Mode**. Configure test API keys and a webhook at `https://<service>.onrender.com/api/v1/payments/webhooks/razorpay`. Subscribe to the payment events consumed by the application and use the webhook secret configured in Render. The order endpoint checks the `rzp_test_` prefix, and the server verifies signatures/provider status before ticket issuance.
- Use the selected Cloudinary Free offering. Verify the account's current credit quota and perform a real upload after deploy. Public URLs should be HTTPS; account API secrets remain server-only.
- Do not run `npm run seed:admin` against production automatically on every deploy. Provision the first administrator only once, in the new production database, using a unique password held outside chat. This creates production data and must be approved before execution.

## Deployment steps (after approvals and repository setup)

1. Create/publish the user-approved source repository with `.env` excluded; connect it to Render. The current workspace has no remote or commits, so this is a prerequisite.
2. Create a **new** Atlas production cluster/database in a region close to Render Singapore, create a least-privilege database user, set the access list, and copy the URI to Render secrets. Do not reuse the existing local `.env` database URI.
3. Import/apply `render.yaml` in Render on the Starter compute plan. Add `APP_ORIGIN` after the URL is assigned, then enter the Atlas, Cloudinary, and Razorpay test-mode secrets using the provider dashboard secret fields.
4. Confirm the build deploys and the `/api/v1/health/ready` check is healthy over HTTPS. Verify `/`, a nested React route, `/api/v1/health/live`, and `/api/v1/health/ready`.
5. After explicit production-data approval, create the initial admin account exactly once in the new production database.
6. Configure the Razorpay Test Mode webhook and run the critical workflow checks listed below. Never enable live mode.
7. Record the final service URL, database tier/region, image quota, test results, and any limits in this guide and `docs/testing-report.md`.

## Verification checklist

- [ ] HTTPS redirect/certificate and secure `passentry.sid` cookie (`Secure`, `HttpOnly`, `SameSite=Strict`).
- [ ] Guest home/event discovery and nested route refresh.
- [ ] Student registration/login/logout and role-restricted page access.
- [ ] Admin sign-in, event create/edit/list, published image upload, registration dashboard.
- [ ] Free registration capacity, unique QR ticket retrieval, manual code display, valid/invalid/wrong-event/duplicate scans, concurrent check-in.
- [ ] Razorpay test order, successful server verification, failure, cancellation, invalid signature, webhook replay, and ticket issuance only after capture.
- [ ] No production database mutation beyond the approved isolated admin setup and test records.
- [ ] Cloudinary upload/read under Free quota and logs contain no secrets, session IDs, or ticket tokens.
- [ ] Desktop and mobile layouts, including slow/cold startup and API errors.

**No live URL or production workflow has been verified yet.**

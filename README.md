# PassEntry

PassEntry is the Ascent Labs Level 3 Option B event-ticketing project. It uses React and JavaScript for the web app, Node.js/Express for the API, and MongoDB for application data.

## Current implementation status

- The React/Vite student and admin screens use the Node.js API for authentication, event discovery/management, registrations, payment status, tickets, reporting, and scan verification.
- Free registrations confirm capacity and issue a unique opaque QR ticket in a MongoDB transaction. Admin ticket verification checks event and ticket status atomically, including concurrent scans.
- Paid registrations reserve capacity and use Razorpay test-mode orders. A ticket is issued only after server-side signature and provider capture verification. Tests use a mocked provider response; a real Razorpay account checkout has not been verified.
- Development image uploads use local storage. Production storage can use the user's selected Cloudinary free offering; provider account credentials and live upload remain unconfigured/unverified.
- Production deployment has not been provisioned. A Render/Atlas/Cloudinary proposal and environment map are documented in `docs/deployment-guide.md`; service approval, a Git remote/repository, production secrets, and isolated database are still required.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- MongoDB configured as a replica set for transaction support

## Local setup

1. Copy `.env.example` to `.env` and set a MongoDB replica-set URI, random session secret, and base64-encoded 32-byte ticket encryption key. Add Razorpay test and Cloudinary credentials only when exercising those provider integrations. Never use live Razorpay credentials.
2. Install workspace dependencies with `npm install`.
3. Start the API with `npm run dev:api`.
4. In another terminal, start the web app with `npm run dev:web`.
5. Open the Vite URL printed in the terminal.

The API scripts load the root `.env` file using Node's built-in `--env-file` option. The `ADMIN_*` values are only needed when running the admin seed command. Do not commit `.env` or real credentials.

## Useful commands

| Command | Purpose |
|---|---|
| `npm run dev:web` | Start the React/Vite development server. |
| `npm run dev:api` | Start the Node API in watch mode. |
| `npm run build` | Build the frontend for production. |
| `npm run test:api` | Run API integration tests using an ephemeral MongoDB replica set. |
| `npm run seed:admin` | Create an initial admin from `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` environment variables. |

## Documentation

- [API endpoints](docs/api-documentation.md)
- [Deployment preparation, provider costs, and production checklist](docs/deployment-guide.md)
- [Requirements checklist](docs/requirements-checklist.md)
- [Testing report](docs/testing-report.md)
- [Approved architecture](.agents/architecture.md)
- [Progress record](.agents/progress.md)

No live deployment URL is available yet. Do not treat the current preview UI or local development API as a production service.

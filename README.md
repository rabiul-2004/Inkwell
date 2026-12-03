# Inkwell

Inkwell is a small-group chat app: direct messages, group conversations, realtime
delivery, typing indicators, presence, unread counts, and avatar uploads. The
interface is a warm paper-and-ink design with light and dark themes.

- **Frontend:** React 19, Vite 7, Tailwind CSS 4, TanStack Query, Zustand, Socket.IO client
- **Backend:** Node.js, Express 5, MongoDB/Mongoose, Socket.IO, JWT access tokens + rotating refresh tokens
- **Deployment:** frontend on [Vercel](https://vercel.com), API on [Render](https://render.com), database on MongoDB Atlas

Supporting documents:

- [`AUDIT.md`](./AUDIT.md) — Phase 0 security and architecture audit
- [`DESIGN.md`](./DESIGN.md) — visual system, tokens, responsive and accessibility decisions
- [`QA.md`](./QA.md) — manual release checklist
- [`CHANGELOG.md`](./CHANGELOG.md) — what changed in each phase

---

## 1. How it fits together

```
Browser (Vercel)
  ├── HTTPS + JSON  ──────────────►  Express API (Render)
  ├── WebSocket (Socket.IO) ──────►  same process, same port
  └── refresh cookie (httpOnly) ──►  /api/auth/*

Express API
  ├── MongoDB Atlas
  ├── Brevo HTTP API (verification / reset email)
  └── Cloudinary (signed avatar uploads)
```

The access token is kept **in memory** in the browser. The rotating refresh
token lives in an `httpOnly` cookie scoped to `/api/auth`, so JavaScript cannot
read it. A 401 triggers one silent refresh and a retry; the socket reconnects
with the refreshed token when a handshake is rejected.

Uploads are signed by the API. Cloudinary credentials never reach the browser.

### Repository layout

```
chatting/
├── backend/
│   ├── index.js                 entry point used by `npm start`
│   └── src/
│       ├── app.js               middleware, routes, /health
│       ├── server.js            boot, sockets, graceful shutdown
│       ├── config/              validated environment
│       ├── controllers/         thin HTTP layer
│       ├── services/            business logic
│       ├── models/              Mongoose schemas
│       ├── routes/              Express routers + zod validation
│       ├── middlewares/         auth, errors, rate limits, sanitising
│       ├── sockets/             authenticated realtime protocol
│       ├── scripts/migrate.js   one-time production migration
│       └── tests/               API tests
├── frontend/
│   ├── src/
│   │   ├── features/            auth, chat, users (API + stores)
│   │   ├── components/          pages and UI primitives
│   │   ├── lib/                 socket singleton, theme helpers
│   │   ├── api/                 single axios client
│   │   └── Context/             ChatState facade over Query/Zustand/socket
│   └── vercel.json              SPA rewrite + static cache/security headers
└── render.yaml                  Render blueprint for the API
```

---

## 2. Local development

### Prerequisites

- Node.js 20 or newer (backend declares `>=18.18`)
- A MongoDB database — local `mongod` or a free Atlas cluster
- Optional: a Brevo API key for real email; without it, signup/reset OTPs are
  printed to the backend log in development
- Optional: Cloudinary credentials; without them, avatar uploads are disabled

### 2.1 Backend

```bash
cd backend
cp .env.example .env
npm ci
npm run dev
```

The API listens on `http://localhost:3000` by default (the examples use 3000;
the code default is 5000 if `PORT` is unset). With no email provider configured,
the signup response and server log contain a `devOtp` you can enter in the UI.

Required values in `backend/.env`:

| Variable | Notes |
| --- | --- |
| `MONGO_URI` | Local or Atlas connection string |
| `ACCESS_TOKEN_SECRET` | At least 32 random characters |
| `REFRESH_TOKEN_PEPPER` | At least 32 random characters, different from the access secret |
| `OTP_PEPPER` | At least 16 random characters |
| `FRONTEND_URLS` | Comma-separated allowed origins, e.g. `http://localhost:5173` |

Useful optional values:

| Variable | Default | Notes |
| --- | --- | --- |
| `PORT` | `5000` | The app's examples use `3000` |
| `COOKIE_SAMESITE` | `lax` in dev, `none` in production | Cross-site deployment needs `none` |
| `COOKIE_SECURE` | `true` in production, `false` otherwise | Must be `true` with `SameSite=None` |
| `TRUST_PROXY` | `1` | Render/Vercel sit behind one proxy hop |
| `BREVO_API_KEY`, `EMAIL_FROM` | empty | Required in production; otherwise OTP endpoints return 503 |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | empty | Uploads disabled until all three are set |
| `LOG_LEVEL` | `info` | `debug`, `warn`, `silent`, etc. |

Generate secrets with:

```bash
openssl rand -hex 32
```

Run it three times and use a different value for each secret.

### 2.2 Frontend

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

`frontend/.env` needs one value:

```dotenv
VITE_API_URL=http://localhost:3000
```

Use `http://localhost:5173`, not `127.0.0.1`, when opening the app. The API's
CORS allowlist matches the origin exactly, and `localhost` and `127.0.0.1` are
different origins.

### 2.3 Tests and checks

```bash
# backend
cd backend
npm run lint
npm test          # needs MongoDB on 127.0.0.1:27017 (uses an isolated test DB)

# frontend
cd frontend
npm run lint
npm test
npm run build
```

Formatting is handled by Prettier:

```bash
npm run format        # write
npm run format:check  # verify
```

---

## 3. Database migration

The Phase 1 security release changed the data model. Run the migration **once**
against the target database before the new server handles traffic:

```bash
cd backend

# Bash
MONGO_URI="mongodb+srv://..." npm run migrate

# PowerShell
$env:MONGO_URI="mongodb+srv://..."; npm run migrate
```

What it does, and why it is safe to re-run:

1. Lowercases existing emails and reports collisions it cannot resolve.
2. Merges duplicate direct chats and moves their messages to the surviving chat.
3. Backfills the stable `directKey` used by a unique index.
4. Builds all model indexes.
5. Invalidates every existing login session once (`tokenVersion` + refresh tokens).

> **Expected side effect:** everyone is signed out after the migration. That is
> intentional, because old tokens were issued before token versioning existed.
> Resolve any email collision the migration reports manually.

In development and test, indexes are built automatically at boot. In
production they are not, so the migration is the deploy gate. Do not put
`npm run migrate` in the build command: it would run on every deploy and sign
every user out each time.

---

## 4. Deploying

### 4.1 MongoDB Atlas

1. Create a cluster and a database user with read/write access.
2. Add a network access rule for Render. Free plans usually need `0.0.0.0/0`;
   restrict it if you have static egress.
3. Copy the SRV connection string and append the database name, e.g.
   `.../inkwell?retryWrites=true&w=majority`.

### 4.2 API on Render

The repository includes [`render.yaml`](./render.yaml). Either:

- **Blueprint:** Render dashboard → New → Blueprint → select this repository, or
- **Manual web service:** root directory `backend`, build `npm ci`, start
  `npm start`, health check path `/health`.

Set these environment variables:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGO_URI` | Atlas connection string |
| `ACCESS_TOKEN_SECRET` | 32+ random characters |
| `REFRESH_TOKEN_PEPPER` | 32+ random characters (different) |
| `OTP_PEPPER` | 16+ random characters |
| `FRONTEND_URLS` | Your Vercel production URL, e.g. `https://inkwell.vercel.app` (comma-separate extras) |
| `COOKIE_SAMESITE` | `none` |
| `COOKIE_SECURE` | `true` |
| `TRUST_PROXY` | `1` |
| `BREVO_API_KEY` | Brevo API key |
| `EMAIL_FROM` | Verified sender address in Brevo |
| `CLOUDINARY_*` | Optional, for avatar uploads |

Notes:

- Do **not** set `PORT`; Render provides it.
- `FRONTEND_URLS` entries must include the scheme, must not end with `/`, and
  must match the browser origin exactly. Add each Vercel preview domain you
  actually test from.
- WebSockets work on Render web services with no extra setting. Free instances
  sleep after inactivity, so the first request after a nap is slow; the socket
  client reconnects automatically.
- Cookies are cross-site (`Vercel` → `Render`), which is why `SameSite=None;
  Secure` is required. Both sites must be HTTPS.

Run the migration from your machine against the same `MONGO_URI` before sending
real traffic (see section 3). Then confirm:

```bash
curl https://YOUR-SERVICE.onrender.com/health
# {"status":"ok","db":"connected","uptime":...}
```

### 4.3 Frontend on Vercel

1. Import the repository and set **Root Directory** to `frontend`.
2. Framework preset: Vite. Build command `npm run build`, output `dist` (also
   declared in `frontend/vercel.json`).
3. Add an environment variable for Production (and Preview if needed):

   ```dotenv
   VITE_API_URL=https://YOUR-SERVICE.onrender.com
   ```

   No trailing slash. Vite inlines this at build time, so **redeploy after
   changing it**.
4. Deploy, copy the production URL, then update `FRONTEND_URLS` on Render and
   redeploy the API. Until that is done, browser requests are rejected by CORS.

`frontend/vercel.json` adds the SPA rewrite (so `/login` survives a refresh),
immutable caching for hashed assets, and baseline security headers. The API
sets its own stricter headers with Helmet.

### 4.4 Deploy order (short version)

1. Create the Render web service and note its URL.
2. Deploy the frontend with `VITE_API_URL` pointing at that URL.
3. Set `FRONTEND_URLS` on Render to the Vercel URL and redeploy the API.
4. Put the same production `MONGO_URI` in your shell and run `npm run migrate`.
5. Open the site, sign up, verify the OTP email, and send a message in two
   browsers to confirm realtime delivery.

### 4.5 Custom domains and Safari

The default setup uses two different sites (`*.vercel.app` and
`*.onrender.com`), so the refresh cookie is a third-party cookie. Safari's
Intelligent Tracking Prevention can block or shorten the life of third-party
cookies, which may sign users out sooner than expected.

If session persistence in Safari matters, put the app and API on the same
parent domain (for example `app.example.com` and `api.example.com`), set
`COOKIE_DOMAIN=.example.com`, and keep `COOKIE_SAMESITE=lax` if both are
same-site. This is optional; Chrome, Firefox, and Edge handle the cross-site
cookie correctly with `SameSite=None; Secure`.

---

## 5. Operational notes

- **Health check:** `GET /health` returns 200 when MongoDB is connected and 503
  otherwise. It is excluded from request logging and rate limiting.
- **Logging:** `pino` writes structured JSON. Request logs include method, URL,
  status, and duration; secrets are never logged. Set `LOG_LEVEL=debug` while
  diagnosing and return it to `info` afterwards.
- **Graceful shutdown:** `SIGTERM`/`SIGINT` stop accepting connections, close
  Socket.IO, disconnect from MongoDB, and force-exit after 10 seconds.
- **Rate limits:** auth endpoints are stricter than the general API limit. If a
  user reports 429s, check whether they are behind a shared proxy; adjust
  `TRUST_PROXY` rather than disabling the limiter.
- **Uploads:** 2 MB default, JPEG/PNG/WebP/GIF only. Change `MAX_UPLOAD_MB` if
  needed and keep it at or below 10.
- **Email:** In production, signup and password reset return 503 when Brevo is
  not configured. There is no development OTP fallback in production.

## 6. Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Browser console shows a CORS error | `FRONTEND_URLS` does not match the exact origin (scheme, host, port, no trailing slash), or the API was not redeployed |
| Login succeeds but refresh fails | Cookie is not `SameSite=None; Secure`, the API is not HTTPS, or a proxy is stripping `Set-Cookie` |
| Immediate logout in Safari only | Third-party cookie restrictions; see 4.5 |
| Signup returns `EMAIL_UNAVAILABLE` | Set `BREVO_API_KEY` and a verified `EMAIL_FROM` |
| `/health` returns 503 | MongoDB is unreachable or Atlas network access is missing |
| Socket connects then disconnects | Access token expired and refresh failed; check the refresh endpoint and cookie |
| Avatar upload says disabled | All three `CLOUDINARY_*` values are required |
| Vercel refresh on `/login` 404s | `frontend/vercel.json` was not deployed or the root directory is wrong |
| Render start fails on boot | Missing/invalid env var; the process validates configuration and exits with a readable message |

## 7. Security summary

- Short-lived access JWT, rotating hashed refresh tokens, reuse detection, and
  server-side invalidation (`tokenVersion`).
- No tokens in `localStorage`; refresh cookie is `httpOnly`, scoped, and secure.
- Zod validation on every route and socket event, strict schemas, body limits.
- NoSQL-injection and XSS sanitising, restricted user search, generic auth
  errors, dummy-hash timing equalisation.
- Helmet, CORS allowlist, per-route and per-socket rate limits.
- Socket handshake authentication and per-event membership checks; the sender
  is always derived from the token, never from the payload.
- Server-side signed Cloudinary uploads; no unsigned preset.
- Secrets are environment-only. If a real key was ever committed or shared,
  rotate it in the provider dashboard.

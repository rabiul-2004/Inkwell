# Changelog

All notable changes to Inkwell. The project was rebuilt in four phases on the
`revamp` branch; earlier history is the original prototype.

## 2026-12-03 — Phase 4: deployment readiness

### Added

- `render.yaml` blueprint for the API: Node runtime, `backend` root directory,
  `/health` health check, and environment variables with secrets left unset.
- `frontend/vercel.json`: SPA rewrite, immutable asset caching, and baseline
  security headers.
- Root `README.md` with local setup, environment reference, migration steps,
  Render/Vercel deployment order, cross-site cookie notes, and troubleshooting.
- `QA.md` release checklist and this changelog.

### Changed

- Documented the existing `/health` endpoint, structured request logging, and
  graceful shutdown as the production operating contract.
- Documented the required one-time production migration and the deliberate
  sign-out it causes.
- Expanded `.gitignore` for deploy tooling output and coverage.

### Fixed

- Replaced the default Vite README in `frontend/` with a project-specific one.

## 2026-12-03 — Phase 3: interface redesign

### Added

- “Paper and ink” design system: warm light palette, matching dark palette,
  serif display face, and token-driven surfaces, borders, and shadows.
- Pre-paint theme script so the saved light/dark choice applies before React
  mounts (no flash), plus a synced theme store and toggle.
- Brand mark, Inkwell favicon, and a redesigned auth screen, inbox,
  conversation pane, search drawer, group dialog, and shared primitives.
- Responsive single-pane mobile layout with a back button; two-pane desktop
  layout.
- Short rise/fade animations with full `prefers-reduced-motion` support.
- Accessibility work: skip link, visible focus rings, labelled drawer/modal,
  Escape handling, scroll lock, live regions, and `aria-current`/`aria-pressed`
  states.
- `DESIGN.md` documenting the system.

### Fixed

- Nested `<form>` in the login/forgot-password flow caused a hydration error;
  the reset dialog now lives outside the login form.

## 2026-12-03 — Phase 2: structure and state

### Added

- Feature modules on the frontend: `features/auth`, `features/chat`,
  `features/users`, each owning its API calls.
- TanStack Query for chats, messages, and user search; Zustand for session and
  UI state. `ChatState` remains as a facade so components stay readable.
- One axios client with in-memory access token and silent refresh; one socket
  singleton with acknowledgement-based sends and REST fallback.
- Shared UI primitives (`Button`, `Input`, `Modal`) and `chatUtils` unit tests.
- ESLint and Prettier configuration and scripts for both apps.
- Layered backend modules (controllers → services → models) with shared
  serializers, `AppError`, and `asyncHandler`.

### Changed

- Backend controllers are thin; membership, admin, and race-safety rules live in
  services and are reused by REST and Socket.IO.
- Cursor pagination for messages; indexes for chat lists and lookups.

## 2026-12-03 — Phase 1: security and auth overhaul

### Added

- Access JWT (short-lived) plus rotating, hashed refresh tokens in an
  `httpOnly` cookie, with reuse detection, logout, logout-all, and reset
  invalidation via `tokenVersion`.
- Zod-validated environment configuration that fails fast, with `.env.example`
  files for both apps.
- Zod validation on every route and socket event; strict object schemas and
  request body limits.
- NoSQL-injection and XSS sanitising; authenticated, rate-limited user search
  that excludes the caller and never exposes emails.
- Helmet, CORS allowlist, general/auth/socket rate limits.
- Socket.IO handshake authentication, per-event membership checks, and a
  server-derived sender. Multi-socket presence.
- Brevo HTTP email for signup and password-reset OTPs: HMAC-hashed codes,
  attempt caps, resend cooldown, crypto RNG, and no production dev fallback.
- Signed server-side Cloudinary avatar uploads; the unsigned preset is gone.
- Group rules: only admins can rename/add/remove; the last admin cannot leave
  or be removed until ownership is transferred.
- One-time migration for lowercase emails, duplicate direct chats,
  `directKey`, indexes, and session invalidation.
- API tests covering auth, OTP, chat creation, pagination, and authorization.

### Changed

- Frontend auth rewritten: access token in memory, refresh cookie, silent
  refresh on boot and 401, no token in `localStorage`.
- Signup/reset screens use the new OTP API; signed avatar upload replaces the
  public Cloudinary preset.
- Realtime UI uses acknowledgement-based sends, unread counts, presence, and
  typing indicators.
- Dependency upgrades reduced runtime audit findings to zero; remaining
  moderate advisories are dev-only (`nodemon`/`minimatch`).

## 2026-12-02 — Phase 0: audit

### Added

- `AUDIT.md`: full read of tracked source, git-history secret scan (none
  found), dependency audit, local API/socket probes, browser walkthrough, and
  a prioritised remediation plan.

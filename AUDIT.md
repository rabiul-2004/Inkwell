# Audit — MERN Chat App (Phase 0)

- **Audit date:** 2026-12-02
- **Repository:** `rabiul-2004/chatting` (branch `main`, commit `6b03a93`)
- **Scope:** full read of tracked source, git-history secret scan, dependency audit, local run with an isolated MongoDB database, API/socket probes, browser walkthrough, Lighthouse.
- **No application code was changed in Phase 0.** This document is the only new file.
- **Working-tree note:** `.claude/settings.local.json` was already deleted by the user before this audit. It was left untouched and is not part of the Phase 0 commit.

---

## 1. Executive summary

The app is a working prototype with the expected happy path (login, create a direct chat, send a message), but it is **not safe to deploy as-is**. I reproduced several critical issues locally:

1. **A single unauthenticated socket message can crash the Node process** (`joinChat` with `null`).
2. **Socket.IO has no authentication or authorization.** Anyone can claim another user's ID, join any chat room, inject fake messages into other users' inboxes, and receive events for chats they do not belong to.
3. **NoSQL/regex injection is possible** on login and user search, and `GET /api/user/getalluser` exposes every account (name + email) without authentication.
4. **Group authorization is missing.** A normal member (or even a non-member, if they have the chat ID) can rename a group, add members, or remove the admin. Verified: Carol hijacked a group owned by Alice.
5. **JWTs never expire and cannot be revoked.** "Logout" only deletes `localStorage`; the token continues to work.
6. **Signup stores the plaintext password in the OTP collection** for up to 10 minutes. OTPs are also stored plaintext, have no attempt limit, and their TTL index **fails to build** because MongoDB does not allow TTL on this compound index.
7. **Production start command is broken.** `backend/package.json` runs `nodemon index.js`, but `nodemon` is not a dependency.

The frontend has the usual prototype problems: a single context that re-renders every consumer, a socket connection that is torn down and recreated whenever the selected chat changes, messages fetched without pagination, stale presence state, and a dark-only desktop-first UI. Vite is already used, so there is **no CRA → Vite migration needed**.

Dependency audit (as of 2026-12-02): **backend 9 vulnerabilities** (1 critical, 5 high), **frontend 21 vulnerabilities** (2 critical, many high). Most look fixable by upgrading direct packages and lockfiles, but this must be done carefully with tests.

---

## 2. Current architecture

```
chatting/
├── backend/                     Express 5 + Socket.IO, CommonJS
│   ├── index.js                 Express setup, HTTP server, Socket.IO init, listen
│   ├── config/env.js            required-env check (throws)
│   ├── lib/db.js                Mongoose connect (not awaited)
│   ├── lib/emailService.js      Gmail OAuth2 + nodemailer, OTP emails
│   ├── middlewares/validateUser.js  Bearer JWT auth
│   ├── models/                  User, Chat, Message, OTP
│   ├── controllers/             user, chat, message logic (fat controllers)
│   ├── routes/                  user, chat, message routers
│   ├── socket/index.js          all socket handlers in one file
│   └── utils/serializeChat.js   Map → object for unreadCount
└── frontend/                    Vite 7 + React 19, JavaScript/JSX
    ├── src/App.jsx              Router + toast container
    ├── src/Context/ChatProvider.jsx  single global context for auth, chats,
    │                            messages, socket, typing, presence
    ├── src/api/instances.js     Axios singleton + bearer token interceptor
    ├── src/components/          Auth, chat, and three UI primitives
    └── src/index.css            Tailwind 4 theme, dark-only tokens
```

- **Frontend build:** Vite 7, React 19, React Router 7, Tailwind CSS 4, Axios, Socket.IO client, React Toastify. No state-management or server-state library.
- **Backend:** Express 5, Mongoose 8, Socket.IO 4, JWT (`jsonwebtoken`), bcrypt, nodemailer + Google APIs.
- **Database:** MongoDB Atlas (local `.env` points at Atlas). No migrations or seed scripts.
- **Realtime model:** REST persists the message; the sender's browser then emits `newMessage`; the server relays a client-supplied object to user rooms. Socket state is in-memory.
- **Auth model:** one non-expiring JWT in `localStorage`, sent as `Authorization: Bearer …`. No refresh token, no server-side session, no revocation.
- **Avatar upload:** browser → unsigned Cloudinary preset → URL stored in `User.pic`.
- **Deployment:** no `vercel.json`, `render.yaml`, health check, or deploy documentation in the repo. Backend `npm start` currently fails (see B-01).

---

## 3. Bug list

Severity: **Critical** = data breach/DoS/auth bypass now; **High** = broken core behavior or exploitable with an account; **Medium** = UX/data correctness; **Low** = polish.

### Critical

| ID | File / line | Bug | Reproduction | Planned fix |
|---|---|---|---|---|
| B-01 | `backend/package.json:6-8` | `npm start` runs `nodemon index.js`, but `nodemon` is not installed. Production backend cannot boot. | `cd backend && npm start` → `'nodemon' is not recognized`. | `start: node src/server.js`, `dev: nodemon src/server.js`, add `nodemon` as a devDependency. |
| B-02 | `backend/socket/index.js:50-56` | Any socket can call `joinChat` with `null`/`undefined`; `chatId.toString()` throws and **kills the process**. Verified locally. | Connect a socket, emit `joinChat` with `null`; server exits with `TypeError: Cannot read properties of null`. | Validate every payload with zod before use; wrap handlers; never let a socket event throw into the process. |
| B-03 | `backend/socket/index.js:12-17` | Socket "authentication" is `setup({_id})` with a client-supplied ID. No JWT check. | Connect with no token, emit `setup` using another user's `_id`; server marks them online and joins their personal room. | Authenticate in the Socket.IO handshake middleware using the same access token; derive `socket.data.user` on the server. |
| B-04 | `backend/socket/index.js:50-74` | No room authorization. Anyone can join any chat ID; `newMessage` trusts the client-supplied `chat.users`, `sender`, `content`. | Emit `joinChat` with a known chat ID; another socket emits a forged `newMessage`; real user receives the forged text. Verified. | Authorize membership in DB before join; never accept sender/chat objects from the client; persist via service, then emit the server-created message. |
| B-05 | `backend/controllers/userControllers.js:89-115`, `224-243`; `routes/userRoutes.js:34` | NoSQL injection and public user enumeration. Login accepts `{email: {$ne:null}}`; `getuser?search=.*` returns everyone; `getalluser` is unauthenticated and returns all users. | POST `/api/user/login` with `{"email":{"$ne":null},"password":"…"}` → logs in as the first matching user. GET `/api/user/getalluser` → full list. | Zod validation (string email), `express-mongo-sanitize`/manual object rejection, escape regex, require auth on search, remove unauthenticated user list. |
| B-06 | `backend/controllers/chatController.js:156-245` | Group authorization missing: rename/add/remove have no membership or admin check. | Carol renamed Alice's group to "Hijacked by Carol"; Bob removed Alice (admin) from the group. Verified. | Service-level checks: caller is a member; only group admin can rename/add/remove; prevent removing the last admin. |
| B-07 | `backend/controllers/userControllers.js:77,103`; `middlewares/validateUser.js:11` | Access JWT has no `expiresIn`, issuer, audience, or version. Password reset does not invalidate sessions. | Capture token, "log out" in the UI, call `/api/chat/fetchallchats` with the same token → 200. | Short-lived access JWT + refresh-token rotation with server-side hashed token records, `tokenVersion` on user, revoke on logout/reset. |
| B-08 | `backend/controllers/userControllers.js:31-37`; `models/otpModel.js:6-11` | Plaintext password stored in `OTP.userData`; OTP stored plaintext; no attempt limit or resend limit. | Create signup OTP and inspect the `otps` collection. 1,000,000 guesses are possible within the 10-minute window. | Never store the password: hash it before storing or collect it after OTP verification. Hash OTP with a server pepper, cap attempts, rate-limit, use `crypto.randomInt`. |
| B-09 | `backend/models/otpModel.js:16` | TTL index is invalid (`email + purpose + expiresAt` + `expireAfterSeconds`). `syncIndexes()` fails; expired OTPs are never removed automatically. | `OTP.syncIndexes()` → "TTL indexes are single-field indexes". Verified; `otps` only has `_id_`. | Use a single-field TTL index on `expiresAt`, plus a normal compound lookup index. |
| B-10 | `backend/index.js:27-39`, error paths throughout | No central error handler. Validation/body-parser errors return HTML stack traces; some controllers return `error` objects with internal details. | POST malformed signup body → HTML `ValidationError`; 200 KB message → HTML 413; invalid chat ID → JSON containing Mongoose cast internals. | Central JSON error middleware, typed `AppError`, zod validation, hide internals in production, consistent `{ success, error: { code, message, details? } }`. |
| B-11 | `backend/controllers/chatController.js:180-183, 211-213, 242-244` | Error branches for rename/add/remove only `console.error` and **never respond**, so the request hangs until timeout. | Force a DB error or invalid ID in `renamegroupchat`; client spinner continues. | Return through `next(err)`; central handler. |

### High

| ID | File / line | Bug | Reproduction | Planned fix |
|---|---|---|---|---|
| B-12 | `frontend/src/Context/ChatProvider.jsx:121-219` | Socket is disconnected/reconnected whenever `selectedChat` changes (effect dependency). Causes presence flapping, missed events, repeated DB writes, and unnecessary online/offline broadcasts. | Watch backend logs while switching chats: `setup`/online updates repeat; network tab shows new WebSocket per selection. | Create the socket once per authenticated session; store chat membership separately; rejoin rooms on `connect` without recreating the socket. |
| B-13 | `frontend/src/Context/ChatProvider.jsx:129-169` | Socket handlers close over `selectedChat` from the render in which the effect ran; delivery/dedupe decisions can be stale. | Send a message to a chat immediately after switching chats; it may be dropped from the message pane. | Use refs/Zustand for current chat; dedupe by server ID; fetch missed messages after reconnect. |
| B-14 | `frontend/src/Context/ChatProvider.jsx:46-75`; `ChatBox.jsx:53-57` | Message send has no optimistic state and no failure state. On failure the input is cleared anyway. A response arriving after a chat switch appends the message to the wrong chat. | Stop backend, send text → toast appears, text is lost. Or send then switch chats quickly → message appears in the new chat. | Optimistic message with `clientId`, `sending/sent/failed` states, retry, and guard updates by chat ID. |
| B-15 | `frontend/src/Context/ChatProvider.jsx:34-44`; `ChatBox.jsx:31-37` | No request cancellation/guard for `fetchMessages`; rapid chat switching can resolve out of order and show chat A's messages in chat B. | Throttle the network and click two chats quickly. | TanStack Query keyed by chat ID, `AbortSignal`, stale-response guard, cursor pagination. |
| B-16 | `backend/controllers/messageController.js:33-47`; `chatController.js:129-153` | Unread counts use read-modify-write (`get` → `set` → `save`). Concurrent sends/read receipts can lose updates; opening a chat also bumps `updatedAt`, reordering the list. | Send two messages concurrently while opening the chat. | Atomic `$inc`/`$set` on per-user keys, or a `lastReadAt` model; separate `lastMessageAt` from `updatedAt`. |
| B-17 | `frontend/src/Context/ChatProvider.jsx:137-168`; `MyChats.jsx:50-54` | Unread count is incremented locally only if chat exists; receiving a message for a chat not yet in the list is ignored. Opening a chat resets count before messages load, and incoming messages while open do not call `markAsRead`. | Receive a message in a newly created group → chat list does not update until refresh. Send to an open chat → badge may appear. | Treat server unread counts as source of truth; refetch/mark-read on open and on receive-while-viewing; merge unknown chat IDs by refetching. |
| B-18 | `frontend/src/Context/ChatProvider.jsx:186-214`; `ChatBox.jsx:128` | `selectedChat` is a snapshot. Presence updates only replace objects in `chats`; the open chat header keeps stale `isOnline`/`lastSeen`. `onlineUsers` state is never read. | Open a chat, then take the other user offline; header still says "Online". | Single normalized user/presence store; select derived users by ID; subscribe header to presence map. |
| B-19 | `backend/socket/index.js:9-10, 76-121`; `frontend/.../Header.jsx:55` | Presence map stores one socket per user. Closing the newest tab marks the user offline while another tab is connected; the header always shows a green dot for yourself. | Two sockets `setup` as Bob; disconnect the second → API says `isOnline:false` although the first is still connected. Verified. | Track `Map<userId, Set<socketId>>`; only mark offline when the last socket disconnects; connection-status indicator driven by client socket state. |
| B-20 | `backend/controllers/messageController.js:27-33, 83-87`; `models/messageModel.js` | Message send is a multi-step non-atomic flow; socket relay is separate. If the relay fails, other users don't see the message until refresh. Send does not verify `content` after trimming; whitespace-only messages are persisted. | POST `"   "` → 200 with `content: ""`. Disable socket after send → recipient sees nothing until reload. | Persist + update chat atomically (transaction/session or single update), emit server-side with ack, trim and validate 1..N chars. |
| B-21 | `backend/controllers/messageController.js:56, 90`; `chatController.js:47, 83, 125`; `userControllers.js` | Inconsistent API contracts: arrays vs bare objects vs `{success}`; errors as `{success:false,error}` objects; some responses use `res.send(error)`; auth failures return 501. | Invalid token → `501 Internal Server Error`; `GET fetchallchats` → array; `POST accesschat` → bare object. | Standard response envelope, status codes, DTO serializers, and one error format. |
| B-22 | `backend/index.js:17-18`; `backend/middlewares/validateUser.js:22-25` | CORS is `cors()` (any origin), no helmet, no rate limiting, no explicit body limit, auth errors log full exception and return 501. | `OPTIONS` from any origin is allowed; hammer `/login` without a 429. | Allowlist from env, helmet, rate limits (stricter auth), body limits, correct 401/403. |
| B-23 | `frontend/src/api/instances.js:7-25` | Token read/parsing on every request; malformed `localStorage` throws. 401 hard-redirects immediately (including login-page failures when old data exists); no refresh or request queue. | Set invalid JSON in `userInfo` → app crashes. Log out server-side/rotate secret → abrupt redirect. | Auth store with safe parsing; single-flight refresh; retry once; then redirect. Use the new auth mechanism. |
| B-24 | `frontend/src/Context/ChatProvider.jsx:20-23`; `Home.jsx:9-15` | Auth boot state starts as `""`; Home checks `user === undefined` (never true), navigates to `/login` before storage is read, then Login redirects back. Token is never validated on boot. | Refresh `/` while logged in → visible login flash / extra navigation. | Explicit `status: loading|authenticated|guest`; bootstrap refresh call before rendering protected routes. |
| B-25 | `frontend/src/components/AuthComponents/Signup.jsx:41-64, 29-39` | Cloudinary unsigned upload preset and cloud name are hard-coded as fallbacks in client source. Only `file.type.startsWith("image/")` is checked; no size limit; server accepts any `pic` URL. | Anyone can reuse the preset; large/invalid files reach Cloudinary; direct API call can set arbitrary URL. | Server-side signed upload endpoint or strict server validation; `VITE_*` only for public cloud name, never a secret; size/type checks; default avatar local/initials. |
| B-26 | `backend/models/userModel.js:8, 33`; `controllers/userControllers.js:13, 96, 124` | Email is not normalized; login/signup are case-sensitive. OTP verification looks up lowercased email while signup stores original casing, so uppercase registration cannot verify. | Sign up with `Alice@Example.test` → OTP lookup fails; login with `ALICE@…` → 404. Verified. | Normalize email to lowercase on write and query; backfill existing data (requires decision, see §8). |
| B-27 | `backend/controllers/chatController.js:13-49`; `models/ChatModel.js` | Direct-chat creation is find-then-create with no unique constraint. Under real latency two requests can create duplicate conversations. Local timing did not reproduce, but the TOCTOU window is real. | Two clients call `accesschat` with the same pair simultaneously. | Deterministic `directKey` + sparse unique index, or transaction; dedupe existing data (decision needed). |
| B-28 | `backend/controllers/userControllers.js:117-158`; signup/login | User enumeration: distinct 404 "No user exists" vs 401 "Invalid Password"; forgot-password reveals accounts. OTP resend/email sending has no rate limit. | Probe endpoints to discover registered emails; trigger many emails. | Generic auth responses, rate limiting, resend cooldown. |

### Medium

| ID | File / line | Bug | Reproduction | Planned fix |
|---|---|---|---|---|
| B-29 | `frontend/src/Context/ChatProvider.jsx:221-232` | `joinChat`/`leaveChat` effect depends on `selectedChat._id` but uses whole `selectedChat`; no rejoin after reconnect, no missed-message fetch. | Disconnect network, receive messages, reconnect → messages missing until reselect/refresh. | Join/leave on a stable room manager; on reconnect refetch chats and messages after last cursor. |
| B-30 | `frontend/src/components/ChatPageComponents/ChatBox.jsx:39-41` | Always scrolls to bottom on every message change; no near-bottom detection, no "new messages" pill; scroll position will break when pagination is added. | Scroll up while messages arrive → forced to bottom. | Track `atBottom`, only auto-scroll when near bottom; preserve `scrollHeight` on prepend. |
| B-31 | `frontend/src/components/ChatPageComponents/ChatBox.jsx:80-107` | Rename mutates `selectedChat.chatName` directly, then forces a message state clone; leaving group calls `window.location.reload()`. | Rename/leave group → full page reload, selection lost. | Query invalidation and immutable cache updates; no reload. |
| B-32 | `frontend/src/components/AuthComponents/Login.jsx:103-110` | Login is a button `onClick`, not a `<form onSubmit>`, so Enter does not submit; password visibility control is a `<span>` (not keyboard/AT accessible). | Focus password, press Enter → nothing. Tab to eye icon → cannot activate. | Semantic form + real `button type="button"` with `aria-label`. |
| B-33 | `frontend/src/components/ui/Modal.jsx:14-29` | Modal has no focus trap, Escape handling, `role="dialog"`, `aria-modal`, or backdrop close; body scroll not locked. | Open group/reset modal, press Escape → stays; Tab escapes behind overlay. | Accessible dialog primitive (Radix/shadcn-style or hand-rolled) with focus restoration. |
| B-34 | `frontend/src/components/ChatPageComponents/Header.jsx:11-15` | Logout only clears localStorage; no server invalidation; socket cleanup relies on state effect. | Reuse token after logout → still valid. | Call logout endpoint, revoke refresh token, clear store, disconnect socket. |
| B-35 | `frontend/src/components/ChatPageComponents/Header.jsx`; `MyChats.jsx:57`; `AuthPage.jsx:9-11`; `index.css` | Desktop-only layout: fixed `w-1/3`, `h-screen`, 420px auth card; no mobile single-pane view; on-screen keyboard can hide the composer; no safe-area handling. | Open at 360×640 → chat pane squeezes to ~120px; keyboard covers input. | Mobile-first redesign with `dvh`, safe-area insets, single-pane slide navigation, 44px targets. |
| B-36 | `frontend/src/components/ChatPageComponents/MyChats.jsx:62-108` | Chat list has no timestamp, no relative time, no group preview, no empty-state design, no unread total; all chats fetched at once. | Empty state is plain text; list previews only content. | New design + pagination/lazy fetching + grouped timestamps. |
| B-37 | `frontend/src/components/ChatPageComponents/SideDrawer.jsx:20-31`; `GroupChatModal.jsx:20-31` | Search only runs on Enter/button, no debounce; query is interpolated without `encodeURIComponent`; no abort; errors only toast. | Search `a&b` → malformed query; typing then clicking search spams requests. | Debounced query with AbortController and encoded params. |
| B-38 | `backend/models/messageModel.js:3-10`; `ChatModel.js:3-17` | No required fields on sender/chat/content, no length limits, no indexes. `latestMessage` can dangle. | Whitespace message stored; full scans on every history fetch. | Required refs, max lengths, `{chat:1, createdAt:-1}` index, soft-delete fields. |
| B-39 | `backend/controllers/userControllers.js:77`; frontend auth | New token is returned without `expiresIn`; client never silently refreshes. Expiry is impossible to handle gracefully because it never happens until secret rotation. | Rotate `SECRET_KEY` → all clients redirected at next request. | Access/refresh pair, expiry handling, refresh on boot and 401. |
| B-40 | `frontend/src/components/ChatPageComponents/GroupChatModal.jsx:54-57`; `chatController.js:87-127` | Group members sent as a JSON string; no dedupe; creator can be included twice; no max members; any user ID accepted; add/remove UI does not exist despite backend endpoints. | Create group with duplicate IDs or nonexistent user → cast error / duplicates. | Proper array schema validation, dedupe, existence check, member management UI in Phase 3. |
| B-41 | `backend/controllers/chatController.js:129-154` | `markAsRead` uses `chat.save()`; racing with message increments can overwrite counts; no read cursor. | Send and mark-read concurrently. | Atomic per-user update and/or `lastReadAt`; emit read receipts later. |
| B-42 | `frontend/src/components/Home.jsx:15`; `App.jsx` | `user === undefined` check is dead code, and there is no 404 route or route guard component. | Visit `/nonsense` → blank app. | Router with guards and NotFound. |
| B-43 | `backend/index.js:41`; `lib/db.js:3-11` | Server listens even if DB connection fails; no retry/backoff; no health check; no graceful shutdown; no `trust proxy`; no `0.0.0.0` explicit. | Stop MongoDB → process still returns 200 on `/`. | Fail-fast connect with retry, `/health` that checks DB, graceful SIGTERM, trust proxy, bind explicit. |

### Low

| ID | File / line | Bug |
|---|---|---|
| B-44 | `frontend/index.html:5-8` | Title "frontend", Vite favicon, no meta description, no theme-color, no pre-paint theme script (will flash wrong theme). |
| B-45 | `frontend/src/index.css` | Dark-only default indigo/slate theme; no light mode; no design tokens beyond six colors; generic gradient/glass look. |
| B-46 | `frontend/src/App.css` (empty), `src/assets/react.svg`, `public/vite.svg`, template `README.md` | Dead template assets/docs. |
| B-47 | `frontend/src/components/ChatPageComponents/ChatBox.jsx:153` | `isAdmin` computed but unused; group admin capabilities are not implemented. |
| B-48 | `backend/controllers/userControllers.js:224-227`; `socket/index.js:124` | `getAllUser` route is unused by the client (and insecure); `setupSocketHandlers` returns `onlineUsers` but nothing consumes it. |
| B-49 | `frontend/src/components/ChatPageComponents/Header.jsx:55` | Green dot on own avatar is unconditional, even when the socket is disconnected. |
| B-50 | `frontend/src/components/ChatPageComponents/ChatBox.jsx:281-287` | Long unbroken strings/URLs have no `break-words`; links are not clickable; no message max length. |
| B-51 | `backend/.env.example`; `frontend/.env.example` | Backend example omits `BREVO_API_KEY` (present in local env, unused in code); frontend example says port 5000 while backend uses 3000. No `VITE_SOCKET_URL`. |
| B-52 | `frontend/eslint.config.js`, `package.json` | `npm run lint` fails with 12 errors (unused vars, hook deps); no Prettier, no test script. |
| B-53 | `backend/lib/emailService.js:44-45` | `sendMail` returns success/messageId but callers only check success; email failures are swallowed into a generic 500; no retry or provider fallback. |

---

## 4. Security issues (consolidated)

1. **Broken socket authentication/authorization** (B-02, B-03, B-04): unauthenticated, spoofable, injectable, and remotely crashable.
2. **NoSQL/regex injection + unauthenticated user enumeration** (B-05): validate/coerce all query/body values to primitives; disable operator objects; escape regex.
3. **Missing group authorization** (B-06): verify membership and admin on every mutation.
4. **Non-expiring, non-revocable JWT in localStorage** (B-07, B-23): XSS steals a permanent session; logout does not revoke. Needs short access + rotating refresh + server-side token records; auth redesign for cross-site Vercel/Render (see §7).
5. **Plaintext password and OTP storage** (B-08): hash both; never persist the raw password; add attempt limits and secure random OTP.
6. **OTP lifecycle broken** (B-09): invalid TTL index; expired records remain; no cooldown or attempt cap.
7. **Information leakage via errors** (B-10, B-21): stack traces/HTML and internal messages; inconsistent auth status codes (501 for invalid token).
8. **No transport hardening** (B-22): wildcard CORS, no helmet/CSP, no rate limits, no explicit body limits.
9. **User enumeration** (B-28): distinct auth/forgot-password responses.
10. **Upload trust** (B-25): hard-coded unsigned Cloudinary preset, client-only type check, arbitrary `pic` URL accepted by server; no server-side type/size/content validation.
11. **Multi-tab presence spoofing side effect** (B-19): presence can be forced offline by closing one tab, misleading users.
12. **No CSRF risk today** (bearer tokens in Authorization header), but the planned cookie refresh flow must include CSRF protection (`SameSite`, origin check, and/or double-submit token).
13. **Dependency vulnerabilities**: `npm audit` reports 9 backend / 21 frontend issues, including critical transitive packages. Upgrade and re-audit in Phase 1.
14. **Secret scan result:** no `.env` or credential values are tracked in git history. Only `.env.example` placeholders were found. `.gitignore` excludes both `.env` files. **No secret rotation is required from git history right now**, but:
    - the local Google OAuth refresh token and Mongo URI are live secrets and were handled only locally;
    - the hard-coded Cloudinary upload preset in `Signup.jsx` is public and should be rotated/disabled if it is unsigned;
    - if the repo has ever been pushed with `.env` outside this clone, rotate Google OAuth credentials, the Gmail refresh token, `SECRET_KEY`, and the Atlas password.

---

## 5. Performance problems

1. **Socket churn** (B-12): reconnect per chat selection; repeated DB writes and event loss.
2. **Context-wide re-renders**: one `ChatProvider` value object contains auth, chats, messages, typing, presence, drawer, and loading flags. Every change re-renders every consumer. No `useMemo`, selectors, or split stores.
3. **No pagination anywhere**: `fetchallchats`, `getuser`, and `allMessages` load everything; message history grows unbounded.
4. **Missing indexes**: messages have no `{chat, createdAt}` index; chats have no `{users}`/`{updatedAt}` index; `getuser` regex causes collection scans; OTP lookup index failed.
5. **Over-fetching**: chat `users` populate full docs (minus password) on every chat list fetch; user search returns all fields; message populate fetches whole chat document per message list query.
6. **N+1-ish chat load**: `fetchAllChats` populates users + latestMessage, then a second `User.populate` for latestMessage.sender; then client calls `fetchallchats` again after every `accessChat` / group create.
7. **No request dedupe/caching**: no TanStack Query; repeated fetches on mount and navigation.
8. **No debounce/abort on search**; keystroke/button requests can pile up.
9. **Unbounded arrays in memory**: all messages for the selected chat, all chats, all search results.
10. **External avatar hotlinks** to Shutterstock on every avatar render (slow, rate-limited, potentially blocked); default image is remote and large.
11. **No code splitting**; 383 KB JS / 122 KB gzip initial bundle (fine for prototype, improvable with route/feature splitting).
12. **Search/list operations** return unbounded results; no `.lean()`, no projections.

---

## 6. Dead code / unused assets

- `frontend/src/App.css` is empty.
- `frontend/src/assets/react.svg`, `frontend/public/vite.svg`, template `frontend/README.md`.
- `onlineUsers` state in `ChatProvider` is maintained but never consumed.
- `fetchChats` is an unnecessary dependency of the socket effect (and not used inside it).
- `isAdmin` in `ChatBox` is unused; group admin UI is absent.
- `getAllUser` endpoint is unused by the frontend.
- `setupSocketHandlers` returns `onlineUsers`; return value unused.
- `BREVO_API_KEY` exists in the local backend `.env` but no code reads it.
- `dist/` is a stale build artifact locally, correctly ignored by git.
- `isDrawerOpen` controls a drawer that is always rendered in the accessibility tree (translated off-screen), confusing screen readers.

---

## 7. Decisions and tradeoffs to make before Phase 1

These are noted now because a wrong guess would be costly.

### 7.1 Auth across Vercel ↔ Render

The safest practical design is:

- **Short-lived access token (10–15 min), kept in memory only** on the client.
- **Refresh token in an httpOnly, Secure cookie**, rotated on every refresh; hashed refresh-token records in MongoDB; revoke on logout, password change, and reuse detection.
- `credentials: true` + explicit CORS allowlist on the backend.
- On app boot: call `/auth/refresh`; if it succeeds, keep the user signed in; otherwise show login. On 401: single-flight refresh, retry the original request once, then logout.

Cross-site cookie caveat: if the frontend is `*.vercel.app` and the backend is `*.onrender.com`, that is **third-party** cookie territory. `SameSite=None; Secure` works in Chrome/Firefox under current defaults but is blocked or partitioned by Safari ITP, Brave, and some privacy modes. That would make session persistence unreliable for those users.

**Recommended:** use custom domains on the same registrable domain (for example `chat.example.com` + `api.example.com`). Cookies then become same-site (`SameSite=Lax`) and work in all major browsers. This requires buying/configuring a domain and setting `COOKIE_DOMAIN`.

**Fallback if you want to stay on the free default domains:** use `SameSite=None; Secure` cookies and accept that refresh-on-reload may fail in Safari; keep the session working in-tab via the in-memory access token, and document the limitation. A less safe fallback is a refresh token in `sessionStorage` (XSS-exposed) — I do not recommend it.

I need your choice (custom domain vs. accept cross-site cookie limitations) before implementing auth.

### 7.2 Existing data migrations

- **Email lowercase/unique:** normalizing existing emails can collide if both `Alice@…` and `alice@…` exist. Requires a dedupe decision.
- **Duplicate direct chats:** adding a unique `directKey` requires merging/deleting existing duplicate conversations. Local tests did not create duplicates, but production may contain them.
- **Invalidating old sessions:** adding `tokenVersion` will log out all existing sessions once. Usually acceptable, but it is a breaking change.
- **Soft delete for messages** is additive, but changes what "all messages" returns; needs a filter guarantee.

I will not delete/merge user data without explicit approval.

### 7.3 Group admin semantics

Should the creator be the only admin? If the admin leaves, should the group be deleted, ownership transferred to the oldest member, or blocked until a new admin is chosen? I propose: admin can transfer/leave only after promoting another member; otherwise block. This is a small extension point, no data loss.

### 7.4 Cloudinary

The current unsigned preset is public. I propose moving uploads to a server endpoint that signs the upload with `CLOUDINARY_API_SECRET` (kept server-side) and validates type/size, or keeping unsigned uploads but locking the preset to image formats/size and rotating the preset name. The server-side signing route is the safer choice but adds two env vars.

---

## 8. Planned Phase 1 work (mapped to findings)

1. **Auth/session:** bcrypt stays (cost 10 → 12); `select:false` password; access + rotating refresh tokens; logout revocation; `tokenVersion`; silent refresh; auth bootstrap; generic auth errors; rate limits.
2. **Validation:** zod schemas for body/params/query; reject objects where strings expected; escape regex; express-mongo-sanitize or equivalent before handlers; body size limits.
3. **Hardening:** helmet, CORS allowlist, rate limiting (strict auth routes), central `AppError`/error handler, consistent JSON, 401/403/404/422, no stacks in production.
4. **Sockets:** handshake JWT auth, per-event zod validation, DB membership checks, server-derived sender, server-side persistence + ack, per-user message rate limit, multi-socket presence, reconnect resync, graceful handler errors.
5. **Data layer:** required refs, max lengths, timestamps, indexes, message cursor pagination (`before` cursor + limit), `.lean()`/projections, atomic unread updates, direct-chat uniqueness/dedupe (after approval).
6. **OTP:** hash OTP/password (or defer password collection), single-field TTL index, attempt cap, resend cooldown, crypto RNG, atomic verify.
7. **Config/deps:** validated config module, fail-fast DB connect, `/health`, `PORT` fallback, `trust proxy`, graceful shutdown, `.env.example`s, `npm audit` fixes, remove unused deps, Prettier/ESLint, backend tests.
8. **Small UX fixes in Phase 1:** safe localStorage parsing, loading/error states, message send failure feedback, auto-scroll guard, refresh-safe selected chat, connection status.

---

## 9. Verification log (what I actually ran)

**Environment:** local MongoDB 8 on `127.0.0.1:27017` with a disposable audit DB; backend on `:3000`; Vite on `:5173`; seeded test users `alice/bob/carol@example.test`. The real Atlas database was not modified.

| Check | Result |
|---|---|
| Backend boot | 200 on `/`; Mongo connected. `npm start` fails because nodemon is missing. |
| Login → chats → search user → create direct chat → send message | Happy path works. |
| Refresh mid-chat | Session persists, but selected chat and messages are lost; returns to empty chat pane. |
| Invalid/expired token | Returns **501** `Internal Server Error`, not 401. |
| NoSQL login injection | `{"email":{"$ne":null}}` + valid password logged in as first user. |
| Public user list | `GET /api/user/getalluser` returned all 3 test users without auth. |
| Regex search | `getuser?search=.*` returned 2 users (self excluded). |
| Uppercase email login | 404 (case-sensitive bug). |
| Group hijack | Carol renamed Alice's group; Bob removed Alice (admin). |
| Whitespace message | Persisted as `""` with 200. |
| 200 KB message | 413 HTML error page, not JSON. |
| Invalid chat ID | 500 JSON containing Mongoose cast internals. |
| Malformed socket payload | `joinChat(null)` crashed the server process. |
| Socket identity spoof | No-token socket claimed Bob's ID; received injected forged message. |
| Multi-tab presence | Newest tab close set user offline while older socket still connected. |
| OTP TTL index | `syncIndexes()` failed: compound TTL unsupported; only `_id_` exists. |
| Socket reconnect per chat | Code inspection + `setup` logs show reconnect on selection. |
| Lighthouse (empty chats, mobile-ish default) | Accessibility 98, Best Practices 100, SEO 67; no `<main>`, no meta description. |
| `npm run lint` | 12 errors, 2 warnings. |
| `npm run build` | Succeeds; 383.82 KB JS (122.06 KB gzip), 31.4 KB CSS (5.65 KB gzip). |
| `npm audit` | Backend 9; frontend 21 (critical/high transitive). |
| Git secret scan | No tracked `.env`/keys; only `.env.example` placeholders. |

**Not exercised end-to-end:** real signup/forgot-password email delivery (would send external mail with the local OAuth credentials; I deliberately did not trigger it), Safari third-party-cookie behavior (relevant to §7.1), and a real two-browser visual session (two-user realtime was verified with independent API + Socket.IO clients; browser automation here shares one localStorage profile).

---

## 10. Out of scope / proposed additions

Small additions I recommend during the revamp (no new product surface beyond the brief):

- Cursor pagination + infinite scroll with preserved scroll position.
- Optimistic sending with `sending/sent/failed` and retry.
- Read receipts / unread cursor (replaces fragile `unreadCount` map).
- Per-user typing indicators with names (already partially present, currently shows "Someone").
- Presence hardened for multiple tabs.
- Basic profile editing (name/avatar) in Settings.
- Soft-delete messages (only if you approve the schema addition).

Explicit extension points only, **not built yet**: group roles/permissions beyond admin, media/file messages in Cloudinary, reactions, push notifications, message search, calls, message threads. I will not build these without your approval.

---

## 11. Recommended immediate decisions before Phase 1

1. **Auth deployment:** custom subdomains (recommended) vs. `SameSite=None` cookies on `vercel.app` + `onrender.com`.
2. **Data migration:** permission to normalize emails, dedupe any duplicate direct chats, add `directKey`/unique indexes, and invalidate existing JWTs once.
3. **Cloudinary:** signed server-side uploads (recommended, needs API secret + API key) vs. locked unsigned preset.
4. **Group admin rule:** block admin removal until ownership transfer, or auto-transfer to oldest member.
5. **Test email provider:** use Ethereal/Mailtrap for local QA so signup/reset can be tested without real sends.

Once these are answered, Phase 1 can start on branch `revamp` without breaking existing data.

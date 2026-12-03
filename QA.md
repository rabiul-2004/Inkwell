# Release QA checklist

Run this before merging `revamp` or after a production deploy. Local commands
assume MongoDB on `127.0.0.1:27017` for backend tests and dev servers on
`http://localhost:3000` (API) and `http://localhost:5173` (app).

## Automated

- [ ] `cd backend && npm run lint`
- [ ] `cd backend && npm test` — 9 tests pass
- [ ] `cd frontend && npm run lint`
- [ ] `cd frontend && npm test` — 5 tests pass
- [ ] `cd frontend && npm run build`
- [ ] `npm audit --omit=dev` in both folders shows no runtime vulnerabilities
- [ ] No `.env` or secret is staged: `git status --short`, `git diff --cached`

## Auth

- [ ] Sign up with a new email; the OTP arrives (or is logged in dev) and the
      six-digit form accepts it
- [ ] Wrong OTP is rejected and counts toward the attempt cap
- [ ] Resend is blocked during the cooldown
- [ ] Login succeeds and the inbox loads
- [ ] Reloading the page keeps the user signed in (silent refresh)
- [ ] Logout clears the session; back button does not restore the inbox
- [ ] “Log out everywhere” invalidates other sessions
- [ ] Forgot password sends an OTP, resets the password, and the old password
      no longer works
- [ ] Unknown email on forgot-password returns the same generic response
- [ ] Email is case-insensitive on login and signup

## Chats and messages

- [ ] User search returns other users only, never the caller or emails
- [ ] Starting a direct chat twice returns the same conversation
- [ ] Send a message; it renders once (no REST + socket duplicate)
- [ ] Reload shows the message and correct ordering
- [ ] Long message (>2000 chars) is rejected with a readable error
- [ ] Empty/whitespace message is rejected
- [ ] Unread badge increments for the recipient and clears when the chat opens
- [ ] Older messages load via cursor when scrolling up

## Groups

- [ ] Create a group with at least two members
- [ ] Rename as admin works; as a normal member it is rejected
- [ ] Add and remove a member as admin
- [ ] Removing the last admin is blocked until admin is transferred
- [ ] Leaving as the only admin is blocked with an explanatory message

## Realtime

- [ ] Two browsers signed in as different users both receive new messages
- [ ] Typing indicator appears and stops correctly
- [ ] Online/offline presence updates on connect and disconnect
- [ ] Sent message is persisted even if the socket is down (REST fallback)
- [ ] A socket handshake without a token is rejected
- [ ] A non-member cannot join a chat room or receive its events
- [ ] A spoofed sender in the payload is ignored; the JWT identity wins

## Uploads and profile

- [ ] Avatar upload works when Cloudinary is configured
- [ ] Upload rejects files over `MAX_UPLOAD_MB` and non-image types
- [ ] With Cloudinary unset, upload is disabled with a clear message
- [ ] New avatar appears in the header and in chat rows after reload

## UI, accessibility, and responsive

- [ ] Light and dark themes both render correctly and the choice persists
- [ ] No theme flash on reload (hard refresh several times)
- [ ] Mobile width: one pane at a time; the back button returns to the inbox
- [ ] Drawer and modal fit the viewport and close on Escape
- [ ] Keyboard-only pass: skip link, tab order, visible focus, Enter submits
- [ ] Screen reader labels are present on icon buttons, the drawer, and the
      message log
- [ ] Reduced-motion setting removes the rise/fade animations
- [ ] No console errors on login, chat open, send, theme toggle, or logout

## Deployment

- [ ] `GET /health` returns 200 and `db: "connected"`
- [ ] Production migration ran once; no email collisions were reported
- [ ] Vercel env `VITE_API_URL` matches the Render URL with no trailing slash
- [ ] Render `FRONTEND_URLS` matches the Vercel origin exactly
- [ ] Cross-site login works and survives a refresh
- [ ] Socket connects and a message crosses from one browser to another
- [ ] Refreshing `/login` on Vercel serves the app (SPA rewrite)
- [ ] OTP email arrives from the production sender
- [ ] Logs show requests without tokens, cookies, or OTPs
- [ ] A redeploy triggers a clean shutdown and restart

## Known limitations

- Free Render instances sleep after inactivity, so the first request may be
  slow; the socket reconnects automatically.
- Safari may expire the cross-site refresh cookie sooner due to ITP. A shared
  parent domain and `COOKIE_DOMAIN` are the mitigation; see README §4.5.
- The production migration intentionally signs every user out once.

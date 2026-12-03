# Inkwell — Design Notes

Inkwell is a small-group messenger. The interface is built around a simple
idea: a conversation should feel like a good letter, not a feed. That shows up
as warm paper tones, a serif display face, generous whitespace, and restrained
motion.

This document explains the visual system and the decisions behind it. It is
the reference for anyone extending the UI in Phase 3 or later.

---

## 1. Brand

| Item       | Value                                              |
| ---------- | -------------------------------------------------- |
| Name       | Inkwell                                            |
| Tagline    | Slow chat                                          |
| Mark       | An ink-drop seal with a warm rust fill             |
| Voice      | Calm, direct, a little literary — never cute or loud |
| Motion     | Short, soft rises and fades; nothing bouncy         |

The wordmark is a drop seal plus “Inkwell” in a serif face. `Brand` supports a
compact variant for headers and a full variant for the auth screen.

Source: `frontend/src/components/ui/Brand.jsx`,
`frontend/public/inkwell.svg`.

---

## 2. Colour and theming

All colours are CSS custom properties defined in `frontend/src/index.css` and
exposed to Tailwind through `@theme`. Components use token names, never raw
hex values, so both themes stay consistent.

### Light (paper)

| Token                | Value     | Use                          |
| -------------------- | --------- | ---------------------------- |
| `--app-bg`           | `#f4eee3` | Page background              |
| `--app-surface`      | `#fffcf7` | Cards, dialogs, message input |
| `--app-raised`       | `#ece3d5` | Hover surfaces               |
| `--app-border`       | `#d9cdbb` | Dividers and outlines        |
| `--app-ink`          | `#201d18` | Primary text                 |
| `--app-muted`        | `#786e5f` | Secondary text               |
| `--app-primary`      | `#a94d26` | Actions, active chat, brand  |
| `--app-primary-hover`| `#8c3d1c` | Button hover/pressed         |
| `--app-accent`       | `#0f6b63` | Focus rings, hints           |

### Dark (ink)

| Token                | Value     |
| -------------------- | --------- |
| `--app-bg`           | `#12110f` |
| `--app-surface`      | `#1a1815` |
| `--app-raised`       | `#26221c` |
| `--app-border`       | `#3a332a` |
| `--app-ink`          | `#f4ede1` |
| `--app-muted`        | `#a2947f` |
| `--app-primary`      | `#b85c2e` |
| `--app-primary-hover`| `#d06c3a` |
| `--app-accent`       | `#66b8ad` |

Tailwind’s `slate` scale is remapped to the same tokens, so older utility
classes (for example `border-slate-700` or `text-slate-400`) automatically
follow the active theme. New code should prefer semantic tokens and the
component classes below.

### Theme switching without a flash

1. An inline script in `frontend/index.html` runs before React mounts. It
   reads `localStorage["inkwell-theme"]`, falls back to
   `prefers-color-scheme`, and sets `data-theme` on `<html>`.
2. `frontend/src/lib/theme.js` owns reads, writes, and a `MutationObserver`
   subscription.
3. `ThemeToggle` and the toast container subscribe through
   `useSyncExternalStore`, so they stay in sync with the attribute without
   prop drilling.

The result: the first paint already uses the correct palette, and the toggle
survives a reload.

---

## 3. Type

| Role    | Family                                                              |
| ------- | ------------------------------------------------------------------- |
| Display | Iowan Old Style → Palatino Linotype → Book Antiqua → Georgia, serif |
| Body    | Segoe UI → Helvetica Neue → system-ui, sans-serif                   |

Display type is used only for headings (`.font-display`), never for message
bodies. Body copy stays at 15–16px with relaxed line height. Small labels use
uppercase tracking to separate metadata from prose.

---

## 4. Layout

- **Mobile (below `md`)**: one pane at a time. The chat list fills the screen;
  selecting a chat reveals the conversation with a back button. The search
  drawer slides over the page.
- **Desktop (`md` and up)**: two panes inside a `max-w-7xl` shell — a 21rem
  conversation list and a flexible conversation pane.
- Heights use `100dvh`, so mobile browser chrome does not clip the composer.
- Cards use `.surface-card` for a paper-like edge: a 1px border, a soft top
  highlight, and a long, low shadow.

Breakpoints are the Tailwind defaults (`sm` 640px, `md` 768px, `lg` 1024px).

---

## 5. Components

| Class / component | Purpose |
| ----------------- | ------- |
| `.surface-card`   | Main panels: inbox, conversation, auth card |
| `.btn-primary`    | Solid rust action with a subtle raised edge |
| `.btn-secondary`  | Outlined neutral action |
| `.btn-ghost`      | Icon-only and low-emphasis actions |
| `.input-field`    | Text fields with an accent focus ring |
| `.modal-overlay` / `.modal-content` | Backdrop blur + paper dialog |
| `.bubble-in` / `.bubble-out` | Incoming paper bubble / outgoing rust bubble |
| `.chat-row-active` | Active conversation: tinted row with a left rule |
| `.ink-dot`        | Brand seal and empty-state marks |
| `Brand`           | Wordmark (compact/full) |
| `ThemeToggle`     | Light/dark switch |
| `Modal`           | Dialog shell: focus, Escape, scroll lock |
| `Button`, `Input` | Shared primitives used by every form |

Button labels stay verbs (“Sign in”, “Create group”, “Send message”). Loading
states replace the label with a spinner and “Working…” while keeping the
button width stable enough to avoid layout jumps.

---

## 6. Motion

| Utility / keyframe | Use |
| ------------------ | --- |
| `.animate-rise`    | New panels, dropdowns, message bubbles |
| `.animate-fade`    | Page-level fades and loading screens |
| `modal-in`         | Dialog entrance (12px rise + 0.985 scale) |
| `fade-in`          | Overlay entrance |

Motion is limited to 160–260ms and uses ease-out curves. The global
`prefers-reduced-motion` rule collapses all animation and transition durations
to near zero, including the typing dots and loading spinners.

---

## 7. Accessibility

- **Skip link** on the chat page jumps to the conversation pane, which is
  focusable (`tabIndex={-1}`).
- **Visible focus** comes from `:focus-visible` plus the accent ring on inputs.
- **Drawer** is a labelled `role="dialog"`, closes on Escape and overlay click,
  moves focus to search, and is `inert`/`aria-hidden` while closed.
- **Modal** locks body scroll, focuses the first field (not the close button),
  closes on Escape, and restores the previous overflow value.
- **Lists and states** use `aria-current`, `aria-pressed`, `aria-expanded`,
  `role="menu"`, and `aria-live` where the content changes.
- **Messages** are exposed as a labelled `role="log"` with polite updates.
- **Icon buttons** always have an `aria-label`; decorative icons are hidden
  from assistive technology.
- **Contrast** was checked against both palettes: body text is near-black on
  paper or near-white on ink, and primary actions use white on rust with a
  hover state that stays legible.

---

## 8. Deliberate constraints

- No icon font or heavy UI kit. `react-icons` supplies the small set of glyphs
  already in use, which keeps the bundle predictable.
- No component library. The primitives are intentionally few and readable for
  a developer new to the codebase.
- No gradients on text and no glassmorphism everywhere; the only gradients are
  the outgoing message bubble and the brand seal.
- Theme support is attribute-based (`data-theme`), not a CSS media query alone,
  so the user’s explicit choice wins over the operating system default.

# Web Clipboard — Short Design

**Intent:** A personal web clipboard — copy text on one device, open the app on another machine/browser, enter your handle, retrieve your clips. Keeps a history of the most recent 50 items per handle.

**Why:** Stash URLs/snippets on one device and pick them up later on another, without creating an account or storing passwords.

**Goals:**
- Copy → save → retrieve across devices/browsers
- Handle-based isolation without passwords or accounts
- History capped at 50 most recent clips per handle; oldest dropped
- Free-tier hosting only

**Non-goals:**
- User passwords, login, email verification
- Sharing clips between users
- Editing or deleting individual clips
- Real-time sync across open tabs

**Anti-goals (failure even if it works):**
- User A can see User B's clips
- Data lost on refresh
- Requires creating an account to use

**Constraints:**
- No custom backend server
- No password storage
- Must work on desktop and mobile browsers
- Free tier only (Supabase + GitHub Pages)

**Approach (chosen):**
- Frontend: vanilla HTML/CSS/JS static site, deployed to GitHub Pages
- Backend: Supabase (PostgreSQL + Row Level Security); frontend talks directly via Supabase client SDK
- Isolation: `user_handle` column on `clips` table; RLS policy scopes reads/writes by handle; handle stored in `localStorage` so it persists across reloads on the same device
- History cap: enforced server-side in the app logic after each insert (oldest clips deleted when count exceeds 50)

**Parts:**
1. Supabase project: `clips(id, user_handle, content, created_at)` table, RLS enabled, handle-scoped policy
2. Frontend: `index.html`, `style.css`, `app.js` — handle input, paste form, clip list, copy buttons
3. Config: `SUPABASE_URL` and `SUPABASE_ANON_KEY` via `.env` (never committed)

**Security note:** With no login, there is no identity verification. If someone knows or guesses your handle, they can read and write your clips. Treat the handle like a semi-public room name — pick something hard to guess. Not for passwords, credit cards, or private keys.

**Open decisions (to be filled at build time):**
- Exact frontend framework choice: vanilla JS (plan assumes this)
- Deployment branch and GitHub Pages source folder
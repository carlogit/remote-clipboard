# Web Clipboard — Clip Length Limit Design

**Intent:** Clip content is capped at 200 characters, enforced both in the UI (the browser stops accepting input at 200) and at the database level (a check constraint rejects anything longer).

**Why:** Prevent oversized clips from being saved, and give the user immediate feedback at the point of entry rather than after a failed Supabase call.

**Goals:**
- User cannot save a clip whose trimmed content exceeds 200 characters.
- The paste textarea visually enforces the 200-character limit as the user types/pastes.
- A clear error message is shown when a save is rejected for exceeding the limit.

**Non-goals:**
- Changing the 50-clip cap per access code.
- Truncating content automatically (the save is rejected, not shortened).

**Anti-goals (failure even if it works):**
- A clip longer than 200 characters can be inserted via the Supabase REST/anon path (bypassing frontend validation).

**Constraints:**
- No custom backend server; Supabase only.
- Free tier only (Supabase + GitHub Pages).
- Must work on desktop and mobile browsers.

**Approach (chosen: Option B — frontend + database check constraint):**
- `MAX_CLIP_LENGTH = 200` constant in `app.js`; `saveClip` validates trimmed content length before inserting, throwing a clear error when exceeded.
- `maxlength="200"` on the `#clip-input` textarea in `index.html`.
- Supabase migration adding `CHECK (length(content) <= 200)` to `public.clips.content`, so the database rejects over-length inserts even if the frontend check is bypassed.

**Parts:**
1. Supabase: migration SQL adding the check constraint.
2. Frontend: `app.js` validation in `saveClip`; `index.html` textarea `maxlength`.

**Security note:** With no login, there is no identity verification. If someone knows or guesses your access code, they can read and write your clips. Treat the code like a semi-public room name.
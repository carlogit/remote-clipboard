# Web Clipboard — Access Code Design

**Intent:** Replace the free-form handle with a 12+ character access code. Block select-all / table-dumping at the database level via RLS (no SELECT policy) so clips are only readable through a SECURITY DEFINER function filtered by exact code.

**Why:** No way to return all data for all codes — only the data associated to one specific code the user creates.

**Goals:**
- User creates an access code (12+ chars), saved in localStorage as `clipboard_code`
- Paste/save clips scoped to `access_code`
- Load clips only for that code via Supabase RPC
- No select-all path anywhere (not in app, not at DB)
- Frontend refuses to create a code shorter than 12 chars

**Non-goals:**
- User passwords, login, email verification
- Sharing clips between codes
- Editing or deleting individual clips
- Real-time sync across open tabs

**Anti-goals (failure even if it works):**
- User A can see User B's clips
- Direct SELECT * dump of the clips table via the anon key
- Data lost on refresh

**Constraints:**
- No custom backend server
- No password storage
- Must work on desktop and mobile browsers
- Free tier only (Supabase + GitHub Pages)

**Approach (chosen: Option C):**
- Table `clips(id, access_code, content, created_at)` — `user_handle` renamed to `access_code`
- RLS enabled; no SELECT policy on `clips` (blocks table dumps via anon/REST API)
- INSERT policy: anon allowed, `with check (true)`
- SECURITY DEFINER function `get_clip_by_code(p_code text)` returns rows where `access_code = p_code` and `length(p_code) >= 12`
- Frontend validates code length >= 12 before create; `loadClips` calls the RPC; `saveClip` inserts directly

**Migration schema** (run in Supabase SQL Editor):

```sql
-- 1. Rename the isolation column
alter table public.clips rename column user_handle to access_code;

-- 2. Enable RLS
alter table public.clips enable row level security;

-- 3. No SELECT policy on purpose — blocks table dumps via the anon/REST API

-- 4. Allow unauthenticated inserts
create policy "Anyone can insert"
on public.clips for insert
to anon
with check (true);

-- 5. Security-definer read function — the only read path
create or replace function public.get_clip_by_code(p_code text)
returns setof public.clips
language sql
security definer
set search_path = public
as $$
  select *
  from public.clips
  where access_code = p_code
    and length(p_code) >= 12;
$$;
```

**Cap enforcement:** The existing 50-clip cap (`enforceClipCap`) currently does a direct SELECT then DELETE. Since there's no SELECT/DELETE RLS policy for anon, that path moves inside SECURITY DEFINER functions (a read cap function plus a delete-by-id function), both called from the frontend after insert.

**Parts:**
1. Supabase project: `clips` table migration (rename column, enable RLS, insert policy, get_clip_by_code function, cap enforcement functions)
2. Frontend: `index.html`, `style.css`, `app.js` — create-code form (12+ char), paste form, clip list, copy buttons
3. Config: `SUPABASE_URL` and `SUPABASE_ANON_KEY` via `.env` (never committed)

**Security note:** With no login, there is no identity verification. If someone knows or guesses your access code, they can read and write your clips. Treat the code like a semi-public room name — pick something hard to guess. Not for passwords, credit cards, or private keys.

**Open decisions (to be filled at build time):**
- Exact names of the cap-enforcement SECURITY DEFINER functions
- Deployment branch and GitHub Pages source folder

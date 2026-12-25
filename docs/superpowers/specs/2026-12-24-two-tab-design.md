# Web Clipboard — Two-Tab Design

**Intent:** Separate code creation from code retrieval into two tabs within one page, so creating a code and viewing/adding items are distinct actions. The retrieval page both displays items for a code and allows adding more to it.

**Why:** Clear separation of creation vs. retrieval; user controls when to switch, and creating a code doesn't immediately show items.

**Goals:**
- Two tabs: "Create Code" and "Retrieve Code" with a tab switcher
- Create tab: 12+ char code input + "Create Code" button only, no items shown
- Retrieve tab: remembered code input + "Retrieve" button + item list + paste form to add items to that code
- Auto-switch to Retrieve tab after a code is successfully created
- Code persisted in `localStorage` as `clipboard_code`; last code remembered on retrieve tab across reloads
- No select-all / table-dump (RLS with no SELECT policy, SECURITY DEFINER read function)

**Non-goals:**
- Separate HTML pages (stays one page with tabs)
- Editing or deleting individual clips
- Sharing clips between codes

**Anti-goals (failure even if it works):**
- User A can see User B's clips
- Direct SELECT * dump of the clips table via the anon key

**Constraints:**
- No custom backend server
- No password storage
- Must work on desktop and mobile browsers
- Free tier only (Supabase + GitHub Pages)

**Approach (chosen):**
- Frontend: single `index.html` with two tab sections hidden/shown via CSS
- `Create Code` tab: input (12+ char validation) + create button; on success saves code and switches to Retrieve tab
- `Retrieve Code` tab: code input (pre-filled from localStorage) + Retrieve button + clip list + paste form
- Paste form on Retrieve tab saves new clips to the currently active code via direct insert
- Retrieve button calls `get_clip_by_code` RPC for the entered code
- `enforce_clip_cap` RPC called after each insert to keep 50 most recent per code

**Migration schema** (already committed at `docs/superpowers/migrations/2026-12-24-access-code.sql`):

```sql
-- Rename the isolation column
alter table public.clips rename column user_handle to access_code;

-- Enable RLS
alter table public.clips enable row level security;

-- Allow unauthenticated inserts
create policy "Anyone can insert"
on public.clips for insert
to anon
with check (true);

-- Read function — the only read path
create or replace function public.get_clip_by_code(p_code text)
returns setof public.clips
language sql
security definer
set search_path = public
as $$
  select *
  from public.clips
  where access_code = p_code
    and length(p_code) >= 12
  order by created_at desc;
$$;

-- Cap enforcement function — drops oldest clips when a code exceeds 50
create or replace function public.enforce_clip_cap(p_code text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.clips
  where access_code = p_code
    and id in (
      select id from public.clips
      where access_code = p_code
      order by created_at desc
      offset 50
    );
$$;
```

**Parts:**
1. Supabase project: `clips(id, access_code, content, created_at)` table, RLS enabled, no SELECT policy, anon INSERT policy, `get_clip_by_code` and `enforce_clip_cap` SECURITY DEFINER functions
2. Frontend: `index.html` (two tabs: create + retrieve), `style.css` (tab styles), `app.js` (tab switching, create, retrieve, save-to-active-code, localStorage remember)
3. Config: `SUPABASE_URL` and `SUPABASE_ANON_KEY` via `.env` (never committed)

**Security note:** With no login, there is no identity verification. If someone knows or guesses your access code, they can read and write your clips. Treat the code like a semi-public room name — pick something hard to guess. Not for passwords, credit cards, or private keys.

**Open decisions (to be filled at build time):**
- Exact tab styling / active-tab indicator CSS
- Deployment branch and GitHub Pages source folder

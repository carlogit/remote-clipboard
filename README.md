# Note
This was generated using obra/superpowers with the following tools:
- OpenCode
- Nemotron 3.5 Super VL (free)

# Web Clipboard

A personal web clipboard — copy text on one device, open the app on another machine/browser, create an access code, retrieve your clips. Keeps the most recent 50 items per access code. Built with Supabase (PostgreSQL + Row Level Security) and hosted on GitHub Pages. No backend server, no passwords.

## How it works

1. **Create Code tab**: Enter an access code (12+ characters) and click **Create Code** — it's saved in your browser's localStorage and you're automatically switched to the Retrieve tab.
2. **Retrieve Data tab**: Enter (or confirm) your access code and click **Retrieve** — your clips appear. You can enter a different code to view another code's clips.
3. Paste text or a URL and click **Save** to add more clips to the current access code.
4. Click **Copy** on any clip to copy it to your clipboard.

## Security

There is **no login and no password**. Your clips are isolated by access code using Supabase Row Level Security, but if someone knows or guesses your access code, they can read and write your clips. Treat your access code like a semi-public room name — pick something hard to guess. Do not store passwords, credit cards, or private keys.

There is no way to list all access codes or dump all clips — reads are only possible through a database function that returns clips for one exact code.

## Deployment (GitHub Pages)

1. Push this repository to GitHub
2. In your repo settings, go to **Pages** and set the source to the `main` branch (root folder)
3. Your site will be available at `https://<your-username>.github.io/<repo-name>/`

## Supabase setup

1. Create a free project at [supabase.com](https://supabase.com)
2. In the SQL Editor, run the migration from `docs/superpowers/migrations/2026-12-24-access-code.sql`:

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

3. Copy your project URL and anon key from Settings → API
4. Open `supabase.js` and replace `YOUR_SUPABASE_URL` and `YOUR_SUPABASE_ANON_KEY` with your values.

## Local development

No `npm install` is needed to run the app — it's vanilla HTML/CSS/JS with no build step.

- **To use the app:** open `index.html` directly in your browser, or serve it with any static file server (e.g., GitHub Pages).
- **To run the unit tests:** you do need the dev dependencies:

```bash
npm install
npm test
```

## Tech stack

- Vanilla HTML/CSS/JS
- Supabase JS client (@supabase/supabase-js)
- Vitest for unit tests
- GitHub Pages for hosting

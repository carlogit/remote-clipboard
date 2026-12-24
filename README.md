# Web Clipboard

A personal web clipboard — copy text on one device, open the app on another machine/browser, enter your handle, retrieve your clips. Keeps the most recent 50 items per handle. Built with Supabase (PostgreSQL + Row Level Security) and hosted on GitHub Pages. No backend server, no passwords.

## How it works

1. Enter a handle (e.g., your name or a nickname) — it's saved in your browser's localStorage
2. Paste text or a URL and click Save
3. Open the same URL on any other device/browser, enter the same handle, and your clips appear
4. Click Copy on any clip to copy it to your clipboard

## Security

There is **no login and no password**. Your clips are isolated by handle using Supabase Row Level Security, but if someone knows or guesses your handle, they can read and write your clips. Treat your handle like a semi-public room name — pick something hard to guess. Do not store passwords, credit cards, or private keys.

## Deployment (GitHub Pages)

1. Push this repository to GitHub
2. In your repo settings, go to **Pages** and set the source to the `main` branch (root folder)
3. Your site will be available at `https://<your-username>.github.io/<repo-name>/`

## Supabase setup

1. Create a free project at [supabase.com](https://supabase.com)
2. In the SQL Editor, run:

```sql
create table clips (
  id bigint primary key generated always as identity,
  user_handle text not null,
  content text not null,
  created_at timestamptz default now()
);

alter table clips enable row level security;

create policy "clips are handle-scoped"
  on clips for all
  using (true);
```

3. Copy your project URL and anon key from Settings → API
4. Create a `.env` file from `.env.example`:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

5. Never commit `.env` — it's in `.gitignore`

## Local development

```bash
npm install
npm test
```

Open `index.html` directly in your browser, or serve with any static file server.

## Tech stack

- Vanilla HTML/CSS/JS
- Supabase JS client (@supabase/supabase-js)
- Vitest for unit tests
- GitHub Pages for hosting

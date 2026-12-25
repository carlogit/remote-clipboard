# Web Clipboard — Clip Expiry Design

**Intent:** Clips older than 24 hours are deleted automatically so each clip lives at most 24 hours after being saved. Access codes persist (they're just column values); only old clip rows disappear.

**Why:** Stale clips shouldn't linger indefinitely without any cleanup mechanism.

**Goals:**
- Each clip row is removed once it is older than 24 hours.
- Cleanup runs automatically, whether or not the app is open.
- No new public delete RPC that a stranger could call via the anon key.

**Non-goals:**
- Deleting access codes themselves.
- Exact deletion at the 24-hour mark (hourly schedule means deletion happens within up to one hour of expiry).
- Changing existing `delete_clip_by_id` / `delete_clips_by_code` exposure (out of scope).

**Anti-goals (failure even if it works):**
- A public RPC that lets anyone with the anon key wipe clips without an access code.
- Requiring a custom backend server.

**Constraints:**
- No custom backend server; Supabase only.
- Free tier only (Supabase + GitHub Pages).
- Must not expose a broad delete path to the anon key.

**Approach (chosen): pg_cron runs raw SQL directly**
- `create extension if not exists pg_cron;`
- pg_cron scheduled hourly (`0 * * * *`) runs:
  ```sql
  delete from public.clips where created_at < now() - interval '24 hours';
  ```
- No `delete_expired_clips()` SQL function and no RPC endpoint. pg_cron's worker runs inside Postgres as a trusted internal role, so RLS doesn't apply to it — and there is no public function a stranger can call to delete clips.

**Approaches considered and not picked:**
- SECURITY DEFINER function + `supabase.rpc('delete_expired_clips')`: rejected — exposes a public delete-all-expired path anyone with the anon key could call.
- Frontend-triggered cleanup on load: rejected — only runs while the app is open, not automatic.

**Migration schema** (run in Supabase SQL Editor):

```sql
-- Enable pg_cron extension for scheduled jobs
create extension if not exists pg_cron;

-- Delete clips older than 24 hours, every hour
select cron.schedule(
  'delete_expired_clips',
  '0 * * * *',
  'delete from public.clips where created_at < now() - interval ''24 hours'''
);
```

**Parts:**
1. Supabase: pg_cron extension + hourly scheduled delete job (migration SQL).
2. Frontend: none — cleanup is fully server-side.

**Security note:** With no login, there is no identity verification. If someone knows or guesses your access code, they can read and write your clips via existing paths. Treat the code like a semi-public room name. This expiry change adds no new public delete surface.
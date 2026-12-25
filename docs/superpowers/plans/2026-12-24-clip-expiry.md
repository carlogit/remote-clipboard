# Clip Expiry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Delete clips older than 24 hours automatically via an hourly pg_cron job in Supabase, with no new public delete RPC exposed to the anon key.

**Architecture:** A Supabase SQL migration enables the pg_cron extension and schedules an hourly job that runs `delete from public.clips where created_at < now() - interval '24 hours'`. No frontend changes; no new SQL function or RPC endpoint.

**Tech Stack:** Supabase (PostgreSQL + pg_cron extension), SQL migration file.

**Spec:** docs/superpowers/specs/2026-12-24-clip-expiry-design.md

## Global Constraints
- No custom backend server; Supabase only.
- Free tier only (Supabase + GitHub Pages).
- No new public delete RPC exposed to the anon key.
- pg_cron extension must be available in the Supabase project.

## Review Focus
- pg_cron extension not available: migration fails on `create extension`.
- Hourly schedule means deletion within up to one hour of true 24h expiry, not exact.
- Access codes persist; only clip rows past 24h are removed.

---
### Task 1: Migration SQL — pg_cron extension + hourly clip expiry job

**Files:**
- Create: `docs/superpowers/migrations/2026-12-24-clip-expiry.sql`

**Interfaces:**
- Consumes: existing `public.clips(id, access_code, content, created_at)` table
- Produces: migration SQL enabling pg_cron and scheduling hourly `delete from public.clips where created_at < now() - interval '24 hours'`

- [ ] **Step 1: Write the migration SQL file**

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

- [ ] **Step 2: Verify migration applies cleanly**

Run: Execute the SQL in Supabase Dashboard → SQL Editor
Expected: No errors; pg_cron extension created; `delete_expired_clips` job scheduled hourly

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/migrations/2026-12-24-clip-expiry.sql
git commit -m "add clip expiry migration: pg_cron hourly 24h deletion"
```

---

## Self-Review

1. **Spec coverage:**
   - Clips older than 24h deleted automatically → Task 1 (pg_cron hourly job)
   - Runs automatically whether app open → Task 1 (server-side pg_cron)
   - No new public delete RPC → Task 1 (raw SQL in pg_cron, no function/RPC)
   - Access codes persist → Task 1 (only clips table rows deleted)

2. **Step scan:** Each step is one action with a checkable result. No TBDs.

3. **Type consistency:** Only one task; no cross-task type concerns.

4. **Review Focus:** pg_cron availability (Step 2 verification), hourly schedule not exact (documented in spec), access codes persist (only clips rows deleted).

5. **Proportion:** Plan matches the small scope — one migration file, one task.

---

Plan complete and saved to `docs/superpowers/plans/2026-12-24-clip-expiry.md`. Please review the plan. Does it capture what you want, and which approach should we use?

- **Subagent-driven** - A fresh subagent implements each task and a fresh reviewer checks it before the next one starts, then a whole-branch review at the end. Most thorough; costs a fresh context per task and per review.
- **Native** - I implement every task myself in this session, then one fresh reviewer on the most capable model checks the whole branch. Cheapest and fastest; no independent review until the end. Runs well with a mid-tier session model, since the plan carries the design.

**For this plan I recommend Native**, because there's a single self-contained migration task with no cross-task dependencies; a shipped mistake (e.g., wrong cron syntax) would be caught by the single verification step and end review.
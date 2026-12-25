# Clip Length Limit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enforce a 200-character maximum on clip content, both in the frontend (validation + UI hint) and at the database level (check constraint), so oversized clips cannot be saved.

**Architecture:** A Supabase migration adds `CHECK (length(content) <= 200)` on `public.clips.content`. The frontend adds `MAX_CLIP_LENGTH = 200` validation in `saveClip` before inserting, and `maxlength="200"` on the paste textarea. Rejected saves throw a clear error shown via toast.

**Tech Stack:** Supabase (PostgreSQL check constraint), vanilla JS frontend, Vitest for unit tests.

**Spec:** docs/superpowers/specs/2026-12-24-clip-length-design.md

## Global Constraints
- No custom backend server; Supabase only.
- Free tier only (Supabase + GitHub Pages).
- Clip content trimmed length must not exceed 200 characters.
- The paste textarea visually enforces the limit via `maxlength`.
- A clear error message is shown when a save is rejected for exceeding the limit.

## Review Focus
- Content exactly 200 characters: saved successfully (boundary, included).
- Content 201 characters: rejected by frontend before any Supabase call.
- Content trimmed to over 200 (e.g. leading/trailing whitespace): rejected based on trimmed length.
- Database rejects over-length inserts even if frontend is bypassed (check constraint).
- Empty/whitespace-only content still rejected first (existing behavior preserved).

---
### Task 1: Database migration — check constraint on clip content length

**Files:**
- Create: `docs/superpowers/migrations/2026-12-24-clip-length.sql`

**Interfaces:**
- Consumes: existing `public.clips(id, access_code, content, created_at)` table
- Produces: migration SQL adding `CHECK (length(content) <= 200)` to `public.clips.content`

- [ ] **Step 1: Write the migration SQL file**

```sql
-- Enforce 200-character maximum on clip content at the database level
alter table public.clips
  add constraint clips_content_max_length check (length(content) <= 200);
```

- [ ] **Step 2: Verify migration applies cleanly**

Run: Execute the SQL in Supabase Dashboard → SQL Editor
Expected: No errors; constraint added to `public.clips`

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/migrations/2026-12-24-clip-length.sql
git commit -m "add clip length check constraint migration"
```

---
### Task 2: Frontend validation — saveClip rejects content over 200 characters

**Files:**
- Modify: `app.js`
- Test: `tests/app.test.js`

**Interfaces:**
- Consumes: `supabase` client, `content` string, current `access_code` (from `getCode()`)
- Produces: throws `Error('Clip content cannot exceed 200 characters')` when trimmed content > 200; otherwise inserts `{ access_code, content }` as before

- [ ] **Step 1: Write the failing test**

```javascript
it('rejects clip content longer than 200 characters', async () => {
  localStorage.clear();
  localStorage.setItem('clipboard_code', 'abcdefghijkl');

  const { saveClip } = await import('./app.js');
  await expect(saveClip('a'.repeat(201))).rejects.toThrow('200 characters');
});

it('accepts clip content of exactly 200 characters', async () => {
  const mockInsert = vi.fn().mockResolvedValue({ data: [], error: null });
  const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null });
  const mockFrom = vi.fn().mockReturnValue({ insert: mockInsert });
  const mockSupabase = { from: mockFrom, rpc: mockRpc };

  vi.resetModules();
  vi.mocked(createClient).mockReset();
  mockInsert.mockClear();
  mockRpc.mockClear();
  mockFrom.mockClear();
  vi.mocked(createClient).mockReturnValue(mockSupabase);
  process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
  process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key';
  localStorage.clear();
  localStorage.setItem('clipboard_code', 'abcdefghijkl');

  const { saveClip } = await import('./app.js');
  await saveClip('a'.repeat(200));

  expect(mockInsert).toHaveBeenCalledWith([
    { access_code: 'abcdefghijkl', content: 'a'.repeat(200) },
  ]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL — `saveClip` does not reject content over 200 characters

- [ ] **Step 3: Implement `MAX_CLIP_LENGTH` validation in `saveClip` in `app.js`**

Add `const MAX_CLIP_LENGTH = 200` and a length check before the Supabase insert:

```javascript
if (content.trim().length > MAX_CLIP_LENGTH) {
  throw new Error(`Clip content cannot exceed ${MAX_CLIP_LENGTH} characters`);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS — all 54+ tests pass

- [ ] **Step 5: Commit**

```bash
git add app.js tests/app.test.js
git commit -m "reject clip content over 200 characters in saveClip"
```

---
### Task 3: UI — textarea maxlength of 200

**Files:**
- Modify: `index.html`

**Interfaces:**
- Consumes: none
- Produces: `#clip-input` textarea with `maxlength="200"` attribute

- [ ] **Step 1: Add `maxlength="200"` to the paste textarea**

Change:
```html
<textarea id="clip-input" placeholder="Paste text or URL here..."></textarea>
```
To:
```html
<textarea id="clip-input" placeholder="Paste text or URL here..." maxlength="200"></textarea>
```

- [ ] **Step 2: Commit**

```bash
git add index.html
git commit -m "add maxlength 200 to paste textarea"
```

---

## Self-Review

1. **Spec coverage:**
   - Cap at 200 chars → Task 1 (DB constraint), Task 2 (frontend validation)
   - UI specifies the limit → Task 3 (textarea maxlength)
   - Clear error on over-limit save → Task 2 (error message in saveClip)
   - Database rejects bypass → Task 1 (check constraint)
   - Boundary (200 accepted, 201 rejected) → Task 2 tests

2. **Step scan:** Each step is one action with a checkable result. No TBDs.

3. **Type consistency:** `MAX_CLIP_LENGTH = 200` used in Task 2; `maxlength="200"` in Task 3; constraint value 200 in Task 1. All consistent.

4. **Review Focus:** Boundary cases covered in Task 2 tests; empty/whitespace behavior preserved (existing tests); DB bypass covered by Task 1 constraint.

5. **Proportion:** Plan matches small scope — 3 tasks, migration + 2 file changes.

---

Plan complete and saved to `docs/superpowers/plans/2026-12-24-clip-length.md`. Please review the plan. Does it capture what you want, and which approach should we use?

- **Subagent-driven** - A fresh subagent implements each task and a fresh reviewer checks it before the next one starts, then a whole-branch review at the end. Most thorough; costs a fresh context per task and per review.
- **Native** - I implement every task myself in this session, then one fresh reviewer checks the whole branch. Cheapest and fastest; no independent review until the end. Runs well with a mid-tier session model, since the plan carries the design.

**For this plan I recommend Native**, because there are only 3 tightly coupled tasks sharing `app.js` interfaces, and the migration is a one-shot SQL change. A shipped mistake would be caught by the test suite and end review.
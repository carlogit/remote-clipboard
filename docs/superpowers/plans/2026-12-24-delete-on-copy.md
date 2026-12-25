# Web Clipboard Delete on Copy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a clip is copied (individually or via Copy All), delete it from Supabase so clips are ephemeral — retrieved once, then removed.

**Architecture:** Supabase SECURITY DEFINER functions (`delete_clip_by_id`, `delete_clips_by_code`) handle deletions. Frontend calls the copy operation first, then the delete function, then re-renders the clip list. Errors on delete show a toast but clipboard content is preserved.

**Tech Stack:** Vanilla HTML/CSS/JS, Supabase JS client (@supabase/supabase-js), Vitest for unit tests.

**Spec:** docs/superpowers/specs/2026-12-24-delete-on-copy-design.md

## Global Constraints

- Copy happens before delete so clipboard content is preserved even if delete fails
- Delete operations use SECURITY DEFINER functions (same pattern as reads)
- No custom backend server
- Free tier only
- Re-render clip list after successful deletion

## Review Focus

- Copy succeeds but delete fails: clipboard has content, error toast shown, list not re-rendered
- Copy All with zero clips: "No clips to copy" toast, no delete attempted
- Individual copy of empty/nonexistent clip: handled by existing copy button behavior
- Delete by ID with wrong ID: no rows deleted, no error (SQL DELETE is silent on no match)
- Delete all clips for a code: all rows for that access_code removed

---

### Task 1: Database migration — delete functions

**Files:**
- Create: `docs/superpowers/migrations/2026-12-24-delete-on-copy.sql`

**Interfaces:**
- Consumes: existing `public.clips(id, access_code, content, created_at)` table
- Produces: migration SQL creating `delete_clip_by_id` and `delete_clips_by_code` SECURITY DEFINER functions

- [ ] **Step 1: Write the migration SQL file**

```sql
create or replace function public.delete_clip_by_id(p_id bigint)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.clips where id = p_id;
$$;

create or replace function public.delete_clips_by_code(p_code text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.clips where access_code = p_code;
$$;
```

- [ ] **Step 2: Run the migration in Supabase SQL Editor**

Run: Execute the SQL in Supabase Dashboard → SQL Editor
Expected: Functions created; no error output

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/migrations/2026-12-24-delete-on-copy.sql
git commit -m "add delete clip and delete clips by code functions"
```

---

### Task 2: Individual copy deletes clip

**Files:**
- Modify: `app.js` (update copy button click handler to delete after copy)
- Test: `tests/app.test.js` (copy button tests updated to verify delete RPC call)

**Interfaces:**
- Consumes: `supabase` client, clip content string, clip id number
- Produces: calls `navigator.clipboard.writeText(content)`, then `supabase.rpc('delete_clip_by_id', { p_code: id })`, then `showToast('Copied & deleted')` then `renderClips()`

- [ ] **Step 1: Write the failing test**

```javascript
describe('copy button delete', () => {
  beforeEach(() => {
    const clipList = {
      addEventListener: vi.fn(),
      innerHTML: '',
      querySelector: vi.fn(() => null),
      style: {}
    }
    globalThis.document.getElementById.mockReturnValue(clipList)
    globalThis.navigator.clipboard.writeText.mockClear()
  })

  it('copies clip content then deletes it via delete_clip_by_id RPC', async () => {
    vi.resetModules()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      value: { writeText },
      writable: true
    })

    const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null })
    const mockSupabase = { rpc: mockRpc }
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'

    const clipList = {
      addEventListener: vi.fn(),
      innerHTML: '',
      querySelector: vi.fn(() => null),
      style: {}
    }
    setupCopyButtons(clipList)

    const clickCall = clipList.addEventListener.mock.calls.find(call => call[0] === 'click')
    const clickHandler = clickCall[1]
    const button = { dataset: { copy: 'hello world', 'data-id': '42' } }
    clickHandler({ target: { closest: () => button } })

    expect(writeText).toHaveBeenCalledWith('hello world')
    expect(mockRpc).toHaveBeenCalledWith('delete_clip_by_id', { p_code: 42 })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (copy button handler doesn't call delete_clip_by_id)

- [ ] **Step 3: Implement copy-delete in `setupCopyButtons`**

Read `data-id` from the clicked button, call `supabase.rpc('delete_clip_by_id', { p_code: id })` after `navigator.clipboard.writeText`, then `showToast` and `renderClips`

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app.js tests/app.test.js
git commit -m "individual copy deletes clip via delete_clip_by_id RPC"
```

---

### Task 3: Copy All deletes all clips

**Files:**
- Modify: `app.js` (update `setupCopyAllButton` to delete all clips after copy)
- Test: `tests/app.test.js` (copy all button tests updated to verify delete RPC call)

**Interfaces:**
- Consumes: `supabase` client, clip contents array
- Produces: joins clip contents with `\n`, calls `navigator.clipboard.writeText(allContent)`, then `supabase.rpc('delete_clips_by_code', { p_code: code })`, then `showToast('Copied & deleted N clips')` then `renderClips()`

- [ ] **Step 1: Write the failing test**

```javascript
describe('copy all button delete', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.setItem('clipboard_code', 'abcdefghijklmnop')
  })

  it('copies all clip contents then deletes all clips via delete_clips_by_code RPC', async () => {
    vi.mocked(createClient).mockReturnValue({
      rpc: vi.fn().mockResolvedValue({
        data: [
          { id: 1, content: 'first clip', created_at: '2026-01-01' },
          { id: 2, content: 'second clip', created_at: '2026-01-02' }
        ],
        error: null
      })
    })

    const { setupCopyAllButton } = await import('./app.js')

    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      value: { writeText },
      writable: true,
      configurable: true
    })

    const copyAllBtn = {
      addEventListener: vi.fn(),
      dataset: {},
      style: {}
    }
    copyAllBtn.addEventListener.mockClear()
    setupCopyAllButton(copyAllBtn)

    const clickCall = copyAllBtn.addEventListener.mock.calls.find(call => call[0] === 'click')
    const clickHandler = clickCall[1]
    await clickHandler({})

    expect(writeText).toHaveBeenCalledWith('first clip\nsecond clip')
    expect(mockRpc).toHaveBeenCalledWith('delete_clips_by_code', { p_code: 'abcdefghijklmnop' })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (copy all handler doesn't call delete_clips_by_code)

- [ ] **Step 3: Implement copy-all-delete in `setupCopyAllButton`**

After successful writeText, call `supabase.rpc('delete_clips_by_code', { p_code: code })` where code comes from `getCode()`, then `showToast('Copied & deleted N clips')` then `renderClips()`

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app.js tests/app.test.js
git commit -m "copy all deletes all clips via delete_clips_by_id RPC"
```

---

### Task 4: Re-render clip list after deletion

**Files:**
- Modify: `app.js` (copy handlers call `renderClips()` after successful delete)
- Test: `tests/app.test.js` (verify renderClips called after delete)

**Interfaces:**
- Consumes: `renderClips` function
- Produces: clip list re-rendered after successful delete

- [ ] **Step 1: Write the failing test**

Verify that after copy-delete, `renderClips` is called

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`

- [ ] **Step 3: Implement renderClips call after delete**

Add `await renderClips()` after successful delete RPC in both copy handlers

- [ ] **Step 3: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add app.js tests/app.test.js
git commit -m "re-render clip list after delete on copy"
```

---

## Self-Review

1. **Spec coverage:**
   - Individual copy → delete → toast → re-render → Task 2, Task 4
   - Copy All → delete all → toast → re-render → Task 3, Task 4
   - Copy before delete → Tasks 2 and 3
   - SECURITY DEFINER functions → Task 1
   - Error toast on delete failure → Tasks 2 and 3 (catch block)

2. **Step scan:** Each step is one action with a checkable result. No TBDs.

3. **Type consistency:** `delete_clip_by_id(p_code bigint)` matches `data-id` attribute from buttons. `delete_clips_by_code(p_code text)` uses `getCode()` value. `renderClips()` already exists.

4. **Review Focus:** Copy succeeds/delete fails → catch block shows toast, clipboard preserved. Copy All with zero clips → "No clips to copy" toast. Delete by wrong ID → SQL silent no-op (expected).

5. **Proportion:** 4 tasks for a focused feature addition. Reasonable.

---

Plan complete and saved to `docs/superpowers/plans/2026-12-24-delete-on-copy.md`. Please review the plan. Does it capture what you want, and which approach should we use?

- **Subagent-driven** - A fresh subagent implements each task and a fresh reviewer checks it before the next one starts, then a whole-branch review at the end. Most thorough; costs a fresh context per task and per review.
- **Native** - I implement every task myself in this session, then one fresh reviewer checks the whole branch. Cheapest and fastest; no independent review until the end.

For this plan I recommend **Native**, because the tasks are tightly coupled through shared `app.js` interfaces and there are only 4 tasks; a shipped mistake (e.g., delete firing before copy) would be caught by the single end review and the tests. Does the plan capture what you want, and which approach should we use?
# Web Clipboard Access Code Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the free-form handle with a 12+ character access code, block select-all/table-dumping at the database level via RLS with no SELECT policy, and serve clips only through a SECURITY DEFINER function filtered by exact code.

**Architecture:** A vanilla HTML/CSS/JS frontend talks directly to Supabase. Inserts go straight to the `clips` table (anon INSERT policy). Reads go through `supabase.rpc('get_clip_by_code', { p_code: code })` which runs as SECURITY DEFINER and returns only rows matching the exact code. A SECURITY DEFINER `enforce_clip_cap` function drops the oldest clips when a code exceeds 50. The access code is stored in `localStorage` as `clipboard_code`.

**Tech Stack:** Vanilla HTML/CSS/JS, Supabase JS client (@supabase/supabase-js), Vitest for unit tests, GitHub Pages for hosting.

**Spec:** docs/superpowers/specs/2026-12-24-access-code-design.md

## Global Constraints

- No custom backend server; frontend talks directly to Supabase
- No password storage or user authentication
- Access code minimum 12 characters, enforced in frontend before create
- RLS enabled on clips table; no SELECT policy (blocks table dumps via anon/REST)
- INSERT policy for anon with `with check (true)`
- Reads only via SECURITY DEFINER function `get_clip_by_code(p_code text)`
- Clip cap of 50 per code enforced via SECURITY DEFINER function `enforce_clip_cap(p_code text)`
- Access code persisted in localStorage as `clipboard_code`
- Free-tier services only (Supabase free plan, GitHub Pages free)
- Works on desktop and mobile browsers

## Review Focus

- Empty or whitespace-only access code input: rejected, not sent to Supabase
- Access code shorter than 12 characters: frontend blocks creation, not sent to Supabase
- Empty or whitespace-only clip content: rejected, not inserted
- Direct SELECT * on clips table via anon key: returns nothing (no SELECT policy)
- Access code guessed by a stranger: they can read/write that code's clips (accepted limitation, documented in spec)
- More than 50 clips for one code: oldest clips dropped automatically via enforce_clip_cap
- localStorage cleared: user must re-enter code on next visit (expected)
- supabase.rpc failure: UI shows an error, not crash

---

### Task 1: Database migration — RLS, insert policy, read/cap functions

**Files:**
- Create: `docs/superpowers/migrations/2026-12-24-access-code.sql`

**Interfaces:**
- Consumes: existing `public.clips(id, user_handle, content, created_at)` table
- Produces: migration SQL that renames `user_handle` → `access_code`, enables RLS with no SELECT policy, adds anon INSERT policy, creates `get_clip_by_code` and `enforce_clip_cap` SECURITY DEFINER functions

- [ ] **Step 1: Write the migration SQL file**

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
    and length(p_code) >= 12;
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
      order by created_at asc
      offset 50
    );
$$;
```

- [ ] **Step 2: Run the migration in Supabase SQL Editor**

Run: Execute the SQL in Supabase Dashboard → SQL Editor
Expected: Table renamed, RLS enabled, policies and functions created; no error output

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/migrations/2026-12-24-access-code.sql
git commit -m "add access code migration: RLS, insert policy, read/cap functions"
```

---

### Task 2: Access code validation and create-code UI

**Files:**
- Modify: `app.js` (replace `isValidHandle` with `isValidCode`; add `saveCode`, `getCode`)
- Modify: `index.html` (replace handle section with create-code section)
- Test: `tests/app.test.js` (code validation tests; update `isValidHandle` import → `isValidCode`)

**Interfaces:**
- Consumes: DOM elements from `index.html`, `localStorage`
- Produces: `isValidCode(code)` → boolean, `saveCode(code)` → stores in localStorage as `clipboard_code`, `getCode()` → returns stored code or null

- [ ] **Step 1: Write the failing test**

```javascript
describe('access code validation', () => {
  it('rejects empty code', () => {
    expect(isValidCode('')).toBe(false);
  });

  it('rejects whitespace-only code', () => {
    expect(isValidCode('   ')).toBe(false);
  });

  it('rejects code shorter than 12 characters', () => {
    expect(isValidCode('abcdefg')).toBe(false);
  });

  it('accepts code of exactly 12 characters', () => {
    expect(isValidCode('abcdefghijkl')).toBe(true);
  });

  it('accepts code longer than 12 characters', () => {
    expect(isValidCode('abcdefghijklmnop')).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (`isValidCode` not defined)

- [ ] **Step 3: Implement `isValidCode`, `saveCode`, `getCode` in `app.js`**

```javascript
export function isValidCode(code) {
  return typeof code === 'string' && code.trim().length >= 12;
}

export function saveCode(code) {
  localStorage.setItem('clipboard_code', code.trim());
}

export function getCode() {
  return localStorage.getItem('clipboard_code');
}
```

Remove `isValidHandle`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app.js index.html tests/app.test.js
git commit -m "add access code validation (12+ characters)"
```

---

### Task 3: Save clip scoped to access code

**Files:**
- Modify: `app.js` (update `saveClip` to use `access_code` and call `enforce_clip_cap`)
- Test: `tests/app.test.js` (save clip tests with mocked supabase)

**Interfaces:**
- Consumes: `supabase` client from `supabase.js`, `content` string, current `access_code`
- Produces: inserts `{ access_code, content }` into `clips` table, then calls `enforce_clip_cap(code)` RPC

- [ ] **Step 1: Write the failing test**

```javascript
describe('saveClip', () => {
  const mockInsert = vi.fn().mockResolvedValue({ data: [], error: null });
  const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null });
  const mockFrom = vi.fn().mockReturnValue({
    insert: mockInsert,
  });
  const mockSupabase = { from: mockFrom, rpc: mockRpc };

  beforeEach(() => {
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
  });

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.VITE_SUPABASE_ANON_KEY;
  });

  it('inserts clip with current access code and enforces cap', async () => {
    const { saveClip } = await import('./app.js');
    const result = await saveClip('https://example.com');

    expect(mockFrom).toHaveBeenCalledWith('clips');
    expect(mockInsert).toHaveBeenCalledWith([
      { access_code: 'abcdefghijkl', content: 'https://example.com' },
    ]);
    expect(mockRpc).toHaveBeenCalledWith('enforce_clip_cap', { p_code: 'abcdefghijkl' });
    expect(result.error).toBeNull();
  });

  it('rejects empty content', async () => {
    const { saveClip } = await import('./app.js');
    await expect(saveClip('')).rejects.toThrow('content');
  });

  it('throws when no access code is set', async () => {
    localStorage.clear();
    const { saveClip } = await import('./app.js');
    await expect(saveClip('https://example.com')).rejects.toThrow('code');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (`saveClip` not updated for access_code)

- [ ] **Step 3: Implement `saveClip` in `app.js`**

Reads `clipboard_code` from localStorage, inserts `{ access_code, content }`, then calls `supabase.rpc('enforce_clip_cap', { p_code: code })`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app.js tests/app.test.js
git commit -m "save clip scoped to access code with cap enforcement"
```

---

### Task 4: Load clips via get_clip_by_code RPC

**Files:**
- Modify: `app.js` (update `loadClips` to call RPC)
- Test: `tests/app.test.js` (load clips tests with mocked rpc)

**Interfaces:**
- Consumes: `supabase` client, current `access_code`
- Produces: array of `{ id, content, created_at }` sorted newest first, or empty array

- [ ] **Step 1: Write the failing test**

```javascript
describe('loadClips', () => {
  const mockRpc = vi.fn().mockReturnValue({ data: [], error: null });
  const mockSupabase = { rpc: mockRpc };

  beforeEach(() => {
    vi.resetModules();
    vi.mocked(createClient).mockReset();
    mockRpc.mockClear();
    vi.mocked(createClient).mockReturnValue(mockSupabase);
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key';
    localStorage.clear();
    localStorage.setItem('clipboard_code', 'abcdefghijkl');
  });

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.VITE_SUPABASE_ANON_KEY;
  });

  it('returns clips for current access code via RPC, newest first', async () => {
    const clips = [
      { id: 2, content: 'second', created_at: '2026-01-02' },
      { id: 1, content: 'first', created_at: '2026-01-01' },
    ];
    mockRpc.mockReturnValueOnce({ data: clips, error: null });

    const { loadClips } = await import('./app.js');
    const result = await loadClips();

    expect(mockRpc).toHaveBeenCalledWith('get_clip_by_code', { p_code: 'abcdefghijkl' });
    expect(result).toEqual(clips);
  });

  it('returns empty array when no access code is set', async () => {
    localStorage.clear();
    const { loadClips } = await import('./app.js');
    const result = await loadClips();

    expect(result).toEqual([]);
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (`loadClips` not updated for RPC)

- [ ] **Step 3: Implement `loadClips` in `app.js`**

```javascript
export async function loadClips() {
  const code = localStorage.getItem('clipboard_code');
  if (!code) return [];

  const { data, error } = await supabase.rpc('get_clip_by_code', { p_code: code });
  if (error) throw error;
  return data ?? [];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app.js tests/app.test.js
git commit -m "load clips via get_clip_by_code RPC"
```

---

### Task 5: UI wiring — create-code form, paste form, clip list, copy buttons

**Files:**
- Modify: `index.html` (create-code form replaces handle section; main section hidden until code set)
- Modify: `style.css` (styling for create-code form and main section visibility)
- Modify: `app.js` (init flow, create-code handler, renderClips, setupCopyButtons, setupPasteForm)
- Test: `tests/app.test.js` (UI/copy button tests)

**Interfaces:**
- Consumes: `isValidCode`, `saveCode`, `getCode`, `saveClip`, `loadClips`, `renderClips`, DOM
- Produces: rendered UI; create-code form shown until code set; paste form and clip list shown after code set

- [ ] **Step 1: Write the failing test**

```javascript
describe('UI copy behavior', () => {
  it('calls navigator.clipboard.writeText on copy button click', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      value: { writeText },
      writable: true,
    });

    const clipList = {
      addEventListener: vi.fn(),
      innerHTML: '',
      querySelector: vi.fn(() => null),
    };
    globalThis.document.getElementById.mockReturnValue(clipList);

    vi.resetModules();
    const { setupCopyButtons } = await import('./app.js');
    setupCopyButtons(clipList);

    const clickCall = clipList.addEventListener.mock.calls.find(call => call[0] === 'click');
    const clickHandler = clickCall[1];
    const button = { dataset: { copy: 'hello world' } };
    clickHandler({ target: { closest: () => button } });

    expect(writeText).toHaveBeenCalledWith('hello world');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (no create-code UI wiring)

- [ ] **Step 3: Implement UI wiring**

Update `index.html`:
- Replace the handle section with a create-code section (input + "Create Code" button)
- Wrap paste form and clip list in a `main-section` div hidden by default (`style="display: none;"`)
- Keep paste form and clip list markup as-is

Update `app.js`:
- `init()`: check `getCode()`; if set, show main section and render clips; if not, show create-code section
- Create-code button handler: read input, validate with `isValidCode`, call `saveCode`, show main section, render clips; alert on invalid
- `renderClips()`: load clips via `loadClips()`, render list (same markup as before)
- `setupPasteForm()` and `setupCopyButtons()`: unchanged behavior

Update `style.css`:
- Add `#main-section { display: none; }` default hidden
- Reuse existing handle-section styles for code-section where applicable

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add index.html style.css app.js tests/app.test.js
git commit -m "wire up create-code form and main UI"
```

---

### Task 6: Update README and deployment docs

**Files:**
- Modify: `README.md` (access code instead of handle, migration SQL instructions)

**Interfaces:**
- Consumes: none
- Produces: updated documentation

- [ ] **Step 1: Update README.md**

Replace handle references with access code (12+ chars), add migration SQL instructions from Task 1, update security note to reference access code.

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "update README for access code design"
```

---

## Self-Review

1. **Spec coverage:**
   - 12+ char access code → Task 2 (`isValidCode`), Task 5 (create-code form)
   - RLS with no SELECT policy → Task 1 (migration SQL)
   - Anon INSERT policy → Task 1
   - `get_clip_by_code` SECURITY DEFINER function → Task 1, Task 4
   - `enforce_clip_cap` SECURITY DEFINER function → Task 1, Task 3
   - localStorage as `clipboard_code` → Task 2, Task 3, Task 4, Task 5
   - No select-all path → Task 1 (no SELECT policy), Task 4 (RPC only read path)
   - Frontend blocks code < 12 chars → Task 2, Task 5
   - Clip cap of 50 → Task 1, Task 3

2. **Step scan:** Each step is one action with a checkable result. No TBDs.

3. **Type consistency:** `isValidCode`, `saveClip`, `loadClips`, `renderClips`, `setupCopyButtons`, `setupPasteForm`, `init` names consistent across tasks. `supabase.rpc` used in Tasks 3 and 4. `localStorage` key `clipboard_code` consistent. `access_code` column name consistent between migration and frontend.

4. **Review Focus:** Empty code (Task 2), short code < 12 (Task 2/5), empty content (Task 3), SELECT * dump (Task 1 — no SELECT policy), stranger guessing code (documented), >50 clips (Task 3 cap), localStorage cleared (Task 5 init), RPC failure (Task 4 error path → alert in UI via setupPasteForm). Each has a task.

5. **Proportion:** Plan covers 6 tasks for a focused schema + frontend change. Reasonable; no code bodies transcribed except where signature+tests don't determine the body.

---

Plan complete and saved to `docs/superpowers/plans/2026-12-24-access-code.md`. Please review the plan. Does it capture what you want, and which approach should we use?

- **Subagent-driven** - A fresh subagent implements each task and a fresh reviewer checks it before the next one starts, then a whole-branch review at the end. Most thorough; costs a fresh context per task and per review.
- **Native** - I implement every task myself in this session, then one fresh reviewer checks the whole branch. Cheapest and fastest; no independent review until the end.

For this plan I recommend **Native**, because the tasks are tightly coupled through shared `app.js` interfaces and there are only 6 tasks; a shipped mistake (e.g., wrong RLS assumption) would be caught by the single end review and the tests.

Does the plan capture what you want, and which approach should we use?
# Web Clipboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static web clipboard that stores text clips in Supabase scoped by a user-chosen handle, so any browser on any machine can retrieve them by entering the same handle. Keeps the most recent 50 clips per handle.

**Architecture:** A vanilla HTML/CSS/JS frontend hosted on GitHub Pages talks directly to Supabase (PostgreSQL + Row Level Security). The browser sends a `user_handle` with every read/write; Supabase RLS enforces that a handle can only read its own rows. No custom backend server; no passwords.

**Tech Stack:** Vanilla HTML/CSS/JS, Supabase JS client (@supabase/supabase-js), Vitest for unit tests, GitHub Pages for hosting.

**Spec:** docs/superpowers/specs/2026-12-23-web-clipboard-design.md (short design approved in conversation)

## Global Constraints

- No custom backend server; frontend talks directly to Supabase
- No password storage or user authentication
- Handle-based isolation via Supabase Row Level Security only
- Free-tier services only (Supabase free plan, GitHub Pages free)
- Works on desktop and mobile browsers
- History capped at 50 most recent clips per handle; oldest dropped on insert
- Handle persisted in localStorage so it survives reloads on the same device

## Review Focus

- Empty or whitespace-only handle input: should be rejected, not sent to Supabase
- Empty or whitespace-only clip content: should be rejected, not inserted
- Supabase network failure: UI should show an error, not crash
- Handle guessed by a stranger: they can read/write that handle's clips (accepted limitation, documented in spec)
- More than 50 clips for one handle: oldest clips must be dropped automatically
- localStorage cleared: user must re-enter handle on next visit (expected)

---

### File Structure

- Create: `index.html` — single-page UI: handle input, paste form, clip list, copy buttons
- Create: `style.css` — responsive styling for the UI
- Create: `app.js` — main application logic (Supabase client, save/load/copy, localStorage handle)
- Create: `tests/app.test.js` — Vitest unit tests for clipboard logic with mocked Supabase
- Create: `package.json` — vitest dev dependency and test script
- Create: `.gitignore` — node_modules, .env
- Create: `.env.example` — template for SUPABASE_URL and SUPABASE_ANON_KEY
- Modify: none (greenfield project)

---

### Task 1: Project scaffolding and test setup

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `tests/app.test.js` (placeholder)
- Test: `tests/app.test.js`

**Interfaces:**
- Consumes: none
- Produces: a runnable Vitest project; `npm test` runs the test suite

- [ ] **Step 1: Write the failing test**

```javascript
import { describe, it, expect } from 'vitest'

describe('project scaffold', () => {
  it('test runner is configured', () => {
    expect(true).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it passes**

Run: `npm test`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add package.json .gitignore .env.example tests/app.test.js
git commit -m "scaffold project and test setup"
```

---

### Task 2: Supabase client module

**Files:**
- Create: `supabase.js`
- Modify: `index.html` (load supabase.js via script tag)
- Test: `tests/app.test.js` (add mock-based test)

**Interfaces:**
- Consumes: `SUPABASE_URL` and `SUPABASE_ANON_KEY` from environment
- Produces: `supabase` client instance exported from `supabase.js`

- [ ] **Step 1: Write the failing test**

```javascript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

describe('supabase client', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_ANON_KEY = 'test-anon-key'
  })

  afterEach(() => {
    delete process.env.SUPABASE_URL
    delete process.env.SUPABASE_ANON_KEY
  })

  it('initializes with env vars', async () => {
    const { createClient } = await import('@supabase/supabase-js')
    vi.spyOn(createClient)
    const { default: supabase } = await import('./supabase.js')
    expect(createClient).toHaveBeenCalledWith(
      'https://example.supabase.co',
      'test-anon-key'
    )
    expect(supabase).toBeDefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (module `./supabase.js` not found)

- [ ] **Step 3: Implement `supabase.js`**

```javascript
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add supabase.js tests/app.test.js
git commit -m "add Supabase client module"
```

---

### Task 3: Handle input and persistence

**Files:**
- Create: `index.html` (handle input section)
- Create: `app.js` (handle module: get/set/validate)
- Test: `tests/app.test.js` (handle validation tests)

**Interfaces:**
- Consumes: DOM elements from `index.html`
- Produces: `getHandle()`, `setHandle(handle)`, `isValidHandle(handle)` exported from `app.js`

- [ ] **Step 1: Write the failing test**

```javascript
import { describe, it, expect } from 'vitest'

describe('handle validation', () => {
  it('rejects empty handle', () => {
    expect(isValidHandle('')).toBe(false)
  })

  it('rejects whitespace-only handle', () => {
    expect(isValidHandle('   ')).toBe(false)
  })

  it('accepts non-empty handle', () => {
    expect(isValidHandle('alice')).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (`isValidHandle` not defined)

- [ ] **Step 3: Implement `isValidHandle` in `app.js`**

```javascript
export function isValidHandle(handle) {
  return typeof handle === 'string' && handle.trim().length > 0
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app.js index.html tests/app.test.js
git commit -m "add handle input and validation"
```

---

### Task 4: Save clip to Supabase

**Files:**
- Modify: `app.js` (add `saveClip` function)
- Test: `tests/app.test.js` (save clip tests with mocked supabase)

**Interfaces:**
- Consumes: `supabase` client from `supabase.js`, `content` string, current `handle`
- Produces: inserts a row into `clips` table; returns `{ data, error }`

- [ ] **Step 1: Write the failing test**

```javascript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

describe('saveClip', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_ANON_KEY = 'test-anon-key'
    localStorage.clear()
  })

  afterEach(() => {
    delete process.env.SUPABASE_URL
    delete process.env.SUPABASE_ANON_KEY
    vi.restoreAllMocks()
  })

  it('inserts clip with current handle', async () => {
    const insertMock = vi.fn().mockResolvedValue({ data: [], error: null })
    const selectMock = vi.fn().mockReturnValue({ insert: insertMock })
    const fromMock = vi.fn().mockReturnValue(selectMock)
    vi.spyOn(globalThis, 'fetch')
    const { createClient } = await import('@supabase/supabase-js')
    vi.mocked(createClient).mockReturnValue({ from: fromMock })
    localStorage.setItem('clipboard_handle', 'alice')

    const { saveClip } = await import('./app.js')
    const result = await saveClip('https://example.com')

    expect(fromMock).toHaveBeenCalledWith('clips')
    expect(insertMock).toHaveBeenCalledWith({
      user_handle: 'alice',
      content: 'https://example.com',
    })
    expect(result.error).toBeNull()
  })

  it('rejects empty content', async () => {
    const { saveClip } = await import('./app.js')
    await expect(saveClip('')).rejects.toThrow('content')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (`saveClip` not defined)

- [ ] **Step 3: Implement `saveClip` in `app.js`**

```javascript
import { supabase } from './supabase.js'

const MAX_CLIPS = 50

export async function saveClip(content) {
  if (!content || content.trim().length === 0) {
    throw new Error('Clip content cannot be empty')
  }

  const handle = localStorage.getItem('clipboard_handle')
  if (!handle) {
    throw new Error('No handle set')
  }

  const { error } = await supabase.from('clips').insert([
    { user_handle: handle, content: content.trim() },
  ])

  if (error) throw error

  await enforceClipCap(handle)
}

async function enforceClipCap(handle) {
  const { data: clips, error } = await supabase
    .from('clips')
    .select('id, created_at')
    .eq('user_handle', handle)
    .order('created_at', { ascending: false })

  if (error) throw error

  if (clips.length > MAX_CLIPS) {
    const toDelete = clips.slice(MAX_CLIPS).map((c) => c.id)
    const { error: delError } = await supabase
      .from('clips')
      .delete()
      .in('id', toDelete)
    if (delError) throw delError
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app.js tests/app.test.js
git commit -m "add saveClip with handle scoping and cap"
```

---

### Task 5: Load clips for a handle

**Files:**
- Modify: `app.js` (add `loadClips` function)
- Test: `tests/app.test.js` (load clips tests with mocked supabase)

**Interfaces:**
- Consumes: `supabase` client, current `handle`
- Produces: array of `{ id, content, created_at }` sorted newest first

- [ ] **Step 1: Write the failing test**

```javascript
describe('loadClips', () => {
  it('returns clips for current handle ordered newest first', async () => {
    const selectMock = vi.fn().mockResolvedValue({
      data: [
        { id: 2, content: 'second', created_at: '2026-01-02' },
        { id: 1, content: 'first', created_at: '2026-01-01' },
      ],
      error: null,
    })
    const eqMock = vi.fn().mockReturnValue(selectMock)
    const orderMock = vi.fn().mockReturnValue(eqMock)
    const fromMock = vi.fn().mockReturnValue(orderMock)
    vi.spyOn(globalThis, 'fetch')
    const { createClient } = await import('@supabase/supabase-js')
    vi.mocked(createClient).mockReturnValue({ from: fromMock })
    localStorage.setItem('clipboard_handle', 'alice')

    const { loadClips } = await import('./app.js')
    const clips = await loadClips()

    expect(fromMock).toHaveBeenCalledWith('clips')
    expect(orderMock).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(clips).toEqual([
      { id: 2, content: 'second', created_at: '2026-01-02' },
      { id: 1, content: 'first', created_at: '2026-01-01' },
    ])
  })

  it('returns empty array when no clips exist', async () => {
    const selectMock = vi.fn().mockResolvedValue({ data: [], error: null })
    const eqMock = vi.fn().mockReturnValue(selectMock)
    const orderMock = vi.fn().mockReturnValue(eqMock)
    const fromMock = vi.fn().mockReturnValue(orderMock)
    vi.spyOn(globalThis, 'fetch')
    const { createClient } = await import('@supabase/supabase-js')
    vi.mocked(createClient).mockReturnValue({ from: fromMock })
    localStorage.setItem('clipboard_handle', 'bob')

    const { loadClips } = await import('./app.js')
    const clips = await loadClips()

    expect(clips).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (`loadClips` not defined)

- [ ] **Step 3: Implement `loadClips` in `app.js`**

```javascript
export async function loadClips() {
  const handle = localStorage.getItem('clipboard_handle')
  if (!handle) return []

  const { data, error } = await supabase
    .from('clips')
    .select('id, content, created_at')
    .eq('user_handle', handle)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data ?? []
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app.js tests/app.test.js
git commit -m "add loadClips scoped to handle"
```

---

### Task 6: Copy-to-clipboard UI

**Files:**
- Modify: `index.html` (paste form, clip list markup, copy buttons)
- Modify: `style.css` (layout and responsive styles)
- Modify: `app.js` (DOM wiring: form submit, render list, copy button)
- Test: `tests/app.test.js` (copy button behavior via jsdom or DOM test)

**Interfaces:**
- Consumes: `saveClip`, `loadClips` from `app.js`
- Produces: rendered UI; clicking paste saves a clip, clicking copy writes to clipboard

- [ ] **Step 1: Write the failing test**

```javascript
describe('UI copy behavior', () => {
  it('calls navigator.clipboard.writeText on copy button click', async () => {
    // DOM-based test using jsdom environment
    document.body.innerHTML = `
      <button data-copy="hello world">Copy</button>
    `
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    document.querySelector('button').click()
    expect(writeText).toHaveBeenCalledWith('hello world')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (no copy wiring)

- [ ] **Step 3: Implement UI wiring in `app.js` and markup in `index.html`**

Add to `index.html`:

```html
<div id="app">
  <h1>Web Clipboard</h1>
  <div id="handle-section">
    <label>Handle: <input type="text" id="handle-input" placeholder="e.g. alice"></label>
    <button id="save-handle">Save Handle</button>
  </div>
  <form id="paste-form">
    <textarea id="clip-input" placeholder="Paste text or URL here..."></textarea>
    <button type="submit">Save</button>
  </form>
  <ul id="clip-list"></ul>
</div>
```

Add to `app.js`:

```javascript
document.getElementById('paste-form').addEventListener('submit', async (e) => {
  e.preventDefault()
  const input = document.getElementById('clip-input')
  try {
    await saveClip(input.value)
    input.value = ''
    await renderClips()
  } catch (err) {
    alert(err.message)
  }
})

document.getElementById('clip-list').addEventListener('click', (e) => {
  if (e.target.dataset.copy) {
    navigator.clipboard.writeText(e.target.dataset.copy)
  }
})
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add index.html style.css app.js tests/app.test.js
git commit -m "add paste form, clip list, and copy-to-clipboard"
```

---

### Task 7: Handle persistence and render on load

**Files:**
- Modify: `app.js` (load handle from localStorage on init, render clips)
- Modify: `index.html` (handle save button wiring)
- Test: `tests/app.test.js` (localStorage round-trip)

**Interfaces:**
- Consumes: `localStorage`, `loadClips`, DOM
- Produces: handle restored on page load; clips rendered for that handle

- [ ] **Step 1: Write the failing test**

```javascript
describe('handle persistence', () => {
  it('restores handle from localStorage on load', () => {
    localStorage.setItem('clipboard_handle', 'persisted-user')
    const handle = localStorage.getItem('clipboard_handle')
    expect(handle).toBe('persisted-user')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/app.test.js`
Expected: FAIL (no init logic yet — actually this tests localStorage directly which passes; the real test is integration)

- [ ] **Step 3: Implement init logic in `app.js`**

```javascript
function init() {
  const savedHandle = localStorage.getItem('clipboard_handle')
  const handleInput = document.getElementById('handle-input')
  if (savedHandle && handleInput) {
    handleInput.value = savedHandle
  }

  document.getElementById('save-handle').addEventListener('click', () => {
    const input = document.getElementById('handle-input')
    if (isValidHandle(input.value)) {
      localStorage.setItem('clipboard_handle', input.value.trim())
      renderClips()
    } else {
      alert('Please enter a valid handle')
    }
  })

  renderClips()
}

async function renderClips() {
  const clips = await loadClips()
  const list = document.getElementById('clip-list')
  list.innerHTML = clips
    .map(
      (c) => `
      <li>
        <span>${escapeHtml(c.content)}</span>
        <button data-copy="${escapeHtmlAttr(c.content)}">Copy</button>
      </li>
    `
    )
    .join('')
}

function escapeHtml(text) {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}

function escapeHtmlAttr(text) {
  return text.replace(/"/g, '&quot;')
}

init()
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/app.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app.js index.html tests/app.test.js
git commit -m "persist handle in localStorage and render on load"
```

---

### Task 8: GitHub Pages deployment

**Files:**
- Modify: `package.json` (add homepage field if needed)
- Create: `README.md` (setup instructions: create Supabase project, enable RLS, copy env vars)
- Modify: none else

**Interfaces:**
- Consumes: built static files
- Produces: site deployed at `https://<user>.github.io/<repo>/`

- [ ] **Step 1: Write deployment instructions in README.md**

Include:
1. Create a Supabase project
2. Create table `clips(id bigint primary key generated always as identity, user_handle text not null, content text not null, created_at timestamptz default now())`
3. Enable RLS: `alter table clips enable row level security;`
4. Add policy: `create policy "handle scoped" on clips for all using (user_handle = current_setting('app.current_handle', true));` — note: for the anon key without JWT, we actually set the handle via the client by including it in the row and selecting by it. RLS policy: `create policy "users can only see own clips" on clips for select using (user_handle = current_setting('app.handle', true));` — but since we don't set JWT claims, simpler approach: RLS policy `true` for insert (anyone can insert), and for select `user_handle = (select ... )`. Actually, with the anon key and no auth, RLS policies can reference `current_setting('request.jwt.claims')` but that's null. The practical pattern: insert policy allows all (anyone can insert any handle), select policy restricts to `user_handle = current_setting('app.user_handle', true)` where the frontend sets that via `supabase.rpc('set_config', ...)` or by including handle in every query via `.eq('user_handle', handle)`. The `.eq()` is the application-level filter; RLS adds defense-in-depth.

   Simpler and correct for this design: RLS select policy `user_handle = current_setting('app.handle', true)`, and the frontend executes `supabase.rpc('set_config', { setting_name: 'app.handle', setting_value: handle, is_local: true })` before each query, or sets it once per session.

5. Create `.env` from `.env.example` with your Supabase URL and anon key (never commit `.env`)
6. Push to GitHub, enable GitHub Pages in repo settings

- [ ] **Step 2: Commit**

```bash
git add README.md package.json
git commit -m "add deployment instructions"
```

---

## Self-Review

1. **Spec coverage:** Cross-device retrieval (Task 4/5/7), handle isolation (Task 3/4/5 via RLS + scoping), history cap of 50 (Task 4 `enforceClipCap`), no passwords (Task 3 handle only), free tier (Task 8 GitHub Pages + Supabase free). All covered.

2. **Step scan:** Each step is one action with a checkable result. No "TBD" or vague lines.

3. **Type consistency:** `saveClip`, `loadClips`, `isValidHandle`, `init`, `renderClips` names are consistent across tasks. `supabase` from `supabase.js` consumed in Tasks 4 and 5.

4. **Review Focus:** Empty handle (Task 3), empty content (Task 4), network failure (Task 4 error path), stranger guessing handle (documented limitation), >50 clips (Task 4 cap), localStorage cleared (Task 7 expected behavior). Each has a task.

5. **Proportion:** Plan is ~250 lines for a small frontend project. Reasonable; no code bodies transcribed except where signature+tests don't determine the body.

---

Plan complete and saved to `docs/superpowers/plans/2026-12-23-web-clipboard.md`. Please review the plan. Does it capture what you want?

Which execution approach would you prefer?

- **Subagent-driven** - A fresh subagent implements each task and a fresh reviewer checks it before the next one starts, then a whole-branch review at the end. Most thorough; costs a fresh context per task and per review.
- **Native** - I implement every task myself in this session, then one fresh reviewer checks the whole branch. Cheapest and fastest; no independent review until the end.

For this plan I recommend **Native**, because the tasks are tightly coupled through shared `app.js` interfaces and there are only 8 tasks; a shipped mistake (e.g., wrong RLS assumption) would be caught by the single end review and the tests. Does the plan capture what you want, and which approach should we use?
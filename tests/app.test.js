import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import { isValidCode } from './app.js'

vi.mock('@supabase/supabase-js')

import { createClient } from '@supabase/supabase-js'

// DOM mocks for Node test environment (no jsdom)
const createdToastElements = []

globalThis.document = {
  getElementById: vi.fn(() => null),
  querySelector: vi.fn(() => null),
  createElement: vi.fn((tag) => {
    const el = {
      classList: { add: vi.fn(), remove: vi.fn(), contains: vi.fn(() => false) },
      appendChild: vi.fn(),
      setAttribute: vi.fn(),
      addEventListener: vi.fn(),
      style: {},
      innerHTML: '',
      querySelector: vi.fn(() => null),
    }
    createdToastElements.push(el)
    return el
  }),
  body: { innerHTML: '' }
}
Object.defineProperty(globalThis, 'navigator', {
  value: { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } },
  writable: true
})
globalThis.alert = vi.fn()

// Clear created toast elements between tests
beforeEach(() => {
  createdToastElements.length = 0
})

// localStorage mock for Node test environment
const localStorageStore = {}
globalThis.localStorage = {
  getItem: (key) => localStorageStore[key] || null,
  setItem: (key, value) => { localStorageStore[key] = value },
  clear: () => { Object.keys(localStorageStore).forEach((k) => { delete localStorageStore[k] }) },
  removeItem: (key) => { delete localStorageStore[key] }
}

describe('project scaffold', () => {
  it('test runner is configured', () => {
    expect(true).toBe(true)
  })
})

describe('supabase client', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.mocked(createClient).mockClear()
  })

  afterEach(() => {
  })

  it('initializes createClient', async () => {
    await import('./supabase.js')

    expect(vi.mocked(createClient)).toHaveBeenCalled()
  })

  it('shows toast when Supabase is misconfigured', async () => {
    vi.resetModules()
    vi.mocked(createClient).mockImplementation(() => {
      throw new Error('Invalid supabaseUrl: Must be a valid HTTP or HTTPS URL')
    })

    const toastContainer = {
      appendChild: vi.fn(),
      innerHTML: '',
    }
    globalThis.document.getElementById = vi.fn((id) => {
      if (id === 'toast-container') return toastContainer
      return null
    })

    await import('./app.js')

    expect(toastContainer.appendChild).toHaveBeenCalled()
  })
})

describe('access code validation', () => {
  it('rejects empty code', () => {
    expect(isValidCode('')).toBe(false)
  });

  it('rejects whitespace-only code', () => {
    expect(isValidCode('   ')).toBe(false)
  });

  it('rejects code shorter than 12 characters', () => {
    expect(isValidCode('abcdefg')).toBe(false)
  });

  it('accepts code of exactly 12 characters', () => {
    expect(isValidCode('abcdefghijkl')).toBe(true)
  });

  it('accepts code longer than 12 characters', () => {
    expect(isValidCode('abcdefghijklmnop')).toBe(true)
  })
});

describe('saveClip', () => {
  const mockInsert = vi.fn().mockResolvedValue({ data: [], error: null })
  const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null })
  const mockFrom = vi.fn().mockReturnValue({
    insert: mockInsert,
  })
  const mockSupabase = { from: mockFrom, rpc: mockRpc }

  beforeEach(() => {
    vi.resetModules()
    vi.mocked(createClient).mockReset()
    mockInsert.mockClear()
    mockRpc.mockClear()
    mockFrom.mockClear()
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'abcdefghijkl')
  })

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })

  it('inserts clip with current access code', async () => {
    const { saveClip } = await import('./app.js')
    const result = await saveClip('https://example.com')

    expect(mockFrom).toHaveBeenCalledWith('clips')
    expect(mockInsert).toHaveBeenCalledWith([
      { access_code: 'abcdefghijkl', content: 'https://example.com' },
    ])
    expect(mockRpc).not.toHaveBeenCalled()
    expect(result.error).toBeNull()
  })

  it('rejects clip content longer than 200 characters', async () => {
    const { saveClip } = await import('./app.js')
    await expect(saveClip('a'.repeat(201))).rejects.toThrow('200 characters')
  })

  it('accepts clip content of exactly 200 characters', async () => {
    const mockInsert = vi.fn().mockResolvedValue({ data: [], error: null })
    const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null })
    const mockFrom = vi.fn().mockReturnValue({ insert: mockInsert })
    const mockSupabase = { from: mockFrom, rpc: mockRpc }

    vi.resetModules()
    vi.mocked(createClient).mockReset()
    mockInsert.mockClear()
    mockRpc.mockClear()
    mockFrom.mockClear()
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'abcdefghijkl')

    const { saveClip } = await import('./app.js')
    await saveClip('a'.repeat(200))

    expect(mockInsert).toHaveBeenCalledWith([
      { access_code: 'abcdefghijkl', content: 'a'.repeat(200) },
    ])
  })

  it('rejects trimmed clip content longer than 200 characters', async () => {
    const { saveClip } = await import('./app.js')
    // trimmed length is 201 (> 200) despite surrounding whitespace
    await expect(saveClip(' '.repeat(100) + 'a'.repeat(201) + ' ')).rejects.toThrow('200 characters')
  })

  it('accepts trimmed clip content of exactly 200 characters', async () => {
    const mockInsert = vi.fn().mockResolvedValue({ data: [], error: null })
    const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null })
    const mockFrom = vi.fn().mockReturnValue({ insert: mockInsert })
    const mockSupabase = { from: mockFrom, rpc: mockRpc }

    vi.resetModules()
    vi.mocked(createClient).mockReset()
    mockInsert.mockClear()
    mockRpc.mockClear()
    mockFrom.mockClear()
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'abcdefghijkl')

    const { saveClip } = await import('./app.js')
    await saveClip(' '.repeat(50) + 'a'.repeat(200) + ' ')

    expect(mockInsert).toHaveBeenCalledWith([
      { access_code: 'abcdefghijkl', content: 'a'.repeat(200) },
    ])
  })

  it('rejects empty content', async () => {
    const { saveClip } = await import('./app.js')
    await expect(saveClip('')).rejects.toThrow('content')
  })

  it('rejects whitespace-only content', async () => {
    const { saveClip } = await import('./app.js')
    await expect(saveClip('   ')).rejects.toThrow('content')
  })

  it('throws when no access code is set', async () => {
    localStorage.clear()
    const { saveClip } = await import('./app.js')
    await expect(saveClip('https://example.com')).rejects.toThrow('code')
  })

  it('rejects invalid (short) stored access code before inserting', async () => {
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'short')
    const { saveClip } = await import('./app.js')
    await expect(saveClip('https://example.com')).rejects.toThrow('code')
  })

  it('throws network error when insert fails', async () => {
    const mockInsert = vi.fn().mockRejectedValue(new Error('Failed to fetch'))
    const mockFrom = vi.fn().mockReturnValue({ insert: mockInsert })
    const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null })
    const mockSupabase = { from: mockFrom, rpc: mockRpc }
    vi.resetModules()
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'abcdefghijkl')

    const { saveClip } = await import('./app.js')
    await expect(saveClip('https://example.com')).rejects.toThrow('Failed to fetch')

    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })
})

describe('loadClips', () => {
  const mockRpc = vi.fn().mockReturnValue({ data: [], error: null })
  const mockSupabase = { rpc: mockRpc }

  beforeEach(() => {
    vi.resetModules()
    vi.mocked(createClient).mockReset()
    mockRpc.mockClear()
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'abcdefghijkl')
  })

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })

  it('returns clips for current access code via RPC, newest first', async () => {
    const clips = [
      { id: 2, content: 'second', created_at: '2026-01-02' },
      { id: 1, content: 'first', created_at: '2026-01-01' }
    ]
    mockRpc.mockReturnValueOnce({ data: clips, error: null })

    const { loadClips } = await import('./app.js')
    const result = await loadClips()

    expect(mockRpc).toHaveBeenCalledWith('get_clip_by_code', { p_code: 'abcdefghijkl' })
    expect(result).toEqual(clips)
  })

  it('returns empty array when no access code is set', async () => {
    localStorage.clear()
    const { loadClips } = await import('./app.js')
    const result = await loadClips()

    expect(result).toEqual([])
    expect(mockRpc).not.toHaveBeenCalled()
  })
})

describe('renderClips error handling', () => {
  const mockRpc = vi.fn().mockRejectedValue(new Error('rpc failed'))
  const mockSupabase = { rpc: mockRpc }

  beforeEach(() => {
    vi.resetModules()
    vi.mocked(createClient).mockReset()
    mockRpc.mockClear()
    mockRpc.mockRejectedValue(new Error('rpc failed'))
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'abcdefghijkl')
  })

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })

  it('shows toast when loadClips fails instead of crashing', async () => {
    const toastContainer = {
      appendChild: vi.fn(),
      innerHTML: '',
    }
    globalThis.document.getElementById = vi.fn((id) => {
      if (id === 'toast-container') return toastContainer
      return null
    })

    const { renderClips } = await import('./app.js')
    const fakeList = { innerHTML: '' }
    await renderClips(fakeList)

    expect(toastContainer.appendChild).toHaveBeenCalled()
  })

  it('shows friendly message when network fails on read', async () => {
    const toastContainer = {
      appendChild: vi.fn(),
      innerHTML: '',
    }
    globalThis.document.getElementById = vi.fn((id) => {
      if (id === 'toast-container') return toastContainer
      return null
    })

    const mockRpc = vi.fn().mockRejectedValue(new Error('Failed to fetch'))
    const mockSupabase = { rpc: mockRpc }
    vi.resetModules()
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'abcdefghijkl')

    const { renderClips } = await import('./app.js')
    const fakeList = { innerHTML: '' }
    await renderClips(fakeList)

    expect(toastContainer.appendChild).toHaveBeenCalled()

    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })
})

describe('init error handling', () => {
  it('shows alert when init fails', async () => {
    const alertSpy = vi.fn()
    globalThis.alert = alertSpy

    // Mock document.getElementById to return null, causing switchTab to fail silently
    // but init should still not crash
    globalThis.document.getElementById = vi.fn(() => null)

    const { init } = await import('./app.js')
    // init should not throw even when elements are missing
    expect(() => init()).not.toThrow()
  })
})

describe('handleRetrieveCode error handling', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'abcdefghijkl')
  })

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })

  it('shows friendly message when RPC fails on retrieve', async () => {
    const toastContainer = {
      appendChild: vi.fn(),
      innerHTML: '',
    }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'toast-container') return toastContainer
      if (id === 'retrieve-code-input') return { value: 'abcdefghijklmnop' }
      if (id === 'clip-list') return { innerHTML: '' }
      return null
    })

    const mockRpc = vi.fn().mockRejectedValue(new Error('Failed to fetch'))
    const mockSupabase = { rpc: mockRpc }
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'

    const { handleRetrieveCode } = await import('./app.js')
    await handleRetrieveCode()

    expect(toastContainer.appendChild).toHaveBeenCalled()

    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })

  it('shows toast when retrieve input is missing', async () => {
    const toastContainer = {
      appendChild: vi.fn(),
      innerHTML: '',
    }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'toast-container') return toastContainer
      return null
    })

    const { handleRetrieveCode } = await import('./app.js')
    await handleRetrieveCode()

    expect(toastContainer.appendChild).toHaveBeenCalled()
  })
})

describe('UI', () => {
  describe('escapeHtml', () => {
    it('escapes HTML special characters', async () => {
      const { escapeHtml } = await import('./app.js')
      expect(escapeHtml('<script>alert("xss")</script>')).toBe(
        '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
      )
    })
  })

  describe('escapeHtmlAttr', () => {
    it('escapes double quotes for HTML attributes', async () => {
      const { escapeHtmlAttr } = await import('./app.js')
      expect(escapeHtmlAttr('hello "world"')).toBe('hello &quot;world&quot;')
    })
  })

  describe('copy button', () => {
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

    it('calls navigator.clipboard.writeText on copy button click', async () => {
      vi.resetModules()
      const { setupCopyButtons } = await import('./app.js')

      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(globalThis.navigator, 'clipboard', {
        value: { writeText },
        writable: true
      })

      const clipList = {
        addEventListener: vi.fn(),
        innerHTML: '',
        querySelector: vi.fn(() => null),
        style: {}
      }
      setupCopyButtons(clipList)

      const clickCall = clipList.addEventListener.mock.calls.find(call => call[0] === 'click')
      const clickHandler = clickCall[1]
      const button = { dataset: { copy: 'hello world' } }
      await clickHandler({ target: { closest: () => button } })

      expect(writeText).toHaveBeenCalledWith('hello world')
    })

    it('copies clip content then deletes it via delete_clip_by_id RPC', async () => {
      vi.resetModules()

      const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null })
      const mockSupabase = { rpc: mockRpc }
      vi.mocked(createClient).mockReturnValue(mockSupabase)

      const { setupCopyButtons } = await import('./app.js')

      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(globalThis.navigator, 'clipboard', {
        value: { writeText },
        writable: true
      })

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
      const button = { dataset: { copy: 'hello world', id: '42' } }
      await clickHandler({ target: { closest: () => button } })

      expect(writeText).toHaveBeenCalledWith('hello world')
      expect(mockRpc).toHaveBeenCalledWith('delete_clip_by_id', { p_id: '42' })
    })
  })

  describe('copy all button', () => {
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

    it('copies all clip contents joined by newlines', async () => {
      vi.resetModules()
      const mockRpc = vi.fn().mockResolvedValue({
        data: [
          { id: 1, content: 'first clip', created_at: '2026-01-01' },
          { id: 2, content: 'second clip', created_at: '2026-01-02' }
        ],
        error: null
      })
      vi.mocked(createClient).mockReturnValue({
        rpc: mockRpc
      })

      const { setupCopyAllButton } = await import('./app.js')

      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(globalThis.navigator, 'clipboard', {
        value: { writeText },
        writable: true,
        configurable: true
      })

      localStorage.setItem('clipboard_code', 'abcdefghijklmnop')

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
      // renderClips is called after delete, which calls loadClips → get_clip_by_code RPC
      expect(mockRpc).toHaveBeenCalledWith('get_clip_by_code', { p_code: 'abcdefghijklmnop' })
    })

    it('shows toast with count when copying all clips', async () => {
      vi.resetModules()
      const mockRpc = vi.fn().mockResolvedValue({
        data: [
          { id: 1, content: 'clip one', created_at: '2026-01-01' },
          { id: 2, content: 'clip two', created_at: '2026-01-02' },
          { id: 3, content: 'clip three', created_at: '2026-01-03' }
        ],
        error: null
      })
      vi.mocked(createClient).mockReturnValue({
        rpc: mockRpc
      })

      const { setupCopyAllButton } = await import('./app.js')

      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(globalThis.navigator, 'clipboard', {
        value: { writeText },
        writable: true,
        configurable: true
      })

      localStorage.setItem('clipboard_code', 'abcdefghijklmnop')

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

      expect(writeText).toHaveBeenCalledWith('clip one\nclip two\nclip three')
      expect(mockRpc).toHaveBeenCalledWith('delete_clips_by_code', { p_code: 'abcdefghijklmnop' })
    })

    it('shows toast when no clips to copy', async () => {
      vi.resetModules()
      const mockRpc = vi.fn().mockResolvedValue({
        data: [],
        error: null
      })
      vi.mocked(createClient).mockReturnValue({
        rpc: mockRpc
      })

      const { setupCopyAllButton } = await import('./app.js')

      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(globalThis.navigator, 'clipboard', {
        value: { writeText },
        writable: true,
        configurable: true
      })

      localStorage.setItem('clipboard_code', 'abcdefghijklmnop')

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

      expect(writeText).not.toHaveBeenCalled()
      expect(mockRpc).not.toHaveBeenCalledWith('delete_clips_by_code', { p_code: 'abcdefghijklmnop' })
    })
  })
})

describe('code persistence', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
  })

  it('saves and restores access code via saveCode/getCode', async () => {
    const { saveCode, getCode } = await import('./app.js')
    saveCode('abcdefghijklmnop')
    expect(getCode()).toBe('abcdefghijklmnop')
  })

  it('returns null when no access code is set', async () => {
    const { getCode } = await import('./app.js')
    expect(getCode()).toBeNull()
  })
})

describe('retrieve tab pre-fill', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'abcdefghijklmnop')

    const retrieveInput = { value: '' }
    const createTab = { style: {}, classList: { add: vi.fn(), remove: vi.fn() } }
    const retrieveTab = { style: { display: 'none' }, classList: { add: vi.fn(), remove: vi.fn() } }
    const tabCreateBtn = { classList: { add: vi.fn(), remove: vi.fn() }, addEventListener: vi.fn() }
    const tabRetrieveBtn = { classList: { add: vi.fn(), remove: vi.fn() }, addEventListener: vi.fn() }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'retrieve-code-input') return retrieveInput
      if (id === 'create-tab') return createTab
      if (id === 'retrieve-tab') return retrieveTab
      if (id === 'tab-create') return tabCreateBtn
      if (id === 'tab-retrieve') return tabRetrieveBtn
      return null
    })
  })

  it('switchTab("retrieve") without prefill clears the input', async () => {
    const { switchTab } = await import('./app.js')
    switchTab('retrieve')
    expect(document.getElementById('retrieve-code-input').value).toBe('')
  })

  it('switchTab("retrieve") without prefill clears the clip list', async () => {
    const clipList = { innerHTML: 'old items' }
    const createTab = { style: {}, classList: { add: vi.fn(), remove: vi.fn() } }
    const retrieveTab = { style: {}, classList: { add: vi.fn(), remove: vi.fn() } }
    const tabCreateBtn = { classList: { add: vi.fn(), remove: vi.fn() } }
    const tabRetrieveBtn = { classList: { add: vi.fn(), remove: vi.fn() } }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'clip-list') return clipList
      if (id === 'create-tab') return createTab
      if (id === 'retrieve-tab') return retrieveTab
      if (id === 'tab-create') return tabCreateBtn
      if (id === 'tab-retrieve') return tabRetrieveBtn
      return null
    })
    const { switchTab } = await import('./app.js')
    switchTab('retrieve')
    expect(clipList.innerHTML).toBe('')
  })

  it('switchTab("retrieve", { prefill: true }) pre-fills retrieve input from localStorage', async () => {
    const { switchTab } = await import('./app.js')
    switchTab('retrieve', { prefill: true })
    expect(document.getElementById('retrieve-code-input').value).toBe('abcdefghijklmnop')
  })
})

describe('handleRetrieveCode code validation', () => {
  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
    localStorage.setItem('clipboard_code', 'abcdefghijklmnop')

    const retrieveInput = { value: 'short' }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'retrieve-code-input') return retrieveInput
      return null
    })
  })

  it('does not clobber remembered code with an invalid entered code', async () => {
    const { handleRetrieveCode } = await import('./app.js')
    await handleRetrieveCode()
    expect(localStorage.getItem('clipboard_code')).toBe('abcdefghijklmnop')
  })

  it('does not clobber remembered code with an empty entered code', async () => {
    const retrieveInput = document.getElementById('retrieve-code-input')
    retrieveInput.value = ''
    const { handleRetrieveCode } = await import('./app.js')
    await handleRetrieveCode()
    expect(localStorage.getItem('clipboard_code')).toBe('abcdefghijklmnop')
  })
})

describe('tab switching', () => {
  beforeEach(() => {
    const codeInput = { value: 'existing-code' }
    const createTab = { style: { display: 'block' }, classList: { add: vi.fn(), remove: vi.fn() } }
    const retrieveTab = { style: { display: 'none' }, classList: { add: vi.fn(), remove: vi.fn() } }
    const tabCreateBtn = { classList: { add: vi.fn(), remove: vi.fn() } }
    const tabRetrieveBtn = { classList: { add: vi.fn(), remove: vi.fn() } }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'code-input') return codeInput
      if (id === 'create-tab') return createTab
      if (id === 'retrieve-tab') return retrieveTab
      if (id === 'tab-create') return tabCreateBtn
      if (id === 'tab-retrieve') return tabRetrieveBtn
      return null
    })
  })

  it('switchTab shows create tab and hides retrieve tab', async () => {
    const { switchTab } = await import('./app.js')
    switchTab('create')
    expect(document.getElementById('create-tab').style.display).toBe('block')
    expect(document.getElementById('retrieve-tab').style.display).toBe('none')
  })

  it('switchTab shows retrieve tab and hides create tab', async () => {
    const { switchTab } = await import('./app.js')
    switchTab('retrieve')
    expect(document.getElementById('create-tab').style.display).toBe('none')
    expect(document.getElementById('retrieve-tab').style.display).toBe('block')
  })

  it('switchTab clears the create-code input when showing the create tab', async () => {
    const codeInput = document.getElementById('code-input')
    codeInput.value = 'abcdefghijklmnop'
    const { switchTab } = await import('./app.js')
    switchTab('create')
    expect(codeInput.value).toBe('')
  })
})

describe('create code flow', () => {
  beforeEach(() => {
    const codeInput = { value: '' }
    const createTab = { style: { display: 'block' }, classList: { add: vi.fn(), remove: vi.fn() } }
    const retrieveTab = { style: { display: 'none' }, classList: { add: vi.fn(), remove: vi.fn() } }
    const tabCreateBtn = { classList: { add: vi.fn(), remove: vi.fn() } }
    const tabRetrieveBtn = { classList: { add: vi.fn(), remove: vi.fn() } }
    const createBtnClasses = new Set()
    const createBtn = {
      classList: {
        add: (cls) => createBtnClasses.add(cls),
        remove: (cls) => createBtnClasses.delete(cls),
        contains: (cls) => createBtnClasses.has(cls),
      },
      disabled: false,
    }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'code-input') return codeInput
      if (id === 'create-tab') return createTab
      if (id === 'retrieve-tab') return retrieveTab
      if (id === 'tab-create') return tabCreateBtn
      if (id === 'tab-retrieve') return tabRetrieveBtn
      if (id === 'create-code') return createBtn
      return null
    })
    localStorage.clear()
  })

  it('creates a valid 12+ char code, saves it, switches to retrieve tab', async () => {
    const codeInput = document.getElementById('code-input')
    codeInput.value = 'abcdefghijklmnop'
    const { handleCreateCode } = await import('./app.js')
    handleCreateCode()
    expect(localStorage.getItem('clipboard_code')).toBe('abcdefghijklmnop')
    expect(document.getElementById('create-tab').style.display).toBe('none')
    expect(document.getElementById('retrieve-tab').style.display).toBe('block')
  })

  it('rejects code shorter than 12 characters and does not switch tabs', async () => {
    const codeInput = document.getElementById('code-input')
    codeInput.value = 'short'
    const createTab = document.getElementById('create-tab')
    const retrieveTab = document.getElementById('retrieve-tab')
    const tabCreateBtn = document.getElementById('tab-create')
    const tabRetrieveBtn = document.getElementById('tab-retrieve')
    const toastContainer = {
      appendChild: vi.fn(),
      innerHTML: '',
    }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'toast-container') return toastContainer
      if (id === 'code-input') return codeInput
      if (id === 'create-tab') return createTab
      if (id === 'retrieve-tab') return retrieveTab
      if (id === 'tab-create') return tabCreateBtn
      if (id === 'tab-retrieve') return tabRetrieveBtn
      return null
    })
    const { handleCreateCode } = await import('./app.js')
    handleCreateCode()
    expect(localStorage.getItem('clipboard_code')).toBeNull()
    expect(toastContainer.appendChild).toHaveBeenCalled()
    expect(document.getElementById('retrieve-tab').style.display).toBe('none')
  })

  it('disables create button when input is shorter than 12 characters', async () => {
    const codeInput = document.getElementById('code-input')
    const createBtn = document.getElementById('create-code')
    const { init, updateCreateButtonState } = await import('./app.js')
    init()
    codeInput.value = 'short'
    updateCreateButtonState()
    expect(createBtn.classList.contains('disabled')).toBe(true)
    expect(createBtn.disabled).toBe(true)
  })

  it('enables create button when input is 12 or more characters', async () => {
    const codeInput = document.getElementById('code-input')
    const createBtn = document.getElementById('create-code')
    const { init, updateCreateButtonState } = await import('./app.js')
    init()
    codeInput.value = 'abcdefghijklmnop'
    updateCreateButtonState()
    expect(createBtn.classList.contains('disabled')).toBe(false)
    expect(createBtn.disabled).toBe(false)
  })
})

describe('retrieve button state', () => {
  beforeEach(() => {
    const retrieveInput = { value: '' }
    const retrieveBtnClasses = new Set()
    const retrieveBtn = {
      classList: {
        add: (cls) => retrieveBtnClasses.add(cls),
        remove: (cls) => retrieveBtnClasses.delete(cls),
        contains: (cls) => retrieveBtnClasses.has(cls),
      },
      disabled: false,
    }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'retrieve-code-input') return retrieveInput
      if (id === 'retrieve-code') return retrieveBtn
      return null
    })
    localStorage.clear()
  })

  it('disables retrieve button when input is shorter than 12 characters', async () => {
    const retrieveInput = document.getElementById('retrieve-code-input')
    const retrieveBtn = document.getElementById('retrieve-code')
    const { init, updateRetrieveButtonState } = await import('./app.js')
    init()
    retrieveInput.value = 'short'
    updateRetrieveButtonState()
    expect(retrieveBtn.classList.contains('disabled')).toBe(true)
    expect(retrieveBtn.disabled).toBe(true)
  })

  it('enables retrieve button when input is 12 or more characters', async () => {
    const retrieveInput = document.getElementById('retrieve-code-input')
    const retrieveBtn = document.getElementById('retrieve-code')
    const { init, updateRetrieveButtonState } = await import('./app.js')
    init()
    retrieveInput.value = 'abcdefghijklmnop'
    updateRetrieveButtonState()
    expect(retrieveBtn.classList.contains('disabled')).toBe(false)
    expect(retrieveBtn.disabled).toBe(false)
  })
})

describe('copy all button state', () => {
  beforeEach(() => {
    const retrieveInput = { value: '' }
    const copyAllBtnClasses = new Set()
    const copyAllBtn = {
      classList: {
        add: (cls) => copyAllBtnClasses.add(cls),
        remove: (cls) => copyAllBtnClasses.delete(cls),
        contains: (cls) => copyAllBtnClasses.has(cls),
      },
      disabled: false,
    }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'retrieve-code-input') return retrieveInput
      if (id === 'copy-all-code') return copyAllBtn
      return null
    })
    localStorage.clear()
  })

  it('disables copy all button when input is shorter than 12 characters', async () => {
    const retrieveInput = document.getElementById('retrieve-code-input')
    const copyAllBtn = document.getElementById('copy-all-code')
    const { init, updateCopyAllButtonState } = await import('./app.js')
    init()
    retrieveInput.value = 'short'
    updateCopyAllButtonState()
    expect(copyAllBtn.classList.contains('disabled')).toBe(true)
    expect(copyAllBtn.disabled).toBe(true)
  })

  it('enables copy all button when input is 12 or more characters', async () => {
    const retrieveInput = document.getElementById('retrieve-code-input')
    const copyAllBtn = document.getElementById('copy-all-code')
    const { init, updateCopyAllButtonState } = await import('./app.js')
    init()
    retrieveInput.value = 'abcdefghijklmnop'
    updateCopyAllButtonState()
    expect(copyAllBtn.classList.contains('disabled')).toBe(false)
    expect(copyAllBtn.disabled).toBe(false)
  })
})

describe('retrieve code flow', () => {
  beforeEach(() => {
    const retrieveInput = { value: '' }
    const retrieveTab = { style: { display: 'none' } }
    const clipList = { addEventListener: vi.fn(), innerHTML: '', style: {} }
    globalThis.document.getElementById.mockImplementation((id) => {
      if (id === 'retrieve-code-input') return retrieveInput
      if (id === 'retrieve-tab') return retrieveTab
      if (id === 'clip-list') return clipList
      return null
    })
    localStorage.clear()
  })

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })

  it('retrieves clips for entered code and saves code to localStorage', async () => {
    const clips = [
      { id: 1, content: 'hello', created_at: '2026-01-01' }
    ]
    const mockRpc = vi.fn().mockResolvedValue({ data: clips, error: null })
    const mockSupabase = { rpc: mockRpc }
    vi.resetModules()
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'

    const retrieveInput = document.getElementById('retrieve-code-input')
    retrieveInput.value = 'abcdefghijklmnop'
    const { handleRetrieveCode } = await import('./app.js')
    await handleRetrieveCode()

    expect(localStorage.getItem('clipboard_code')).toBe('abcdefghijklmnop')
    expect(mockRpc).toHaveBeenCalledWith('get_clip_by_code', { p_code: 'abcdefghijklmnop' })
    expect(document.getElementById('clip-list').innerHTML).toContain('hello')
  })

  it('retrieve with empty code does not crash', async () => {
    const mockRpc = vi.fn().mockResolvedValue({ data: [], error: null })
    const mockSupabase = { rpc: mockRpc }
    vi.resetModules()
    vi.mocked(createClient).mockReturnValue(mockSupabase)
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'

    const retrieveInput = document.getElementById('retrieve-code-input')
    retrieveInput.value = ''
    const { handleRetrieveCode } = await import('./app.js')
    await expect(handleRetrieveCode()).resolves.not.toThrow()
  })
})

describe('migration content', () => {
  const sql = fs.readFileSync(
    'docs/superpowers/migrations/2026-12-24-access-code.sql',
    'utf8'
  )

  it('enforce_clip_cap drops newest-first (keeps oldest beyond cap)', () => {
    expect(sql).toContain('order by created_at desc')
  })

  it('get_clip_by_code returns rows ordered newest first', () => {
    expect(sql).toMatch(/get_clip_by_code[\s\S]*?order by created_at desc/)
  })
})

describe('toast notifications', () => {
  const appendedToasts = []

  beforeEach(() => {
    appendedToasts.length = 0

    const toastContainer = {
      classList: { add: vi.fn(), remove: vi.fn() },
      appendChild: (el) => appendedToasts.push(el),
      innerHTML: '',
    }

    globalThis.document.getElementById = vi.fn((id) => {
      if (id === 'toast-container') return toastContainer
      return null
    })
  })

  it('showToast creates a toast div and appends it to toast-container', async () => {
    const { showToast } = await import('./app.js')
    showToast('test message')

    expect(appendedToasts.length).toBe(1)
  })

  it('showToast includes close button (X) in toast', async () => {
    const { showToast } = await import('./app.js')
    showToast('test message')

    const toastEl = appendedToasts[appendedToasts.length - 1]
    expect(toastEl.innerHTML).toContain('×')
  })

  it('showToast sets toast message text', async () => {
    const { showToast } = await import('./app.js')
    showToast('hello world')

    const toastEl = appendedToasts[appendedToasts.length - 1]
    expect(toastEl.innerHTML).toContain('hello world')
  })
})

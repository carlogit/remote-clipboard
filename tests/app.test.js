import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import { isValidCode } from './app.js'

vi.mock('@supabase/supabase-js')

import { createClient } from '@supabase/supabase-js'

// DOM mocks for Node test environment (no jsdom)
globalThis.document = {
  getElementById: vi.fn(() => null),
  querySelector: vi.fn(() => null),
  createElement: vi.fn(() => ({})),
  body: { innerHTML: '' }
}
Object.defineProperty(globalThis, 'navigator', {
  value: { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } },
  writable: true
})
globalThis.alert = vi.fn()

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

  it('inserts clip with current access code and enforces cap', async () => {
    const { saveClip } = await import('./app.js')
    const result = await saveClip('https://example.com')

    expect(mockFrom).toHaveBeenCalledWith('clips')
    expect(mockInsert).toHaveBeenCalledWith([
      { access_code: 'abcdefghijkl', content: 'https://example.com' },
    ])
    expect(mockRpc).toHaveBeenCalledWith('enforce_clip_cap', { p_code: 'abcdefghijkl' })
    expect(result.error).toBeNull()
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

  it('shows alert when loadClips fails instead of crashing', async () => {
    const alertSpy = vi.fn()
    globalThis.alert = alertSpy

    const { renderClips } = await import('./app.js')
    const fakeList = { innerHTML: '' }
    await renderClips(fakeList)

    expect(alertSpy).toHaveBeenCalledWith('rpc failed')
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
      clickHandler({ target: { closest: () => button } })

      expect(writeText).toHaveBeenCalledWith('hello world')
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

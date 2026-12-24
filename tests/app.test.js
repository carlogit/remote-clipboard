import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { isValidHandle } from './app.js'

vi.mock('@supabase/supabase-js')

import { createClient } from '@supabase/supabase-js'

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
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
  })

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })

  it('initializes createClient with env vars', async () => {
    await import('./supabase.js')

    expect(vi.mocked(createClient)).toHaveBeenCalledWith(
      'https://example.supabase.co',
      'test-anon-key'
    )
  })
})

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

describe('saveClip', () => {
  const mockInsert = vi.fn().mockResolvedValue({ data: [], error: null })
  const mockSelect = vi.fn().mockReturnValue({ eq: () => ({ order: () => ({ data: [], error: null }) }) })
  const mockDelete = vi.fn().mockResolvedValue({ error: null })
  const mockFrom = vi.fn().mockReturnValue({
    insert: mockInsert,
    select: mockSelect,
    delete: mockDelete
  })

  beforeEach(() => {
    vi.resetModules()
    vi.mocked(createClient).mockReset()
    mockInsert.mockClear()
    mockSelect.mockClear()
    mockDelete.mockClear()
    mockFrom.mockClear()
    vi.mocked(createClient).mockReturnValue({ from: mockFrom })

    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
    localStorage.clear()
    localStorage.setItem('clipboard_handle', 'alice')
  })

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })

  it('inserts clip with current handle', async () => {
    const { saveClip } = await import('./app.js')
    const result = await saveClip('https://example.com')

    expect(mockFrom).toHaveBeenCalledWith('clips')
    expect(mockInsert).toHaveBeenCalledWith([
      { user_handle: 'alice', content: 'https://example.com' }
    ])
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
})

describe('loadClips', () => {
  const mockOrder = vi.fn().mockReturnValue({ data: [], error: null })
  const mockEq = vi.fn().mockReturnValue({ order: mockOrder })
  const mockSelect = vi.fn().mockReturnValue({ eq: mockEq })
  const mockFrom = vi.fn().mockReturnValue({ select: mockSelect })

  beforeEach(() => {
    vi.resetModules()
    vi.mocked(createClient).mockReset()
    mockOrder.mockClear()
    mockEq.mockClear()
    mockSelect.mockClear()
    mockFrom.mockClear()
    vi.mocked(createClient).mockReturnValue({ from: mockFrom })

    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
    localStorage.clear()
    localStorage.setItem('clipboard_handle', 'alice')
  })

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })

  it('returns clips for current handle ordered newest first', async () => {
    const clips = [
      { id: 2, content: 'second', created_at: '2026-01-02' },
      { id: 1, content: 'first', created_at: '2026-01-01' }
    ]
    mockOrder.mockReturnValueOnce({ data: clips, error: null })

    const { loadClips } = await import('./app.js')
    const result = await loadClips()

    expect(mockFrom).toHaveBeenCalledWith('clips')
    expect(mockSelect).toHaveBeenCalledWith('id, content, created_at')
    expect(mockEq).toHaveBeenCalledWith('user_handle', 'alice')
    expect(mockOrder).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(result).toEqual(clips)
  })

  it('returns empty array when no clips exist', async () => {
    const { loadClips } = await import('./app.js')
    const result = await loadClips()

    expect(result).toEqual([])
  })

  it('returns empty array when no handle is set', async () => {
    localStorage.clear()
    const { loadClips } = await import('./app.js')
    const result = await loadClips()

    expect(result).toEqual([])
    expect(mockFrom).not.toHaveBeenCalled()
  })
})

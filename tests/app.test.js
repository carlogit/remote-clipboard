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

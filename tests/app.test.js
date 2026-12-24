import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { isValidHandle } from './app.js'

const mockCreateClient = vi.fn()

vi.mock('@supabase/supabase-js', () => ({
  createClient: mockCreateClient
}))

describe('project scaffold', () => {
  it('test runner is configured', () => {
    expect(true).toBe(true)
  })
})

describe('supabase client', () => {
  beforeEach(() => {
    vi.resetModules()
    mockCreateClient.mockClear()
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
  })

  afterEach(() => {
    delete process.env.VITE_SUPABASE_URL
    delete process.env.VITE_SUPABASE_ANON_KEY
  })

  it('initializes createClient with env vars', async () => {
    await import('./supabase.js')

    expect(mockCreateClient).toHaveBeenCalledWith(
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

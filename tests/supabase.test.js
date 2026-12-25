import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('@supabase/supabase-js')

import { createClient } from '@supabase/supabase-js'

describe('supabase client configuration', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    vi.resetModules()
    vi.mocked(createClient).mockReset()
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
    vi.restoreAllMocks()
  })

  it('exports supabase client when createClient succeeds', async () => {
    vi.mocked(createClient).mockReturnValue({ from: vi.fn(), rpc: vi.fn() })

    const mod = await import('./supabase.js')

    expect(mod.supabase).toBeDefined()
    expect(mod.supabaseError).toBeNull()
    expect(createClient).toHaveBeenCalled()
  })

  it('exports supabaseError when createClient throws invalid URL', async () => {
    vi.mocked(createClient).mockImplementation(() => {
      throw new Error('Invalid supabaseUrl: Must be a valid HTTP or HTTPS URL')
    })

    const mod = await import('./supabase.js')

    expect(mod.supabase).toBeNull()
    expect(mod.supabaseError).toContain('Invalid supabaseUrl')
  })

  it('exports supabaseError when createClient throws any error', async () => {
    vi.mocked(createClient).mockImplementation(() => {
      throw new Error('Some connection error')
    })

    const mod = await import('./supabase.js')

    expect(mod.supabase).toBeNull()
    expect(mod.supabaseError).toContain('Some connection error')
  })
})

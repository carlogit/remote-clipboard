import { createClient } from '@supabase/supabase-js'

// ┌─────────────────────────────────────────────────────────────┐
// │  REPLACE THESE WITH YOUR SUPABASE PROJECT URL AND ANON KEY  │
// │  Get them from: Supabase Dashboard → Settings → API         │
// └─────────────────────────────────────────────────────────────┘
const supabaseUrl = 'YOUR_SUPABASE_URL'
const supabaseAnonKey = 'YOUR_SUPABASE_ANON_KEY'

let supabaseClient = null
let supabaseInitError = null

try {
  supabaseClient = createClient(supabaseUrl, supabaseAnonKey)
} catch (err) {
  supabaseInitError = err.message || 'Invalid Supabase configuration'
}

export const supabase = supabaseClient
export const supabaseError = supabaseInitError

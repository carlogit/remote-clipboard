import { createClient } from '@supabase/supabase-js'

// ┌─────────────────────────────────────────────────────────────┐
// │  REPLACE THESE WITH YOUR SUPABASE PROJECT URL AND ANON KEY  │
// │  Get them from: Supabase Dashboard → Settings → API         │
// └─────────────────────────────────────────────────────────────┘
const supabaseUrl = 'YOUR_SUPABASE_URL'
const supabaseAnonKey = 'YOUR_SUPABASE_ANON_KEY'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

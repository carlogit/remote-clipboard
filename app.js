import { supabase } from './supabase.js'

export function isValidHandle(handle) {
  return typeof handle === 'string' && handle.trim().length > 0
}

const MAX_CLIPS = 50

export async function saveClip(content) {
  if (!content || content.trim().length === 0) {
    throw new Error('Clip content cannot be empty')
  }

  const handle = localStorage.getItem('clipboard_handle')
  if (!handle) {
    throw new Error('No handle set')
  }

  const { data, error } = await supabase.from('clips').insert([
    { user_handle: handle, content: content.trim() },
  ])

  if (error) throw error

  await enforceClipCap(handle)

  return { data, error }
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

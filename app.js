import { supabase } from './supabase.js'

export function isValidCode(code) {
  return typeof code === 'string' && code.trim().length >= 12
}

export function saveCode(code) {
  localStorage.setItem('clipboard_code', code.trim())
}

export function getCode() {
  return localStorage.getItem('clipboard_code')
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

export function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export function escapeHtmlAttr(text) {
  return text.replace(/"/g, '&quot;')
}

export async function renderClips(listElement = null) {
  const list = listElement ?? document.getElementById('clip-list')
  if (!list) return

  const clips = await loadClips()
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

export function setupCopyButtons(listElement = null) {
  const list = listElement ?? document.getElementById('clip-list')
  if (!list) return

  list.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-copy]')
    if (button) {
      navigator.clipboard.writeText(button.dataset.copy)
    }
  })
}

export function setupPasteForm(formElement = null) {
  const form = formElement ?? document.getElementById('paste-form')
  if (!form) return

  const input = form.querySelector('#clip-input')
  if (!input) return

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    try {
      await saveClip(input.value)
      input.value = ''
      await renderClips()
    } catch (err) {
      alert(err.message)
    }
  })
}

export function init() {
  const savedHandle = localStorage.getItem('clipboard_handle')
  const handleInput = document.getElementById('handle-input')
  if (savedHandle && handleInput) {
    handleInput.value = savedHandle
  }

  const saveHandleBtn = document.getElementById('save-handle')
  if (saveHandleBtn) {
    saveHandleBtn.addEventListener('click', () => {
      const input = document.getElementById('handle-input')
      if (isValidHandle(input.value)) {
        localStorage.setItem('clipboard_handle', input.value.trim())
        renderClips()
      } else {
        alert('Please enter a valid handle')
      }
    })
  }

  setupPasteForm()
  setupCopyButtons()
  renderClips()
}

if (typeof document !== 'undefined') {
  init()
}

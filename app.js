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

  const code = getCode()
  if (!code || !isValidCode(code)) {
    throw new Error('No valid code set')
  }

  const { data, error } = await supabase.from('clips').insert([
    { access_code: code, content: content.trim() },
  ])

  if (error) throw error

  await supabase.rpc('enforce_clip_cap', { p_code: code })

  return { data, error }
}

export async function loadClips() {
  const code = getCode()
  if (!code) return []

  const { data, error } = await supabase.rpc('get_clip_by_code', { p_code: code })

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

  let clips
  try {
    clips = await loadClips()
  } catch (err) {
    alert(err.message)
    return
  }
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
  const codeSection = document.getElementById('code-section')
  const mainSection = document.getElementById('main-section')

  if (!codeSection || !mainSection) return

  const savedCode = getCode()

  if (savedCode) {
    codeSection.style.display = 'none'
    mainSection.style.display = 'block'
    renderClips()
  } else {
    codeSection.style.display = 'block'
    mainSection.style.display = 'none'
  }

  const createCodeBtn = document.getElementById('create-code')
  if (createCodeBtn) {
    createCodeBtn.addEventListener('click', () => {
      const input = document.getElementById('code-input')
      if (isValidCode(input.value)) {
        saveCode(input.value)
        codeSection.style.display = 'none'
        mainSection.style.display = 'block'
        renderClips()
      } else {
        alert('Please enter an access code of at least 12 characters')
      }
    })
  }

  setupPasteForm()
  setupCopyButtons()
}

if (typeof document !== 'undefined') {
  init()
}

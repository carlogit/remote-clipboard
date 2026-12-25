import { supabase, supabaseError } from './supabase.js'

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
const MAX_CLIP_LENGTH = 200

export async function saveClip(content) {
  if (!content || content.trim().length === 0) {
    throw new Error('Clip content cannot be empty')
  }
  if (content.trim().length > MAX_CLIP_LENGTH) {
    throw new Error(`Clip content cannot exceed ${MAX_CLIP_LENGTH} characters`)
  }

  if (!supabase) {
    throw new Error(supabaseError || 'Supabase is not configured correctly')
  }

  const code = getCode()
  if (!code || !isValidCode(code)) {
    throw new Error('No valid code set')
  }

  const { data, error } = await supabase.from('clips').insert([
    { access_code: code, content: content.trim() },
  ])

  if (error) throw error

  return { data, error }
}

export async function loadClips() {
  if (!supabase) {
    throw new Error(supabaseError || 'Supabase is not configured correctly')
  }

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

export function showToast(message) {
  const container = document.getElementById('toast-container')
  if (!container || typeof container.appendChild !== 'function') return

  const toast = document.createElement('div')
  toast.className = 'toast'
  toast.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button class="close-btn" aria-label="Close">×</button>
  `

  const closeBtn = toast.querySelector('.close-btn')
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      toast.remove()
    })
  }

  container.appendChild(toast)

  setTimeout(() => {
    toast.remove()
  }, 5000)
}

export function getErrorMessage(err) {
  if (err && err.message && err.message.includes('Failed to fetch')) {
    return 'Unable to connect to the server. Please check your internet connection and try again.'
  }
  return err?.message || 'An unexpected error occurred'
}

export async function renderClips(listElement = null) {
  const list = listElement ?? document.getElementById('clip-list')
  if (!list) {
    showToast('Clip list not found')
    return
  }

  let clips
  try {
    clips = await loadClips()
  } catch (err) {
    showToast(getErrorMessage(err))
    return
  }
  list.innerHTML = clips
    .map(
      (c) => `
      <li>
        <span>${escapeHtml(c.content)}</span>
        <button data-copy="${escapeHtmlAttr(c.content)}" data-id="${c.id}">Copy</button>
      </li>
    `
    )
    .join('')
}

export function setupCopyButtons(listElement = null) {
  const list = listElement ?? document.getElementById('clip-list')
  if (!list) return

  list.addEventListener('click', async (e) => {
    const button = e.target.closest('button[data-copy]')
    if (!button) return

    try {
      await navigator.clipboard.writeText(button.dataset.copy)

      const clipId = button.dataset.id
      if (clipId) {
        await supabase.rpc('delete_clip_by_id', { p_id: clipId })
        showToast('Copied & deleted')
        await renderClips()
      }
    } catch (err) {
      showToast(getErrorMessage(err))
    }
  })
}

export function setupCopyAllButton(buttonElement = null) {
  const button = buttonElement ?? document.getElementById('copy-all-code')
  if (!button) return

  button.addEventListener('click', async (e) => {
    try {
      const clips = await loadClips()
      if (!clips || clips.length === 0) {
        showToast('No clips to copy')
        return
      }

      const allContent = clips.map((c) => c.content).join('\n')
      await navigator.clipboard.writeText(allContent)

      const code = getCode()
      if (code) {
        await supabase.rpc('delete_clips_by_code', { p_code: code })
      }
      showToast(`Copied ${clips.length} clip${clips.length !== 1 ? 's' : ''}`)
      await renderClips()
    } catch (err) {
      showToast(getErrorMessage(err))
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
      showToast(getErrorMessage(err))
    }
  })
}

export function switchTab(tabName, options = {}) {
  const createTab = document.getElementById('create-tab')
  const retrieveTab = document.getElementById('retrieve-tab')
  const tabCreateBtn = document.getElementById('tab-create')
  const tabRetrieveBtn = document.getElementById('tab-retrieve')
  if (!createTab || !retrieveTab || !tabCreateBtn || !tabRetrieveBtn) return
  if (!createTab.classList || !retrieveTab.classList || !tabCreateBtn.classList || !tabRetrieveBtn.classList) return

  if (tabName === 'create') {
    createTab.style.display = 'block'
    retrieveTab.style.display = 'none'
    tabCreateBtn.classList.add('tab-active')
    tabRetrieveBtn.classList.remove('tab-active')
    const codeInput = document.getElementById('code-input')
    if (codeInput) {
      codeInput.value = ''
    }
  } else {
    createTab.style.display = 'none'
    retrieveTab.style.display = 'block'
    tabCreateBtn.classList.remove('tab-active')
    tabRetrieveBtn.classList.add('tab-active')
    const retrieveInput = document.getElementById('retrieve-code-input')
    if (options.prefill) {
      const remembered = getCode()
      if (retrieveInput && remembered) {
        retrieveInput.value = remembered
      }
    } else {
      if (retrieveInput) {
        retrieveInput.value = ''
      }
      const clipList = document.getElementById('clip-list')
      if (clipList) {
        clipList.innerHTML = ''
      }
    }
  }

  updateRetrieveButtonState()
  updateCopyAllButtonState()
}

export function handleCreateCode() {
  const input = document.getElementById('code-input')
  if (!input || !isValidCode(input.value)) {
    showToast('Please enter an access code of at least 12 characters')
    return
  }
  saveCode(input.value)
  switchTab('retrieve', { prefill: true })
  renderClips()
}

export async function handleRetrieveCode() {
  try {
    const input = document.getElementById('retrieve-code-input')
    if (!input) {
      showToast('Access code input not found')
      return
    }
    if (isValidCode(input.value)) {
      saveCode(input.value)
    }
    await renderClips()
  } catch (err) {
    showToast(getErrorMessage(err))
  }
}

export function init() {
  try {
    if (supabaseError) {
      showToast(getErrorMessage(new Error(supabaseError)))
      return
    }

    const tabCreateBtn = document.getElementById('tab-create')
    const tabRetrieveBtn = document.getElementById('tab-retrieve')
    if (tabCreateBtn) {
      tabCreateBtn.addEventListener('click', () => switchTab('create'))
    }
    if (tabRetrieveBtn) {
      tabRetrieveBtn.addEventListener('click', () => switchTab('retrieve'))
    }

    const createBtn = document.getElementById('create-code')
    if (createBtn) {
      createBtn.addEventListener('click', handleCreateCode)
    }

    const retrieveBtn = document.getElementById('retrieve-code')
    if (retrieveBtn) {
      retrieveBtn.addEventListener('click', handleRetrieveCode)
    }

    const codeInput = document.getElementById('code-input')
    if (codeInput) {
      codeInput.addEventListener('input', updateCreateButtonState)
    }

    const retrieveInput = document.getElementById('retrieve-code-input')
    if (retrieveInput) {
      retrieveInput.addEventListener('input', updateRetrieveButtonState)
      retrieveInput.addEventListener('input', updateCopyAllButtonState)
    }

    setupPasteForm()
    setupCopyButtons()
    const copyAllBtn = document.getElementById('copy-all-code')
    if (copyAllBtn) {
      setupCopyAllButton(copyAllBtn)
    }
    switchTab('create')
    updateCreateButtonState()
    updateRetrieveButtonState()
    updateCopyAllButtonState()
  } catch (err) {
    showToast(getErrorMessage(err))
  }
}

export function updateCreateButtonState() {
  const codeInput = document.getElementById('code-input')
  const createBtn = document.getElementById('create-code')
  if (!codeInput || !createBtn) return

  if (isValidCode(codeInput.value)) {
    createBtn.classList.remove('disabled')
    createBtn.disabled = false
  } else {
    createBtn.classList.add('disabled')
    createBtn.disabled = true
  }
}

export function updateRetrieveButtonState() {
  const retrieveInput = document.getElementById('retrieve-code-input')
  const retrieveBtn = document.getElementById('retrieve-code')
  if (!retrieveInput || !retrieveBtn) return

  if (isValidCode(retrieveInput.value)) {
    retrieveBtn.classList.remove('disabled')
    retrieveBtn.disabled = false
  } else {
    retrieveBtn.classList.add('disabled')
    retrieveBtn.disabled = true
  }
}

export function updateCopyAllButtonState() {
  const retrieveInput = document.getElementById('retrieve-code-input')
  const copyAllBtn = document.getElementById('copy-all-code')
  if (!retrieveInput || !copyAllBtn) return

  if (isValidCode(retrieveInput.value)) {
    copyAllBtn.classList.remove('disabled')
    copyAllBtn.disabled = false
  } else {
    copyAllBtn.classList.add('disabled')
    copyAllBtn.disabled = true
  }
}

if (typeof document !== 'undefined') {
  init()
}

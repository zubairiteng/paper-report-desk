// Runs in the visible extension page. Only the dedicated inbox and its new
// Turnitin children are eligible. Never select a paper by position or date.
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const trusted = url => /^https:\/\/(?:[\w-]+\.)*turnitin\.com\//i.test(url || '')

function inbox(title) {
  if (location.origin !== 'https://www.turnitin.com' || location.pathname !== '/t_inbox.asp')
    return 'wrong'
  const links = [...document.querySelectorAll('.ibox_title a')]
    .filter(a => a.textContent.trim() === title)
  if (links.length > 1) return 'ambiguous'
  const row = links[0]?.closest('tr')
  if (!row) return 'waiting'
  const score = row.querySelector('.or_report_cell')
  if (!score || !(/\d+\s*%/.test(score.innerText) || score.querySelector('span.or_full_version')))
    return 'waiting'
  links[0].click()
  return 'opened'
}

// Injected in an isolated world. Only inspect controls outside the rendered
// paper. Keep the generated file in this frame until the controller reads it.
function viewer(title, action, kind) {
  if (location.protocol !== 'https:' || !/(^|\.)turnitin\.com$/i.test(location.hostname)) return
  const slot = '__paperDeskReport'
  const state = globalThis[slot]
  if (action === 'read') return state?.title === title && state.kind === kind ? state.data : null
  if (action === 'clear') {
    state?.stop()
    delete globalThis[slot]
    return
  }
  const roots = [document]
  for (const root of roots) {
    for (const node of root.querySelectorAll('*')) if (node.shadowRoot) roots.push(node.shadowRoot)
  }
  const exact = text => text?.trim() === title
  const matched = document.title.includes(title) || roots.some(root =>
    [...root.querySelectorAll('h1,h2,header, [title], [class*="title" i], [id*="title" i]')]
      .some(node => exact(node.title) || exact(node.textContent)))
  if (!matched) return 'unverified'
  const controls = roots.flatMap(root => [...root.querySelectorAll(
    'button,a,[role="button"],[role="menuitem"],[role="tab"],[title],[aria-label]'
  )]).filter(el => !el.closest('[role="document"],canvas,.page,.textLayer,[contenteditable="true"]') &&
    el.getClientRects().length && getComputedStyle(el).visibility === 'visible' &&
    !el.disabled && el.getAttribute('aria-disabled') !== 'true' && typeof el.click === 'function')
  const find = pattern => controls.find(el =>
    [el.ariaLabel, el.title, el.innerText].some(label => label && pattern.test(label.trim())))
  const ai = find(/^(?:open |view )?AI writing(?: detection)?(?: report)?(?:\s.*)?$|^AI\s*(\*|\d+)%?$/i)
  const inAI = !!(ai && (ai.ariaSelected === 'true' || ai.ariaPressed === 'true')) ||
    /ai writing report/i.test(document.title) ||
    roots.some(root => [...root.querySelectorAll('h1,h2')].some(h => /^AI writing report$/i.test(h.innerText.trim())))
  if (action === 'ai') {
    if (inAI) return 'active'
    if (!ai || /processing|unavailable|pending|ineligible/i.test([ai.title,ai.innerText,ai.ariaLabel].join(' '))) return 'waiting'
    ai.click()
    return 'opening'
  }
  if (kind === 'similarity' && inAI) return 'wrong'
  const report = kind === 'similarity'
    ? find(/^download similarity report(?: PDF| as PDF)?$|^current view$/i) ||
      (action === 'option' && find(/^similarity report$/i))
    : find(/^download AI writing report(?: PDF| as PDF)?$/i)
  const download = find(/^download(?: menu| PDF| report)?$|^share$/i)
  const target = report || (action === 'menu' && (kind === 'similarity' || inAI) && download)
  if (!target) return 'waiting'
  if (!state) {
    const task = globalThis[slot] = { title, kind }
    let busy = false
    async function capture(anchor) {
      if (!anchor || busy || task.data || !anchor.href) return
      const url = new URL(anchor.href, location.href)
      if (url.origin !== location.origin || !(url.protocol === 'blob:' ||
          (url.protocol === 'https:' && (anchor.hasAttribute('download') || /\.pdf$/i.test(url.pathname))))) return
      if (/original|receipt/i.test(anchor.download + ' ' + anchor.innerText)) return
      busy = true
      try {
        const response = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(45000)})
        if (!response.ok || +response.headers.get('Content-Length') > 32000000) return
        const file = await response.blob()
        if (file.size > 32000000 || await file.slice(0,5).text() !== '%PDF-') return
        const reader = new FileReader()
        reader.onload = () => { task.data = reader.result.split(',')[1] }
        reader.readAsDataURL(file)
      } catch { /* A browser-only download remains available for manual import. */ }
      finally { busy = false }
    }
    const listener = event => {
      if (!event.isTrusted) capture(event.composedPath().find(el => el.tagName === 'A'))
    }
    const observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.matches?.('a[download]')) capture(node)
      }
    })
    observer.observe(document, {childList:true,subtree:true})
    document.addEventListener('click', listener, true)
    task.stop = () => {
      observer.disconnect()
      document.removeEventListener('click', listener, true)
      clearTimeout(timer)
    }
    const timer = setTimeout(task.stop, 120000)
  } else if (state.title !== title || state.kind !== kind) return 'wrong'
  target.click()
  return report ? 'requested' : 'menu'
}

export async function collect(inboxTabId, title, progress, save, shouldStop = () => false) {
  if (!title?.trim()) throw Error('Missing paper title.')
  const end = Date.now() + 30 * 60000
  const run = async (tabId, func, ...args) => {
    if (!trusted((await chrome.tabs.get(tabId)).url)) return
    const [frame] = await chrome.scripting.executeScript({target:{tabId},func,args})
    return frame?.result
  }
  const wait = async ms => {
    const until = Math.min(end,Date.now()+ms)
    while (!shouldStop() && Date.now() < until) await pause(Math.min(1000,until-Date.now()))
  }
  const openChild = async (id, operation) => {
    const children = async () => (await chrome.tabs.query({})).filter(tab => tab.openerTabId === id)
    const before = new Set((await children()).map(tab => tab.id))
    const result = await operation()
    if (result === 'active') return id
    if (result === 'waiting') return null
    if (!['opening','opened'].includes(result)) throw Error('Check the Quick Submit inbox and paper title in Edge.')
    for (let i=0; i<15 && !shouldStop(); i++) {
      await wait(1000)
      const tabs = (await children()).filter(t => !before.has(t.id) && trusted(t.url))
      if (tabs.length === 1) return tabs[0].id
      if (tabs.length > 1) throw Error('Multiple report windows opened. Check the paper title manually.')
    }
    return id
  }
  const download = async (id, kind) => {
    await progress('Looking for the ' + kind + ' PDF in the Turnitin viewer…')
    let step = 'menu'
    try {
      for (let i=0; i<60 && !shouldStop() && Date.now()<end; i++) {
        await wait(1500)
        if (shouldStop()) return false
        if (step !== 'menu') {
          const data = await run(id,viewer,title,'read',kind)
          if (data) {
            const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0))
            await save(kind,new Blob([bytes],{type:'application/pdf'}))
            return true
          }
        }
        if (step === 'requested') continue
        const result = await run(id,viewer,title,step,kind)
        if (result === 'menu') step = 'option'
        if (result === 'requested') step = 'requested'
        if (result === 'wrong') break
      }
      return false
    } finally {
      await run(id,viewer,title,'clear',kind).catch(() => {})
    }
  }
  await progress('Waiting for Similarity in Quick Submit. Keep Edge open.')
  let id
  while (!shouldStop() && Date.now()<end && !id) {
    id = await openChild(inboxTabId,() => run(inboxTabId,inbox,title))
    if (!id) {
      await wait(30000)
      if (shouldStop()) return
      if (await run(inboxTabId,() => location.pathname === '/t_inbox.asp')) await chrome.tabs.reload(inboxTabId)
      await wait(5000)
    }
  }
  if (shouldStop()) return
  if (!id) throw Error('Open Quick Submit and download the available reports manually. Do not resubmit.')
  const similarity = await download(id,'similarity')
  if (shouldStop()) return
  await progress((similarity ? 'Similarity saved. ' : 'Import the Similarity PDF manually. ') +
    'Waiting for AI writing. Keep the viewer open.')
  let ai
  while (!shouldStop() && Date.now()<end && !ai) {
    ai = await openChild(id,async () => {
      const result = await run(id,viewer,title,'ai','ai')
      if (result === 'unverified') throw Error('Check the report title and import available PDFs manually.')
      return result
    })
    if (!ai) await wait(30000)
  }
  if (shouldStop()) return
  const savedAI = ai && await download(ai,'ai')
  if (!shouldStop() && (!similarity || !savedAI))
    throw Error('Import the remaining PDFs from Turnitin or Edge Downloads. AI writing may be unavailable. Do not resubmit.')
}

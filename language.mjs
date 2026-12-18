import { words } from './words.mjs'

// The page is written in Korean; words.mjs maps each Korean phrase to English, Japanese and Chinese.
// translate() rewrites text nodes and a few attributes in place and remembers the Korean source of
// each one, so switching back (or to a third language) always starts from the original phrase.
const LOCALES = ['ko', 'en', 'ja', 'zh-Hans']
const BADGES = ['KO', 'EN', 'JA', '中文']
const SAVED = 'wedding-language'
const ATTRIBUTES = ['aria-label', 'alt', 'title', 'placeholder']
const tidy = text => text.trim().replace(/\s+/g, ' ')
const table = new Map(words.map(([korean, ...others]) => [tidy(korean), others]))
const sources = new WeakMap() // node -> { [field]: { korean, shown } }

let current = 0
try { current = Math.max(0, LOCALES.indexOf(localStorage.getItem(SAVED))) } catch {}
let ready = false

export function tr(phrase, locale = current) {
  if (!locale || !phrase) return phrase
  const key = tidy(phrase)
  const row = table.get(key)
  if (row) return row[locale - 1]
  const suffix = ' 크게 보기' // photo buttons: "<caption> 크게 보기"
  if (key.endsWith(suffix)) return tr('사진 크게 보기', locale) + ' · ' + tr(key.slice(0, -suffix.length), locale)
  return phrase
}

function rewrite(node, field) {
  const value = field === 'text' ? node.nodeValue : node.getAttribute(field)
  if (!value) return
  let fields = sources.get(node)
  let entry = fields?.[field]
  // Unknown node, or the page changed this text since we last wrote it: take it as the new source.
  if (!entry || entry.shown !== value) {
    if (!/[가-힣]/.test(value)) return
    if (!fields) sources.set(node, fields = {})
    entry = fields[field] = { korean: value }
  }
  const next = tr(entry.korean)
  entry.shown = next
  if (next === value) return
  if (field === 'text') node.nodeValue = next
  else node.setAttribute(field, next)
}

export function translate(root) {
  if (!current && !ready) return // Korean page, nothing switched yet
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let node = walk.currentNode; node; node = walk.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) rewrite(node, 'text')
    else for (const field of ATTRIBUTES) if (node.hasAttribute(field)) rewrite(node, field)
  }
}

export function bindLanguage(onChange) {
  const picker = document.querySelector('.locale')
  const options = [...picker.querySelectorAll('[data-lang]')]
  const pageTitle = document.title
  function apply() {
    const code = LOCALES[current]
    document.documentElement.lang = code
    document.title = tr(pageTitle)
    picker.querySelector('b').textContent = BADGES[current]
    for (const option of options) option.setAttribute('aria-pressed', String(option.dataset.lang === code))
    translate(document.body)
    if (ready) onChange()
    ready = true
  }
  picker.addEventListener('click', e => {
    const choice = LOCALES.indexOf(e.target.closest('[data-lang]')?.dataset.lang)
    if (choice < 0 || choice === current) return
    current = choice
    try { localStorage.setItem(SAVED, LOCALES[current]) } catch {}
    apply()
  })
  apply()
}

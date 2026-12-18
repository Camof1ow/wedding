// Top bar: the language drop-down, and the bar's fade-in once the walk reaches "Save the Date".
// The same chapter buttons also make up the menu window (menuMarkup).

// Read the Korean labels now, before the language switcher rewrites the visible text.
const chapterButtons = [...document.querySelectorAll('.chapters > button')].map(b => b.outerHTML)
const MENU_PHOTOS = ['00', '17', '04', '05'] // one per chapter row, shown on hover

export function menuMarkup(arrow) {
  const rows = chapterButtons.map((html, i) =>
    '<div class="menu-row" data-row="' + i + '">' + html.replace('</button>', arrow + '</button>') + '</div>').join('')
  const photos = MENU_PHOTOS.map((n, i) => '<img alt="" class="' + (i ? '' : 'chosen') + '" src="art/wedding/' + n + '.jpg">').join('')
  return '<div class="menu">' +
    '<div class="menu-cover" aria-hidden="true">' + photos + '<img class="menu-mark" src="art/monogram.svg" alt=""></div>' +
    '<div class="menu-list">' + rows +
    '<div class="menu-foot"><button data-window="directions">오시는 길</button><span class="menu-date">2027.07.31</span></div>' +
    '</div></div>'
}

function languageMenu(bar) {
  const picker = bar.querySelector('.locale')
  const toggle = picker.querySelector('.locale-toggle'), list = picker.querySelector('.locale-list')
  const isOpen = () => !list.hidden
  function setOpen(open) {
    list.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
  }
  toggle.addEventListener('click', () => setOpen(!isOpen()))
  picker.addEventListener('keydown', e => {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End']
    if (!keys.includes(e.key)) return
    e.preventDefault()
    setOpen(true)
    const items = [...list.children], n = items.length, at = items.indexOf(e.target)
    const next = { Home: 0, End: n - 1, ArrowDown: (at + 1) % n, ArrowUp: at < 0 ? 0 : (at - 1 + n) % n }[e.key]
    items[next].focus()
  })
  picker.addEventListener('focusout', e => {
    if (e.relatedTarget && !picker.contains(e.relatedTarget)) setOpen(false)
  })
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !isOpen()) return
    e.preventDefault()
    const hadFocus = picker.contains(document.activeElement)
    setOpen(false)
    if (hadFocus) toggle.focus({ preventScroll: true })
  })
  document.addEventListener('pointerdown', e => { if (!picker.contains(e.target)) setOpen(false) })
  document.addEventListener('click', e => {
    if (e.target.closest('.locale-toggle')) return
    setOpen(false)
    if (e.target.closest('[data-lang]')) toggle.focus({ preventScroll: true })
  })
  addEventListener('scroll', () => setOpen(false), { passive: true })
  addEventListener('resize', () => setOpen(false))
  return () => setOpen(false)
}

// Hovering a row in the menu window swaps the photo on its cover.
function menuPreview() {
  const inside = document.querySelector('.sheet-content')
  const pick = e => {
    const row = e.target.closest('[data-row]')
    if (!row) return
    const shown = Number(row.dataset.row)
    inside.querySelectorAll('.menu-cover img:not(.menu-mark)').forEach((img, i) => img.classList.toggle('chosen', i === shown))
  }
  inside.addEventListener('pointerover', pick)
  inside.addEventListener('focusin', pick)
}

// Returns reveal(amount): 0 hides the bar, 1 shows it; below .75 it cannot be used yet.
export function setupHeader() {
  const bar = document.querySelector('.topbar')
  const closeLanguages = languageMenu(bar)
  menuPreview()
  let shown = -1
  return amount => {
    if (amount === shown) return
    shown = amount
    bar.inert = amount < 0.75
    bar.style.visibility = amount === 0 ? 'hidden' : 'visible'
    bar.style.setProperty('--arrival', amount)
    if (!amount) closeLanguages()
  }
}

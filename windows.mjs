import { menuMarkup } from './header.mjs'
import { tr, translate } from './language.mjs'

// One <dialog> shows every pop-up page: the menu, directions, our story, a photo, the guestbook.
// On wide screens it is a draggable window (close / minimise / zoom); under 680px a bottom sheet
// that closes when dragged down. Any button with data-window, data-jump, data-photo or
// data-copy anywhere on the page is handled here.
const TITLES = { menu: '전지만 · 안정우', story: '우리 이야기', directions: '오시는 길', guestbook: '방명록', gallery: '우리의 순간들' }
const ARROW = '<svg><use href="#arrow"/></svg>'
const PAGES = {
  menu: () => menuMarkup(ARROW),
  directions: () => '<article class="article"><h3>빌라드지디 논현</h3><p>서울 강남구 언주로126길 23 (논현동) · 1층 단독홀</p>' +
    '<p><b>지하철</b><br>7호선·수인분당선 강남구청역 2번 출구에서 20m 직진, 버스 정류장 옆 셔틀버스 이용<br>7호선 학동역 1번 출구에서 걸어서 약 10분</p>' +
    '<p><b>셔틀버스</b><br>강남구청역 2번 출구 앞, 예식 1시간 전부터 약 10분 간격</p>' +
    '<p><b>버스</b><br>간선 141 · 147 · 240 · 241A · 241B · 301 · 401 · 472 · 640<br>지선 2011 · 3219 · 3412 · 3414 · 3422 · 4412 · 6411<br>순환 41 · 마을 강남08 · 공항 6704</p>' +
    '<p><b>주차</b><br>건물 앞 발레파킹과 강남구청역 인근 SK허브블루 지하주차장 이용, 2시간 무료 (초과 시 10분당 1,000원)</p></article>',
  story: () => '<img src="art/wedding/07.jpg" alt="부케를 든 두 사람"><article class="article"><h3>전지만 · 안정우</h3>' +
    '<p>서로 다른 길을 걸어온 두 사람이 이제 같은 길을 함께 걷습니다.</p>' +
    '<p>2027년 7월 31일 토요일, 저희의 새 출발을 가까이에서 축복해 주세요.</p></article>',
  gallery: () => '',
  guestbook: () => '<div class="article guestbook-all"><ul class="notes"></ul><button class="link more" hidden>더 보기</button></div>',
}

export function setupWindows({ jump, pictures, scenes, getPhoto, onToggle, onRender }) {
  const sheet = document.getElementById('sheet')
  const content = sheet.querySelector('.sheet-content')
  const heading = document.getElementById('sheet-title')
  const handle = sheet.querySelector('.sheet-bar')
  const dock = document.getElementById('sheet-dock')
  const narrow = matchMedia('(max-width:680px)')
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const status = document.createElement('div')
  status.className = 'status'
  status.role = 'status'
  sheet.append(status)

  let page = '', trail = [], photoIndex = 0
  let offset = { x: 0, y: 0 }, grab = null, toastTimer = 0

  function say(message) {
    const box = sheet.open ? status : document.querySelector('.toast')
    clearTimeout(toastTimer)
    box.textContent = tr(message)
    box.classList.add('show')
    toastTimer = setTimeout(() => box.classList.remove('show'), 2400)
  }
  function moveTo(x, y) {
    offset = { x, y }
    sheet.style.translate = x + 'px ' + y + 'px'
  }
  function show() {
    dock.hidden = true
    sheet.showModal()
    onToggle(true)
  }
  function hide(minimise = false) {
    if (!sheet.open) return
    dock.hidden = !minimise
    if (minimise) {
      dock.querySelector('span').textContent = TITLES[page]
      translate(dock)
    } else trail = []
    sheet.close()
    onToggle(false)
  }
  function zoom() {
    if (narrow.matches) return
    moveTo(0, 0)
    sheet.classList.toggle('full')
  }
  function header() {
    heading.textContent = TITLES[page]
    translate(heading)
    sheet.dataset.view = page
    sheet.querySelector('.sheet-back').hidden = !trail.length
  }
  function showPhoto(i) {
    const n = pictures.length
    photoIndex = (i + n) % n
    const name = scenes[photoIndex]
    content.innerHTML = '<div class="photo"><img alt="' + name + '" src="art/' + pictures[photoIndex] + '.jpg"><div>' +
      '<button class="prev" data-photo="-1" aria-label="이전 사진">' + ARROW + '</button><span>' + name + '</span>' +
      '<button data-photo="1" aria-label="다음 사진">' + ARROW + '</button></div></div>'
    translate(content)
  }
  function openPage(name, photo) {
    if (!TITLES[name]) return
    if (sheet.open) trail.push({ page, nodes: [...content.childNodes], scroll: content.scrollTop, focus: document.activeElement })
    else {
      trail = []
      sheet.classList.remove('full')
      moveTo(0, 0)
    }
    page = name
    header()
    content.innerHTML = PAGES[name]()
    onRender?.(name, content)
    if (!sheet.open) show()
    if (name === 'gallery') showPhoto(photo ?? getPhoto())
    translate(sheet)
    content.scrollTop = 0
    if (!calm.matches) content.animate([{ opacity: 0.38, transform: 'translateY(9px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' })
  }
  function back() {
    const previous = trail.pop()
    if (!previous) return
    page = previous.page
    header()
    content.replaceChildren(...previous.nodes)
    translate(content)
    content.scrollTop = previous.scroll
    previous.focus?.focus?.({ preventScroll: true })
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      say('복사했습니다.')
    } catch {
      // Older browsers: select a temporary textarea and use the legacy copy command.
      const area = document.createElement('textarea')
      area.value = text
      ;(sheet.open ? content : document.body).append(area)
      area.select()
      const copied = document.execCommand('copy')
      if (copied) area.remove()
      say(copied ? '복사했습니다.' : '선택된 내용을 복사해 주세요.')
    }
  }

  sheet.addEventListener('cancel', e => { e.preventDefault(); hide() })
  sheet.addEventListener('click', e => {
    if (e.target !== sheet) return
    const r = sheet.getBoundingClientRect()
    const outside = e.clientX < r.x || e.clientX > r.right || e.clientY < r.y || e.clientY > r.bottom
    if (outside) hide()
  })
  sheet.querySelector('.close').onclick = () => hide()
  sheet.querySelector('.sheet-close').onclick = () => hide()
  sheet.querySelector('.minimize').onclick = () => hide(true)
  sheet.querySelector('.zoom').onclick = zoom
  sheet.querySelector('.sheet-back').onclick = back
  dock.onclick = show
  handle.ondblclick = e => { if (!e.target.closest('button')) zoom() }

  // Dragging the title bar: free on wide screens (kept on screen), downward only on the sheet.
  handle.addEventListener('pointerdown', e => {
    const pinned = sheet.classList.contains('full') && !narrow.matches
    if (e.target.closest('button') || e.button !== 0 || pinned) return
    grab = { x: e.clientX - offset.x, y: e.clientY - offset.y }
    handle.setPointerCapture(e.pointerId)
    sheet.classList.add('dragging')
  })
  handle.addEventListener('pointermove', e => {
    if (!grab) return
    const roomX = (innerWidth - sheet.offsetWidth) / 2, roomY = (innerHeight - sheet.offsetHeight) / 2
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y
    if (narrow.matches) moveTo(0, Math.max(0, dy))
    else moveTo(Math.max(-roomX, Math.min(roomX, dx)), Math.max(-roomY, Math.min(roomY, dy)))
  })
  handle.onpointerup = handle.onpointercancel = e => {
    if (!grab) return
    grab = null
    sheet.classList.remove('dragging')
    if (!narrow.matches) return
    if (offset.y > 85 && e.type !== 'pointercancel') hide()
    moveTo(0, 0)
  }
  addEventListener('resize', () => { if (!narrow.matches) moveTo(0, 0) })

  document.addEventListener('click', e => {
    const button = e.target.closest('button,[role=button]')
    if (!button) return
    const d = button.dataset
    if (d.jump) { hide(); jump(d.jump) }
    else if (d.window) openPage(d.window, d.page == null ? null : +d.page)
    else if ('photo' in d) showPhoto(photoIndex + Number(d.photo))
    else if ('copy' in d) copy(d.copy)
  })
  addEventListener('keydown', e => {
    if (!sheet.open || page !== 'gallery') return
    if (e.key === 'ArrowLeft') showPhoto(photoIndex - 1)
    if (e.key === 'ArrowRight') showPhoto(photoIndex + 1)
  })
  let touchX = 0
  content.addEventListener('touchstart', e => { touchX = e.touches[0].clientX }, { passive: true })
  content.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchX
    if (page === 'gallery' && Math.abs(dx) > 52) showPhoto(photoIndex - Math.sign(dx))
  }, { passive: true })
}

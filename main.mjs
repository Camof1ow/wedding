import { setupHeader } from './header.mjs'
import { createPrintFlight } from './prints.mjs'
import { bindLanguage, tr, translate } from './language.mjs'
import { monotoneCurve } from './curve.mjs'
import { setupWindows } from './windows.mjs'
import { music } from './music.mjs'
import { createVenueMap } from './venue-map.mjs'
import { setupGuestbook } from './guestbook.mjs'

// The page scroll is the only clock.
// 1. The film (.film) is a tall block with a pinned screen. Its scroll position is turned into
//    story time t (0 … 8.1): garden walk to the door → "Save the Date" photo corridor → rings → venue map.
// 2. After the film, each section (gallery, gifts, guestbook, closing) animates by where it sits on screen.
// With reduced motion the film is laid out as ordinary sections and only the essentials run.

const one = selector => document.querySelector(selector)
const every = selector => [...document.querySelectorAll(selector)]
const unit = x => Math.min(1, Math.max(0, x))
const rise = (x, a, b) => { const v = unit((x - a) / (b - a)); return v * v * (3 - 2 * v) } // smoothstep a→b
const transform = (el, value) => { el.style.transform = value }
const showIf = (el, on) => { el.style.visibility = on ? 'visible' : 'hidden'; el.inert = !on }
const calm = matchMedia('(prefers-reduced-motion: reduce)')

// Lengths in screen heights.
const WALK = 5.18 // garden walk, from the envelope to the photo behind the door
const CORRIDOR = 3.65 // extra length for flying through the photo corridor
const MAP_HOLD = 1.05 // extra length for the venue map
const STORY_END = 8.1
// Screens scrolled → story time, piecewise linear; past the last knot one screen is one unit.
const PACE = [[0, 0], [WALK, 2.48], [WALK + 0.24 + CORRIDOR, 2.72],
  [WALK - 2.48 + CORRIDOR + 4.85, 4.85], [WALK - 2.48 + CORRIDOR + MAP_HOLD + 5.85, 5.85]]
const tempo = monotoneCurve([[0, 0], [0.12, 0.12], [0.31, 0.31], [0.462, 0.47], [0.58, 0.569], [0.687, 0.69], [0.84, 0.849], [1, 1]])
const CHAPTER_TIME = { start: 0, story: 2.48, venue: 5.91 } // header jumps, in story time

function storyTime(screens) {
  for (let k = 1; k < PACE.length; k++) {
    const [u1, t1] = PACE[k]
    if (screens < u1) {
      const [u0, t0] = PACE[k - 1]
      return t0 + (screens - u0) * (t1 - t0) / (u1 - u0)
    }
  }
  const [u, t] = PACE[PACE.length - 1]
  return t + screens - u
}
function screensAt(time) {
  for (let k = 1; k < PACE.length; k++) {
    const [u1, t1] = PACE[k]
    if (time <= t1) {
      const [u0, t0] = PACE[k - 1]
      return u0 + (time - t0) * (u1 - u0) / (t1 - t0)
    }
  }
  const [u, t] = PACE[PACE.length - 1]
  return u + time - t
}

// Photos art/wedding/00 … 18; CAPTIONS[i] is the caption and alt text of photo i.
const PHOTOS = Array.from({ length: 19 }, (_, i) => 'wedding/' + String(i).padStart(2, '0'))
const CAPTIONS = ['꽃 장식 문 앞에 선 두 사람', '꽃 넝쿨 아래 선 두 사람', '창가 방에 선 신부', '계단 앞의 두 사람', '주황 벽 고양이 그림 아래 선 두 사람',
  '노을 진 옥상의 두 사람', '꽃잎이 흩날리는 바닥의 두 사람', '부케를 든 두 사람', '흰 장미 부케를 든 신부', '벽에 기대 선 신랑', '위에서 내려다본 두 사람',
  '창가에 앉은 신부', '나란히 기댄 두 사람', '주황 꽃다발을 든 두 사람', '창가에 나란히 앉은 두 사람', '하트 낙서 앞에서 장난치는 두 사람', '베일 아래서 웃는 신부',
  '분홍 꽃 사이의 신부', '주황 벽 앞에서 안은 두 사람']
const SLIDES = 7 // the gallery shows the first seven

// Elements.
const stage = one('.screen'), bar = one('.topbar')
const hero = one('.hero'), doorPhoto = one('.door-photo'), warmth = one('.glow'), names = every('h1 span')
const envelopeStill = one('.envelope-still'), dust = one('.motes'), cta = one('.hero-cta')
const intro = one('.save-date'), sleeve = one('.lockup')
const ringsPage = one('.rings-page'), paper = one('.page-paper'), plate = one('.ring-plate'), record = one('.ring-turn')
const reeds = every('.spray'), crests = one('.garland'), sheen = one('.sheen')
const sidePhotos = every('.side-photo'), photoPair = one('.side-photos'), ringsCopy = one('.rings-copy')
const atlas = one('.venue-page')
const room = one('#photos'), gallery = one('.gallery'), wall = one('.gallery-backdrop'), track = one('.track')
const galleryTitle = one('.gallery h2'), caption = one('.slide-caption'), prev = one('.prev'), next = one('.next')
const gifts = one('#gifts'), giftPhoto = one('.gifts-photo img'), vines = every('.gift-spray'), giftList = one('.accounts')
const guestbookSection = one('#guestbook'), guestbookCard = one('.guestbook-card'), stamp = one('.ring-badge img')
const closing = one('#closing'), closingPhoto = one('.closing-photo img'), farewell = one('.farewell')

let viewW = innerWidth, viewH = innerHeight, roomTop = 0, roomTravel = 0
let storyT = 0, lastProgress, corridor = 0, slide = 0, paused = false
let envelope = null, backdrop = null, backdropRequested = false, rings = null, ringsRequested = false

const venue = createVenueMap(atlas, calm)
const flight = createPrintFlight({ pictures: PHOTOS, scenes: CAPTIONS, reduce: calm, rise })
const revealBar = setupHeader()
if (!calm.matches) one('.film').style.height = ((9.1 + WALK - 2.48 + CORRIDOR + MAP_HOLD) * 100).toFixed(2) + 'svh'

// Floating motes over the hero; a fixed seed (Park–Miller generator) keeps the layout the same on every visit.
let seed = 99
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
for (let i = 0; i < 58; i++) {
  const size = random(), mote = document.createElement('i')
  mote.style.left = random() * 100 + '%'
  mote.style.width = 1 + size * 2.7 + 'px'
  mote.style.aspectRatio = '1'
  mote.style.setProperty('--duration', 6 + random() * 11 + 's')
  mote.style.setProperty('--delay', '-' + random() * 17 + 's')
  mote.style.setProperty('--intensity', 0.25 + size * 0.68)
  mote.style.setProperty('--offset', (random() - 0.5) * 34 + 'vw')
  mote.style.filter = 'blur(' + (size > 0.7 ? 1.6 : 0) + 'px)'
  dust.append(mote)
}

track.innerHTML = PHOTOS.slice(0, SLIDES).map((id, i) =>
  '<button aria-label="' + CAPTIONS[i] + ' 크게 보기" data-window="gallery" data-page="' + i + '" class="slide"><img loading="lazy" src="art/' + id + '.jpg" alt="' + CAPTIONS[i] + '"></button>').join('')
const slides = every('.slide')

function loadRings() {
  if (ringsRequested) return
  ringsRequested = true
  import('./rings.mjs').then(m => m.createRings(one('.ring-canvas'))).then(r => {
    rings = r
    r.pose(1, 0)
    frame(true)
  }).catch(e => console.warn('반지 정지 화면', e))
}

// ---- scrolling to places -------------------------------------------------------------------
const scrollToY = y => scrollTo({ top: y, behavior: calm.matches ? 'instant' : 'smooth' })
let glide = 0
const stopGlide = () => { cancelAnimationFrame(glide); glide = 0 }
for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'resize', 'pagehide']) addEventListener(type, stopGlide, { passive: true })

// "Open the invitation": a 5.15 s walk to the door photo, constant speed with eased ends.
function walkToDoor() {
  const from = scrollY, to = viewH * WALK, ramp = 0.12, duration = 5150
  let begin
  const step = now => {
    begin ??= now
    const x = unit((now - begin) / duration)
    const k = 2 * ramp * (1 - ramp)
    const d = x < ramp ? x * x / k : x > 1 - ramp ? 1 - (1 - x) * (1 - x) / k : (x - ramp / 2) / (1 - ramp)
    scrollTo({ top: from + (to - from) * d, behavior: 'instant' })
    glide = x < 1 ? requestAnimationFrame(step) : 0
  }
  glide = requestAnimationFrame(step)
}
function jump(target) {
  stopGlide()
  if (target === 'walk') {
    if (!calm.matches) return walkToDoor()
    target = 'story'
  }
  if (target in CHAPTER_TIME) {
    if (!calm.matches) return scrollToY(screensAt(CHAPTER_TIME[target]) * viewH)
    const el = { start: hero, story: intro, venue: atlas }[target]
    return scrollToY(el.getBoundingClientRect().top + scrollY)
  }
  const el = document.getElementById(target)
  if (el) scrollToY(el.getBoundingClientRect().top + scrollY)
}

// ---- windows, guestbook, closing, music --------------------------------------------------
const guestbook = setupGuestbook(guestbookSection)
const pageUrl = location.origin + location.pathname
one('.copy-link').dataset.copy = pageUrl
if (navigator.share) {
  const share = one('.share')
  share.hidden = false
  share.addEventListener('click', () => navigator.share({ title: '전지만 · 안정우 결혼합니다', url: pageUrl }).catch(() => {}))
}
setupWindows({
  jump, pictures: PHOTOS, scenes: CAPTIONS, getPhoto: () => slide,
  onToggle(open) {
    paused = open
    envelope?.pause(open)
    venue.pause(open)
    backdrop?.pause(open)
  },
  onRender(view, body) { if (view === 'guestbook') guestbook.fill(body) },
})
const sound = one('.bgm')
music(sound)
new MutationObserver(() => translate(sound)).observe(sound, { attributes: true, attributeFilter: ['aria-pressed'] })

// ---- gallery carousel ------------------------------------------------------------------------
function showSlide(position) {
  const at = Math.max(0, Math.min(SLIDES - 1, position))
  slide = Math.round(at)
  const text = tr(CAPTIONS[slide])
  if (caption.textContent !== text) caption.textContent = text
  caption.style.opacity = 1 - 0.78 * rise(Math.abs(at - slide), 0.13, 0.5)
  const portrait = viewW / viewH < 0.85
  slides.forEach((el, i) => {
    const d = i - at, far = Math.abs(d)
    const x = portrait ? d * 108 : Math.sign(d) * (Math.min(far, 1) * 103 + Math.max(0, far - 1) * 73)
    el.inert = far > 1.26
    el.tabIndex = i === slide ? 0 : -1
    el.style.visibility = far > 2.3 ? 'hidden' : 'visible'
    el.style.opacity = 1 - rise(far, 1.3, 2.25)
    el.style.filter = 'brightness(' + (1 - 0.48 * rise(far, 0.09, 1.15)) + ')'
    transform(el, calm.matches ? 'translateX(' + d * 110 + '%)'
      : 'translate3d(' + x + '%,' + d * d * 4 + '%,' + -far * (portrait ? 23 : 17) + 'vw) rotateY(' + -d * (portrait ? 20 : 34) + 'deg) rotateZ(' + d * 2.1 + 'deg)')
  })
  prev.disabled = at < 0.01
  next.disabled = at > SLIDES - 1.01
}
function stepSlide(direction) {
  const target = Math.max(0, Math.min(SLIDES - 1, slide + direction))
  if (calm.matches) showSlide(target)
  else scrollToY(roomTop + (target / (SLIDES - 1) * 0.88 + 0.06) * roomTravel)
}
prev.onclick = () => stepSlide(-1)
next.onclick = () => stepSlide(1)
let touchStart = null
gallery.addEventListener('touchstart', e => { touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY } }, { passive: true })
gallery.addEventListener('touchend', e => {
  const p = e.changedTouches[0], dx = touchStart.x - p.clientX, dy = touchStart.y - p.clientY
  if (Math.abs(dx) > Math.max(Math.abs(dy) * 1.2, 45)) stepSlide(Math.sign(dx))
}, { passive: true })

// ---- mouse parallax ---------------------------------------------------------------------------
// Scroll owns `transform`; the pointer only nudges the separate `translate` property.
function parallax(section, layers) {
  const nodes = layers.map(([selector, reach]) => [section.querySelector(selector), reach])
  let aim = [0, 0], queued = 0
  const apply = () => {
    queued = 0
    const [x, y] = aim
    for (const [node, reach] of nodes) node.style.translate = x === 0 && y === 0 ? '' : (reach * x).toFixed(2) + 'px ' + (reach * y * 0.72).toFixed(2) + 'px'
  }
  const point = (x, y) => { aim = [x, y]; queued ||= requestAnimationFrame(apply) }
  section.addEventListener('pointermove', e => {
    if (!paused && e.pointerType === 'mouse') point(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1)
  }, { passive: true })
  section.addEventListener('pointerleave', () => point(0, 0))
}
if (!calm.matches && matchMedia('(any-hover: hover) and (any-pointer: fine)').matches) {
  parallax(ringsPage, [['.side-photos', -7], ['.ring-turn', -15], ['.sheen', 14]])
  parallax(gallery, [['.gallery-backdrop', 13]])
  parallax(gifts, [['.gift-spray', -13], ['.gift-spray.far', -8], ['.gifts-photo img', 5]])
  parallax(guestbookSection, [['.ring-badge img', -4]])
}

// ---- the film ---------------------------------------------------------------------------------
// Hero: the envelope and names move aside, the garden walk plays, then "Save the Date" arrives.
function heroScene(t, walk, narrow) {
  const aside = rise(t, 0.015, 0.275)
  const sharp = rise(walk, 0.3, 1.62)
  doorPhoto.style.filter = sharp === 1 ? 'none' : 'blur(' + (1 - sharp) * 6.6 + 'px) brightness(' + (0.63 + 0.37 * sharp) + ')'
  transform(doorPhoto, 'translateX(' + -corridor * 2.4 + '%) scale(' + (1.16 + 0.22 * corridor + 0.017 * rise(walk, 5.08, 6.37)) + ')')
  warmth.style.opacity = 1 - aside
  dust.style.opacity = 1 - rise(t, 0.13, 0.39) + 0.77 * rise(walk, 4.55, 5.18) * (1 - rise(t, 2.72, 3.21))
  names.forEach((name, i) => {
    const s = i ? 1 : -1 // the groom's name leaves left, the bride's right
    name.style.opacity = 1 - rise(t, 0.185, 0.275)
    transform(name, 'perspective(900px) translateX(' + s * aside * 127 + '%) translateY(' + s * aside * 50 + '%) rotateY(' +
      -s * aside * 78 + 'deg) rotateZ(' + s * aside * 19 + 'deg) scale(' + (1 + aside * 0.46) + ')')
  })
  const ctaGone = rise(t, 0.01, 0.18)
  cta.style.opacity = 1 - ctaGone
  cta.inert = ctaGone > 0.8
  transform(cta, 'translateY(' + ctaGone * 92 + 'px)')
  envelopeStill.style.opacity = 1 - rise(t, 0.11, 0.36)
  transform(envelopeStill, 'translateX(' + aside * 116 + 'vw) scale(' + (1 + aside * 0.8) + ') rotate(' + aside * 14 + 'deg)')

  const arrived = rise(walk, 4.4, 5.13), leaving = rise(t, 2.73, 3.21)
  flight({ walk, leave: leaving, travel: corridor, width: viewW, height: viewH })
  intro.style.opacity = rise(walk, 4.07, 4.99) * (1 - leaving)
  intro.style.pointerEvents = arrived > 0.7 && leaving < 0.3 ? 'auto' : 'none'
  intro.inert = arrived < 0.65 || leaving > 0.25
  intro.style.setProperty('--brush', rise(walk, 4.52, 5.1))
  intro.style.setProperty('--letter', rise(walk, 4.46, 4.99))
  intro.style.setProperty('--copy', rise(walk, 4.71, 5.16))
  transform(sleeve, 'translateY(' + (8 * (1 - arrived) - 15 * leaving) + 'svh)')
}

// Rings: the paper page wipes open, the rings turn and grow, two photos slide in beside them.
function ringsScene(t, narrow) {
  const turn = rise(t, 2.7, 3.68), open = rise(t, 3.2, 3.86), zoom = rise(t, 4.2, 4.91)
  const lift = rise(t, 2.72, 3.38)
  paper.style.clipPath = t >= 3.6 ? 'none' : 'circle(' + Math.hypot(viewW, viewH) * 0.93 * rise(t, 2.94, 3.59) + 'px at 50% 83%)'
  const drift = turn - 0.82 + zoom * 1.2
  transform(sheen, 'translate3d(' + drift * 9 + '%,0,0)')
  transform(crests, 'translateY(' + ((1 - open) * 62 + zoom * 100) + '%)')
  reeds.forEach((reed, i) => transform(reed, 'translateY(' + drift * (i ? 11 : -7) + '%) rotate(' + drift * (i ? 13 : 8) + 'deg)'))
  transform(plate, 'translate3d(0,' + ((1 - lift) * 127 + zoom * 13) + 'svh,0)')
  transform(record, 'scale(' + (1 + (1 - open) * 0.55 + zoom * (narrow ? 3.5 : 5)) + ')')
  rings?.pose(turn, zoom)
  const stay = 1 - rise(t, 4.19, 4.48)
  sidePhotos.forEach((photo, i) => {
    const side = i ? 1 : -1
    const s = rise(t, 3.13 + i * 0.12, 3.81 + i * 0.11) * stay
    transform(photo, 'translate3d(' + side * s * (narrow ? 39 : 28) + 'vw,' + (side * (narrow ? 4 : 3) * s + 18 * (1 - s)) + 'svh,' + (s - 1) * 125 + 'px) rotateY(' +
      -side * (31 - 27 * s) + 'deg) rotateX(' + (1 - s) * 20 + 'deg) rotateZ(' + side * (4 + s * 6) + 'deg) scale(' + (0.57 + s * 0.43) + ')')
    photo.style.opacity = rise(s, 0.02, 0.35)
  })
  photoPair.inert = open * stay < 0.81
  ringsCopy.style.opacity = open * stay
  transform(ringsCopy, 'translateY(' + (1 - open * stay) * 50 + '%)')
  plate.style.opacity = 1 - rise(t, 4.63, 4.94)
}

function playStory(t) {
  storyT = t
  envelope?.seek(t)
  const walk = t * WALK / 2.48, narrow = viewW / viewH < 0.85
  showIf(hero, t < 3.86)
  if (t <= 3.86) heroScene(t, walk, narrow)
  if (t > 2.3) loadRings()
  const ringsOn = t >= 2.68 && t < 5.01
  rings?.show(ringsOn, true)
  showIf(ringsPage, ringsOn)
  if (ringsOn) ringsScene(t, narrow)
  showIf(atlas, t >= 4.48)
  venue.seek(t, viewW, viewH)
}

// ---- after the film ----------------------------------------------------------------------------
function galleryScene(p) {
  const enter = rise(p, -0.31, 0), leave = rise(p, 1, 1.34), along = unit(p)
  transform(wall, 'translate3d(' + (3 - 6 * along) + '%,' + ((1 - enter) * 5 - leave * 3) + '%,0) scale(' + (1.02 + 0.12 * along) + ')')
  transform(track, 'scale(' + (0.67 + 0.33 * enter + 0.41 * leave) + ') rotateZ(' + ((1 - enter) * -19 + leave * 14) + 'deg)')
  transform(galleryTitle, 'translateY(' + ((1 - enter) * 125 - leave * 145) + '%)')
  showSlide(unit((p - 0.06) / 0.88) * (SLIDES - 1))
}
function giftScene(top) {
  const near = rise(1 - top, 0, 0.96)
  transform(giftPhoto, 'scale(' + (1.27 - 0.23 * near + 0.13 * rise(-top, 0, 0.88)) + ')')
  vines.forEach((vine, i) => transform(vine, 'translateY(' + top * (i ? 28 : 45) + '%) rotate(' + top * (i ? -13 : 8) + 'deg)'))
  const up = rise(1 - top, 0.12, 0.62)
  giftList.style.opacity = up
  transform(giftList, 'translateY(' + (1 - up) * 6 + 'svh)')
}
function guestbookScene(top) {
  const tilt = unit((1 - top) / 2) * 2 - 1, landed = rise(1 - top, 0.06, 0.93)
  transform(guestbookCard, 'translate3d(0,' + (1 - landed) * 30 + '%,0) rotateX(' + (1 - landed) * 23 + 'deg)')
  transform(stamp, 'translateY(' + (1 - landed) * -88 + '%) rotate(' + ((1 - landed) * -38 + tilt * 13) + 'deg)')
}
function closingScene(top) {
  const below = unit(top / viewH)
  transform(closingPhoto, 'scale(' + (1 + 0.53 * below) + ')')
  // Hold the farewell card in the middle of the screen while the closing photo scrolls past.
  const hold = Math.max(0, Math.min(-top * 0.62, (viewH - farewell.offsetHeight) * 0.5 - 26))
  transform(farewell, 'translateY(calc(' + -below * 110 + '% + ' + hold + 'px))')
}

function requestBackdrop() {
  if (backdropRequested) return
  backdropRequested = true
  import('./backdrop.mjs').then(m => m.createBackdrop()).then(scene => {
    backdrop = scene
    scene.pause(paused)
    frame(true)
  }).catch(e => {
    document.body.classList.remove('garden-loading')
    console.warn('정원 정지 배경 사용', e)
  })
}

let queued = 0
function frame(refresh = false) {
  queued = 0
  if (calm.matches) {
    revealBar(1 - rise(intro.getBoundingClientRect().top / innerHeight, 0.06, 0.48))
    bar.classList.toggle('on-paper', ringsPage.getBoundingClientRect().top < 60 && atlas.getBoundingClientRect().top > 60)
    return
  }
  const screens = scrollY / viewH
  revealBar(rise(screens, 4.09, 4.69))
  corridor = unit((screens - WALK) / (CORRIDOR + 0.24))
  const progress = unit(storyTime(screens) / STORY_END)
  if (refresh || progress !== lastProgress) {
    lastProgress = progress
    playStory(STORY_END * tempo(progress))
  }
  bar.classList.toggle('on-paper', storyT > 3.365 && storyT < 4.48)

  const p = (scrollY - roomTop) / roomTravel
  if (refresh || (p > -0.5 && p < 1.5)) galleryScene(p)
  const giftTop = gifts.getBoundingClientRect().top / viewH
  if (refresh || Math.abs(giftTop) < 1.24) giftScene(giftTop)
  const guestTop = guestbookSection.getBoundingClientRect().top / viewH
  if (refresh || Math.abs(guestTop) < 1.2) guestbookScene(guestTop)
  const closingTop = closing.getBoundingClientRect().top
  requestBackdrop()
  backdrop?.update({ t: storyT, room: p, open: giftTop, where: guestTop, last: closingTop / viewH })
  if (refresh || closingTop < viewH) closingScene(closingTop)
}
function layout() {
  viewH = stage.clientHeight
  viewW = stage.clientWidth
  roomTop = room.offsetTop
  roomTravel = room.offsetHeight - gallery.offsetHeight
  if (calm.matches) {
    document.body.classList.remove('garden-loading')
    loadRings()
    flight({ walk: WALK, leave: 0, travel: 0, width: innerWidth, height: innerHeight })
    venue.seek(5.9, innerWidth, innerHeight)
    showSlide(slide)
  }
  frame(true)
}
const schedule = () => { queued ||= requestAnimationFrame(() => frame()) }
addEventListener('scroll', schedule, { passive: true })
addEventListener('resize', layout)
addEventListener('pageshow', layout)
calm.addEventListener('change', () => location.reload())
bindLanguage(() => { venue.relabel(); layout() })
layout()
if (!calm.matches) import('./envelope.mjs').then(m => m.install(stage, calm)).then(instance => {
  envelope = instance
  envelope.pause(paused)
  envelope.seek(storyT)
  schedule()
}).catch(e => console.warn('봉투 정지 화면', e.message))

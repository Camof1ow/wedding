// "Save the Date": after the door, the camera flies forward through a corridor of hanging
// photographs. Each print has a fixed spot in that corridor; depth is in focal lengths, x/y/w/h
// in viewport fractions, angles in degrees. Going back up the page shows the same side again.
const corridor = [
  { photo: 1, depth: 0.67, x: -0.325, y: 0.044, w: 0.235, h: 0.253, yaw: 31, roll: -6, pitch: 7 },
  { photo: 17, depth: 0.83, x: 0.33, y: -0.041, w: 0.212, h: 0.348, yaw: -34, roll: 7, pitch: -5 },
  { photo: 7, depth: 1.08, x: -0.229, y: -0.181, w: 0.234, h: 0.208, yaw: 14, roll: -5, pitch: -8 },
  { photo: 11, depth: 1.36, x: 0.223, y: 0.215, w: 0.248, h: 0.211, yaw: -20, roll: 4, pitch: 9 },
  { photo: 18, depth: 1.62, x: 0.212, y: -0.192, w: 0.336, h: 0.336, yaw: -14, roll: 5, pitch: -5 },
  { photo: 3, depth: 1.89, x: -0.285, y: 0.147, w: 0.339, h: 0.31, yaw: 22, roll: 5, pitch: 8 },
  { photo: 4, depth: 2.27, x: -0.161, y: -0.226, w: 0.181, h: 0.326, yaw: 14, roll: -4, pitch: -11 },
  { photo: 10, depth: 2.61, x: 0.334, y: 0.061, w: 0.24, h: 0.353, yaw: -29, roll: 6, pitch: 4 },
  { photo: 9, depth: 2.92, x: -0.372, y: -0.087, w: 0.309, h: 0.259, yaw: 18, roll: -6, pitch: -7 },
  { photo: 6, depth: 3.33, x: 0.193, y: -0.183, w: 0.305, h: 0.247, yaw: -15, roll: -4, pitch: -9 },
  { photo: 14, depth: 3.68, x: -0.203, y: 0.218, w: 0.226, h: 0.3, yaw: 26, roll: 5, pitch: 8 },
  { photo: 2, depth: 4.05, x: 0.314, y: 0.062, w: 0.287, h: 0.278, yaw: -24, roll: 5, pitch: 6 },
  { photo: 15, depth: 4.42, x: -0.279, y: -0.187, w: 0.287, h: 0.276, yaw: 22, roll: -4, pitch: -9 },
  { photo: 8, depth: 4.75, x: 0.23, y: -0.19, w: 0.211, h: 0.314, yaw: -14, roll: -5, pitch: -8 },
  { photo: 12, depth: 5.05, x: -0.354, y: 0.086, w: 0.274, h: 0.353, yaw: 30, roll: 7, pitch: 5 },
  { photo: 5, depth: 5.39, x: 0.274, y: 0.173, w: 0.317, h: 0.281, yaw: -23, roll: 6, pitch: 6 },
  { photo: 13, depth: 5.73, x: -0.189, y: -0.151, w: 0.238, h: 0.235, yaw: 16, roll: -7, pitch: -8 },
  { photo: 16, depth: 6.19, x: 0.307, y: -0.055, w: 0.317, h: 0.331, yaw: -21, roll: 5, pitch: 4 },
  { photo: 0, depth: 6.65, x: -0.351, y: 0.141, w: 0.351, h: 0.295, yaw: 16, roll: -3, pitch: 8 },
]
const EAGER = 7 // the first prints load with the page; the rest as they come into view

export function createPrintFlight({ pictures, scenes, reduce, rise }) {
  const intro = document.querySelector('.save-date')
  const holder = intro.querySelector('.corridor')
  const backdrop = document.querySelector('.door-view')
  const finePointer = matchMedia('(any-hover: hover) and (any-pointer: fine)')

  const prints = corridor.map((spot, i) => {
    const button = document.createElement('button')
    button.className = 'hanging'
    button.dataset.window = 'gallery'
    button.dataset.page = spot.photo
    button.setAttribute('aria-label', scenes[spot.photo] + ' 크게 보기')
    // Nearer prints stack above farther ones; each sways on its own clock.
    button.style.zIndex = corridor.length - i
    button.style.setProperty('--phase', -i * 1.746 + 's')
    button.style.setProperty('--period', 7.1 + 1.27 * (i % 4) + 's')
    button.style.setProperty('--sensitivity', (0.7 / spot.depth + 0.5).toFixed(2))
    const frame = document.createElement('span'), img = document.createElement('img')
    img.decoding = 'async'
    img.setAttribute('fetchpriority', 'low')
    img.alt = ''
    img.style.objectPosition = '50% 30%' // portrait photos in near-square frames: keep faces in the crop
    frame.append(img)
    button.append(frame)
    holder.append(button)
    const print = { ...spot, button, load() { if (!img.hasAttribute('src')) img.src = 'art/' + pictures[spot.photo] + '.jpg' } }
    if (i < EAGER) print.load()
    return print
  })

  let flying = false, viewW = 0, viewH = 0, tall = false, lens = 0
  function measure(width, height) {
    viewW = width; viewH = height
    tall = width / height < 0.84
    lens = Math.max(width * 0.74, height * 0.64)
    holder.style.perspective = lens + 'px'
    for (const p of prints) {
      p.button.style.width = width * p.w * (tall ? 1.43 : 1) + 'px'
      p.button.style.height = height * p.h * (tall ? 0.71 : 1) + 'px'
    }
  }
  function look(x, y) {
    for (const el of [holder, backdrop]) {
      el.style.setProperty('--look-x', x.toFixed(3))
      el.style.setProperty('--look-y', y.toFixed(3))
    }
  }
  intro.addEventListener('pointermove', e => {
    if (flying && finePointer.matches && !reduce.matches) look(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5)
  }, { passive: true })
  intro.addEventListener('pointerleave', () => look(0, 0))

  function place(p, eye, cam, presence, width, height) {
    const ahead = p.depth - eye
    const hide = () => { p.button.hidden = true }
    if (ahead < 0.16 || ahead > 4.6) return hide()
    // Planes stay off the line of travel so the lettering in the middle stays clear.
    const sx = (p.x - cam.x) * (tall ? 1.1 : 1)
    const sy = (p.y - cam.y) * (tall ? 0.86 : 1)
    const overhang = Math.max(0, Math.abs(sx) - p.w * (tall ? 0.77 : 0.53))
    const fadeIn = rise(ahead, 0.16, 0.46) * rise(ahead, overhang * 1.66, overhang * 2.18 + 0.12)
    const opacity = fadeIn * (1 - rise(ahead, 2.18, 4.6)) * presence
    if (opacity < 0.02) return hide()
    const b = p.button
    b.hidden = false
    p.load()
    b.inert = opacity < 0.52 || ahead > 2.86
    b.style.opacity = opacity.toFixed(3)
    b.style.setProperty('--light', (1 - 0.69 * rise(ahead, 1.02, 3.7)).toFixed(3))
    // Soft only while crossing the lens or deep in the distance; sharp where people hover and tap.
    const blur = 1.38 * (1 - rise(ahead, 0.25, 0.59)) + 2.8 * rise(ahead, 2.04, 3.85)
    b.style.filter = blur > 0.1 ? 'blur(' + blur.toFixed(2) + 'px)' : 'none'
    b.style.transform = 'translate(-50%,-50%) rotateZ(' + cam.bank + 'deg) translate3d(' +
      (sx * width).toFixed(2) + 'px,' + (sy * height).toFixed(2) + 'px,' + (lens * (1 - ahead)).toFixed(2) + 'px) rotateY(' +
      p.yaw * (tall ? 1.16 : 1.48) + 'deg) rotateX(' + p.pitch + 'deg) rotateZ(' + p.roll + 'deg)'
  }

  // walk: hero walk units; leave: 0→1 as the chapter scrolls away; travel: 0→1 along the corridor.
  return function update({ walk, leave, travel, width, height }) {
    const arrival = reduce.matches ? 1 : rise(walk, 4.55, 5.18)
    if (!arrival || leave === 1) {
      if (flying) {
        flying = false
        holder.hidden = true
        backdrop.classList.remove('drifting')
        look(0, 0)
      }
      return
    }
    if (width !== viewW || height !== viewH) measure(width, height)
    holder.hidden = false
    flying = true
    backdrop.style.setProperty('--room-presence', arrival)
    backdrop.classList.add('drifting')
    intro.style.setProperty('--depth-shade', arrival * (1 - leave))
    const s = reduce.matches ? 0 : travel
    // A slightly wandering, banking camera, so the corridor feels hand-held.
    const cam = {
      x: 0.052 * Math.sin(s * 7.65) - 0.013 * Math.sin(s * 14.3),
      y: 0.035 * Math.sin(s * 10.8),
      bank: -3.25 * Math.sin(s * 7.7),
    }
    const eye = s * 5.04 + 0.78 * leave - 0.53 * (1 - arrival)
    const presence = arrival * (1 - leave)
    for (const p of prints) place(p, eye, cam, presence, width, height)
  }
}

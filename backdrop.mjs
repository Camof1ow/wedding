import * as THREE from 'three'
import { createGarden } from './garden.mjs'

// One WebGL canvas with three homes:
//   hero   – behind the envelope (.garden-view): the walk from the garden door to the portrait
//   paper  – the rings page (.page-paper): petals falling behind the photographs
//   street – the fixed backdrop (#garden) behind gallery, gifts, guestbook and closing
// main.mjs reports story time and section positions through update(); drawing runs only while a home is active.
const WALK_PER_STORY = 5.18 / 2.48
const unit = x => Math.min(1, Math.max(0, x))
const ease = x => { x = unit(x); return x * x * (3 - 2 * x) }
// Shaded pixels per frame we accept in each home (drives the pixel ratio).
const PIXEL_BUDGET = { hero: 1.86e6, paper: 0.87e6, street: 1.9e6 }
const PALETTE = [0xf2c4c0, 0xd98b8f, 0xfbf1e3, 0xe8cfa0]

function homeFor({ t, room, last }) {
  if (t < 2.46) return 'hero'
  if (t > 2.68 && t < 5.01) return 'paper'
  if (room > -0.4 && last > -0.09) return 'street'
  return ''
}

// A cupped petal about 1.6 units tall: two arcs meeting at a point, bent along both axes.
function petalShape() {
  const outline = new THREE.Shape()
  outline.moveTo(0, -0.8)
  outline.quadraticCurveTo(0.78, -0.15, 0.32, 0.62)
  outline.quadraticCurveTo(0, 0.86, -0.32, 0.62)
  outline.quadraticCurveTo(-0.78, -0.15, 0, -0.8)
  const geometry = new THREE.ShapeGeometry(outline, 12)
  const pos = geometry.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i)
    pos.setZ(i, 0.38 * x * x - 0.06 * y * y)
  }
  geometry.computeVertexNormals()
  return geometry
}

function petalRain() {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 28)
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.3)
  sun.position.set(-3, 5, 4)
  scene.add(sun, new THREE.HemisphereLight(0xfff2d6, 0xf7c9a4, 1.6))
  const count = 18
  const petals = new THREE.InstancedMesh(petalShape(), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), count)
  petals.frustumCulled = false
  scene.add(petals)
  // Fixed per-petal traits: lane across the page, distance, fall speed, tumble phase.
  const traits = Array.from({ length: count }, (_, i) => {
    petals.setColorAt(i, new THREE.Color(PALETTE[i % PALETTE.length]))
    const golden = (i * 0.618034) % 1
    return {
      lane: Math.sin(i * 2.39996) * 0.95,
      depth: 4.1 + 2.6 * golden,
      speed: 0.042 + 0.014 * ((i * 0.377) % 1),
      phase: i * 1.7,
      start: i / count,
      size: 0.06 + 0.035 * ((i * 0.733) % 1),
    }
  })
  const dummy = new THREE.Object3D()
  return (renderer, aspect, time, scroll) => {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    traits.forEach((p, i) => {
      const fall = (p.start + time * p.speed + scroll * 0.08) % 1
      const sway = 0.15 * Math.sin(time * 0.85 + p.phase) + 0.06 * Math.sin(time * 0.37 + p.phase * 2)
      const x = p.lane + sway + scroll * 0.06 * Math.cos(p.phase)
      const y = 1.22 - 2.44 * fall
      const view = 0.424 * p.depth
      dummy.position.set(x * view * aspect, y * view, -p.depth)
      const spin = time * (0.7 + 0.3 * Math.cos(i)) + p.phase
      dummy.rotation.set(1.2 + 0.6 * Math.sin(spin), 0.8 * Math.cos(spin * 0.9), spin * 0.5)
      dummy.scale.setScalar(p.size * Math.min(1, aspect + 0.39))
      dummy.updateMatrix()
      petals.setMatrixAt(i, dummy.matrix)
    })
    petals.instanceMatrix.needsUpdate = true
    renderer.render(scene, camera)
  }
}

export async function createBackdrop() {
  const door = document.querySelector('.garden-view')
  const paper = document.querySelector('.page-paper')
  const slots = { hero: door, paper, street: document.getElementById('garden') }
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const garden = await createGarden(renderer)
  const drawPetals = petalRain()
  const camera = new THREE.PerspectiveCamera(53, 1, 0.1, 100)
  const canvas = renderer.domElement
  canvas.className = 'garden-canvas'
  canvas.setAttribute('aria-hidden', 'true')

  let home = '', state = {}, paused = false, lost = false
  let raf = 0, lastFrame = 0, stale = true, clock = 0
  let sizedFor = '', width = 0, height = 0
  const body = document.body.classList

  function fit() {
    const w = home === 'street' ? innerWidth : paper.clientWidth
    const h = home === 'street' ? innerHeight : paper.clientHeight
    if (w === width && h === height && sizedFor === home) return
    sizedFor = home; width = w; height = h
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, Math.sqrt(PIXEL_BUDGET[home] / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = (home === 'hero' ? 58 : 53) + 26 * ease((1.41 - camera.aspect) / 0.98)
    camera.updateProjectionMatrix()
  }

  function drawGarden(dt) {
    if (home === 'hero') {
      const fov = garden.frame(state.t * WALK_PER_STORY, camera, width, height)
      if (fov !== camera.fov) { camera.fov = fov; camera.updateProjectionMatrix() }
    } else {
      // Walk further down the garden path as each later section scrolls in.
      const gifts = ease(1 - state.open), guestbook = ease(1 - state.where), closing = ease(1 - state.last)
      const along = -4.3 + 10.77 * unit((state.room + 0.334) / 1.334) + 6.32 * gifts + 8.26 * guestbook + 8.34 * closing
      garden.street(along, gifts * (1 - guestbook), clock, camera)
    }
    garden.update(clock, dt, camera)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.9
    renderer.render(garden.scene, camera)
  }

  function frame(now) {
    raf = 0
    if (!home || paused || lost || document.hidden) return
    // The petal page is fine at ~30 fps; the garden gets every frame.
    if (!stale && now - lastFrame < (home === 'paper' ? 31 : 16)) return schedule()
    const dt = lastFrame ? Math.min(0.16, (now - lastFrame) / 1000) : 0
    lastFrame = now
    clock += dt
    fit()
    if (canvas.parentElement !== slots[home]) slots[home].append(canvas)
    if (home === 'paper') {
      renderer.setClearColor(0, 0)
      renderer.toneMapping = THREE.NoToneMapping
      drawPetals(renderer, camera.aspect, clock, state.t - 2.63)
    } else {
      drawGarden(dt)
      body.remove('garden-loading')
      if (home === 'hero') door.classList.add('painted')
      else if (!body.contains('garden-ready')) body.add('garden-ready')
    }
    stale = false
    schedule()
  }
  function schedule() {
    if (!raf && home && !paused && !lost && !document.hidden) raf = requestAnimationFrame(frame)
  }
  function restart() {
    cancelAnimationFrame(raf)
    raf = 0
    lastFrame = 0
    stale = true
    schedule()
  }

  function update(next) {
    state = next
    const want = homeFor(next)
    if (want === 'hero') {
      const walk = next.t * WALK_PER_STORY
      if (walk > 0.48 && !door.classList.contains('seen')) door.classList.add('seen')
      door.style.opacity = 1 - ease((walk - 4.91) / 0.19)
      door.style.setProperty('--focus', ease((walk - 0.085) / 0.62))
      door.style.setProperty('--indoors', ease((walk - 3.65) / 1.18))
    }
    if (want === home) {
      if (home) { stale = true; schedule() }
      return
    }
    if (want !== 'hero') {
      door.style.opacity = 0
      door.classList.add('seen')
    }
    home = want
    if (home !== 'street') body.remove('garden-ready')
    if (!home) canvas.remove()
    restart()
  }

  document.addEventListener('visibilitychange', restart)
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    lost = true
    door.classList.remove('painted')
    body.remove('garden-ready')
    restart()
  })
  canvas.addEventListener('webglcontextrestored', () => { lost = false; restart() })
  return { update, pause(on) { paused = on; restart() } }
}

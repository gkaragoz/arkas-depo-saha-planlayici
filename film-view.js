import { drawMeasures } from './film-measures.js'
import { addFence } from './fence.js'
import { drawBuilding } from './building.js'
import * as T from 'three'
import { aerial } from './imagery.js'
import { frameAt } from './film-model.js'
const ink = '#122b46',
  teal = '#00846c',
  white = '#ffffff'
const ease = (f) => {
  const t = Math.min(1, Math.max(0, f))
  return t * t * (3 - 2 * t)
}
const mix = (a, b, f) => a + (b - a) * f
function fit(p) {
  const x = p.map((a) => a[0]),
    z = p.map((a) => a[1])
  const l = Math.min(...x),
    r = Math.max(...x),
    t = Math.min(...z),
    b = Math.max(...z)
  return [
    (l + r) / 2,
    (t + b) / 2,
    Math.max(65, (r - l) * 1.38, (b - t) * 2.15),
  ]
}
function focus(f, c, t) {
  const z = c.zone,
    wide = fit(f.site),
    region = fit(c.p)
  if (!z) return wide
  const trans = ease((t - c.start) / 30)
  return region.map((p, i) => mix(wide[i], p, trans))
}
export async function filmView(f, canvas) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(38, 1280 / 720, 0.2, 4000)
  const render = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
  })
  render.setSize(1280, 720)
  scene.background = new T.Color('#dfe8ef')
  const sun = new T.DirectionalLight(0xfff8e6, 2.1)
  sun.position.set(-100, 160, 80)
  scene.add(sun, new T.HemisphereLight(0xffffff, 0xc3d6f1, 1.85))
  const photo = await aerial()
  photo.scale.setScalar(f.m.k)
  photo.position.multiplyScalar(f.m.k)
  photo.position.y = -0.2
  photo.material.opacity = 1
  photo.material.transparent = false
  photo.material.color.set('#f4f5fa')
  scene.add(photo)
  const cube = new T.BoxGeometry(),
    mat = new T.MeshLambertMaterial()
  function block(x, y, z, w, h, d, color, angle = 0) {
    const o = new T.Mesh(cube, new T.MeshLambertMaterial({ color }))
    o.scale.set(w, h, d)
    o.position.set(x, y + h / 2, z)
    o.rotation.y = -angle
    scene.add(o)
  }
  for (const a of f.m.equipment) {
    const { x, z, w, d, color, angle, type } = a
    if (type === 'fence') addFence(scene, a)
    else if (type === 'lamp') {
      block(x, 0, z, 0.19, a.h, 0.19, ink)
      block(x, a.h, z, 1.6, 0.25, 0.45, white)
    } else if (type === 'road' || type === 'walk') {
      block(x, 0, z, w, 0.07, d, type === 'road' ? '#687783' : teal, angle)
      if (type === 'road')
        for (let s = 2; s < w; s += 5)
          block(
            x + Math.cos(angle) * (s - w / 2),
            0.08,
            z + Math.sin(angle) * (s - w / 2),
            2,
            0.05,
            0.14,
            white,
            angle,
          )
    } else if (type === 'building') drawBuilding(block, a, 0.12)
    else block(x, 0.12, z, w, a.h || 1, d, color, angle)
  }
  const ribs = document.createElement('canvas')
  ribs.width = 256
  ribs.height = 64
  const rc = ribs.getContext('2d')
  rc.fillStyle = '#fff'
  rc.fillRect(0, 0, 256, 64)
  rc.fillStyle = '#c2c8d1'
  for (let i = 5; i < 255; i += 11) rc.fillRect(i, 3, 3, 58)
  rc.strokeStyle = '#64738c'
  rc.lineWidth = 4
  rc.strokeRect(0, 0, 256, 64)
  const tex = new T.CanvasTexture(ribs)
  tex.colorSpace = T.SRGBColorSpace
  mat.map = tex
  const cargo = new T.InstancedMesh(cube, mat, Math.max(1, f.boxes.length)),
    dummy = new T.Object3D()
  cargo.frustumCulled = false
  scene.add(cargo)
  function put(i, lift = 0) {
    const b = f.boxes[i].item
    dummy.position.set(b.x, b.y + b.h / 2 + lift + 0.16, b.z)
    dummy.scale.set(Math.max(b.w, b.d), b.h, Math.min(b.w, b.d))
    dummy.rotation.y = b.d > b.w ? Math.PI / 2 : 0
    dummy.updateMatrix()
    cargo.setMatrixAt(i, dummy.matrix)
    cargo.setColorAt(i, new T.Color(lift ? '#ffb83d' : b.color))
  }
  f.boxes.forEach((_, i) => put(i))
  let prior = []
  function pos(x, z, h = 0) {
    const p = new T.Vector3(x, h, z).project(cam)
    if (Math.abs(p.z) > 1) return [NaN, NaN]
    return [640 + 640 * p.x, 360 - 360 * p.y]
  }
  let inspecting = false
  const placed = []
  function badge(text, x, y, accent = false, color = null) {
    if (!text || !Number.isFinite(x + y)) return
    const size = inspecting ? 30 : accent ? 21 : 16
    ctx.font = '650 ' + size + 'px "Inter Variable",Arial,sans-serif'
    const w = Math.min(510, Math.ceil(ctx.measureText(text).width) + 30),
      h = size + 18
    if (x < 0 || x > 1280 || y < 0 || y > 720) return
    x = Math.max(w / 2 + 12, Math.min(1268 - w / 2, x))
    y = Math.max(h / 2 + 12, Math.min(708 - h / 2, y))
    const overlaps = (cy) =>
      placed.some(
        ([u, v, a, b]) =>
          Math.abs(x - u) < (w + a) / 2 + 6 &&
          Math.abs(cy - v) < (h + b) / 2 + 5,
      )
    if (overlaps(y)) {
      if (!color) return
      const original = y
      for (let i = 1; i <= 16; i++) {
        const offset = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (h + 6)
        if (
          y + offset < h / 2 ||
          y + offset > 710 - h / 2 ||
          overlaps(y + offset)
        )
          continue
        y += offset
        break
      }
      if (y === original) return
      ctx.beginPath()
      ctx.moveTo(x, original)
      ctx.lineTo(x, y)
      ctx.strokeStyle = color
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
    placed.push([x, y, w, h])
    ctx.fillStyle = color || (accent ? '#1655dcef' : '#102944eb')
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 9)
    ctx.fill()
    ctx.fillStyle = 'white'
    ctx.textAlign = 'center'
    ctx.fillText(text, x, y + size * 0.35, w - 22)
  }
  function drawFrame(frame, inspect = null, wide = false) {
    inspecting = !!inspect
    const { c, z, t, active, count, lift, fraction } = inspect
      ? {
          c: { cue: inspect, reveal: 0, p: f.site },
          t: 0,
          fraction: 1,
          count: f.boxes.length,
        }
      : frameAt(f, frame)
    let [x, y, width] = focus(f, c, t)
    // Ease out to the overview before moving to the next chapter.
    const out = z ? ease((t - c.end + 24) / 24) : 0
    const overview = fit(f.site)
    x = mix(x, overview[0], out)
    y = mix(y, overview[1], out)
    width = mix(width, overview[2], out)
    const guided = active?.parts
    const phase = guided
      ? ease(fraction / 0.1) * ease((1 - fraction) / 0.12)
      : 0
    let heading =
      (f.cues.length ? 0 : 0.1 * Math.sin((Math.PI * t) / f.total)) +
      phase * 0.24 * Math.sin(Math.PI * fraction)
    let pitch =
      mix(
        1.1,
        0.85,
        z ? ease((t - c.start) / 36) * ease((c.end - t) / 36) : 0,
      ) -
      phase * 0.22 * Math.sin(Math.PI * fraction)
    if (guided) {
      x = mix(x, active.x, phase)
      y = mix(y, active.z, phase)
      width = mix(
        width,
        Math.max(64, active.w * 1.65, (active.d + active.height + 7) * 2.25),
        phase,
      )
    }
    let target = guided ? mix(2, active.height / 2 + lift * 0.5, phase) : 2
    if (c.cue || c.previous) {
      const pose = (a) =>
        a
          ? [
              a.x,
              a.z,
              Math.max(45, a.w * 1.55, (a.d + a.y) * 2.65),
              a.y / 2,
              a.marks ? 1.23 : 0.92,
            ]
          : [...overview, 2, 1.1]
      const from = pose(c.previous),
        to = pose(wide ? null : c.cue)
      const u = ease(fraction)
      ;[x, y, width, target, pitch] = from.map((v, i) => mix(v, to[i], u))
      width +=
        Math.sin(Math.PI * u) *
        Math.hypot(from[0] - to[0], from[1] - to[1]) *
        0.45
      heading = 0
    }
    const distance =
      width / (2 * cam.aspect * Math.tan((cam.fov * Math.PI) / 360))

    cam.position.set(
      x + distance * Math.cos(pitch) * Math.sin(heading),
      target + distance * Math.sin(pitch),
      y + distance * Math.cos(pitch) * Math.cos(heading),
    )
    cam.lookAt(x, target, y)
    for (const i of prior) put(i)
    prior = active ? active.items.map((_, i) => count + i) : []
    for (const i of prior) put(i, lift)
    if (inspect?.ids) {
      const ids = new Set(inspect.ids)
      f.boxes.forEach(({ item }, i) => {
        if (ids.has(item.id)) {
          cargo.setColorAt(i, new T.Color('#ffb325'))
          prior.push(i)
        }
      })
    }
    cargo.count = inspect ? count : count + prior.length
    cargo.instanceMatrix.needsUpdate = true
    if (cargo.instanceColor) cargo.instanceColor.needsUpdate = true
    render.render(scene, cam)
    ctx.drawImage(render.domElement, 0, 0)
    placed.length = 0
    if (c.cue && t >= c.reveal) {
      const cue = c.cue
      if (cue.marks) drawMeasures(ctx, cam, cue.marks, badge)
      else {
        const [u, v] = pos(cue.x, cue.z, cue.y)
        ctx.beginPath()
        ctx.moveTo(u, v)
        ctx.lineTo(u, v - 24)
        ctx.strokeStyle = '#1655dc'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(u, v, 4, 0, Math.PI * 2)
        ctx.fillStyle = 'white'
        ctx.fill()
        ctx.stroke()
        badge(cue.text, u, v - 42, true)
      }
    }
    ctx.font = '500 12px "Inter Variable",Arial,sans-serif'
    ctx.textAlign = 'left'
    ctx.fillStyle = '#102944ce'
    ctx.fillRect(0, 696, 268, 24)
    ctx.fillStyle = '#fff'
    ctx.fillText('Google Maps · Yaklaşık saha referansı', 12, 713)
  }
  return {
    draw: drawFrame,
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.dispose()
      })
      for (const o of scene.children) if (o.isGroup) o.dispose?.()
      cargo.dispose()
      render.dispose()
      render.forceContextLoss()
    },
  }
}

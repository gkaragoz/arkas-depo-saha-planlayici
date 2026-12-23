import { createLabels } from './scene-labels.js'
import { addFence } from './fence.js'
import { drawBuilding } from './building.js'
import { traffic } from './traffic.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { regions, approach, rail } from './survey.js'
import {
  outline,
  gridCells,
  yard,
  fits,
  footprint,
  intersects,
} from './layout.js'
export const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
})
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
export const canvas = renderer.domElement
document.querySelector('main').prepend(canvas)
const sceneLabels = createLabels(canvas)
export const scene = new T.Scene()
const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 4500)
const perspective = new T.PerspectiveCamera(42, 1, 0.15, 5500)
let cam = ortho
const tangent = Math.tan((21 * Math.PI) / 180)
function distanceForZoom() {
  return ortho.top / (tangent * ortho.zoom)
}
export function projection(usePerspective) {
  const dest = usePerspective ? perspective : ortho
  if (dest === cam) return
  const dir = cam.position.clone().sub(controls.target)
  if (!usePerspective)
    ortho.zoom = T.MathUtils.clamp(
      ortho.top / (dir.length() * tangent),
      0.2,
      24,
    )
  dest.position
    .copy(controls.target)
    .addScaledVector(dir.normalize(), usePerspective ? distanceForZoom() : 775)
  dest.quaternion.copy(cam.quaternion)
  cam = dest
  controls.object = cam
  cam.updateProjectionMatrix()
  controls.update()
  refresh()
}
export function followVehicle(pos) {
  const center = new T.Vector3(pos.x, 2, pos.z)
  const offset = cam.position.clone().sub(controls.target)
  if (cam === perspective) offset.setLength(58)
  else {
    cam.zoom = ortho.top / 23
    cam.updateProjectionMatrix()
  }
  controls.target.copy(center)
  cam.position.copy(center).add(offset)
  controls.update()
  refresh()
}
export function isPerspective() {
  return cam === perspective
}
let locator
export function locate(tag, pos) {
  locator = { tag, pos }
  refresh()
}
export function tagSelection(b) {
  const tag = document.getElementById('selectionTag')
  tag.hidden = !b
  if (!b) return
  tag.textContent = '#' + b.id
  locate(tag, new T.Vector3(b.x, b.y + b.h - 5.6, b.z))
}
export function walkView(k) {
  controls.target.set(116 * k, 1.1, 105 * k)
  cam.position.copy(controls.target).add(new T.Vector3(8, 7, 18))
  if (cam === ortho) {
    cam.zoom = Math.min(24, cam.top / 8)
    cam.updateProjectionMatrix()
  }
  controls.update()
  refresh()
}
scene.background = new T.Color(0xe5edf7)
export const controls = new OrbitControls(cam, canvas)
controls.maxPolarAngle = 1.4
controls.minZoom = 0.2
controls.maxZoom = 24
controls.screenSpacePanning = false
controls.mouseButtons = {
  LEFT: T.MOUSE.ROTATE,
  MIDDLE: T.MOUSE.PAN,
  RIGHT: T.MOUSE.PAN,
}
const sun = new T.DirectionalLight(0xfff8ec, 2.05)
sun.castShadow = true
sun.position.set(-58, 330, -64)
renderer.shadowMap.autoUpdate = false
sun.target.position.set(160, 0, 75)
Object.assign(sun.shadow.camera, {
  left: -340,
  right: 340,
  top: 340,
  bottom: -340,
  near: 1,
  far: 820,
})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.normalBias = 0.17
sun.shadow.bias = -0.00016
scene.add(sun, sun.target, new T.HemisphereLight(0xffffff, 0xc5d4fa, 2.05))
const land = new T.Group(),
  cargo = new T.Group(),
  guides = new T.Group()
scene.add(land, cargo, guides)
const cube = new T.BoxGeometry(),
  mat = new T.MeshStandardMaterial(),
  dummy = new T.Object3D()
let batch = []
function box(x, y, z, w, h, d, color, a = 0) {
  batch.push([x, y, z, w, h, d, color, a])
}
function flush(group, geom = cube, m = mat, shadow = true) {
  if (!batch.length) return
  const mesh = new T.InstancedMesh(geom, m, batch.length)
  batch.forEach(([x, y, z, w, h, d, color, a], i) => {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.y = a
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, new T.Color(color))
  })
  mesh.castShadow = mesh.receiveShadow = shadow
  group.add(mesh)
  batch = []
  return mesh
}
function clear(group) {
  for (const o of [...group.children]) {
    group.remove(o)
    o.dispose?.()
  }
}
function slab(points, color, h) {
  const s = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))
  const o = new T.Mesh(
    new T.ShapeGeometry(s),
    new T.MeshStandardMaterial({ color }),
  )
  o.rotation.x = -Math.PI / 2
  o.position.y = h
  o.receiveShadow = true
  land.add(o)
}
function line([x, z], [X, Z], width, col, h = 0.05) {
  box(
    (x + X) / 2,
    h,
    (z + Z) / 2,
    Math.hypot(X - x, Z - z),
    0.035,
    width,
    col,
    -Math.atan2(Z - z, X - x),
  )
}
function path(p, w, c, h) {
  p.slice(1).forEach((q, i) => line(p[i], q, w, c, h))
}
function road(p, w) {
  path(p, w + 3, 0xf6f8ff, 0.01)
  path(p, w, 0xa6b2c9, 0.06)
  for (let i = 1; i < p.length; i++) {
    const [x, z] = p[i - 1],
      [X, Z] = p[i],
      l = Math.hypot(X - x, Z - z)
    for (let j = 1; j < l - 3; j += 7)
      line(
        ...[j, j + 3].map((t) => [
          x + (t * (X - x)) / l,
          z + (t * (Z - z)) / l,
        ]),
        0.24,
        0xffffff,
        0.11,
      )
  }
}
function shed(x, z, w, d, h, blue = false, a = 0) {
  const roof = blue ? 0x416ad0 : 0xc0cce1,
    side = blue ? 0x3458b9 : 0xe3e9f5
  function part(u, y, v, W, H, D, c) {
    box(
      x + u * Math.cos(a) + v * Math.sin(a),
      y,
      z + v * Math.cos(a) - u * Math.sin(a),
      W,
      H,
      D,
      c,
      a,
    )
  }
  part(0, h / 2, 0, w, h, d, side)
  part(0, h, 0, w + 1, 0.55, d + 1, roof)
  for (let j = -w / 2 + 1; j < w / 2; j += 3)
    part(j, h + 0.34, 0, 0.22, 0.19, d, blue ? 0x83a4f4 : 0xf9fbff)
  for (let j = -d / 2 + 6; j < d / 2; j += 14) {
    part(0, h + 0.53, j, w, 0.35, 1.4, blue ? 0x90b0ed : 0xf6f9fd)
    for (let i = -w / 2 + 5; i < w / 2 - 4; i += 13)
      part(i, h + 0.79, j, 6, 0.2, 1, 0xe4f0ff)
  }
  for (let u = -w / 2 + 6; u < w / 2 - 4; u += 10) {
    part(u, 2.5, d / 2, 4.8, 5, 0.6, 0x536787)
    part(u, 5.4, d / 2, 6, 0.35, 2, 0xffffff)
  }
}
box(140, -1, 50, 4500, 1, 4500, 0xd3dceb)
flush(land)
slab(outline, 0xc0cde0, 0.1)
path([...outline, outline[0]], 0.84, 0x4a74df, 0.22)
const surface = new T.Group()
land.add(surface)
let oldBounds, oldPaint, oldObjects, oldTargets
const paint = new T.LineSegments(
  new T.BufferGeometry(),
  new T.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.64,
  }),
)
scene.add(paint)
const floor = new T.Mesh(
  new T.BufferGeometry(),
  new T.MeshStandardMaterial({ color: 0xb4c2da }),
)
floor.rotation.x = -Math.PI / 2
floor.position.y = 0.16
floor.receiveShadow = true
land.add(floor)
import { imagery } from './imagery.js'
export function setupImagery() {
  imagery(land, paint, refresh)
}
export function pavement(points, t, g, k, anchor, posts, targets, mask) {
  const changed = oldBounds !== points
  if (changed) {
    oldBounds = points
    clear(surface)
    floor.geometry.dispose()
    floor.geometry = new T.ShapeGeometry(
      new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z))),
    )
    path([...points, points[0]], 1.5, 0xffffff, 0.2)
    path([...points, points[0]], 0.88, 0x164aff, 0.24)
    for (const [x, z] of points) box(x, 0.26, z, 1.4, 0.1, 1.4, 0x285aec)
    flush(surface, cube, mat, false)
  }
  const key = [t?.w, t?.d, g, k, anchor?.x, anchor?.z, mask].join(',')
  if (
    !changed &&
    key === oldPaint &&
    posts === oldObjects &&
    targets === oldTargets
  )
    return
  oldPaint = key
  oldObjects = posts
  oldTargets = targets
  const lines = []
  const polygon = yard(k, points)
  const clip = mask && yard(k, mask)
  function mark(x, z) {
    const a = x - t.w / 2,
      b = x + t.w / 2,
      c = z - t.d / 2,
      d = z + t.d / 2,
      h = 0.195
    lines.push(
      a,
      h,
      c,
      b,
      h,
      c,
      b,
      h,
      c,
      b,
      h,
      d,
      b,
      h,
      d,
      a,
      h,
      d,
      a,
      h,
      d,
      a,
      h,
      c,
    )
  }
  if (t) {
    if (targets) {
      for (const q of targets) if (!q.y) mark(q.x, q.z)
    } else
      gridCells(t, g, k, anchor, polygon, (x, z) => {
        const cell = { x, z, w: t.w, d: t.d }
        if ((!clip || fits(cell, clip, [])) && fits(cell, polygon, posts))
          mark(x, z)
      })
  }
  paint.geometry.dispose()
  paint.geometry = new T.BufferGeometry()
  paint.geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute(lines, 3),
  )
  refresh()
}
let nodes = []
export function editVertices(points, begin, selected) {
  if (!points || nodes.length !== points.length) {
    nodes.forEach((n) => n.button.remove())
    nodes = []
    if (!points) return
  }
  points.forEach(([x, z], i) => {
    let node = nodes[i]
    if (!node) {
      const button = document.createElement('button')
      button.className = 'vertex'
      button.textContent = i + 1
      button.setAttribute('aria-label', 'Köşe ' + (i + 1))
      button.onpointerdown = (e) => begin(e, i)
      button.onclick = (e) => {
        if (e.detail === 0) begin(null, i)
      }
      canvas.parentElement.append(button)
      node = nodes[i] = { button }
    }
    node.point = new T.Vector3(x * land.scale.x, 0.32, z * land.scale.x)
    node.button.setAttribute('aria-pressed', i === selected)
  })
  refresh()
}
// Screen-space tolerance stays constant across zoom levels. Project the
// closest pixel back onto the yard plane before splitting a perspective edge.
export function vertexTarget(e, points) {
  const r = canvas.getBoundingClientRect()
  const projected = nodes.map(({ point }) => {
    const p = point.clone().project(cam)
    return {
      x: ((1 + p.x) * r.width) / 2,
      y: ((1 - p.y) * r.height) / 2,
      visible: Math.abs(p.z) <= 1,
    }
  })
  const x = e.clientX - r.left,
    y = e.clientY - r.top
  if (projected.some((p) => p.visible && Math.hypot(x - p.x, y - p.y) < 15))
    return
  let best,
    limit = e.pointerType === 'touch' ? 18 : 13
  projected.forEach((a, i) => {
    const j = (i + 1) % projected.length,
      b = projected[j]
    if (!a.visible || !b.visible) return
    const dx = b.x - a.x,
      dy = b.y - a.y
    const t = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)
    if (!(t > 0 && t < 1)) return
    const left = a.x + t * dx,
      top = a.y + t * dy
    const distance = Math.hypot(x - left, y - top)
    if (distance > limit) return
    const p = floorPoint({ clientX: r.left + left, clientY: r.top + top }, 0.32)
    if (!p) return
    const [u, v] = points[i],
      X = points[j][0] - u,
      Z = points[j][1] - v
    const f =
      ((p.x / land.scale.x - u) * X + (p.z / land.scale.x - v) * Z) /
      (X * X + Z * Z)
    if (Math.min(f, 1 - f) * Math.hypot(X, Z) < 0.5) return
    best = { index: i + 1, point: [u + f * X, v + f * Z], left, top }
    limit = distance
  })
  return best
}
function positionVertices() {
  for (const { point, button } of nodes) {
    const p = point.clone().project(cam)
    button.style.left = (1 + p.x) * 50 + '%'
    button.style.top = (1 - p.y) * 50 + '%'
    button.style.visibility = Math.abs(p.z) <= 1 ? 'visible' : 'hidden'
  }
}
// Control points from the wide 2199.57 m ruler view
road(approach, 10)
road(
  [
    [-165, -35],
    [-165, 180],
    [-154, 450],
  ],
  10,
)
road(
  [
    [-266, -322],
    [-300, -268],
    [-374, -225],
    [-361, 114],
    [-339, 181],
    [-279, 450],
  ],
  15,
)
road(
  [
    [-490, -435],
    [-210, -320],
    [5, -246],
    [380, -132],
    [850, 10],
  ],
  25,
)
road(
  [
    [-320, -400],
    [220, -300],
    [750, -195],
  ],
  14,
)
slab(
  [
    [-160, -326],
    [460, -140],
    [600, 220],
    [420, 135],
  ],
  0xb5daca,
  0.018,
)
slab(
  [
    [-170, 194],
    [-85, 194],
    [-89, 279],
    [-162, 279],
  ],
  0xb5daca,
  0.018,
)
path(rail, 31, 0xa0abc0, 0.07)
for (let n = -2; n <= 2; n++) {
  const pts = rail.map(([x, z]) => [x, z + n * 6])
  path(pts, 3.4, 0x78849d, 0.13)
  for (let i = 1; i < pts.length; i++) {
    const [x, z] = pts[i - 1],
      [a, b] = pts[i],
      l = Math.hypot(a - x, b - z),
      angle = -Math.atan2(b - z, a - x)
    for (let t = 0; t < l; t += 2)
      box(
        x + ((a - x) * t) / l,
        0.18,
        z + ((b - z) * t) / l,
        0.35,
        0.13,
        3,
        0xbac3d3,
        angle,
      )
  }
  for (let j of [-1, 1])
    path(
      pts.map(([x, z]) => [x, z + j]),
      0.22,
      0x45526c,
      0.28,
    )
}
shed(-37, 108, 203, 67, 10)
for (let i = 0; i < 12; i++) {
  const d = 208 - i * 17
  shed(-155 + i * 23, -10 - d / 2, 23, d, 13, true)
}
shed(-85, 12, 74, 44, 12, true)
shed(-257, -119, 142, 182, 15)
shed(-235, -220, 99, 20, 14)
shed(-294, 140, 40, 40, 7)
shed(-430, 55, 55, 101, 12, true)
shed(-318, 261, 45, 99, 10, false, 0.37)
shed(-270, 285, 50, 74, 10, false, 0.37)
shed(-16, 246, 81, 86, 9)
shed(98, 228, 68, 47, 8, false, -0.12)
shed(216, 289, 182, 53, 14, true, -0.22)
shed(375, 370, 360, 67, 15, false, -0.22)
flush(land)
for (let i = 0; i < 8; i++)
  shed(303 + i * 45, -200 + i * 9, 24, 34, 7, false, -0.18)
for (let i = 0; i < 12; i++) {
  let x = -132 + i * 17
  box(x, 1.85, 153, 10, 3, 2.5, 0xfcfdff)
  box(x + 5.9, 1.5, 153, 2, 2.6, 2.5, i % 2 ? 0x3a70e8 : 0xfb8157)
  for (let j of [-4, 3, 5.9]) box(x + j, 0.6, 153, 1.3, 1.2, 2.6, 0x475672)
}
const lamps = new T.Group()
land.add(lamps)
let lampList = []
function rotatedParts(x, z, a = 0) {
  if (!a) return box
  const c = Math.cos(a),
    s = Math.sin(a)
  return (u, y, v, w, h, d, color) =>
    box(
      x + (u - x) * c - (v - z) * s,
      y,
      z + (u - x) * s + (v - z) * c,
      w,
      h,
      d,
      color,
      -a,
    )
}
export function showTimings(numbers) {
  sceneLabels.timings(numbers)
  refresh()
}
export function drawPosts(posts, selected, editing, labels = {}) {
  clear(lamps)
  const badges = []
  lampList = posts
  for (const post of posts) {
    const [x, z, h, id] = post
    const active = post === selected
    if (post[4] === 'fence')
      addFence(
        lamps,
        { ...footprint(post, land.scale.x), h },
        land.scale.x,
        active,
      )
    else if (post[4] === 'road') {
      const w = post[5] / land.scale.x,
        d = post[6] / land.scale.x,
        a = post[7],
        c = Math.cos(a),
        s = Math.sin(a)
      box(x, 0.245, z, w, 0.05, d, active ? 0x375b99 : 0x59697f, -a)
      for (const t of [-0.46, 0.46])
        box(x - t * d * s, 0.3, z + t * d * c, w, 0.02, 0.09, 0xffffff, -a)
      for (let i = 1; i < w; i += 4)
        box(
          x + (i - w / 2) * c,
          0.3,
          z + (i - w / 2) * s,
          Math.min(2, (w - i) * 2),
          0.025,
          0.14,
          0xffd555,
          -a,
        )
    } else if (post[4] === 'bridge') {
      const w = post[5] / land.scale.x,
        d = post[6] / land.scale.x,
        a = post[7],
        c = Math.cos(a),
        s = Math.sin(a)
      const deck = (u, v, y, L, W, H, color) =>
        box(x + u * c - v * s, 0.32 + y, z + u * s + v * c, L, H, W, color, -a)
      deck(0, 0, h * 0.44, w, d, h * 0.88, active ? 0x3476ff : 0x314458)
      deck(
        0,
        0,
        h * 0.93,
        w * 0.96,
        d * 0.84,
        h * 0.14,
        active ? 0x81adff : 0x8798ac,
      )
      for (const side of [-1, 1]) {
        deck(0, d * 0.45 * side, h * 0.94, w, d * 0.095, h * 0.12, 0xffbf25)
        deck(0, d * 0.27 * side, h, w * 0.94, d * 0.15, 0.01, 0x47586e)
        for (let j = 0; j < 12; j++)
          deck(
            ((j - 5.5) * w) / 12,
            d * 0.45 * side,
            h * 1.01,
            w / 25,
            d * 0.095,
            0.015,
            0x22354c,
          )
      }
      for (let i = -2; i <= 2; i++)
        deck((w * i) / 6, 0, h * 1.01, w * 0.004, d * 0.8, 0.014, 0x30405c)
    } else if (post[4] === 'building') {
      drawBuilding(
        (x, y, z, w, h, d, color, a) =>
          box(x, y + h / 2, z, w, h, d, color, -a),
        {
          x,
          z,
          w: post[5] / land.scale.x,
          d: post[6] / land.scale.x,
          h,
          angle: post[7],
          floors: post[8],
        },
        0.3,
        active,
      )
    } else if (post[4] === 'office') {
      const w = post[5] / land.scale.x,
        d = post[6] / land.scale.x
      const box = rotatedParts(x, z, post[7])
      const trim = active ? 0x175aff : 0x214577
      box(x, 0.3 + h / 2, z, w, h, d, 0xf3f7ff)
      for (const t of [0.05, 0.95])
        box(x, 0.3 + h * t, z, w * 1.005, h * 0.1, d * 1.005, trim)
      box(
        x - 0.3 * w,
        0.3 + h * 0.45,
        z + d * 0.5,
        0.17 * w,
        0.73 * h,
        0.015 * d,
        trim,
      )
      for (const t of [0, 0.3]) {
        box(
          x + t * w,
          0.3 + 0.55 * h,
          z + d * 0.5,
          w * 0.24,
          h * 0.4,
          d * 0.015,
          trim,
        )
        box(
          x + t * w,
          0.3 + 0.55 * h,
          z + d * 0.51,
          w * 0.21,
          h * 0.34,
          d * 0.015,
          0x79beee,
        )
      }
      for (let i = 1; i < 11; i++)
        box(
          x + (i / 11 - 0.5) * w,
          0.3 + h,
          z,
          w * 0.014,
          h * 0.02,
          d * 0.93,
          0xb3c8df,
        )
    } else if (post[4]) {
      const w = post[5] / land.scale.x,
        d = post[6] / land.scale.x
      const box = rotatedParts(x, z, post[7])
      const trim = active ? 0x175aff : 0x374964
      box(x, 0.3 + h * 0.5, z, w, h, d, active ? 0x8db7ff : 0xc3cedb)
      box(x, 0.3 + h * 0.06, z, w, h * 0.12, d, trim)
      box(x, 0.3 + h * 0.95, z, w, h * 0.1, d, 0xffb11b)
      const doors = post[4] === 'large' ? 2 : 1
      for (let i = 0; i < doors; i++) {
        const u = x + w * ((i + 0.5) / doors - 0.5)
        box(
          u,
          0.3 + h * 0.51,
          z + d * 0.495,
          (w * 0.93) / doors,
          h * 0.73,
          d * 0.025,
          0xe8edf6,
        )
        box(
          u,
          0.3 + h * 0.62,
          z + d * 0.51,
          (w * 0.21) / doors,
          h * 0.13,
          d * 0.02,
          0xffb11b,
        )
        box(
          u + (w * 0.33) / doors,
          0.3 + h * 0.46,
          z + d * 0.51,
          (w * 0.045) / doors,
          h * 0.12,
          d * 0.03,
          trim,
        )
        for (let j = 0; j < 3; j++)
          box(
            u,
            0.3 + h * (0.22 + j * 0.035),
            z + d * 0.51,
            (w * 0.56) / doors,
            h * 0.013,
            d * 0.02,
            trim,
          )
      }
    } else {
      box(x, h / 2, z, 0.36, h, 0.36, active ? 0x175aff : 0x566681)
      box(x, h, z, 2.6, 0.35, 0.65, active ? 0x175aff : 0x344967)
      box(x, h + 0.3, z, 2.5, 0.2, 0.65, 0xf0f4ff)
      box(x, 0.45, z, 0.64, 0.65, 0.64, 0x8592aa)
    }
    if (editing || labels[id]) {
      const prefix =
        {
          fence: 'Ç',
          building: 'B',
          bridge: 'T',
          office: 'O',
          road: 'Y',
          small: '⚡',
          large: '⚡',
        }[post[4]] || ''
      badges.push({
        key: 'post:' + id,
        text: labels[id] || prefix + id,
        active,
        code: !labels[id],
        x: x * land.scale.x,
        z: z * land.scale.x,
        y: h + 0.3,
      })
    }
  }
  sceneLabels.setEquipment(
    badges.sort((a, b) => Number(a.code) - Number(b.code)),
  )
  flush(lamps)
  refresh()
}
function lampPoint([x, z, h], base = false) {
  return new T.Vector3(
    x * land.scale.x,
    base ? 0.3 : h,
    z * land.scale.x,
  ).project(cam)
}
export function hitPost(e, editing, preferRoad = false) {
  if (!lamps.visible) return
  const r = canvas.getBoundingClientRect()
  let nearest,
    limit = editing ? 12 : 5
  for (const post of lampList) {
    if ((post[4] === 'road') !== preferRoad) continue
    const a = lampPoint(post),
      b = lampPoint(post, true)
    if (Math.abs(a.z) > 1) continue
    const dx = ((b.x - a.x) * r.width) / 2,
      dy = ((a.y - b.y) * r.height) / 2
    const x = e.clientX - r.left - ((1 + a.x) * r.width) / 2,
      y = e.clientY - r.top - ((1 - a.y) * r.height) / 2
    const t = T.MathUtils.clamp(
      (x * dx + y * dy) / (dx * dx + dy * dy || 1),
      0,
      1,
    )
    const d = Math.hypot(x - t * dx, y - t * dy)
    if (d < limit) {
      limit = d
      nearest = post
    }
  }
  if (nearest) return nearest
  const point = floorPoint(e)
  if (point) {
    const hits = lampList.filter(
      (p) =>
        p[4] &&
        intersects(footprint(p, land.scale.x), {
          x: point.x,
          z: point.z,
          w: 0,
          d: 0,
        }),
    )
    return hits.find((p) => (p[4] === 'road') === preferRoad) ?? hits[0]
  }
}
const ghostLamp = new T.Group()
const tint = new T.MeshBasicMaterial({ transparent: true, opacity: 0.82 })
for (const [y, w, h, d] of [
  [0.5, 0.45, 1, 0.45],
  [1, 2.6, 0.05, 0.75],
  [0.04, 1.3, 0.06, 1.3],
]) {
  const mesh = new T.Mesh(cube, tint)
  mesh.position.y = y
  mesh.scale.set(w, h, d)
  ghostLamp.add(mesh)
}
scene.add(ghostLamp)
const ghostEquipment = new T.Mesh(cube, tint)
scene.add(ghostEquipment)
ghostEquipment.visible = false
ghostLamp.visible = false
export function previewPost(post, k, ok) {
  ghostLamp.visible = !!post && !post[4]
  ghostEquipment.visible = !!post?.[4]
  if (post) {
    const [x, z, h] = post
    if (post[4]) {
      ghostEquipment.position.set(x * k, 0.3 + h / 2, z * k)
      ghostEquipment.scale.set(post[5], h, post[6])
      ghostEquipment.rotation.y = -(post[7] || 0)
    }
    ghostLamp.scale.set(k, h, k)
    ghostLamp.position.set(x * k, 0, z * k)
    tint.color.set(ok ? 0x00bd85 : 0xe43447)
  }
  refresh()
}
let seed = 31
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const trees = []
function tree(x, z) {
  const h = 3.6 + rand() * 6
  box(x, h * 0.32, z, 0.56, h * 0.64, 0.56, 0x8c8e91)
  trees.push([
    x,
    h * 0.87,
    z,
    h * 0.55,
    h * 0.66,
    h * 0.55,
    [0x45a687, 0x70bb8b, 0x388e83, 0x8dcfa0][Math.floor(rand() * 4)],
    rand() * 6,
  ])
}
for (let i = 0; i < 4100; i++) {
  let x = rand() * 1000 - 300,
    z = rand() * 590 - 325
  if (
    z < x * 0.75 - 192 &&
    Math.abs(z - x * 0.306 + 247) > 22 &&
    z > x * 0.21 - 334
  )
    tree(x, z)
}
for (let i = 0; i < 105; i++) tree(-161 + rand() * 67, 199 + rand() * 71)
for (let i = 0; i < 45; i++) {
  tree(-148 + i * 5, 165 + rand() * 3)
  tree(-155 + rand() * 3, 150 - i * 6)
}
for (let i = 0; i < 23; i++) tree(-8 + rand() * 2, i * 2.5)
flush(land)
batch = trees
flush(land, new T.DodecahedronGeometry(1, 0))
const tex = document.createElement('canvas')
tex.width = 512
tex.height = 128
const ctx = tex.getContext('2d')
ctx.fillStyle = '#eee'
ctx.fillRect(0, 0, 512, 128)
for (let i = 9; i < 502; i += 14) {
  ctx.fillStyle = '#bbb'
  ctx.fillRect(i, 5, 6, 118)
  ctx.fillStyle = 'white'
  ctx.fillRect(i + 6, 5, 3, 118)
}
ctx.strokeStyle = '#888'
ctx.lineWidth = 4
ctx.strokeRect(1, 1, 510, 126)
const map = new T.CanvasTexture(tex)
map.colorSpace = T.SRGBColorSpace
map.anisotropy = 8
const rib = new T.MeshStandardMaterial({ map }),
  end = new T.MeshStandardMaterial()
const normal = [end, end, rib, rib, rib, rib],
  turned = [rib, rib, rib, rib, end, end]
let pick = [],
  markers
export function draw(B, k, id, unavailable) {
  renderer.shadowMap.needsUpdate = true
  land.scale.set(k, 1, k)
  sceneLabels.setCargo(B)
  clear(cargo)
  pick = []
  for (let r of [false, true]) {
    const group = B.filter((b) => b.w < b.d === r)
    for (const b of group)
      box(b.x, b.y + 0.3 + b.h / 2, b.z, b.w, b.h, b.d, b.color)
    const o = flush(cargo, cube, r ? turned : normal)
    if (o) {
      o.userData.items = group
      pick.push(o)
    }
  }
  for (const b of B) {
    const { x, z, y, w, d, h } = b
    if (unavailable?.has(b.id)) border(b, 0xff553d, 0.15)
    for (let s of [-1, 1])
      for (let t of [-1, 1]) {
        box(
          x + s * (w / 2 - 0.07),
          y + 0.3 + h / 2,
          z + t * (d / 2 - 0.07),
          0.16,
          h,
          0.16,
          0x40516c,
        )
        box(
          x + (w > d ? (s * w) / 2 : s * w * 0.19),
          y + 0.3 + h / 2,
          z + (w > d ? t * d * 0.19 : (t * d) / 2),
          0.085,
          h * 0.91,
          0.085,
          0xecf1ff,
        )
      }
    if (id.has(b.id)) border(b, 0x16e3ff, 0.38)
  }
  flush(cargo)
}
function border({ x, y, z, w, d, h }, c, l) {
  for (const s of [-1, 1]) {
    box(x, y + h + 0.42, z + (s * d) / 2, w + l, l, l, c)
    box(x + (s * w) / 2, y + h + 0.42, z, l, l, d, c)
  }
}
const areas = new T.Group()
land.add(areas)
const regionPoints = regions
const stageLabels = []
const centres = [
  [95, 24],
  [159, 114],
  [255, 124],
  [349, 174],
]
regionPoints.forEach((p, i) => {
  const s = new T.Shape(p.map(([x, z]) => new T.Vector2(x, -z)))
  const color = [0x2563ff, 0x0eb092, 0x8354ea, 0xff812c][i]
  const o = new T.Mesh(
    new T.ShapeGeometry(s),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.31,
      depthWrite: false,
    }),
  )
  o.rotation.x = -Math.PI / 2
  o.position.y = 0.29
  areas.add(o)
  const label = document.createElement('div')
  label.className = 'stageLabel'
  label.textContent = i + 1 + '. ETAP'
  label.style.background = '#' + color.toString(16).padStart(6, '0')
  label.hidden = true
  document.querySelector('main').append(label)
  stageLabels.push({ o, label })
})
const stageEdges = new T.Group()
areas.add(stageEdges)
let lastStages, lastHighlight
export function updateStages(stages, highlight, visible) {
  areas.visible = visible || highlight >= 0
  if (lastStages === stages && lastHighlight === highlight) return
  clear(stageEdges)
  stages.forEach((points, i) => {
    const { o } = stageLabels[i]
    if (lastStages?.[i] !== points) {
      o.geometry.dispose()
      o.geometry = new T.ShapeGeometry(
        new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z))),
      )
      centres[i] = [0, 1].map(
        (axis) => points.reduce((s, p) => s + p[axis], 0) / points.length,
      )
    }
    o.material.opacity = highlight < 0 || highlight === i ? 0.31 : 0.05
    path(
      [...points, points[0]],
      highlight === i ? 1.25 : 0.68,
      o.material.color.getHex(),
      0.31,
    )
  })
  flush(stageEdges, cube, mat, false)
  lastStages = stages
  lastHighlight = highlight
  refresh()
}
areas.visible = false
export function highlightStages(ids) {
  stageLabels.forEach(({ o, label }, i) => {
    const enabled = !ids || ids.includes(i)
    o.material.opacity = enabled ? 0.31 : 0.045
    label.style.opacity = enabled ? 1 : 0.45
  })
  refresh()
}
export function toggleAreas() {
  areas.visible = !areas.visible
  refresh()
  return areas.visible
}
export function wide(k) {
  projection(false)
  home(k, true)
  controls.target.set(40 * k, 0, -20 * k)
  cam.position.copy(controls.target).add(new T.Vector3(0, 700, 0.001))
  cam.zoom = Math.min(cam.top / 450, cam.right / 680) / k
  cam.updateProjectionMatrix()
  controls.update()
  refresh()
}
const wire = new T.MeshBasicMaterial({
  color: 0x165eff,
  transparent: true,
  opacity: 0.56,
})
export function showSlots(arr) {
  clear(guides)
  for (const b of arr) border({ ...b, h: 0 }, 0, 0.15)
  for (const row of batch) row[6] = 0xffffff
  flush(guides, cube, wire, false)
  for (const b of arr) box(b.x, b.y + 0.39, b.z, b.w, 0.045, b.d, 0xffffff)
  markers = flush(guides, cube, fill, false)
  if (markers) markers.userData.items = arr
}
const fill = new T.MeshBasicMaterial({
  color: 0x3989ff,
  transparent: true,
  opacity: 0.21,
  depthWrite: false,
})
const ghost = new T.Mesh(
  cube,
  new T.MeshBasicMaterial({ color: 0x04c793, transparent: true, opacity: 0.7 }),
)
const edgeGeom = new T.EdgesGeometry(cube)
const outlineMesh = new T.LineSegments(
  edgeGeom,
  new T.LineBasicMaterial({ color: 0x008361 }),
)
ghost.add(outlineMesh)
const original = new T.LineSegments(
  edgeGeom,
  new T.LineDashedMaterial({ color: 0x1b4bdd, dashSize: 0.16, gapSize: 0.08 }),
)
original.computeLineDistances()
scene.add(ghost, original)
export function origin(b) {
  original.visible = !!b
  if (b) {
    original.scale.set(b.w, b.h, b.d)
    original.position.set(b.x, 0.3 + b.y + b.h / 2, b.z)
  }
}
origin()
export function preview(b, ok = true) {
  ghost.visible = !!b
  if (b) {
    ghost.material.color.set(ok ? 0x04c793 : 0xff394e)
    outlineMesh.material.color.set(ok ? 0x008361 : 0xbd1535)
    ghost.scale.set(b.w, b.h, b.d)
    ghost.position.set(b.x, 0.3 + b.y + b.h / 2, b.z)
  }
}
preview()
const ray = new T.Raycaster()
export function hit(e, placing) {
  if (!cargo.visible) return
  const r = canvas.getBoundingClientRect()
  ray.setFromCamera(
    {
      x: ((e.clientX - r.x) / r.width) * 2 - 1,
      y: 1 - ((e.clientY - r.y) / r.height) * 2,
    },
    cam,
  )
  const h = ray.intersectObjects(
    placing && markers ? [markers, ...pick] : pick,
    false,
  )[0]
  if (h && (!placing || h.object === markers))
    return h.object.userData.items[h.instanceId]
}
export function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  renderer.setSize(w, h, false)
  const span = Math.max(
    287,
    (454 * h) / (innerWidth <= 760 ? w * 0.92 : Math.max(w - 345, w * 0.68)),
  )
  ortho.top = span / 2
  ortho.bottom = -span / 2
  ortho.right = (span * w) / h / 2
  ortho.left = -ortho.right
  ortho.updateProjectionMatrix()
  perspective.aspect = w / h
  perspective.updateProjectionMatrix()
  controls.minDistance = span / (48 * tangent)
  controls.maxDistance = span / (0.4 * tangent)
}
export function home(k = 1, top = false, b) {
  const restore = cam === perspective
  projection(false)
  resize()
  refresh()
  const shift =
    innerWidth > 760 ? (132 * cam.right * 2) / canvas.clientWidth : -20
  controls.target.set(
    b?.x ?? 180 * k + shift,
    b?.y ?? 0,
    b?.z ?? 93 * k - (top ? 0 : shift * 0.345),
  )
  cam.position
    .copy(controls.target)
    .add(top ? new T.Vector3(0, 700, 0.001) : new T.Vector3(184, 530, 535))
  cam.zoom = b ? 4 : 1 / k
  cam.updateProjectionMatrix()
  controls.update()
  if (restore) projection(true)
}
export function zoom(v) {
  refresh()
  if (cam === perspective) {
    const offset = cam.position.clone().sub(controls.target)
    cam.position.copy(controls.target).add(offset.multiplyScalar(1 / v))
    controls.update()
    return
  }
  cam.zoom = T.MathUtils.clamp(cam.zoom * v, 0.2, 24)
  cam.updateProjectionMatrix()
}
export function pan(active) {
  controls.mouseButtons.LEFT = active ? T.MOUSE.PAN : T.MOUSE.ROTATE
}
const handles = []
let handleBox, activeHandle
export function initHandles(begin) {
  for (const [axis, sign, name] of [
    ['x', 1, 'Sağa'],
    ['x', -1, 'Sola'],
    ['z', 1, 'Aşağı'],
    ['z', -1, 'Yukarı'],
  ]) {
    const node = document.createElement('button')
    node.className = 'copyHandle'
    node.dataset.axis = axis
    node.dataset.sign = sign
    node.hidden = true
    node.title = name + ' kopyala · Sayıyı değiştirmek için sürükle'
    node.setAttribute('aria-label', name + ' kopyala')
    node.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>'
    const handle = { node, axis, sign }
    node.onpointerdown = (e) => begin(e, handle)
    node.onclick = (e) => {
      if (!e.detail && !e.pointerType) begin(null, handle)
    }
    canvas.after(node)
    handles.push(handle)
  }
}
export function showHandles(b, active) {
  handleBox = b
  activeHandle = active
  positionHandles()
  refresh()
}
function positionHandles() {
  const b = handleBox
  if (!b) {
    for (const h of handles) h.node.hidden = true
    return
  }
  const w = canvas.clientWidth / 2,
    h = canvas.clientHeight / 2
  const center = new T.Vector3(b.x, b.y + b.h + 0.3, b.z)
  const c = center.clone().project(cam)
  for (const handle of handles) {
    const { node, axis, sign } = handle
    const p = center.clone()
    p[axis] += (sign * (axis === 'x' ? b.w : b.d)) / 2
    p.project(cam)
    const angle = Math.atan2((c.y - p.y) * h, (p.x - c.x) * w)
    const x = (1 + p.x) * w + 22 * Math.cos(angle),
      y = (1 - p.y) * h + 22 * Math.sin(angle)
    node.hidden = activeHandle
      ? handle !== activeHandle
      : Math.abs(p.z) > 1 ||
        x < 14 ||
        y < 14 ||
        x > 2 * w - 14 ||
        y > 2 * h - 14
    if (node.hidden) continue
    node.classList.toggle('pulling', !!activeHandle)
    node.style.left = x + 'px'
    node.style.top = y + 'px'
    node.style.transform = 'translate(-50%,-50%) rotate(' + angle + 'rad)'
  }
}
const compass = document.querySelector('#north'),
  scale = document.querySelector('#scale')
const vehicles = new T.Group()
scene.add(vehicles)
const fleet = traffic(vehicles)
export const objectsShown = () => cargo.visible
export function showObjects(show) {
  for (const group of [cargo, lamps, paint, vehicles]) group.visible = show
  renderer.shadowMap.needsUpdate = true
  refresh()
}
export function setTraffic(active) {
  const previous = fleet.enabled()
  if (previous !== active) fleet.toggle()
  return previous
}
export function toggleTraffic() {
  return fleet.toggle()
}
let dirty = true
controls.addEventListener('change', () => (dirty = true))
export function refresh() {
  dirty = true
}
new ResizeObserver(() => {
  resize()
  refresh()
}).observe(canvas)
const viewListeners = new Set()
export function viewListener(fn) {
  viewListeners.add(fn)
}
export function screenPoint([x, z]) {
  const p = new T.Vector3(x * land.scale.x, 0.3, z * land.scale.z).project(cam)
  if (Math.abs(p.z) > 1) return null
  return [
    ((p.x + 1) * canvas.clientWidth) / 2,
    ((1 - p.y) * canvas.clientHeight) / 2,
  ]
}
function frame(now = 0) {
  requestAnimationFrame(frame)
  if (!fleet.tick(now, land.scale.x, dirty) && !dirty) return
  dirty = false
  compass.style.transform =
    'rotate(' + (-controls.getAzimuthalAngle() - 0.07) + 'rad)'
  const unit =
    cam === perspective
      ? canvas.clientHeight / (2 * tangent * controls.getDistance())
      : (canvas.clientWidth * cam.zoom) / (2 * cam.right)
  const m =
    [1, 2, 5, 10, 20, 50, 100, 200, 500].find((v) => unit * v >= 44) || 500
  scale.style.width = m * unit + 'px'
  scale.textContent = m + ' m'
  renderer.render(scene, cam)
  for (const fn of viewListeners) fn(cam)
  if (handleBox) positionHandles()
  if (nodes.length) positionVertices()
  sceneLabels.position(
    cam,
    ({ x, y, z }) => new T.Vector3(x, y, z).project(cam),
    cargo.visible,
  )
  stageLabels.forEach(({ label }, i) => {
    label.hidden = !areas.visible
    if (label.hidden) return
    const [x, z] = centres[i]
    const p = new T.Vector3(x * land.scale.x, 3, z * land.scale.x).project(cam)
    label.hidden = Math.abs(p.x) > 0.96 || Math.abs(p.y) > 0.95 || p.z > 1
    label.style.left = (p.x + 1) * 50 + '%'
    label.style.top = (1 - p.y) * 50 + '%'
  })
  if (locator && !locator.tag.hidden) {
    const { tag, pos } = locator
    const p = pos.clone()
    p.y += 6
    p.project(cam)
    tag.style.left = (p.x + 1) * 50 + '%'
    tag.style.top = (1 - p.y) * 50 + '%'
    tag.style.visibility =
      Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.96 && p.z < 1
        ? 'visible'
        : 'hidden'
  }
}
frame()
export function floorPoint(e, height = 0.3) {
  const r = canvas.getBoundingClientRect()
  ray.setFromCamera(
    {
      x: ((e.clientX - r.x) / r.width) * 2 - 1,
      y: 1 - ((e.clientY - r.y) / r.height) * 2,
    },
    cam,
  )
  return ray.ray.intersectPlane(
    new T.Plane(new T.Vector3(0, 1, 0), -height),
    new T.Vector3(),
  )
}
export function inRect(b, a, e) {
  const p = new T.Vector3(b.x, b.y + b.h + 0.3, b.z).project(cam)
  const r = canvas.getBoundingClientRect(),
    x = r.left + ((p.x + 1) * r.width) / 2,
    y = r.top + ((1 - p.y) * r.height) / 2
  return (
    (x - a.clientX) * (x - e.clientX) <= 0 &&
    (y - a.clientY) * (y - e.clientY) <= 0
  )
}
let groupPreview
export function previewGroup(items, ok) {
  if (groupPreview) {
    scene.remove(groupPreview)
    groupPreview.dispose()
    groupPreview = null
  }
  if (items?.length) {
    groupPreview = new T.InstancedMesh(cube, ghost.material, items.length)
    ghost.material.color.set(ok ? 0x04c793 : 0xf23b47)
    items.forEach((b, i) => {
      dummy.position.set(b.x, b.y + b.h / 2 + 0.3, b.z)
      dummy.scale.set(b.w, b.h, b.d)
      dummy.rotation.y = 0
      dummy.updateMatrix()
      groupPreview.setMatrixAt(i, dummy.matrix)
    })
    scene.add(groupPreview)
  } else ghost.material.color.set(0x04c793)
  refresh()
}

import * as T from 'three'
import { scene, refresh } from './scene.js'
const root = new T.Group(),
  lanes = new T.Group(),
  rig = new T.Group(),
  moving = new T.Group()
export function vehiclePosition() {
  return rig.visible ? rig.position : moving.position
}
scene.add(root)
root.add(lanes, rig, moving)
const cube = new T.BoxGeometry(),
  wheel = new T.CylinderGeometry(0.8, 0.8, 0.54, 16)
const mat = new Map()
function material(color) {
  if (!mat.has(color)) mat.set(color, new T.MeshStandardMaterial({ color }))
  return mat.get(color)
}
function piece(parent, x, y, z, w, h, d, color, geom = cube) {
  const m = new T.Mesh(geom, material(color))
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  parent.add(m)
  return m
}
const amber = 0xffad16,
  dark = 0x243555
piece(rig, 0, 1.55, -0.76, 3.9, 1.6, 6.3, amber)
piece(rig, 0, 2, -3.35, 4.1, 2, 1.6, dark)
piece(rig, 1.22, 3.32, -1.25, 1.48, 2.1, 2.15, 0x264969)
piece(rig, 1.22, 4.44, -1.25, 1.73, 0.2, 2.34, amber)
piece(rig, 1.22, 4.61, -1.25, 0.32, 0.24, 0.32, 0xff6022)
for (const sign of [-1, 1]) {
  for (const z of [-2.6, 1.52]) {
    const w = piece(rig, sign * 2, 0.99, z, 1, 1, 1, 0x14213b, wheel)
    w.rotation.z = Math.PI / 2
    piece(rig, sign * 2.28, 0.99, z, 0.08, 0.84, 0.84, amber)
  }
  piece(rig, sign * 1.86, 2.6, 0.45, 0.11, 0.17, 3.2, dark)
}
const boom = piece(root, 0, 0, 0, 1, 1, 1, amber),
  pin = piece(root, 0, 0, 0, 0.6, 0.75, 0.6, dark)
const spread = piece(root, 0, 0, 0, 1, 0.35, 1, dark)
const load = piece(moving, 0, 0, 0, 1, 1, 1, 0x2455ee)
const guideMat = new T.MeshBasicMaterial({
  color: 0x119db1,
  transparent: true,
  opacity: 0.19,
  depthWrite: false,
})
const lineMat = new T.MeshBasicMaterial({
  color: 0x00889b,
  transparent: true,
  opacity: 0.74,
  depthWrite: false,
})
const activeMat = new T.MeshBasicMaterial({ color: 0xff8d18 })
const shade = new T.MeshBasicMaterial({
  color: 0x243657,
  transparent: true,
  opacity: 0.19,
  depthWrite: false,
})
const footprint = new T.Mesh(cube, shade),
  shadeLoad = new T.Mesh(cube, shade)
root.add(footprint, shadeLoad)
const hazard = new T.MeshBasicMaterial({
  color: 0xff6420,
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
})
const restricted = new T.Group()
root.add(restricted)
const beacon = piece(rig, 1.22, 4.71, -1.25, 0.21, 0.2, 0.21, 0xff811e)
const markings = new T.Group()
moving.add(markings)
for (let n = -0.47; n <= 0.48; n += 0.034)
  piece(markings, n, 0.502, 0, 0.012, 0.008, 0.91, 0xc6d0de)
for (const side of [-1, 1])
  for (let n = -0.47; n <= 0.48; n += 0.034)
    piece(markings, n, 0, side * 0.501, 0.01, 0.91, 0.005, 0x425579)
const current = new T.Group()
root.add(current)
function resetGroup(g) {
  for (const mesh of [...g.children]) {
    mesh.dispose?.()
    g.remove(mesh)
  }
}
function stripes(dest, rects, y, mat) {
  if (!rects.length) return
  const mesh = new T.InstancedMesh(cube, mat, rects.length),
    tmp = new T.Object3D()
  rects.forEach(([x, z, w, d], i) => {
    tmp.scale.set(w, 0.024, d)
    tmp.position.set(x, y, z)
    tmp.updateMatrix()
    mesh.setMatrixAt(i, tmp.matrix)
  })
  mesh.renderOrder = mat === activeMat ? 8 : 1
  dest.add(mesh)
}
function segments(b) {
  return b.path.slice(1).map(([x, z], i) => {
    const [a, c] = b.path[i]
    return [(x + a) / 2, (z + c) / 2, Math.abs(x - a), Math.abs(z - c)]
  })
}
export function roads(B) {
  resetGroup(lanes)
  const rows = new Map(),
    lines = new Map()
  for (const b of B) {
    if (b.y || !b.path) continue
    for (const [x, z, w, d] of segments(b)) {
      // Union the travelled envelope on a 1 m raster to avoid overdraw.
      const left = Math.floor(x - (w + b.vehicle[0]) / 2),
        right = Math.ceil(x + (w + b.vehicle[0]) / 2)
      for (
        let j = Math.floor(z - (d + b.vehicle[1]) / 2);
        j < z + (d + b.vehicle[1]) / 2;
        j++
      ) {
        if (!rows.has(j)) rows.set(j, [])
        rows.get(j).push([left, right])
      }
      lines.set([x, z, w, d].join(), [x, z, w + 0.28, d + 0.28])
    }
  }
  const rect = []
  for (const [z, pairs] of rows) {
    pairs.sort((a, b) => a[0] - b[0])
    let [l, r] = pairs[0]
    for (const [x, y] of pairs) {
      if (x > r) {
        rect.push([(l + r) / 2, z + 0.5, r - l, 1])
        l = x
      }
      r = Math.max(r, y)
    }
    rect.push([(l + r) / 2, z + 0.5, r - l, 1])
  }
  stripes(lanes, rect, 0.345, guideMat)
  stripes(lanes, [...lines.values()], 0.37, lineMat)
  refresh()
}
const clip = (x) => Math.max(0, Math.min(1, x))
function follow(b, t) {
  let left = b.length * clip(t)
  for (let i = 1; i < b.path.length; i++) {
    const [x, z] = b.path[i - 1],
      [u, v] = b.path[i],
      d = Math.hypot(u - x, v - z)
    if (d && left <= d)
      return [x + ((u - x) * left) / d, z + ((v - z) * left) / d]
    left -= d
  }
  return b.dock
}
let last
export function animate(event, fraction = 0) {
  const b = event?.b,
    vehicle = !!b?.path
  if (last !== b) {
    resetGroup(current)
    resetGroup(restricted)
    if (vehicle) {
      const [x, z] = b.dock
      stripes(
        restricted,
        [
          [
            (x + b.x) / 2,
            (z + b.z) / 2,
            b.w + Math.abs(x - b.x) + 0.5,
            b.d + Math.abs(z - b.z) + 0.5,
          ],
        ],
        0.41,
        hazard,
      )
    }
    if (vehicle)
      stripes(
        current,
        segments(b).map(([x, z, w, d]) => [x, z, w + 0.85, d + 0.85]),
        0.44,
        activeMat,
      )
    last = b
  }
  for (const o of [rig, boom, spread, pin]) o.visible = vehicle
  footprint.visible = shadeLoad.visible = vehicle
  moving.visible = !!b
  refresh()
  if (!b) return
  const t = event.incoming ? fraction : 1 - fraction
  load.scale.set(b.w, b.h, b.d)
  load.material = material(b.color)
  markings.scale.set(Math.max(b.w, b.d), b.h, Math.min(b.w, b.d))
  markings.rotation.y = b.w < b.d ? Math.PI / 2 : 0
  if (!vehicle) {
    moving.position.set(
      b.x,
      0.3 + b.y + b.h / 2 + 12 * (1 - clip(t * 1.4)),
      b.z,
    )
    return
  }
  const [x, z] = follow(b, Math.min(t / 0.38, (1 - t) / 0.29))
  restricted.visible = t >= 0.36 && t <= 0.73
  beacon.material.emissive.setHex(Math.floor(t * 32) % 2 ? 0xff6a00 : 0)
  const vertical = b.w < b.d
  const angle = vertical
    ? b.x > b.dock[0]
      ? Math.PI / 2
      : -Math.PI / 2
    : b.z > b.dock[1]
      ? 0
      : Math.PI
  rig.rotation.y = angle
  rig.position.set(x, 0.3, z)
  const down = clip((t - 0.48) / 0.075) * clip((0.615 - t) / 0.06)
  const travel = 0.85,
    high = Math.max(2.8, b.y + 1.5)
  const y =
    travel +
    (high - travel) * clip((t - 0.38) / 0.045) * clip((0.71 - t) / 0.045) -
    down * (high - b.y)
  const reach = clip((t - 0.425) / 0.055) * clip((0.665 - t) / 0.05)
  const ox = x + Math.sin(angle) * 3.6,
    oz = z + Math.cos(angle) * 3.6
  const cx = ox + (b.x - ox) * reach,
    cz = oz + (b.z - oz) * reach
  const head = new T.Vector3(cx, y + b.h + 1.28, cz)
  const foot = new T.Vector3(x, 2.8, z).add(
    new T.Vector3(-0.48, 0, -2.2).applyAxisAngle(new T.Vector3(0, 1, 0), angle),
  )
  boom.position.copy(head).lerp(foot, 0.5)
  boom.scale.set(0.72, 0.69, head.distanceTo(foot))
  boom.lookAt(head)
  pin.position.copy(head)
  pin.position.y -= 0.34
  spread.scale.set(b.w * 0.93, 0.3, b.d * 0.93)
  spread.position.set(cx, y + b.h + 0.52, cz)
  moving.position.set(
    t >= 0.555 ? b.x : cx,
    0.3 + (t >= 0.555 ? b.y : y) + b.h / 2,
    t >= 0.555 ? b.z : cz,
  )
  footprint.position.set(x + 0.31, 0.48, z + 0.18)
  footprint.scale.set(vertical ? 7.9 : 4.6, 0.02, vertical ? 4.6 : 7.9)
  shadeLoad.position.set(moving.position.x + 0.6, 0.49, moving.position.z + 0.4)
  shadeLoad.scale.set(b.w, 0.02, b.d)
}
animate()

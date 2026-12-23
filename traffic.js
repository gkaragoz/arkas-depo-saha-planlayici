import { walkways } from './walk.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const rubber = 0x283449,
  glass = 0x294968,
  metal = 0x8896aa,
  amber = 0xffae18,
  white = 0xf8fbff
const material = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.8,
})
function model(type, color) {
  const parts = []
  function part(g, x, y, z, c, angle = 0) {
    g.rotateZ(angle)
    g.translate(x, y, z)
    const rgb = new T.Color(c),
      count = g.attributes.position.count
    const attr = new T.Float32BufferAttribute(new Float32Array(count * 3), 3)
    for (let j = 0; j < count; j++) attr.setXYZ(j, rgb.r, rgb.g, rgb.b)
    g.setAttribute('color', attr)
    parts.push(g)
  }
  const box = (x, y, z, w, h, d, c, a) =>
    part(new T.BoxGeometry(w, h, d), x, y, z, c, a)
  const wheels = (x, r, d) => {
    for (const s of [-1, 1]) {
      part(
        new T.CylinderGeometry(r, r, 0.36, 12).rotateX(Math.PI / 2),
        x,
        r,
        s * d,
        rubber,
      )
      part(
        new T.CylinderGeometry(r * 0.52, r * 0.52, 0.39, 12).rotateX(
          Math.PI / 2,
        ),
        x,
        r,
        s * d,
        metal,
      )
    }
  }
  if (type === 'fork') {
    box(-0.18, 0.68, 0, 2.25, 0.85, 1.22, amber)
    box(-0.8, 1.14, 0, 0.76, 0.43, 1.18, amber)
    box(0, 1.32, 0, 0.57, 0.37, 0.66, rubber)
    for (const s of [-1, 1]) {
      for (const x of [-0.53, 0.57])
        box(x, 1.72, s * 0.53, 0.085, 1.53, 0.09, rubber)
      box(1, 1.59, s * 0.47, 0.15, 3.06, 0.14, rubber)
      box(1.66, 0.35, s * 0.4, 1.42, 0.09, 0.13, metal)
    }
    box(0, 2.45, 0, 1.37, 0.12, 1.31, amber)
    box(1, 2.96, 0, 0.2, 0.17, 1.04, rubber)
    box(1.73, 0.52, 0, 1.22, 0.18, 1.17, 0xa97345)
    box(1.73, 1.04, 0, 1.08, 0.9, 1.09, 0xe3bb80)
    wheels(0.65, 0.38, 0.55)
    wheels(-0.9, 0.31, 0.55)
  } else if (type === 'loader') {
    box(0, 1.02, 0, 4.85, 1.13, 2.26, amber)
    box(-0.51, 2.21, 0, 1.68, 1.62, 1.85, glass)
    box(-0.51, 3.1, 0, 1.92, 0.23, 2, amber)
    box(-1.89, 1.68, 0, 1.12, 0.42, 2.25, amber)
    for (const s of [-1, 1]) {
      box(0.27, 2.15, s * 0.93, 0.12, 1.8, 0.13, amber)
      box(2, 1.4, s * 0.85, 3.14, 0.29, 0.29, amber, -0.39)
    }
    box(3.83, 0.49, 0, 1.25, 0.28, 2.61, rubber)
    box(3.37, 0.95, 0, 0.22, 1.05, 2.61, amber, -0.32)
    wheels(1.58, 0.91, 1.07)
    wheels(-1.65, 0.91, 1.07)
  } else {
    const truck = type === 'semi',
      l = truck ? 12.2 : 5.8,
      x = l / 2 + 1.43
    box(0.71, 0.86, 0, l + 2.9, 0.36, 2.26, rubber)
    box(0, 2.43, 0, l, 2.55, 2.46, truck ? color : white)
    if (truck)
      for (let i = -l / 2 + 0.1; i < l / 2; i += 0.35)
        box(i, 2.46, 0, 0.08, 2.48, 2.5, color)
    box(x, 1.68, 0, 2.4, 1.85, 2.47, truck ? white : color)
    box(x + 0.22, 2.52, 0, 2.01, 0.89, 2.49, glass)
    box(x, 3.12, 0, 2.48, 0.42, 2.53, truck ? white : color)
    box(x + 1.22, 1.3, 0, 0.1, 0.51, 1.59, rubber)
    for (const s of [-1, 1]) {
      box(x + 1.23, 1, s * 0.98, 0.1, 0.26, 0.42, 0xffedac)
      box(-l / 2, 0.93, s * 0.96, 0.13, 0.2, 0.37, 0xe53531)
      box(x + 0.9, 2.32, s * 1.36, 0.21, 0.41, 0.22, rubber)
    }
    wheels(x + 0.31, 0.54, 1.1)
    wheels(-l / 2 + 1.18, 0.54, 1.1)
    if (truck) {
      wheels(-l / 2 + 2.38, 0.54, 1.1)
      wheels(l / 2 - 1, 0.54, 1.1)
    }
  }
  return mergeGeometries(parts)
}
export function traffic(scene) {
  const vehicles = [],
    cache = new Map()
  const paint = [0x3066e5, 0xf37b3b, 0x07a496, 0xffba28, 0xe94b5e]
  function lane(points, count, speed, types, offset = 0) {
    const curve = new T.CatmullRomCurve3(
      points.map(([x, z]) => new T.Vector3(x, 0.16, z)),
      false,
      'catmullrom',
      0.22,
    )
    const length = curve.getLength()
    for (let i = 0; i < count; i++) {
      const kind = types[i % types.length],
        color = paint[i % paint.length],
        key = kind + color
      if (!cache.has(key)) cache.set(key, model(kind, color))
      const o = new T.Mesh(cache.get(key), material)
      scene.add(o)
      const shadow = new T.Mesh(
        new T.PlaneGeometry(
          kind === 'semi' ? 15 : kind === 'fork' ? 3 : 8,
          kind === 'fork' ? 1.6 : 2.8,
        ),
        new T.MeshBasicMaterial({
          color: 0x253654,
          transparent: true,
          opacity: 0.19,
          depthWrite: false,
        }),
      )
      shadow.rotation.x = -Math.PI / 2
      shadow.position.set(kind === 'fork' ? 0.5 : 1.15, 0.06, 0.29)
      o.add(shadow)
      vehicles.push({
        o,
        curve,
        rate: speed / length,
        phase: (i + offset) / count,
      })
    }
  }
  const local = [
    [-630, 186],
    [-339, 181],
    [-165, 180],
    [118, 181],
    [186, 181],
    [365, 219],
    [383, 218],
    [394, 211],
    [402, 191],
  ]
  const motorway = [
    [-510, -444],
    [-210, -320],
    [5, -246],
    [380, -132],
    [850, 10],
  ]
  function loop(p, delta) {
    const side = (d) => p.map(([x, z]) => [x, z + d])
    return [...side(delta), ...side(-delta).reverse()]
  }
  lane(
    loop(local, 2.42),
    19,
    6.7,
    ['semi', 'truck', 'semi', 'truck', 'semi'],
    0.26,
  )
  lane(loop(motorway, 5), 35, 19, ['truck', 'semi', 'truck'], 0.36)
  lane(
    loop(
      [
        [-141, 146],
        [-42, 146],
        [72, 146],
      ],
      1.15,
    ),
    4,
    2.1,
    ['fork'],
    0.2,
  )
  lane(
    loop(
      [
        [121, 195],
        [164, 195],
        [258, 213],
        [301, 222],
      ],
      2.6,
    ),
    4,
    2.8,
    ['loader', 'fork'],
    0.42,
  )
  lane(
    [
      [-170, -21],
      [-170, 94],
      [-170, 168],
      [-161, 168],
      [-161, 94],
      [-161, -21],
    ],
    4,
    4,
    ['truck', 'semi'],
    0.25,
  )
  const walk = walkways(scene)
  let time = 0,
    last = 0,
    enabled = true
  return {
    enabled: () => enabled,
    toggle() {
      enabled = !enabled
      return enabled
    },
    tick(now, k, force) {
      if (!enabled && !force) {
        last = now
        return false
      }
      if (!force && now - last < 32) return false
      if (enabled) time += Math.min(0.1, (now - last) / 1000)
      last = now
      walk(time, k)
      for (const { o, curve, rate, phase } of vehicles) {
        const pos = (phase + rate * time) % 1
        const p = curve.getPointAt(pos),
          t = curve.getTangentAt(pos)
        o.position.set(p.x * k, p.y, p.z * k)
        o.rotation.y = -Math.atan2(t.z, t.x)
      }
      return true
    },
  }
}

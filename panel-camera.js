import { footprint } from './layout.js'

export const isPanel = (type) => type === 'small' || type === 'large'

// Work in metres. Intersect a sightline with each obstacle in its local XZ axes.
function obstructs(o, x, y, z, dx, dy, dz) {
  if (o.top <= y) return false
  const a = (x - o.x) * o.c + (z - o.z) * o.s
  const b = (z - o.z) * o.c - (x - o.x) * o.s
  const u = dx * o.c + dz * o.s
  const v = dz * o.c - dx * o.s
  let near = 0,
    far = Math.min(1, (o.top - y) / dy)
  for (const [p, d, r] of [
    [a, u, o.rx],
    [b, v, o.rz],
  ]) {
    if (Math.abs(d) < 1e-8) {
      if (Math.abs(p) > r) return false
    } else {
      const t0 = (-r - p) / d,
        t1 = (r - p) / d
      near = Math.max(near, Math.min(t0, t1))
      far = Math.min(far, Math.max(t0, t1))
      if (near > far) return false
    }
  }
  return true
}

export function panelCamera(boxes, posts, k) {
  const obstacles = []
  const panels = new Map()
  function add({ x, z, w, d, angle = 0 }, top, id) {
    obstacles.push({
      x,
      z,
      rx: w / 2 + 0.04,
      rz: d / 2 + 0.04,
      top: top + 0.4,
      c: Math.cos(angle),
      s: Math.sin(angle),
      id,
    })
  }
  for (const box of boxes) add(box, box.y + box.h)
  for (const post of posts) {
    const [, , h, id, type] = post
    if (type === 'road') continue
    const rect = footprint(post, k)
    add(rect, h, id)
    if (isPanel(type)) panels.set(id, { ...rect, h })
  }
  const views = new Map()
  function view(id, previous) {
    if (views.has(id)) return views.get(id)
    const { x, z, w, d, angle, h } = panels.get(id)
    const width = Math.max(24, 2 * Math.hypot(w, d) + 3 * h)
    const y = 0.3 + h / 2
    const nearby = obstacles.filter(
      (o) =>
        o.id !== id &&
        Math.abs(x - o.x) + Math.abs(z - o.z) < 2 * (width + o.rx + o.rz),
    )
    const probes = [[0, 0]]
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        probes.push([
          i * w * 0.42 * Math.cos(angle) - j * d * 0.42 * Math.sin(angle),
          i * w * 0.42 * Math.sin(angle) + j * d * 0.42 * Math.cos(angle),
        ])
    // Try a lateral move first. Only rise towards a plan view in tight aisles.
    for (const pitch of [0.69, 0.94, 1.2, 1.42, 1.54]) {
      const offsets = [
        0.32,
        -0.32,
        0.76,
        -0.76,
        1.2,
        -1.2,
        1.57,
        -1.57,
        2.1,
        -2.1,
        Math.PI,
      ]
      if (previous?.pitch === pitch) offsets.unshift(previous.heading + angle)
      for (const offset of offsets) {
        const heading = offset - angle
        const dx = width * Math.cos(pitch) * Math.sin(heading)
        const dz = width * Math.cos(pitch) * Math.cos(heading)
        const dy = width * Math.sin(pitch)
        if (
          nearby.some((o) =>
            probes.some(([u, v]) =>
              obstructs(o, x + u, 0.3 + h * 0.25, z + v, dx - u, dy, dz - v),
            ),
          )
        )
          continue
        const pose = { width, pitch, heading, y }
        views.set(id, pose)
        return pose
      }
    }
    const overhead = { width, pitch: Math.PI / 2 - 0.001, heading: 0, y }
    views.set(id, overhead)
    return overhead
  }
  // Ease above roofs along the pan, including those between two clear endpoints.
  function clearance(x, z) {
    let height = 0
    for (const o of obstacles) {
      const dx = x - o.x,
        dz = z - o.z
      const gap = Math.max(
        0,
        Math.abs(dx * o.c + dz * o.s) - o.rx,
        Math.abs(dz * o.c - dx * o.s) - o.rz,
      )
      const t = Math.max(0, Math.min(1, (gap - 0.6) / 6))
      height = Math.max(height, (o.top + 1.2) * (1 - t * t * (3 - 2 * t)))
    }
    return height
  }
  return { view, clearance }
}

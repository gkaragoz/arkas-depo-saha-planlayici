import { outline, poles, footprint, intersects } from './layout.js'
import { conflict } from './planning.js'

function inside(x, z, p) {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i],
      [u, v] = p[j]
    if (b > z != v > z && x < a + ((u - a) * (z - b)) / (v - b)) c = !c
  }
  return c
}

// 1 m graph. Each edge is covered by the union of the endpoint
// rectangles expanded an extra half metre in each direction.
export function network(o, fixed, k, posts = poles) {
  const vertical = o.t.w < o.t.d
  const cross = Math.max(o.t.w, o.t.d) + 0.8
  const w = vertical ? o.lane : cross,
    d = vertical ? cross : o.lane
  const W = Math.ceil(400 * k),
    H = Math.ceil(220 * k),
    N = W * H
  const boundary = outline.map((q) => q.map((n) => n * k))
  const gate = Math.round(348 * k) + Math.round(173 * k) * W
  const base = new Int32Array(N).fill(-1)
  const halfX = w / 2 + 0.51,
    halfZ = d / 2 + 0.51
  for (let z = 1; z < H - 1; z++)
    for (let x = 1; x < W - 1; x++) {
      if (
        inside(x - halfX, z - halfZ, boundary) &&
        inside(x + halfX, z - halfZ, boundary) &&
        inside(x - halfX, z + halfZ, boundary) &&
        inside(x + halfX, z + halfZ, boundary)
      )
        base[z * W + x] = 0
    }
  function obstacle(map, b) {
    if (b.angle) {
      const radius = Math.hypot(b.w, b.d) / 2
      for (
        let z = Math.max(0, Math.floor(b.z - radius - halfZ));
        z <= Math.min(H - 1, b.z + radius + halfZ);
        z++
      )
        for (
          let x = Math.max(0, Math.floor(b.x - radius - halfX));
          x <= Math.min(W - 1, b.x + radius + halfX);
          x++
        )
          if (intersects(b, { x, z, w: 2 * halfX, d: 2 * halfZ }))
            map[z * W + x] = -1
      return
    }
    const l = Math.max(0, Math.ceil(b.x - b.w / 2 - halfX)),
      r = Math.min(W, Math.floor(b.x + b.w / 2 + halfX) + 1)
    if (l >= r) return
    for (
      let a = Math.max(0, Math.ceil(b.z - b.d / 2 - halfZ));
      a <= Math.min(H - 1, Math.floor(b.z + b.d / 2 + halfZ));
      a++
    )
      map.fill(-1, a * W + l, a * W + r)
  }
  for (const [x, z] of boundary) obstacle(base, { x, z, w: 0, d: 0 })
  const obstacles = [
    ...fixed.filter((b) => !b.y),
    ...posts
      .filter((p) => !['road', 'bridge'].includes(p[4]))
      .map((p) => footprint(p, k)),
    { x: 116 * k, z: 110 * k, w: 3 * k, d: 94 * k },
    { x: 29 * k, z: 1.3 * k, w: 49 * k, d: 2 * k },
  ]
  for (const b of obstacles) obstacle(base, b)
  const queue = new Int32Array(N)
  return function solve(bays) {
    const links = base.slice(),
      dist = new Int32Array(N)
    for (const b of bays) obstacle(links, b)
    if (links[gate]) return []
    links[gate] = gate
    queue[0] = gate
    let head = 0,
      tail = 1
    const delta = [-1, 1, W, -W]
    while (head < tail) {
      const a = queue[head++]
      for (const step of delta) {
        const x = a + step
        if (links[x] === 0) {
          links[x] = a
          dist[x] = dist[a] + 1
          queue[tail++] = x
        }
      }
    }
    const reachable = []
    for (const b of bays) {
      let n = b.dock[0] + W * b.dock[1]
      if (!(links[n] > 0)) continue
      // Keep the lateral transfer sweep clear between the dock and the stack.
      const sweep = {
        x: (b.x + b.dock[0]) / 2,
        z: (b.z + b.dock[1]) / 2,
        w: b.w + Math.abs(b.x - b.dock[0]),
        d: b.d + Math.abs(b.z - b.dock[1]),
      }
      if (
        obstacles.some((a) => conflict(sweep, a)) ||
        bays.some((a) => a !== b && conflict(sweep, a))
      )
        continue
      const path = [],
        length = dist[n]
      let dir = 0
      while (n !== gate) {
        const next = links[n]
        if (next - n !== dir) path.push([n % W, Math.floor(n / W)])
        dir = next - n
        n = next
      }
      path.push([gate % W, Math.floor(gate / W)])
      reachable.push({ ...b, path: path.reverse(), length, vehicle: [w, d] })
    }
    return reachable
  }
}
// Rebuild routes after edits or import. A stack with no accessible side
// remains on the ground throughout playback and blocks other routes.
export function accessible(list, k, posts) {
  const ground = list.filter((b) => !b.y),
    profiles = new Map(),
    routes = new Map()
  const key = (b) => b.x + ':' + b.z
  const tooHigh = new Set(list.filter((b) => b.y + b.h > 12).map(key))
  for (const b of ground) {
    const long = Math.max(b.w, b.d),
      short = Math.min(b.w, b.d)
    if (
      tooHigh.has(key(b)) ||
      long > 12.2 ||
      long < 5 ||
      short > 2.6 ||
      b.h > 3
    )
      continue
    const lane = b.vehicle?.[b.w < b.d ? 0 : 1]
    const width = Number.isFinite(lane) && lane >= 10 && lane <= 22 ? lane : 11
    const id = [b.w, b.d, width].join(',')
    if (!profiles.has(id)) profiles.set(id, { t: b, lane: width, bays: [] })
    profiles.get(id).bays.push(b)
  }
  for (const o of profiles.values()) {
    const vertical = o.t.w < o.t.d
    const keep = new Set(o.bays)
    const solve = network(
      o,
      ground.filter((a) => !keep.has(a)),
      k,
      posts,
    )
    for (const sign of [1, -1]) {
      const options = o.bays.map((b) => {
        const u = vertical ? b.z : b.x,
          v = vertical ? b.x : b.z
        const target = v + sign * ((o.lane + Math.min(b.w, b.d)) / 2 + 0.55)
        const line =
          sign > 0 ? Math.ceil(target - 0.1) : Math.floor(target + 0.1)
        return {
          ...b,
          dock: vertical ? [line, Math.round(u)] : [Math.round(u), line],
        }
      })
      for (const b of solve(options)) {
        if (!routes.has(key(b)) || routes.get(key(b)).length > b.length)
          routes.set(key(b), b)
      }
    }
  }
  return list.map((b) => {
    const { path, dock, vehicle, length, ...rest } = b
    const found = routes.get(key(b))
    return found
      ? {
          ...rest,
          path: found.path,
          dock: found.dock,
          vehicle: found.vehicle,
          length: found.length,
        }
      : rest
  })
}

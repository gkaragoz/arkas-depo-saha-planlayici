import { anchor, validAreas } from './area-model.js'
import { groupsFor } from './film-groups.js'
import { planModel, corners } from './pdf-model.js'
import { perimeterGap } from './simple-sheet.js'
import { striped, validPosts } from './layout.js'
import { regions } from './survey.js'
export const fps = 24
export function typeName(b) {
  const L = Math.max(b.w, b.d),
    W = Math.min(b.w, b.d)
  if (Math.abs(W - 2.438) < 0.001) {
    if (Math.abs(L - 12.192) < 0.001 && Math.abs(b.h - 2.896) < 0.001)
      return '40′ HC'
    if (Math.abs(L - 12.192) < 0.001 && Math.abs(b.h - 2.591) < 0.001)
      return '40′ DC'
    if (Math.abs(L - 6.058) < 0.001 && Math.abs(b.h - 2.591) < 0.001)
      return '20′ DC'
  }
  return 'Özel ' + L + ' × ' + W + ' × ' + b.h + ' m'
}
function contains([x, y], p) {
  return (
    p.filter(([u, v], j) => {
      const [w, h] = p[(j + 1) % p.length]
      return v > y != h > y && x < u + ((w - u) * (y - v)) / (h - v)
    }).length %
      2 ===
    1
  )
}
function overlaps(a, b) {
  return (
    a.some((p) => contains(p, b)) ||
    b.some((p) => contains(p, a)) ||
    perimeterGap(a, b) < 1e-6
  )
}
export function filmPlan(data, framesPerStack = 4) {
  const { B, k, posts = [], bounds = striped, stages = regions } = data
  if (
    !Array.isArray(B) ||
    !Number.isFinite(k) ||
    k < 0.8 ||
    k > 1.2 ||
    !validPosts(posts, k) ||
    !Array.isArray(stages) ||
    stages.length !== 4 ||
    ![bounds, ...stages].every(
      (p) =>
        Array.isArray(p) &&
        p.length >= 3 &&
        p.every(
          (a) =>
            Array.isArray(a) &&
            a.length === 2 &&
            a.every((n) => Number.isFinite(n) && Math.abs(n) < 10000),
        ),
    ) ||
    !B.every(
      (b) =>
        [b.x, b.y, b.z, b.h, b.w, b.d].every(Number.isFinite) &&
        Math.min(b.h, b.w, b.d) > 0 &&
        Number.isSafeInteger(b.id) &&
        /^#[a-f0-9]{6}$/i.test(b.color),
    )
  )
    throw Error('Geçersiz saha planı')
  const mm = (n) => Math.round(n * 1000) / 1000
  const m = planModel({
    B: B.map((b) => ({ ...b, x: mm(b.x), z: mm(b.z), y: mm(b.y) })),
    k,
    posts,
    postLabels: data.postLabels,
    bounds,
    stages,
  })
  let overlapsCount = 0
  for (const b of m.stacks) {
    const heights = new Set()
    for (const item of b.items) {
      item.overlap = heights.has(item.y)
      if (item.overlap) overlapsCount++
      heights.add(item.y)
      item.tier = heights.size
    }
  }
  const rulers = (data.measures || []).flatMap((p) =>
    p.slice(1).map((b, i) => [p[i], b].map((a) => a.map((n) => n * k))),
  )
  const site = m.boundaries[0].p
  const zones = m.boundaries.slice(2).map(({ p, name }, i) => ({
    p,
    name,
    i,
    stacks: [],
    types: new Map(),
    roads: m.equipment.filter(
      (a) => a.type === 'road' && overlaps(p, corners(a)),
    ),
    edge: Infinity,
    gap: Infinity,
    margin: Infinity,
    levels: 0,
    outside: 0,
  }))
  for (const b of m.stacks) {
    const p = corners(b)
    const dist = (z) => perimeterGap([[b.x, b.z]], z.p)
    const inside = zones.find((z) => contains([b.x, b.z], z.p))
    const zone = inside || zones.reduce((a, c) => (dist(a) <= dist(c) ? a : c))
    if (!inside) zone.outside++
    b.edge = perimeterGap(p, site)
    b.margin = contains([b.x, b.z], zone.p) ? perimeterGap(p, zone.p) : 0
    b.gap = Infinity
    for (const a of m.stacks)
      if (a !== b) {
        const gap = Math.hypot(
          Math.max(0, Math.abs(b.x - a.x) - (b.w + a.w) / 2),
          Math.max(0, Math.abs(b.z - a.z) - (b.d + a.d) / 2),
        )
        if (gap < b.gap) {
          b.gap = gap
          b.neighbor = { x: a.x, z: a.z, w: a.w, d: a.d }
        }
      }
    zone.edge = Math.min(zone.edge, b.edge)
    zone.margin = Math.min(zone.margin, b.margin)
    zone.gap = Math.min(zone.gap, b.gap)
    zone.levels = Math.max(zone.levels, b.items.at(-1).tier)
    zone.stacks.push(b)
    for (const item of b.items) {
      const type = typeName(item)
      zone.types.set(type, (zone.types.get(type) || 0) + 1)
    }
  }
  const guided = framesPerStack === 0
  const boxes = [],
    chapters = []
  let total = 0
  function chapter(name, p, frames, zone) {
    const c = {
      name,
      p,
      start: total,
      end: total + frames,
      zone,
      base: boxes.length,
    }
    chapters.push(c)
    total += frames
    return c
  }
  chapter('Genel bakış', site, 60)
  for (const z of zones) {
    // Complete each footprint from ground to roof, then advance along the same row.
    const remaining = z.stacks.slice()
    z.stacks = []
    let last = { x: 0, z: 0 }
    while (remaining.length) {
      const distance = (b) => Math.hypot(last.x - b.x, last.z - b.z)
      const next = remaining.reduce((a, b) =>
        distance(a) <= distance(b) ? a : b,
      )
      z.stacks.push(next)
      remaining.splice(remaining.indexOf(next), 1)
      last = next
    }
    if (guided) {
      z.groups = groupsFor(z, site, m.stacks)
      z.stacks = z.groups.flatMap((g) => g.parts)
    }
    z.items = z.stacks.flatMap((stack) =>
      stack.items.map((item) => ({ item, stack })),
    )
    let base = 0
    for (const stack of z.stacks) {
      stack.offset = base
      base += stack.items.length
    }
    const count = guided ? z.groups.length : z.stacks.length
    const step = guided ? fps * 14 : framesPerStack
    const c = chapter(z.name, z.p, count ? 36 + step * count + 60 : 72, z)
    c.step = step
    boxes.push(...z.items)
  }
  chapter('Tamamlanan saha', site, 84)
  return {
    guided,
    areaLabels: validAreas(data.areas)
      ? data.areas
          .filter((a) => a.label?.trim())
          .map((a) => ({
            label: a.label,
            point: anchor(a.rings).map((n) => n * k),
          }))
      : [],
    m,
    site,
    rulers,
    zones,
    boxes,
    chapters,
    total,
    overlapsCount,
  }
}
export function frameAt(film, frame) {
  const t = Math.max(0, Math.min(film.total - 1, Math.floor(frame)))
  const c = film.chapters.find((a) => t < a.end),
    z = c.zone
  const step = z ? Math.floor((t - c.start - 36) / c.step) : -1
  const active = (z?.groups || z?.stacks)?.[step] ?? null
  const done = active ? active.offset : step < 0 ? 0 : z.items.length
  const f = active ? (t - c.start - 36 - step * c.step) / (c.step - 1) : 0
  return {
    c,
    z,
    done,
    active,
    count: c.base + done,
    fraction: f,
    lift: active
      ? 7 *
        (1 - Math.min(1, film.guided ? Math.max(0, (f - 0.075) / 0.065) : f)) **
          2
      : 0,
    t,
  }
}

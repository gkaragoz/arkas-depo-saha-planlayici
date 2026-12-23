import { outline, footprint, gridCells, fits, yard } from './layout.js'
import { metrics } from './survey.js'

export const number = (n, d = 3) =>
  Number.isFinite(n)
    ? (Math.abs(n) < 0.5 * 10 ** -d ? 0 : n).toLocaleString('tr-TR', {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      })
    : '-'
export const deg = (a) =>
  number(((((a * 180) / Math.PI) % 360) + 360) % 360, 2) + '°'
// Neighbours must overlap transversely, so diagonal corners do not count.
export function clearances(a, stacks) {
  const result = [null, null, null, null]
  for (const b of stacks) {
    if (a === b) continue
    const dx = b.x - a.x,
      dz = b.z - a.z
    const gx = Math.abs(dx) - (a.w + b.w) / 2,
      gz = Math.abs(dz) - (a.d + b.d) / 2
    const i = gz < -1e-6 ? (dx < 0 ? 0 : 1) : gx < -1e-6 ? (dz < 0 ? 2 : 3) : -1
    if (i === -1) continue
    const distance = Math.max(0, i < 2 ? gx : gz)
    if (!result[i] || distance < result[i].distance)
      result[i] = { key: b.key, distance }
  }
  return result
}
export function corners({ x, z, w, d, angle = 0 }) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => [
    x + (i * w * c) / 2 - (j * d * s) / 2,
    z + (i * w * s) / 2 + (j * d * c) / 2,
  ])
}
export const palette = [
  '#17324c',
  '#2162d2',
  '#4284ce',
  '#008c79',
  '#8361b0',
  '#c4771f',
]
export const types = {
  bridge: ['T', 'Araç kantarı', '#f09059'],
  fence: ['Ç', 'Tel çit', '#146d61'],
  building: ['B', 'Bina', '#8ac5cd'],
  office: ['O', 'Konteyner ofis', '#f3bc65'],
  small: ['P', 'Küçük pano', '#ffda3d'],
  large: ['P', 'Büyük pano', '#ffda3d'],
  road: ['Y', 'Araç yolu', '#cbd4de'],
  lamp: ['D', 'Aydınlatma direği', '#234666'],
  walk: ['W', 'Yaya yolu', '#54bb9c'],
}
export const pad = (n) => String(n).padStart(2, '0')
const tile = (x, z) => [Math.floor((x + 10) / 160), Math.floor((z + 10) / 80)]
const code = ([i, j]) => 'D-' + String.fromCharCode(65 + i) + (j + 1)
export function planModel({
  B,
  k,
  sample,
  posts,
  bounds,
  stages,
  grid,
  postLabels = {},
}) {
  const boundaries = [outline, bounds, ...stages].map((points, i) => {
    const p = yard(k, points)
    const [area, length] = metrics(p)
    return {
      p,
      name: [
        'Saha sınırı',
        'İç alan',
        '1. Etap',
        '2. Etap',
        '3. Etap',
        '4. Etap',
      ][i],
      id: ['S', 'İ', 'E1', 'E2', 'E3', 'E4'][i],
      area: Math.abs(area),
      length,
      color: palette[i],
    }
  })
  const equipment = posts.map((p) => ({
    ...footprint(p, k),
    label:
      typeof postLabels?.[p[3]] === 'string'
        ? postLabels[p[3]].trim().slice(0, 70)
        : '',
    floors: p[4] === 'building' ? p[8] : undefined,
    type: p[4] || 'lamp',
    id: p[3],
    h: p[2],
  }))
  // Geometry matches the static meshes in scene.js and walk.js.
  for (const [x, z, w, d, angle, type, id, h] of [
    [29, 1.28, 44, 1.94, 0, 'walk', 1, null],
    [116, 110, 87, 1.94, Math.PI / 2, 'walk', 2, null],
  ]) {
    equipment.push({
      x: x * k,
      z: z * k,
      w: w * k,
      d: d * k,
      angle,
      type,
      id,
      h,
    })
  }
  const tiles = new Map()
  function register(a) {
    const ij = tile(a.x, a.z),
      ref = code(ij)
    tiles.set(ref, { ref, x: ij[0] * 160 + 70, z: ij[1] * 80 + 30 })
    return ref
  }
  for (const a of equipment) {
    const [prefix, name, color] = types[a.type]
    Object.assign(a, {
      key: prefix + a.id,
      name: a.floors ? name + ' · ' + a.floors + ' kat' : name,
      color,
      ref: register(a),
    })
  }
  const columns = new Map()
  for (const b of B) {
    const key = b.x + ',' + b.z
    if (!columns.has(key)) columns.set(key, [])
    columns.get(key).push({ ...b, key: 'K' + b.id, ref: register(b) })
  }
  const stacks = Array.from(columns.values())
    .map((items) => {
      items.sort((a, b) => a.y - b.y)
      items.forEach((a, i) => {
        a.tier = i + 1
        a.base = items[0].key
      })
      return { ...items[0], items, color: items.at(-1).color }
    })
    .sort((a, b) => a.ref.localeCompare(b.ref) || a.z - b.z || a.x - b.x)
  const cells = []
  const useGrid =
    grid &&
    [grid.w, grid.d].every((n) => n >= 1 && n <= 50) &&
    grid.gap >= 0 &&
    grid.gap <= 50
  if (useGrid) {
    const p = boundaries[1].p,
      mask = grid.stage >= 0 ? boundaries[grid.stage + 2]?.p : null
    gridCells(grid, grid.gap, k, null, p, (x, z) => {
      const cell = { x, z, w: grid.w, d: grid.d }
      if (fits(cell, p, posts) && (!mask || fits(cell, mask, [])))
        cells.push(cell)
    })
  }
  const points = [
    ...boundaries.flatMap((b) => b.p),
    ...equipment.flatMap(corners),
    ...stacks.flatMap(corners),
  ]
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1])
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...zs),
    bottom = Math.max(...zs)
  const scale = [1000, 1250, 1500, 2000, 2500, 5000].find(
    (s) =>
      ((right - left) * 1000) / s < 365 && ((bottom - top) * 1000) / s < 179,
  )
  const site = { x: (left + right) / 2, z: (top + bottom) / 2, scale }
  return {
    boundaries,
    stacks,
    equipment,
    cells,
    grid: useGrid ? grid : null,
    site,
    tiles: [...tiles.values()].sort((a, b) => a.ref.localeCompare(b.ref)),
    sample,
    k,
    count: B.length,
  }
}

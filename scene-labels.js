// One anchor for a connected run of equally labelled stacks. Keep copies in
// distant parts of the yard separate, even if their label text is identical.
export function cargoLabels(boxes, details = false) {
  const columns = new Map(),
    names = new Map()
  for (const b of boxes) {
    const key = b.x + ',' + b.z
    if (!columns.has(key))
      columns.set(key, {
        x: b.x,
        z: b.z,
        w: b.w,
        d: b.d,
        top: 0,
        items: [],
        labels: new Set(),
      })
    const s = columns.get(key)
    s.items.push(b)
    s.top = Math.max(s.top, b.y + b.h)
    for (const text of [b.stackLabel, b.label])
      if (typeof text === 'string' && text.trim()) s.labels.add(text.trim())
  }
  for (const column of columns.values())
    for (const name of column.labels) {
      if (!names.has(name)) names.set(name, [])
      names.get(name).push(column)
    }
  const result = []
  for (const [text, items] of names) {
    const left = (b) => b.x - b.w / 2
    items.sort((a, b) => left(a) - left(b))
    const root = items.map((_, i) => i)
    function find(i) {
      while (i !== root[i]) i = root[i] = root[root[i]]
      return i
    }
    for (let i = 0; i < items.length; i++) {
      const a = items[i]
      for (let j = i + 1; j < items.length; j++) {
        const b = items[j],
          dx = Math.max(0, left(b) - a.x - a.w / 2)
        if (dx > 2.55) break
        const dz = Math.max(0, Math.abs(a.z - b.z) - (a.d + b.d) / 2)
        if (dx * dx + dz * dz <= 2.55 ** 2) root[find(j)] = find(i)
      }
    }
    const groups = new Map()
    items.forEach((b, i) => {
      const id = find(i)
      if (!groups.has(id)) groups.set(id, [])
      groups.get(id).push(b)
    })
    for (const group of groups.values()) {
      const mid = (axis, size) =>
        (Math.min(...group.map((b) => b[axis] - b[size] / 2)) +
          Math.max(...group.map((b) => b[axis] + b[size] / 2))) /
        2
      const items = group.flatMap((b) => b.items)
      const kind = items.some(
        (b) => typeof b.stackLabel === 'string' && b.stackLabel.trim() === text,
      )
        ? 'stack'
        : 'box'
      const key =
        kind +
        ':' +
        Math.min(
          ...items
            .filter(
              (b) =>
                String(
                  (kind === 'stack' ? b.stackLabel : b.label) ?? '',
                ).trim() === text,
            )
            .map((b) => b.id),
        )
      const extent = (axis, size) =>
        Math.max(...group.map((b) => b[axis] + b[size] / 2)) -
        Math.min(...group.map((b) => b[axis] - b[size] / 2))
      result.push({
        ...(details
          ? {
              key,
              ids: items.map((b) => b.id),
              w: extent('x', 'w'),
              d: extent('z', 'd'),
            }
          : {}),
        text,
        x: mid('x', 'w'),
        z: mid('z', 'd'),
        y: Math.max(...group.map((b) => b.top)) + 0.3,
        count: group.length,
      })
    }
  }
  return result.sort((a, b) => b.count - a.count)
}

// Older plans have no batch ID. Match the same connected components as the scene.
export function labelTargets(boxes, selected, key, groups) {
  const direct = selected.filter((b) => b[key])
  const targets = new Set(direct)
  const tokens = new Set(direct.map((b) => b[key + 'Batch']).filter(Boolean))
  const legacy = new Set(direct.filter((b) => !b[key + 'Batch']))
  const byId = new Map(boxes.map((b) => [b.id, b]))
  for (const b of boxes)
    if (b[key] && tokens.has(b[key + 'Batch'])) targets.add(b)
  for (const group of groups) {
    const members = group.ids
      .map((id) => byId.get(id))
      .filter((b) => !b[key + 'Batch'] && b[key]?.trim() === group.text)
    if (members.some((b) => legacy.has(b)))
      members.forEach((b) => targets.add(b))
  }
  return { direct, targets: [...targets] }
}

export function createLabels(canvas) {
  const layer = document.createElement('div')
  layer.id = 'sceneLabels'
  canvas.after(layer)
  let cargo = [],
    equipment = [],
    key = ''
  function replace(list, records) {
    for (const r of list) r.node.remove()
    key = ''
    return records.map((r) => {
      const node = document.createElement('span')
      node.textContent = r.text
      if (r.key) node.dataset.cue = r.key
      node.className =
        'lampBadge ' +
        (r.code ? '' : 'named ') +
        (r.active ? 'active ' : '') +
        (r.count ? 'cargoLabel' : '')
      layer.append(node)
      return { ...r, node }
    })
  }
  function position(cam, project, visible) {
    layer.hidden = !visible
    if (!visible) return
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const next = [
      cam.matrixWorld.elements,
      cam.projectionMatrix.elements,
      w,
      h,
    ].join('/')
    if (key === next) return
    key = next
    const occupied = []
    const entries = [...cargo, ...equipment]
    for (const r of entries) {
      const p = project(r)
      r.node.hidden =
        Math.abs(p.z) > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1
      r.cx = ((1 + p.x) * w) / 2
      r.cy = ((1 - p.y) * h) / 2
    }
    for (const r of entries)
      if (!r.node.hidden) {
        r.width = r.node.offsetWidth
        r.height = r.node.offsetHeight
      }
    for (const r of entries) {
      if (r.node.hidden) continue
      const half = r.width / 2,
        hh = r.height / 2
      const x = Math.max(half + 3, Math.min(w - half - 3, r.cx))
      let y = r.cy
      if (!r.code) {
        // Leave a little clearance before returning a displaced label to center.
        for (let i = 0; i < 18; i++) {
          const step = i === 1 ? r.step || 0 : i ? i - 1 : 0
          const margin = !step && r.step ? 8 : 0
          const u =
            r.cy + Math.ceil(step / 2) * (r.height + 4) * (step % 2 ? -1 : 1)
          if (u < hh || u > h - hh) continue
          if (
            !occupied.some(
              (b) =>
                Math.abs(x - b.x) < half + b.half + 4 + margin &&
                Math.abs(u - b.y) < hh + b.hh + 3 + margin,
            )
          ) {
            r.step = step
            y = u
            break
          }
        }
        occupied.push({ x, y, half, hh })
      }
      r.node.style.left = x + 'px'
      r.node.style.top = y + 'px'
      const delta = r.cy - y
      r.node.style.setProperty(
        '--stem',
        Math.max(0, Math.abs(delta) - hh) + 'px',
      )
      r.node.style.setProperty(
        '--edge',
        delta > 0 ? '100%' : 'calc(0% - var(--stem))',
      )
    }
  }
  return {
    timings(numbers) {
      for (const { node, key } of [...cargo, ...equipment]) {
        if (numbers.has(key)) node.dataset.timing = numbers.get(key)
        else delete node.dataset.timing
      }
      key = ''
    },
    setCargo(boxes) {
      cargo = replace(cargo, cargoLabels(boxes, true))
    },
    setEquipment(items) {
      equipment = replace(equipment, items)
    },
    position,
  }
}

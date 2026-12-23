import { outline, footprint } from './layout.js'
import { corners } from './pdf-model.js'
import './ruler.css'
const dist = ([x, z], [a, b]) => Math.hypot(x - a, z - b)
const fmt = (m) =>
  m.toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  }) + ' m'
const length = (p) => p.reduce((s, b, i) => (i ? s + dist(b, p[i - 1]) : 0), 0)
export function normalizeLabels(measures, labels) {
  return measures.map((p, i) =>
    p.slice(1).map((_, j) => {
      const label = labels?.[i]?.[j]
      return typeof label === 'string' ? label.trim().slice(0, 70) : ''
    }),
  )
}
export function validMeasures(lines) {
  return (
    Array.isArray(lines) &&
    lines.every(
      (p) =>
        Array.isArray(p) &&
        p.length >= 2 &&
        p.every(
          (a) =>
            Array.isArray(a) &&
            a.length === 2 &&
            a.every((n) => Number.isFinite(n) && Math.abs(n) <= 10000),
        ),
    )
  )
}
export function createRuler(v, read, save, stop) {
  const el = (id) => document.getElementById(id),
    panel = el('measurePanel'),
    svg = el('measureOverlay'),
    list = el('measureList')
  let hits = []
  let active = false,
    hidden = false,
    selected = -1,
    segment = -1,
    start,
    preview,
    paths = [],
    key = '',
    drawing = false
  const current = () => read().measures[selected] || []
  const last = () => start || current().at(-1)
  function repaint() {
    key = ''
    v.refresh()
  }
  function reset() {
    selected = segment = -1
    start = preview = null
    drawing = false
  }
  function status() {
    const { k } = read(),
      p = current(),
      a = last(),
      delta = preview && a && drawing ? dist(a, preview) * k : 0
    el('measureHelp').textContent = drawing
      ? a
        ? 'Sonraki noktayı seç · Enter ile bitir'
        : 'Başlangıç noktasını seç · Alt ile serbest ölç'
      : 'Haritadaki değeri seçip Del ile sil veya listeden devam et.'
    el('measureStep').textContent = delta
      ? 'Parça ' + fmt(delta)
      : p.length
        ? p.length - 1 + ' parça'
        : a
          ? 'Başlangıç seçildi'
          : 'Zemin mesafesi'
    el('measureTotal').textContent = 'Σ ' + fmt(length(p) * k + delta)
    el('measureBack').disabled = !a
    el('measureEnd').disabled = !drawing
    el('measureHide').textContent = hidden ? 'Göster' : 'Gizle'
  }
  function action(name, title, fn) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = name
    b.title = title
    b.setAttribute('aria-label', title)
    b.onclick = fn
    return b
  }
  const tags = () => normalizeLabels(read().measures, read().measureLabels)
  el('measureLabelDelete').onclick = () => {
    el('measureLabel').value = ''
    el('measureLabelForm').requestSubmit()
  }
  el('measureLabelForm').onsubmit = (e) => {
    e.preventDefault()
    if (selected < 0) return
    const labels = tags(),
      s = el('measureLabel').value.trim()
    if (segment < 0) labels[selected].fill(s)
    else labels[selected][segment] = s
    save(read().measures, labels)
    el('measureLabel').blur()
  }
  function remove(i, j = -1) {
    const lines = read().measures.slice(),
      p = lines[i]
    if (!p) return
    const keep =
      j === -1
        ? []
        : [p.slice(0, j + 1), p.slice(j + 1)].filter((a) => a.length > 1)
    const labels = tags()
    const split =
      j < 0
        ? []
        : [labels[i].slice(0, j), labels[i].slice(j + 1)].filter(
            (a) => a.length,
          )
    labels.splice(i, 1, ...split)
    lines.splice(i, 1, ...keep)
    reset()
    save(lines, labels)
  }
  function choose(i, j = -1, go = false) {
    reset()
    hidden = false
    selected = i
    segment = j
    drawing = go
    sync()
  }
  function sync() {
    panel.hidden = !active
    document.body.classList.toggle('measuring', active)
    el('ruler').classList.toggle('on', active)
    el('ruler').setAttribute('aria-pressed', active)
    repaint()
    if (!active) return
    const { measures, k, B, posts, bounds, stages } = read()
    paths = [
      outline,
      bounds,
      ...stages,
      ...B.filter((b) => !b.y).map((b) =>
        corners(b).map((a) => a.map((n) => n / k)),
      ),
      ...posts.map((p) =>
        corners(footprint(p, k)).map((a) => a.map((n) => n / k)),
      ),
    ]
    if (!v.objectsShown()) paths = [outline, bounds, ...stages]
    if (selected >= measures.length) reset()
    status()
    const captions = tags(),
      rowTags = captions[selected] || []
    el('measureLabelForm').hidden = selected < 0
    const named =
      segment < 0 ? rowTags.filter(Boolean).length : Number(!!rowTags[segment])
    el('measureLabelDelete').hidden = !named
    el('measureLabelDelete').textContent =
      named > 1 ? 'Tüm parça etiketlerini sil (' + named + ')' : 'Etiketi sil'
    el('measureLabel').placeholder =
      segment >= 0
        ? 'Parça etiketi'
        : rowTags.length > 1
          ? 'Tüm parçalara etiket'
          : 'Ölçü etiketi'
    el('measureLabel').value =
      segment >= 0
        ? rowTags[segment] || ''
        : new Set(rowTags).size === 1
          ? rowTags[0]
          : ''
    list.replaceChildren()
    measures.forEach((p, i) => {
      const row = document.createElement('div')
      row.className = 'measureRow' + (selected === i ? ' current' : '')
      row.append(
        action(
          ((new Set(captions[i]).size === 1 && captions[i][0]) ||
            'Ö' + (i + 1)) +
            '   ·   ' +
            fmt(length(p) * k),
          'Ölçü ' + (i + 1),
          () => choose(i),
        ),
        action('Devam', 'Uçtan devam et', () => choose(i, -1, true)),
        action('Sil', 'Zinciri sil', () => remove(i)),
      )
      list.append(row)
      if (selected === i)
        p.slice(1).forEach((b, j) => {
          const r = document.createElement('div')
          r.className = 'measurePart' + (segment === j ? ' current' : '')
          r.append(
            action(
              (captions[i][j] || j + 1 + '. parça') +
                ' · ' +
                fmt(dist(p[j], b) * k),
              'Parça ' + (j + 1),
              () => choose(i, j),
            ),
            action('Sil', 'Parçayı sil', () => remove(i, j)),
          )
          list.append(r)
        })
    })
  }
  function point(e) {
    const hit = v.floorPoint(e)
    if (!hit) return null
    const { k, measures } = read()
    const raw = [hit.x / k, hit.z / k]
    if (raw.some((n) => !Number.isFinite(n) || Math.abs(n) > 10000)) return null
    if (e.altKey || !el('measureSnap').checked) return raw
    const r = v.canvas.getBoundingClientRect(),
      mouse = [e.clientX - r.left, e.clientY - r.top]
    let closest = 10,
      vertex,
      edge,
      edgeDist = 7
    function check(p, closed) {
      p.forEach((a, i) => {
        const q = v.screenPoint(a)
        if (!q) return
        const d = dist(q, mouse)
        if (d < closest) {
          closest = d
          vertex = a
        }
        if (vertex || (!closed && !i)) return
        const b = p[i ? i - 1 : p.length - 1],
          dx = b[0] - a[0],
          dz = b[1] - a[1]
        const t =
          ((raw[0] - a[0]) * dx + (raw[1] - a[1]) * dz) / (dx * dx + dz * dz)
        if (!(t > 0 && t < 1)) return
        const pos = [a[0] + t * dx, a[1] + t * dz],
          screen = v.screenPoint(pos)
        if (screen && dist(screen, mouse) < edgeDist) {
          edge = pos
          edgeDist = dist(screen, mouse)
        }
      })
    }
    measures.forEach((p) => check(p, false))
    paths.forEach((p) => check(p, true))
    return vertex || edge || raw
  }
  function hover(e) {
    if (!drawing || hidden) return
    preview = e && !e.buttons ? point(e) : null
    status()
    repaint()
  }
  function place(e) {
    if (!hidden && (!drawing || !last())) {
      const r = v.canvas.getBoundingClientRect()
      const hit = hits.find(
        ({ cx, py, width }) =>
          Math.abs(cx - e.clientX + r.left) < width / 2 &&
          Math.abs(py - e.clientY + r.top) < 10,
      )
      if (hit) {
        choose(hit.i, hit.j)
        list
          .querySelector('.measurePart.current')
          ?.scrollIntoView({ block: 'nearest' })
        return
      }
    }
    const b = point(e)
    if (!b) return
    hidden = false
    if (!drawing) {
      reset()
      drawing = true
    }
    preview = null
    if (!last()) {
      start = b
      sync()
      return
    }
    if (dist(last(), b) * read().k < 0.001) return
    const lines = read().measures.slice()
    if (start) {
      selected = lines.length
      lines.push([start, b])
      start = null
    } else lines[selected] = [...current(), b]
    const labels = tags()
    if (!labels[selected]) labels[selected] = ['']
    else
      labels[selected].push(
        new Set(labels[selected]).size === 1 ? labels[selected][0] : '',
      )
    if (dist(lines[selected][0], b) < 1e-7) drawing = false
    save(lines, labels)
    list
      .querySelector('.measureRow.current')
      ?.scrollIntoView({ block: 'nearest' })
  }
  function back() {
    if (start) {
      start = null
      preview = null
      sync()
      return
    }
    if (!current().length) return
    const lines = read().measures.slice(),
      p = current()
    const labels = tags()
    if (p.length === 2) {
      labels.splice(selected, 1)
      lines.splice(selected, 1)
      start = p[0]
      selected = -1
    } else {
      lines[selected] = p.slice(0, -1)
      labels[selected].pop()
    }
    segment = -1
    drawing = true
    preview = null
    save(lines, labels)
  }
  function finish() {
    start = preview = null
    drawing = false
    sync()
  }
  el('measureBack').onclick = back
  el('measureClose').onclick = stop
  el('measureEnd').onclick = finish
  el('measureNew').onclick = () => choose(-1, -1, true)
  el('measureHide').onclick = () => {
    hidden = !hidden
    preview = null
    status()
    repaint()
  }
  v.viewListener((cam) => {
    const { measures, k } = read()
    if (hidden || (!measures.length && !start && !preview)) {
      if (svg.childElementCount) svg.replaceChildren()
      hits = []
      key = ''
      return
    }
    const next = [
      cam.matrixWorld.elements,
      cam.projectionMatrix.elements,
      v.canvas.clientWidth,
      v.canvas.clientHeight,
    ].join('/')
    if (key === next) return
    key = next
    hits = []
    let html = '',
      labels = ''
    const occupied = []
    function dot([x, y], color, r = 4) {
      html +=
        '<circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="' +
        r +
        '" fill="' +
        color +
        '" stroke="white" stroke-width="2"/>'
    }
    function line(a, b, color, draft = false, i, j) {
      const p = v.screenPoint(a),
        q = v.screenPoint(b)
      if (!p || !q) return
      const [x, y] = p,
        [u, w] = q
      const coords =
        ' x1="' + x + '" y1="' + y + '" x2="' + u + '" y2="' + w + '"'
      html +=
        '<line' +
        coords +
        ' stroke="white" stroke-width="4.5"/><line' +
        coords +
        ' stroke="' +
        color +
        '" stroke-width="2.3" ' +
        (draft ? 'stroke-dasharray="5 4"' : '') +
        '/>'
      const caption = !draft && read().measureLabels?.[i]?.[j]
      const s = (caption ? caption + ' ' : '') + fmt(dist(a, b) * k),
        width = s.length * 7 + 14,
        cx = (x + u) / 2,
        cy = (y + w) / 2
      let py = cy
      for (
        let i = 1;
        i < 25 &&
        ([p, q].some(
          ([a, b]) => Math.abs(cx - a) < width / 2 + 5 && Math.abs(py - b) < 15,
        ) ||
          occupied.some(
            ([a, b, h]) =>
              Math.abs(cx - a) < (width + h) / 2 + 2 && Math.abs(py - b) < 23,
          ));
        i++
      )
        py = cy + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 24
      occupied.push([cx, py, width])
      if (!draft) hits.push({ cx, py, width, i, j })
      if (py !== cy)
        html +=
          '<line x1="' +
          cx +
          '" y1="' +
          cy +
          '" x2="' +
          cx +
          '" y2="' +
          py +
          '" stroke="' +
          color +
          '"/>'
      labels +=
        '<g transform="translate(' +
        cx +
        ' ' +
        py +
        ')"><rect x="' +
        -width / 2 +
        '" y="-10" width="' +
        width +
        '" height="20" rx="6" fill="' +
        color +
        '" stroke="white"/><text text-anchor="middle" y="4" fill="white">' +
        s
          .replaceAll('&', '&amp;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;') +
        '</text></g>'
    }
    measures.forEach((p, i) => {
      const color = i === selected ? '#1359df' : '#123c58'
      p.slice(1).forEach((b, j) =>
        line(
          p[j],
          b,
          i === selected && segment === j ? '#ce520c' : color,
          false,
          i,
          j,
        ),
      )
      p.forEach((b) => {
        const q = v.screenPoint(b)
        if (q) dot(q, color)
      })
    })
    if (start) {
      const q = v.screenPoint(start)
      if (q) dot(q, '#1359df')
    }
    if (preview && drawing) {
      if (last()) line(last(), preview, '#00775e', true)
      const q = v.screenPoint(preview)
      if (q) dot(q, '#00855c', 6)
    }
    svg.innerHTML = html + labels
  })
  return {
    get active() {
      return active
    },
    open() {
      active = true
      choose(-1, -1, true)
    },
    close() {
      if (active) {
        active = false
        reset()
        sync()
      }
    },
    sync,
    hover,
    place,
    key(e) {
      if (e.key === 'Escape') {
        if (drawing && last()) finish()
        else stop()
      } else if (e.key === 'Enter' && drawing) finish()
      else if (e.key === 'Backspace') back()
      else if (e.key === 'Delete' && !e.repeat && selected >= 0)
        remove(selected, segment)
      else return
      e.preventDefault()
    },
  }
}

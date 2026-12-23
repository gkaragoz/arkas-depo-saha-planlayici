import {
  obstacles,
  breakdown,
  anchor,
  allocate,
  freeSpace,
  fitsFree,
  inside,
  net,
  perimeter,
  translate,
  validShape,
  dist,
  closest,
} from './area-model.js'
import './area.css'
const fmt = (n) =>
  n.toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
export function createAreaTool(view, read, save, stop) {
  const el = (id) => document.getElementById(id),
    svg = el('areaOverlay'),
    panel = el('areaPanel'),
    help = el('areaHelp'),
    adapt = el('areaAdapt')
  let active = false,
    hidden = false,
    mode = '',
    selected = null,
    vertex = null,
    draft = [],
    hovered,
    proposal,
    drag,
    key = ''
  const current = () => proposal || read().areas.find((a) => a.id === selected)
  const nextId = () => Math.max(0, ...read().areas.map((a) => a.id)) + 1
  function refresh() {
    key = ''
    view.refresh()
  }
  function reset() {
    drag = proposal = vertex = selected = hovered = null
    draft = []
    mode = ''
  }
  function begin(next) {
    reset()
    hidden = false
    mode = next
    sync()
    if (mode === 'auto') el('areaTarget').select()
  }
  function point(e) {
    const p = view.floorPoint(e)
    if (!p) return
    const { k, bounds, stages, areas } = read(),
      q = [p.x / k, p.z / k]
    if (q.some((x) => !Number.isFinite(x) || Math.abs(x) >= 10000)) return
    if (e.altKey || mode !== 'draw') return q
    const rect = view.canvas.getBoundingClientRect(),
      cursor = [e.clientX - rect.left, e.clientY - rect.top]
    let score = 9,
      hit
    for (const path of [
      draft,
      bounds,
      ...stages,
      ...areas.flatMap((a) => a.rings),
    ])
      path.forEach((a, i) => {
        const candidates =
          path === draft ? [a] : [a, closest(q, a, path[(i + 1) % path.length])]
        candidates.forEach((b, j) => {
          const projected = view.screenPoint(b)
          if (!projected) return
          const d = dist(cursor, projected) + j * 4
          if (d < score) {
            score = d
            hit = b
          }
        })
      })
    return hit || q
  }
  function shape() {
    if (drag?.preview) return drag.preview
    if (mode === 'draw')
      return [
        hovered && draft.length && !draft.some((a) => dist(a, hovered) < 0.001)
          ? [...draft, hovered]
          : draft,
      ]
    return current()?.rings
  }
  const centers = new WeakMap()
  function gripPoint(rings) {
    if (!centers.has(rings)) centers.set(rings, anchor(rings))
    return centers.get(rings)
  }
  let cache, occupied, sizes
  function stats(rings) {
    const state = read()
    if (
      !cache ||
      cache.B !== state.B ||
      cache.posts !== state.posts ||
      cache.k !== state.k
    ) {
      cache = state
      occupied = obstacles(state)
      sizes = new WeakMap()
    }
    if (!sizes.has(rings)) sizes.set(rings, breakdown(rings, state.k, occupied))
    return sizes.get(rings)
  }
  function values() {
    const rings = shape(),
      k = read().k
    const s =
      rings && rings[0].length >= 3 && validShape(rings)
        ? stats(rings)
        : { gross: 0, excluded: 0, usable: 0 }
    el('areaGross').textContent = fmt(s.gross) + ' m²'
    el('areaBlocked').textContent = fmt(s.excluded) + ' m²'
    el('areaValue').textContent = fmt(s.usable) + ' m²'
    el('areaLength').textContent =
      rings && rings[0].length >= 3
        ? 'Çevre ' + fmt(perimeter(rings, k)) + ' m'
        : draft.length + ' nokta'
  }
  function sync() {
    refresh()
    panel.hidden = !active
    document.body.classList.toggle('areaMode', active)
    el('areaTool').classList.toggle('on', active)
    el('areaTool').setAttribute('aria-pressed', active)
    if (!active) return
    const { areas } = read()
    el('areaDraw').classList.toggle('on', mode === 'draw')
    el('areaAuto').classList.toggle('on', mode === 'auto')
    el('areaRequest').hidden = mode !== 'auto'
    el('areaFinish').hidden = mode !== 'draw' && !proposal
    el('areaFinish').disabled = mode === 'draw' && draft.length < 3
    el('areaFinish').textContent = proposal ? 'Alanı kaydet' : 'Bitir'
    el('areaRemovePoint').hidden = mode === 'draw' ? !draft.length : !vertex
    el('areaRemovePoint').textContent =
      mode === 'draw' ? 'Son noktayı sil' : 'Köşeyi sil'
    el('areaCancel').hidden = !mode && !selected
    el('areaLabelForm').hidden = !selected
    el('areaLabel').value = current()?.label || ''
    el('areaLabelDelete').hidden = !el('areaLabel').value
    el('adaptRow').hidden = !current() || !!proposal
    el('areaHide').textContent = hidden ? 'Göster' : 'Gizle'
    el('areaHeading').textContent = 'Kayıtlı alanlar (' + areas.length + ')'
    const list = el('areaList')
    list.replaceChildren()
    for (const a of areas) {
      const row = document.createElement('div'),
        pick = document.createElement('button'),
        del = document.createElement('button')
      pick.textContent =
        (a.label || 'A' + a.id) +
        '  ·  ' +
        'Net ' +
        fmt(stats(a.rings).usable) +
        ' m²'
      pick.className = a.id === selected ? 'on' : ''
      pick.onclick = () => select(a)
      del.textContent = 'Sil'
      del.title = 'A' + a.id + ' alanını sil'
      del.onclick = () => remove(a.id)
      row.append(pick, del)
      list.append(row)
    }
    values()
    help.textContent =
      mode === 'draw'
        ? 'Noktalara tıkla. İlk noktaya dön veya Bitir’e bas. Alt ile serbest çiz.'
        : proposal
          ? 'Yeşil öneriyi orta noktadan taşı veya köşeleri düzenle. Kaydetmek için Alanı kaydet’e bas.'
          : mode === 'auto'
            ? 'İç sınırda boş yer aranır. Yollar, donatılar, konteynerler ve kayıtlı alanlar hariç tutulur.'
            : selected
              ? 'Ortadan taşı, köşelerden şekillendir. + ile köşe ekle. Seçili köşeyi Del ile sil.'
              : 'Bir alan seç, yeni ölçüm çiz veya hedef m² gir.'
  }
  function select(a) {
    reset()
    hidden = false
    selected = a.id
    adapt.checked = !!a.target
    sync()
  }
  function remove(id) {
    reset()
    save(read().areas.filter((a) => a.id !== id))
  }
  function store(a) {
    reset()
    selected = a.id
    adapt.checked = !!a.target
    const list = read().areas
    save(
      list.some((b) => b.id === a.id)
        ? list.map((b) => (b.id === a.id ? a : b))
        : [...list, a],
    )
  }
  function finish() {
    if (proposal) return store(proposal)
    if (mode !== 'draw') return
    if (!validShape([draft])) {
      help.textContent = 'En az üç farklı nokta seç. Kenarlar kesişmemeli.'
      return
    }
    store({ id: nextId(), rings: [draft] })
  }
  function place(e) {
    const q = point(e)
    if (!q) return
    if (mode === 'draw') {
      if (draft.length >= 3 && dist(q, draft[0]) < 0.001) return finish()
      if (!draft.some((a) => dist(a, q) < 0.001)) draft.push(q)
      hovered = null
      sync()
    } else if (!proposal) {
      const found = read().areas.find((a) => inside(q, a.rings))
      if (found) select(found)
    }
  }
  function hover(e) {
    if (mode !== 'draw') return
    hovered = e && !e.buttons ? point(e) : null
    values()
    refresh()
  }
  function find(e) {
    e.preventDefault()
    const k = read().k,
      target = el('areaTarget').valueAsNumber
    if (!Number.isFinite(target) || target < 0.01) return
    begin('auto')
    try {
      const free = freeSpace(read()),
        rings = allocate(free, target / (k * k))
      if (!rings || !validShape(rings)) {
        help.textContent =
          'Bu ölçüde tek parça yer bulunamadı. En büyük bağlantılı boşluk ' +
          fmt(free.length ? net(free[0], k) : 0) +
          ' m².'
        return
      }
      el('areaTarget').blur()
      proposal = { id: nextId(), target, rings }
      adapt.checked = true
      sync()
      const center = view.screenPoint(anchor(rings))
      if (
        !center ||
        center[0] < 60 ||
        center[0] > view.canvas.clientWidth - 300 ||
        center[1] < 45 ||
        center[1] > view.canvas.clientHeight - 60
      )
        view.home(k, true)
    } catch {
      help.textContent = 'Boşluk hesaplanamadı. Sınırları kontrol et.'
    }
  }
  function accept(rings, manual) {
    const a = current()
    if (!a) return
    const next = { ...a, rings }
    if (!manual) {
      if (adapt.checked || proposal) next.target = stats(rings).usable
      else delete next.target
    }
    if (manual && a.target) {
      next.target = stats(rings).usable
      if (proposal) el('areaTarget').value = next.target.toFixed(2)
    }
    if (proposal) {
      proposal = next
      sync()
    } else {
      const node = vertex
      store(next)
      vertex = node
      sync()
    }
  }
  function removePoint() {
    if (mode === 'draw') {
      draft.pop()
      hovered = null
      sync()
      return
    }
    if (!vertex || !current()) return
    const [r, i] = vertex,
      rings = structuredClone(current().rings)
    if (rings[r].length <= 3) {
      help.textContent = 'En az üç köşe kalmalı.'
      return
    }
    rings[r].splice(i, 1)
    if (
      !validShape(rings) ||
      (current().target && !fitsFree(rings, freeSpace(read(), selected)))
    ) {
      help.textContent = 'Bu köşe silinince sınır geçersiz oluyor.'
      return
    }
    vertex = null
    accept(rings, true)
  }
  svg.onpointerdown = (e) => {
    const handle = e.target.closest('[data-grip]'),
      a = current()
    if (!handle || !active || !a || e.button) return
    e.preventDefault()
    const from = point(e)
    if (!from) return
    const center = handle.dataset.grip === 'center',
      insert = handle.dataset.grip === 'insert'
    const rings = structuredClone(a.rings)
    vertex = center ? null : [+handle.dataset.r, +handle.dataset.i]
    if (insert) {
      const [r, i] = vertex
      const p = rings[r],
        u = p[i],
        v = p[(i + 1) % p.length]
      p.splice(i + 1, 0, [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2])
      vertex[1]++
    }
    const auto = !!proposal || adapt.checked
    drag = {
      id: e.pointerId,
      from,
      center,
      rings,
      grip: anchor(rings),
      auto,
      free: (center ? auto : !!a.target) ? freeSpace(read(), a.id) : null,
      preview: insert ? rings : null,
    }
    svg.setPointerCapture(e.pointerId)
    sync()
  }
  svg.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const d = drag,
      q = point(e)
    if (!q) return
    const dx = q[0] - d.from[0],
      dy = q[1] - d.from[1]
    if (!dx && !dy) {
      d.preview = d.rings
      values()
      refresh()
      return
    }
    try {
      let rings
      if (d.center) {
        rings = translate(d.rings, dx, dy)
        if (
          d.auto &&
          (d.rings.length > 1 ||
            Math.abs(net(d.rings, read().k) - stats(d.rings).usable) >
              0.00001 ||
            !fitsFree(rings, d.free))
        ) {
          rings = allocate(d.free, stats(d.rings).usable / read().k ** 2, [
            d.grip[0] + dx,
            d.grip[1] + dy,
          ])
        }
      } else {
        rings = structuredClone(d.rings)
        const [r, i] = vertex
        rings[r][i][0] += dx
        rings[r][i][1] += dy
      }
      if (
        !rings ||
        !validShape(rings) ||
        (!d.center && d.free && !fitsFree(rings, d.free))
      ) {
        help.textContent = 'Bu konum uygun değil. Son geçerli sınır korunuyor.'
        return
      }
      d.preview = rings
      help.textContent = d.center
        ? 'Alan taşınıyor · Bırakarak onayla.'
        : 'Köşe taşınıyor · Bırakarak onayla.'
      values()
      refresh()
    } catch {
      help.textContent = 'Bu noktada sınır oluşturulamıyor.'
    }
  }
  svg.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const d = drag
    drag = null
    if (d.preview) accept(d.preview, !d.center)
    else sync()
  }
  svg.onlostpointercapture = svg.onpointercancel = () => {
    if (drag) {
      drag = null
      sync()
    }
  }
  function render(cam) {
    const { areas } = read()
    if ((hidden && !mode) || (!areas.length && !active)) {
      svg.replaceChildren()
      return
    }
    const next = [
      cam.matrixWorld.elements,
      cam.projectionMatrix.elements,
      view.canvas.clientWidth,
      view.canvas.clientHeight,
    ].join('/')
    if (key === next) return
    key = next
    let html = ''
    const screen = (p) => view.screenPoint(p)
    const circle = (a, grip, r = 0, i = 0) => {
      const [x, y] = a,
        add = grip === 'insert',
        center = grip === 'center',
        on = !center && !add && vertex?.[0] === r && vertex?.[1] === i
      return (
        '<g data-grip="' +
        grip +
        '" data-r="' +
        r +
        '" data-i="' +
        i +
        '" transform="translate(' +
        x +
        ' ' +
        y +
        ')"><circle r="' +
        (center ? 14 : add ? 8 : 7) +
        '" fill="' +
        (on ? '#dc542c' : center ? '#153c59' : add ? '#fff' : '#008864') +
        '" stroke="' +
        (add ? '#008864' : 'white') +
        '" stroke-width="2"/><text y="4" fill="' +
        (add ? '#008864' : 'white') +
        '">' +
        (center ? '✥' : add ? '+' : '') +
        '</text></g>'
      )
    }
    const ringPath = (p) => 'M' + p.map((a) => a.join(' ')).join('L') + 'Z'
    const selectedArea = current()
    for (const a of [
      ...(hidden ? [] : areas.filter((a) => a !== selectedArea)),
      ...(selectedArea ? [selectedArea] : []),
    ]) {
      const on = active && a === selectedArea,
        rings = (on && drag?.preview) || a.rings
      const pts = rings.map((p) => p.map(screen))
      if (pts.some((p) => p.includes(null))) continue
      const color = on ? '#008665' : '#1860be'
      html +=
        '<path d="' +
        pts.map(ringPath).join('') +
        '" stroke="' +
        color +
        '" stroke-width="' +
        (on ? 3 : 2) +
        '" fill="' +
        color +
        '" fill-opacity="' +
        (on ? 0.26 : 0.13) +
        '" fill-rule="evenodd"/>'
      const q = screen(gripPoint(rings))
      if (!q) continue
      const labelY = on
        ? Math.min(
            q[1] - 38,
            Math.max(q[1] - 96, Math.min(...pts[0].map((a) => a[1])) - 26),
          )
        : q[1]
      const { gross, usable, excluded } = stats(rings)
      const label = (a.label || 'A' + a.id) + ' · Net ' + fmt(usable) + ' m²'
      const extra = excluded >= 0.005 ? 'Brüt ' + fmt(gross) + ' m²' : ''
      const w = Math.max(label.length, extra.length) * 7.5 + 15
      html +=
        '<g transform="translate(' +
        q[0] +
        ' ' +
        labelY +
        ')"><rect x="' +
        -w / 2 +
        '" y="' +
        (extra ? -29 : -12) +
        '" width="' +
        w +
        '" height="' +
        (extra ? 41 : 24) +
        '" rx="7" fill="' +
        color +
        '"/>' +
        (extra
          ? '<text y="-13" fill="white" font-size="11">' + extra + '</text>'
          : '') +
        '<text y="4" fill="white">' +
        label
          .replaceAll('&', '&amp;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;') +
        '</text></g>'
      if (on) {
        pts.forEach((p, r) =>
          p.forEach((u, i) => {
            const v = p[(i + 1) % p.length]
            if (dist(u, v) > 38)
              html += circle(
                [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2],
                'insert',
                r,
                i,
              )
            html += circle(u, 'node', r, i)
          }),
        )
        html += circle(q, 'center')
      }
    }
    if (mode === 'draw' && draft.length) {
      const p = shape()[0].map(screen)
      if (!p.includes(null)) {
        html +=
          '<path d="' +
          ringPath(p) +
          '" stroke="#008665" fill="#00ae75" fill-opacity=".19" stroke-dasharray="6 3" stroke-width="2.5"/>'
        p.forEach(
          ([x, y], i) =>
            (html +=
              '<circle cx="' +
              x +
              '" cy="' +
              y +
              '" r="' +
              (!i ? 8 : 5) +
              '" fill="#008665" stroke="white" stroke-width="2"/>'),
        )
      }
    }
    svg.innerHTML = html
  }
  view.viewListener(render)
  el('areaDraw').onclick = () => begin('draw')
  el('areaAuto').onclick = () => begin('auto')
  el('areaRequest').onsubmit = find
  el('areaTarget').oninput = () => {
    if (proposal) {
      proposal = vertex = null
      sync()
    }
  }
  el('areaFinish').onclick = finish
  el('areaClose').onclick = stop
  el('areaCancel').onclick = () => begin('')
  el('areaRemovePoint').onclick = removePoint
  el('areaLabelDelete').onclick = () => {
    if (selected) store({ ...current(), label: '' })
  }
  el('areaLabelForm').onsubmit = (e) => {
    e.preventDefault()
    if (selected) store({ ...current(), label: el('areaLabel').value.trim() })
  }
  el('areaHide').onclick = () => {
    hidden = !hidden
    if (hidden) reset()
    sync()
  }
  return {
    get active() {
      return active
    },
    sync,
    hover,
    place,
    open(start = !read().areas.length) {
      active = true
      begin(start ? 'draw' : '')
    },
    close() {
      if (active) {
        active = false
        reset()
        sync()
      }
    },
    key(e) {
      if (e.key === 'Escape') {
        if (drag) {
          drag = null
          sync()
        } else if (mode || selected) begin('')
        else stop()
      } else if (e.key === 'Enter') finish()
      else if (e.key === 'Backspace' || e.key === 'Delete') {
        if (e.repeat) return
        if (vertex || mode === 'draw') removePoint()
        else if (selected) remove(selected)
        else if (proposal) begin('auto')
      } else return
      e.preventDefault()
    },
  }
}

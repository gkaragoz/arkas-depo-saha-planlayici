import { anchor, validAreas, obstacles, breakdown } from './area-model.js'
import { Vector3 } from 'three'
function caption(label, value, area = false) {
  const name = typeof label === 'string' ? label.trim() : ''
  return (
    (name ? name + ' ' : '') +
    value.toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: area ? 2 : 3,
    }) +
    (area ? ' m²' : ' m')
  )
}
export function annotations(data, k, posts) {
  const scale = (p) => p.map((n) => n * k)
  const occupied = data.areas?.length ? obstacles({ B: data.B, k, posts }) : []
  const areas = validAreas(data.areas)
    ? data.areas.map((a) => ({
        rings: a.rings.map((p) => p.map(scale)),
        center: scale(anchor(a.rings)),
        text: caption(a.label, breakdown(a.rings, k, occupied).usable, true),
      }))
    : []
  const lines = (data.measures || []).flatMap((p, i) =>
    p.slice(1).map((b, j) => {
      const a = p[j]
      return {
        a: scale(a),
        b: scale(b),
        text: caption(
          data.measureLabels?.[i]?.[j],
          Math.hypot(a[0] - b[0], a[1] - b[1]) * k,
        ),
      }
    }),
  )
  return { areas, lines }
}
// Clip in camera space so a corner behind the camera never flips a polygon.
export function drawMeasures(ctx, cam, marks, badge) {
  const local = ([x, z]) =>
    new Vector3(x, 0.3, z).applyMatrix4(cam.matrixWorldInverse)
  function project(p) {
    const { x, y } = p.clone().applyMatrix4(cam.projectionMatrix)
    return [640 + 640 * x, 360 - 360 * y]
  }
  function clip(path, loop) {
    const pts = path.map(local),
      out = []
    let prev = loop ? pts.at(-1) : pts[0]
    for (const p of pts) {
      if (prev.z <= -cam.near !== p.z <= -cam.near)
        out.push(
          project(prev.clone().lerp(p, (-cam.near - prev.z) / (p.z - prev.z))),
        )
      if (p.z <= -cam.near) out.push(project(p))
      prev = p
    }
    return out
  }
  function stroke(color, width) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  ctx.save()
  ctx.lineJoin = 'round'
  const labels = []
  for (const a of marks.areas) {
    ctx.beginPath()
    for (const ring of a.rings) {
      const pts = clip(ring, true)
      if (pts.length < 3) continue
      ctx.moveTo(...pts[0])
      for (const p of pts.slice(1)) ctx.lineTo(...p)
      ctx.closePath()
    }
    ctx.fillStyle = '#1860be26'
    ctx.fill('evenodd')
    stroke('#ffffffcf', 4)
    stroke('#1860be', 2)
    const center = local(a.center)
    if (center.z <= -cam.near)
      labels.push([a.text, ...project(center), '#1860be'])
  }
  for (const { a, b, text } of marks.lines) {
    const [p, q] = clip([a, b], false)
    if (!q) continue
    ctx.beginPath()
    ctx.moveTo(...p)
    ctx.lineTo(...q)
    stroke('white', 5)
    stroke('#123c58', 2.5)
    for (const pt of [p, q]) {
      ctx.beginPath()
      ctx.arc(...pt, 4, 0, 2 * Math.PI)
      ctx.fillStyle = '#123c58'
      ctx.fill()
      stroke('white', 2)
    }
    labels.push([text, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, '#123c58'])
  }
  for (const [text, x, y, color] of labels) badge(text, x, y, false, color)
  ctx.restore()
}

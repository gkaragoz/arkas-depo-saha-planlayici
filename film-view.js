import { drawBuilding } from './building.js'
import { dimensions } from './film-dimensions.js'
import { explain, explainCamera } from './film-explainer.js'
import * as T from 'three'
import { aerial } from './imagery.js'
import { frameAt, typeName } from './film-model.js'
import { pad } from './pdf-model.js'
const ink = '#122b46',
  muted = '#536d87',
  blue = '#205bec',
  teal = '#00846c',
  white = '#ffffff'
const fmt = (n) =>
  Number.isFinite(n)
    ? n.toLocaleString('tr-TR', { maximumFractionDigits: 3 }) + ' m'
    : '—'
const ease = (f) => {
  const t = Math.min(1, Math.max(0, f))
  return t * t * (3 - 2 * t)
}
const mix = (a, b, f) => a + (b - a) * f
function fit(p) {
  const x = p.map((a) => a[0]),
    z = p.map((a) => a[1])
  const l = Math.min(...x),
    r = Math.max(...x),
    t = Math.min(...z),
    b = Math.max(...z)
  return [(l + r) / 2, (t + b) / 2, Math.max(65, (r - l) * 1.21, (b - t) * 1.6)]
}
function focus(f, c, t) {
  const z = c.zone,
    wide = fit(f.site),
    region = fit(c.p)
  if (!z) return wide
  const trans = ease((t - c.start) / 30)
  return region.map((p, i) => mix(wide[i], p, trans))
}
export async function filmView(f, canvas) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2400)
  const render = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
  })
  render.setSize(930, 720)
  scene.background = new T.Color('#dfe8ef')
  const sun = new T.DirectionalLight(0xfff8e6, 2.1)
  sun.position.set(-100, 160, 80)
  scene.add(sun, new T.HemisphereLight(0xffffff, 0xc3d6f1, 1.85))
  const photo = await aerial()
  photo.scale.setScalar(f.m.k)
  photo.position.multiplyScalar(f.m.k)
  photo.position.y = -0.2
  photo.material.opacity = 1
  photo.material.transparent = false
  photo.material.color.set('#f4f5fa')
  scene.add(photo)
  const cube = new T.BoxGeometry(),
    mat = new T.MeshLambertMaterial()
  function block(x, y, z, w, h, d, color, angle = 0) {
    const o = new T.Mesh(cube, new T.MeshLambertMaterial({ color }))
    o.scale.set(w, h, d)
    o.position.set(x, y + h / 2, z)
    o.rotation.y = -angle
    scene.add(o)
  }
  for (const a of f.m.equipment) {
    const { x, z, w, d, color, angle, type } = a
    if (type === 'lamp') {
      block(x, 0, z, 0.19, a.h, 0.19, ink)
      block(x, a.h, z, 1.6, 0.25, 0.45, white)
    } else if (type === 'road' || type === 'walk') {
      block(x, 0, z, w, 0.07, d, type === 'road' ? '#687783' : teal, angle)
      if (type === 'road')
        for (let s = 2; s < w; s += 5)
          block(
            x + Math.cos(angle) * (s - w / 2),
            0.08,
            z + Math.sin(angle) * (s - w / 2),
            2,
            0.05,
            0.14,
            white,
            angle,
          )
    } else if (type === 'building') drawBuilding(block, a, 0.12)
    else block(x, 0.12, z, w, a.h || 1, d, color, angle)
  }
  const ribs = document.createElement('canvas')
  ribs.width = 256
  ribs.height = 64
  const rc = ribs.getContext('2d')
  rc.fillStyle = '#fff'
  rc.fillRect(0, 0, 256, 64)
  rc.fillStyle = '#c2c8d1'
  for (let i = 5; i < 255; i += 11) rc.fillRect(i, 3, 3, 58)
  rc.strokeStyle = '#64738c'
  rc.lineWidth = 4
  rc.strokeRect(0, 0, 256, 64)
  const tex = new T.CanvasTexture(ribs)
  tex.colorSpace = T.SRGBColorSpace
  mat.map = tex
  const cargo = new T.InstancedMesh(cube, mat, Math.max(1, f.boxes.length)),
    dummy = new T.Object3D()
  cargo.frustumCulled = false
  scene.add(cargo)
  function put(i, lift = 0) {
    const b = f.boxes[i].item
    dummy.position.set(b.x, b.y + b.h / 2 + lift + 0.16, b.z)
    dummy.scale.set(Math.max(b.w, b.d), b.h, Math.min(b.w, b.d))
    dummy.rotation.y = b.d > b.w ? Math.PI / 2 : 0
    dummy.updateMatrix()
    cargo.setMatrixAt(i, dummy.matrix)
    cargo.setColorAt(i, new T.Color(lift ? '#ffb83d' : b.color))
  }
  f.boxes.forEach((_, i) => put(i))
  let prior = []
  const draw = (
    s,
    x,
    y,
    size = 16,
    col = ink,
    bold = 550,
    max = 300,
    align = 'left',
  ) => {
    ctx.font = bold + ' ' + size + 'px "Inter Variable",Arial,sans-serif'
    ctx.fillStyle = col
    ctx.textAlign = align
    ctx.fillText(s, x, y, max)
  }
  function rect(x, y, w, h, c, r = 0) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  function pos([x, z], h = 0.2) {
    const a = new T.Vector3(x, h, z).project(cam)
    return [815 + 465 * a.x, 360 - 360 * a.y]
  }
  function line(p, col, width = 2, fill) {
    ctx.beginPath()
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    if (fill) {
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.lineWidth = width
    ctx.strokeStyle = col
    ctx.stroke()
  }
  function drawFrame(frame) {
    const { c, z, t, active, done, count, lift, fraction } = frameAt(f, frame)
    let [x, y, width] = focus(f, c, t)
    // Ease out to the overview before moving to the next chapter.
    const out = z ? ease((t - c.end + 24) / 24) : 0
    const overview = fit(f.site)
    x = mix(x, overview[0], out)
    y = mix(y, overview[1], out)
    width = mix(width, overview[2], out)
    const guided = active?.parts
    if (guided) [x, y, width] = explainCamera(active, fraction, [x, y, width])
    const end = c === f.chapters.at(-1)
    const angle = 0.14 * Math.sin((Math.PI * t) / f.total)
    let pitch = mix(
      1.14,
      0.82,
      z ? ease((t - c.start) / 36) * ease((c.end - t) / 36) : 0,
    )
    if (guided) {
      const phase = ease(fraction / 0.08) * ease((1 - fraction) / 0.065)
      const heightView =
        ease((fraction - 0.33) / 0.07) * ease((0.71 - fraction) / 0.07)
      pitch = mix(pitch, mix(1.32, 0.67, heightView), phase)
    }
    cam.left = -width / 2
    cam.right = width / 2
    cam.top = (width * 360) / 930
    cam.bottom = -cam.top
    cam.position.set(
      x + 850 * Math.cos(pitch) * Math.sin(angle),
      850 * Math.sin(pitch),
      y + 850 * Math.cos(pitch) * Math.cos(angle),
    )
    cam.lookAt(x, 2 + 4 * ease((1.14 - pitch) / 0.32), y)
    cam.updateProjectionMatrix()
    for (const i of prior) put(i)
    prior = active ? active.items.map((_, i) => count + i) : []
    for (const i of prior) put(i, lift)
    cargo.count = count + prior.length
    const landed = lift === 0 ? prior.length : 0
    cargo.instanceMatrix.needsUpdate = true
    if (cargo.instanceColor) cargo.instanceColor.needsUpdate = true
    render.render(scene, cam)
    ctx.drawImage(render.domElement, 350, 0)
    ctx.save()
    ctx.beginPath()
    ctx.rect(350, 0, 930, 720)
    ctx.clip()
    if (guided) {
      ctx.restore()
      explain({
        g: active,
        t: fraction,
        z,
        site: f.site,
        typeName,
        ctx,
        pos,
        rect,
        draw,
        line,
      })
      rect(350, 714, 930, 6, '#cbd9e9')
      rect(350, 714, (930 * (t + 1)) / f.total, 6, blue)
      return
    }
    const reserved = [],
      badges = []
    for (const a of f.zones) {
      const p = a.p.map((b) => pos(b))
      line(p, '#ffffffbc', 4, '#ffffff05')
      line(
        p,
        z === a ? '#ffbb31' : '#1d4989',
        2,
        z === a ? '#ffbb310a' : '#ffffff02',
      )
      if (!active) {
        const [cx, cy] = pos(fit(a.p))
        if (!z || z === a) {
          reserved.push([cx, cy, 130])
          badges.push(() => {
            rect(cx - 65, cy - 17, 130, 34, ink, 9)
            draw(
              a.name + '  ·  ' + a.items.length,
              cx,
              cy + 6,
              16,
              white,
              700,
              116,
              'center',
            )
          })
        }
      }
    }
    if (active) {
      const b = active.items.at(-1)
      const [cx, cy] = pos([b.x, b.z], b.y + b.h + lift + 0.3)
      line(
        [
          [cx, cy],
          [cx, cy - 28],
        ],
        ink,
        2,
      )
      reserved.push([cx, cy - 41, 108], [cx, cy, 55])
      badges.push(() => {
        rect(cx - 47, cy - 54, 94, 27, ink, 7)
        draw(active.key, cx, cy - 35, 15, white, 750, 86, 'center')
      })
    }
    dimensions({ f, z, active, reserved, pos, line, rect, draw, fmt })
    badges.forEach((fn) => fn())
    ctx.restore()
    rect(0, 0, 350, 720, white)
    rect(0, 0, 350, 6, blue)
    draw('SAHAPLAN   /   KARTEPE DEPO', 24, 43, 15, blue, 800)
    draw(z ? z.name : end ? 'Son yerleşim' : 'Saha planı', 24, 98, 37, ink, 800)
    draw(
      z
        ? active
          ? 'İstif yerleşimi'
          : z.items.length
            ? 'Etap özeti'
            : 'Konteyner planlanmadı'
        : 'Konteyner yerleşim sunumu',
      25,
      126,
      16,
      muted,
    )
    const total = z ? z.items.length : f.boxes.length
    const shown = z ? done + landed : total
    rect(22, 150, 306, 112, '#eaf1ff', 15)
    draw(
      z ? (total ? shown + ' / ' + total : 'Boş alan') : total + ' kayıt',
      39,
      194,
      32,
      blue,
      800,
    )
    draw(z ? 'Yerleşen konteyner' : 'Plandaki konteyner', 39, 219, 15, ink, 600)
    rect(39, 236, 272, 7, '#d1dff6', 4)
    if (total && shown) rect(39, 236, (272 * shown) / total, 7, blue, 4)
    const row = (name, value, y) => {
      draw(name, 25, y, 15, muted, 550, 145)
      draw(value, 325, y, 16, ink, 730, 154, 'right')
      line(
        [
          [25, y + 12],
          [325, y + 12],
        ],
        '#e3eaf3',
        1,
      )
    }
    row('İstif konumu', z ? z.stacks.length : f.m.stacks.length, 297)
    row(
      'En yüksek istif',
      z && !z.levels
        ? '—'
        : (z ? z.levels : Math.max(...f.zones.map((q) => q.levels))) + ' kat',
      336,
    )
    row(
      'Yol genişliği',
      [
        ...new Set(
          (z ? z.roads : f.m.equipment.filter((a) => a.type === 'road')).map(
            (a) => fmt(a.d),
          ),
        ),
      ].join(' / ') || '—',
      375,
    )
    if (z) {
      const b = active || z
      row('Etap sınırına', fmt(b.margin), 414)
      row('Dış sınıra', fmt(b.edge), 453)
      row('En yakın istife', fmt(b.gap), 492)
    } else {
      row('Etap sayısı', 4, 414)
      row('Benzersiz konum / kat', total - f.overlapsCount, 453)
      row('Çakışan kayıt', f.overlapsCount, 492)
    }
    rect(22, 523, 306, 122, ink, 14)
    if (active) {
      const b = active.items[0],
        tiers = active.items.at(-1).tier
      const duplicate = active.items.some((a) => a.overlap)
      draw(
        active.key +
          '   /   ' +
          [...new Set(active.items.map(typeName))].join(' + ') +
          '   /   ' +
          tiers +
          ' kat',
        38,
        554,
        18,
        white,
        750,
        270,
      )
      draw(
        [active.stackLabel, ...active.items.map((a) => a.label)]
          .filter(Boolean)
          .join(' · ') || 'İstif · ' + active.items.length + ' kayıt',
        38,
        583,
        16,
        '#cee1ff',
        550,
        270,
      )
      draw(
        duplicate
          ? 'Aynı konum ve katta kayıt var'
          : fmt(b.w) +
              ' × ' +
              fmt(b.d) +
              ' × ' +
              fmt(active.items.at(-1).y + active.items.at(-1).h),
        38,
        618,
        14,
        duplicate ? '#ffd272' : '#92edd4',
        650,
        270,
      )
    } else {
      const types = z
        ? [...z.types]
        : f.zones.map((a) => [a.name, a.items.length])
      if (!types.length) draw('Boş etap', 38, 590, 21, white, 700)
      const list = types.length
        ? types.slice(
            (Math.floor((t - c.start) / 36) % Math.ceil(types.length / 4)) * 4,
          )
        : []
      list.slice(0, 4).forEach(([name, n], i) => {
        draw(name, 38, 549 + i * 25, 15, '#d1e4fb', 600, 193)
        draw(n + ' adet', 312, 549 + i * 25, 15, white, 750, 80, 'right')
      })
    }
    draw(
      active
        ? 'Mesafeler seçili istif içindir.'
        : z
          ? 'En kısa kenar mesafeleri gösterilir.'
          : 'Plan verisi · Zemin mesafeleri',
      25,
      678,
      14,
      muted,
      550,
    )
    draw(
      z?.outside
        ? z.outside + ' istif en yakın etaba dahil edildi.'
        : 'Kartepe  /  Kocaeli',
      25,
      701,
      13,
      muted,
    )
    rect(372, 21, 248, 40, ink, 10)
    draw(
      pad(f.chapters.indexOf(c) + 1) + '   /   ' + c.name,
      388,
      47,
      16,
      white,
      700,
      218,
    )
    rect(1030, 21, 226, 40, white, 10)
    draw(
      count + landed + ' / ' + f.boxes.length + '  •  Toplam yerleşen',
      1143,
      47,
      15,
      blue,
      760,
      207,
      'center',
    )
    rect(373, 666, 292, 30, '#122b46ed', 8)
    draw(
      'Google Maps  ·  Yaklaşık saha referansı',
      388,
      686,
      13,
      white,
      600,
      270,
    )
    rect(350, 714, 930, 6, '#cbd9e9')
    rect(350, 714, (930 * (t + 1)) / f.total, 6, blue)
  }
  return {
    draw: drawFrame,
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.dispose()
      })
      cargo.dispose()
      render.dispose()
      render.forceContextLoss()
    },
  }
}

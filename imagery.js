import * as T from 'three'

import west from './aerial/west.png'
import east from './aerial/east.png'

// Inverse of survey.js, shifted by (27,34) to the eastern screenshot.
const c = 1 / (0.318 * (1 + 0.08 ** 2)),
  s = 0.08 * c,
  u = 1329 / 2 - (63 + 27),
  v = 897 / 2 - (67 + 34)
async function mosaicImage() {
  const mosaic = document.createElement('canvas')
  mosaic.width = 1329
  mosaic.height = 897
  const ctx = mosaic.getContext('2d')
  // Both supplied screenshots share a pixel grid. Use only their unmarked halves.
  const [left, right] = await Promise.all(
    [west, east].map(async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      return img
    }),
  )
  ctx.drawImage(left, 23, 75, 650, 897, 0, 0, 650, 897)
  ctx.drawImage(right, 650, 0, 679, 897, 650, 0, 679, 897)
  return mosaic
}
let source
function reference() {
  return (source ??= mosaicImage().catch((error) => {
    source = null
    throw error
  }))
}
// Align the same pixels used by the 3D plane with the local X and Z axes.
// Rasterize the base once so jsPDF can reuse it at each sheet's scale.
export async function pdfGround(doc, k, opacity) {
  const photo = await reference()
  const canvas = document.createElement('canvas')
  const left = -60,
    top = -70,
    width = 465,
    height = 345,
    px = 4
  canvas.width = width * px
  canvas.height = height * px
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f4f7fa'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const factor = px / (c * c + s * s)
  ctx.translate(-left * px, -top * px)
  ctx.transform(c * factor, -s * factor, s * factor, c * factor, 0, 0)
  ctx.drawImage(photo, u - photo.width / 2, v - photo.height / 2)
  const jpg = canvas.toDataURL('image/jpeg', 0.94)
  return (pos, fade = 1) => {
    const [x, y] = pos([left * k, top * k]),
      [x2, y2] = pos([(left + width) * k, (top + height) * k])
    doc.saveGraphicsState()
    doc.setGState(new doc.GState({ opacity: opacity * fade }))
    doc.addImage(jpg, 'JPEG', x, y, x2 - x, y2 - y, 'yard-reference')
    doc.restoreGraphicsState()
  }
}
export async function aerial() {
  const mosaic = await reference()
  const map = new T.CanvasTexture(mosaic)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const scale = Math.hypot(c, s)
  const plane = new T.Mesh(
    new T.PlaneGeometry(mosaic.width / scale, mosaic.height / scale).rotateX(
      -Math.PI / 2,
    ),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  plane.rotation.y = Math.atan2(s, c)
  plane.position.set(
    (c * u + s * v) / scale ** 2,
    0.18,
    (c * v - s * u) / scale ** 2,
  )
  plane.renderOrder = -2
  return plane
}
export function imagery(land, paint, refresh) {
  const button = document.querySelector('#satellite'),
    options = document.querySelector('#satOptions'),
    slider = document.querySelector('#satOpacity'),
    state = document.querySelector('#satState')
  let enabled = false,
    plane,
    pending = false
  function update() {
    button.setAttribute('aria-pressed', String(enabled))
    options.hidden = !enabled
    slider.disabled = !plane
    state.textContent = plane ? '%' + slider.value : 'Yükleniyor…'
    if (plane) {
      plane.visible = enabled
      plane.material.opacity = slider.value / 100
      paint.material.opacity = enabled
        ? 0.64 - 0.45 * plane.material.opacity
        : 0.64
      refresh()
    }
  }
  slider.oninput = update
  button.onclick = async () => {
    enabled = !enabled
    update()
    if (!enabled || plane || pending) return
    pending = true
    try {
      plane = await aerial()
      land.add(plane)
      update()
    } catch {
      enabled = false
      button.setAttribute('aria-pressed', 'false')
      state.textContent = 'Yüklenemedi · Uydu’ya tekrar basın'
    } finally {
      pending = false
    }
  }
}

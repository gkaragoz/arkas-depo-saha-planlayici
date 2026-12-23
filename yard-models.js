import * as T from 'three'
import { footprint } from './layout.js'
import { addFence } from './fence.js'
import { drawBuilding } from './building.js'

export function addParts(group, geom, m, batch, shadow = true) {
  const dummy = new T.Object3D()
  const mesh = new T.InstancedMesh(geom, m, batch.length)
  batch.forEach(([x, y, z, w, h, d, color, a = 0], i) => {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.y = a
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, new T.Color(color))
  })
  mesh.castShadow = mesh.receiveShadow = shadow
  group.add(mesh)
  return mesh
}

// Positions are local to the ground group, scaled only on X and Z.
export function drawPost(lamps, box, post, k, active = false) {
  const [x, z, h] = post
  function rotatedParts(x, z, a = 0) {
    if (!a) return box
    const c = Math.cos(a),
      s = Math.sin(a)
    return (u, y, v, w, h, d, color) =>
      box(
        x + (u - x) * c - (v - z) * s,
        y,
        z + (u - x) * s + (v - z) * c,
        w,
        h,
        d,
        color,
        -a,
      )
  }

  if (post[4] === 'fence')
    addFence(lamps, { ...footprint(post, k), h }, k, active)
  else if (post[4] === 'road') {
    const w = post[5] / k,
      d = post[6] / k,
      a = post[7],
      c = Math.cos(a),
      s = Math.sin(a)
    box(x, 0.245, z, w, 0.05, d, active ? 0x375b99 : 0x59697f, -a)
    for (const t of [-0.46, 0.46])
      box(x - t * d * s, 0.3, z + t * d * c, w, 0.02, 0.09, 0xffffff, -a)
    for (let i = 1; i < w; i += 4)
      box(
        x + (i - w / 2) * c,
        0.3,
        z + (i - w / 2) * s,
        Math.min(2, (w - i) * 2),
        0.025,
        0.14,
        0xffd555,
        -a,
      )
  } else if (post[4] === 'bridge') {
    const w = post[5] / k,
      d = post[6] / k,
      a = post[7],
      c = Math.cos(a),
      s = Math.sin(a)
    const deck = (u, v, y, L, W, H, color) =>
      box(x + u * c - v * s, 0.32 + y, z + u * s + v * c, L, H, W, color, -a)
    deck(0, 0, h * 0.44, w, d, h * 0.88, active ? 0x3476ff : 0x314458)
    deck(
      0,
      0,
      h * 0.93,
      w * 0.96,
      d * 0.84,
      h * 0.14,
      active ? 0x81adff : 0x8798ac,
    )
    for (const side of [-1, 1]) {
      deck(0, d * 0.45 * side, h * 0.94, w, d * 0.095, h * 0.12, 0xffbf25)
      deck(0, d * 0.27 * side, h, w * 0.94, d * 0.15, 0.01, 0x47586e)
      for (let j = 0; j < 12; j++)
        deck(
          ((j - 5.5) * w) / 12,
          d * 0.45 * side,
          h * 1.01,
          w / 25,
          d * 0.095,
          0.015,
          0x22354c,
        )
    }
    for (let i = -2; i <= 2; i++)
      deck((w * i) / 6, 0, h * 1.01, w * 0.004, d * 0.8, 0.014, 0x30405c)
  } else if (post[4] === 'building') {
    drawBuilding(
      (x, y, z, w, h, d, color, a) => box(x, y + h / 2, z, w, h, d, color, -a),
      {
        x,
        z,
        w: post[5] / k,
        d: post[6] / k,
        h,
        angle: post[7],
        floors: post[8],
      },
      0.3,
      active,
    )
  } else if (post[4] === 'office') {
    const w = post[5] / k,
      d = post[6] / k
    const box = rotatedParts(x, z, post[7])
    const trim = active ? 0x175aff : 0x214577
    box(x, 0.3 + h / 2, z, w, h, d, 0xf3f7ff)
    for (const t of [0.05, 0.95])
      box(x, 0.3 + h * t, z, w * 1.005, h * 0.1, d * 1.005, trim)
    box(
      x - 0.3 * w,
      0.3 + h * 0.45,
      z + d * 0.5,
      0.17 * w,
      0.73 * h,
      0.015 * d,
      trim,
    )
    for (const t of [0, 0.3]) {
      box(
        x + t * w,
        0.3 + 0.55 * h,
        z + d * 0.5,
        w * 0.24,
        h * 0.4,
        d * 0.015,
        trim,
      )
      box(
        x + t * w,
        0.3 + 0.55 * h,
        z + d * 0.51,
        w * 0.21,
        h * 0.34,
        d * 0.015,
        0x79beee,
      )
    }
    for (let i = 1; i < 11; i++)
      box(
        x + (i / 11 - 0.5) * w,
        0.3 + h,
        z,
        w * 0.014,
        h * 0.02,
        d * 0.93,
        0xb3c8df,
      )
  } else if (post[4]) {
    const w = post[5] / k,
      d = post[6] / k
    const box = rotatedParts(x, z, post[7])
    const trim = active ? 0x175aff : 0x374964
    box(x, 0.3 + h * 0.5, z, w, h, d, active ? 0x8db7ff : 0xc3cedb)
    box(x, 0.3 + h * 0.06, z, w, h * 0.12, d, trim)
    box(x, 0.3 + h * 0.95, z, w, h * 0.1, d, 0xffb11b)
    const doors = post[4] === 'large' ? 2 : 1
    for (let i = 0; i < doors; i++) {
      const u = x + w * ((i + 0.5) / doors - 0.5)
      box(
        u,
        0.3 + h * 0.51,
        z + d * 0.495,
        (w * 0.93) / doors,
        h * 0.73,
        d * 0.025,
        0xe8edf6,
      )
      box(
        u,
        0.3 + h * 0.62,
        z + d * 0.51,
        (w * 0.21) / doors,
        h * 0.13,
        d * 0.02,
        0xffb11b,
      )
      box(
        u + (w * 0.33) / doors,
        0.3 + h * 0.46,
        z + d * 0.51,
        (w * 0.045) / doors,
        h * 0.12,
        d * 0.03,
        trim,
      )
      for (let j = 0; j < 3; j++)
        box(
          u,
          0.3 + h * (0.22 + j * 0.035),
          z + d * 0.51,
          (w * 0.56) / doors,
          h * 0.013,
          d * 0.02,
          trim,
        )
    }
  } else {
    box(x, h / 2, z, 0.36, h, 0.36, active ? 0x175aff : 0x566681)
    box(x, h, z, 2.6, 0.35, 0.65, active ? 0x175aff : 0x344967)
    box(x, h + 0.3, z, 2.5, 0.2, 0.65, 0xf0f4ff)
    box(x, 0.45, z, 0.64, 0.65, 0.64, 0x8592aa)
  }
}

export function containerMaterials() {
  const tex = document.createElement('canvas')
  tex.width = 512
  tex.height = 128
  const ctx = tex.getContext('2d')
  ctx.fillStyle = '#eee'
  ctx.fillRect(0, 0, 512, 128)
  for (let i = 9; i < 502; i += 14) {
    ctx.fillStyle = '#bbb'
    ctx.fillRect(i, 5, 6, 118)
    ctx.fillStyle = 'white'
    ctx.fillRect(i + 6, 5, 3, 118)
  }
  ctx.strokeStyle = '#888'
  ctx.lineWidth = 4
  ctx.strokeRect(1, 1, 510, 126)
  const map = new T.CanvasTexture(tex)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const rib = new T.MeshStandardMaterial({ map }),
    end = new T.MeshStandardMaterial()
  const normal = [end, end, rib, rib, rib, rib],
    turned = [rib, rib, rib, rib, end, end]
  return { normal, turned }
}

export function containerDetails(box, { x, y, z, w, d, h }) {
  for (let s of [-1, 1])
    for (let t of [-1, 1]) {
      box(
        x + s * (w / 2 - 0.07),
        y + 0.3 + h / 2,
        z + t * (d / 2 - 0.07),
        0.16,
        h,
        0.16,
        0x40516c,
      )
      box(
        x + (w > d ? (s * w) / 2 : s * w * 0.19),
        y + 0.3 + h / 2,
        z + (w > d ? t * d * 0.19 : (t * d) / 2),
        0.085,
        h * 0.91,
        0.085,
        0xecf1ff,
      )
    }
}

// Local coordinates use the base of each part, like the presentation renderer.
export function drawBuilding(
  block,
  { x, z, w, d, h, angle = 0, floors },
  base,
  selected = false,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    floor = h / floors
  const part = (u, y, v, width, height, depth, color) =>
    block(
      x + c * u - s * v,
      base + y,
      z + s * u + c * v,
      width,
      height,
      depth,
      color,
      angle,
    )
  const trim = selected ? 0x2464ee : 0x33526b
  part(0, 0, 0, w, h, d, selected ? 0xc4ddff : 0xf2efe9)
  for (let i = 0; i < floors; i++) {
    const y = i * floor
    part(0, y, 0, w * 1.002, floor * 0.08, d * 1.002, trim)
    for (const sign of [-1, 1]) {
      part(
        0,
        y + floor * 0.35,
        sign * d * 0.499,
        w * 0.88,
        floor * 0.44,
        d * 0.006,
        0x447590,
      )
      part(
        sign * w * 0.499,
        y + floor * 0.35,
        0,
        w * 0.006,
        floor * 0.44,
        d * 0.82,
        0x578da8,
      )
    }
  }
  for (let i = 1, n = Math.min(18, Math.ceil(w / 2.4)); i < n; i++)
    part((i / n - 0.5) * w * 0.88, 0, 0, w * 0.012, h, d * 1.006, 0xe3e8ec)
  for (let i = 1, n = Math.min(14, Math.ceil(d / 2.4)); i < n; i++)
    part(0, 0, (i / n - 0.5) * d * 0.82, w * 1.006, h, d * 0.014, 0xe3e8ec)
  part(0, 0, d * 0.49, w * 0.23, floor * 0.79, d * 0.03, trim)
  part(0, floor * 0.78, d * 0.48, w * 0.3, floor * 0.055, d * 0.09, 0xf3af52)
  part(0, h - floor * 0.08, 0, w * 1.01, floor * 0.08, d * 1.01, trim)
  part(0, h - floor * 0.06, 0, w * 0.94, floor * 0.065, d * 0.92, 0xc6d6de)
}

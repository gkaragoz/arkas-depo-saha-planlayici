// Latest complete outline, in screenshot pixels. Local X follows the painted bays.
const pixels = [
  [63, 67],
  [59, 71],
  [41, 250],
  [402, 283],
  [367, 642],
  [551, 657],
  [1161, 828],
  [1198, 799],
  [1222, 776],
  [1241, 696],
  [1189, 683],
  [586, 129],
  [583, 104],
]
export const zones = [6924.55, 12245.01, 16531.66, 3326.67]
export function metrics(p) {
  let area = 0,
    length = 0
  p.forEach(([x, y], i) => {
    const [u, v] = p[(i + 1) % p.length]
    area += y * u - x * v
    length += Math.hypot(x - u, y - v)
  })
  return [area / 2, length]
}
export function survey(points = pixels, target = 39518.6, perimeter = 1057.48) {
  const p = points.map(([x, y]) => [
    (x - 63 + 0.08 * (y - 67)) * 0.318,
    (y - 67 - 0.08 * (x - 63)) * 0.318,
  ])
  // Minimum displacement projection onto measured area and perimeter.
  for (let step = 0; step < 8; step++) {
    const [a, l] = metrics(p)
    const grad = p.flatMap((q) =>
      q.map((v, i) => {
        q[i] += 0.00001
        const [u, w] = metrics(p)
        q[i] = v
        return [(u - a) * 1e5, (w - l) * 1e5]
      }),
    )
    let aa = 0,
      ab = 0,
      bb = 0
    for (const [x, y] of grad) {
      aa += x * x
      ab += x * y
      bb += y * y
    }
    grad.forEach(
      ([x, y], i) =>
        (p[i >> 1][i % 2] +=
          ((x * bb - y * ab) * (target - a) +
            (y * aa - x * ab) * (perimeter - l)) /
          (aa * bb - ab * ab)),
    )
  }
  return p
}

export const perimeters = [353.89, 486.09, 554.01, 242.55]
const references = [
  [
    [88, 106],
    [68, 282],
    [438, 315],
    [457, 127],
  ],
  [
    [448, 128],
    [385, 676],
    [616, 698],
    [654, 220],
    [599, 169],
    [598, 141],
  ],
  [
    [644, 255],
    [605, 738],
    [1036, 858],
    [1076, 637],
  ],
  [
    [1114, 675],
    [1071, 893],
    [1214, 931],
    [1252, 898],
    [1271, 900],
    [1289, 807],
    [1236, 788],
  ],
]
// Translate the four independent screenshots onto the overview.
const offsets = [
  [26, 35],
  [16, 35],
  [7, 74],
  [46, 109],
]
export const regions = references.map((r, i) =>
  survey(
    r.map(([x, y]) => [x - offsets[i][0], y - offsets[i][1]]),
    zones[i],
    perimeters[i],
  ),
)

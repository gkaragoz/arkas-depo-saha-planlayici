// Symbolic context shared by the viewport and printed site plan.
export const approach = [
  [-600, 186],
  [-339, 181],
  [-165, 180],
  [118, 181],
  [186, 181],
  [377, 221],
  [394, 211],
  [402, 183],
]
export const rail = [
  [-566, -496],
  [-266, -322],
  [-38, -190],
  [321, 80],
  [424, 167],
  [565, 303],
  [780, 540],
]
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
export const zones = [9788.41, 10007.1, 10381.71, 5248.24]
export const stageNames = zones.map((_, i) => i + 1 + '. Etap')
export const stageDifference = 39518.6 - zones.reduce((a, b) => a + b, 0)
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
  return balance(p, target, perimeter)
}
function balance(p, target, perimeter) {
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

// Four stages digitised from the oblique overview. Each reference is in
// local metres, aligned to the main yard corners before area adjustment.
export const perimeters = [473.24, 405.6, 433.33, 310.36]
const stageCorners = [
  [
    [2, 3],
    [1, 56],
    [197, 53],
    [197, 31],
    [162, 2],
  ],
  [
    [119, 58],
    [115, 172],
    [202, 177],
    [202, 58],
  ],
  [
    [209, 42],
    [206, 178],
    [305, 196],
    [306, 117],
  ],
  [
    [309, 119],
    [309, 199],
    [364, 211],
    [384, 198],
    [389, 171],
    [373, 168],
  ],
]
export const regions = stageCorners.map((p, i) =>
  balance(p, zones[i], perimeters[i]),
)

// Monotone cubic Hermite curve through knots [x, y], first [0, 0], last [1, 1]
// (Fritsch & Carlson 1980, interior slopes by the Fritsch–Butland weighted harmonic mean).
// It never overshoots a knot, so story time never runs backwards while the page scrolls forwards.
export function monotoneCurve(knots) {
  const last = knots.length - 1
  const xs = knots.map(k => k[0]), ys = knots.map(k => k[1])
  const width = [], secant = []
  for (let k = 0; k < last; k++) {
    width[k] = xs[k + 1] - xs[k]
    secant[k] = (ys[k + 1] - ys[k]) / width[k]
  }
  const slope = [secant[0]]
  for (let k = 1; k < last; k++) {
    const a = secant[k - 1], b = secant[k]
    if (a <= 0 || b <= 0) { slope[k] = 0; continue }
    const wa = 2 * width[k] + width[k - 1], wb = width[k] + 2 * width[k - 1]
    slope[k] = (wa + wb) / (wa / a + wb / b)
  }
  slope[last] = secant[last - 1]
  // Keep each segment inside the monotone region (radius 3 in slope/secant space).
  for (let k = 0; k < last; k++) {
    if (secant[k] === 0) { slope[k] = slope[k + 1] = 0; continue }
    const a = slope[k] / secant[k], b = slope[k + 1] / secant[k], r2 = a * a + b * b
    if (r2 <= 9) continue
    const shrink = 3 / Math.sqrt(r2)
    slope[k] = shrink * a * secant[k]
    slope[k + 1] = shrink * b * secant[k]
  }
  return x => {
    if (!(x > 0) || x === Infinity) return 0
    if (x >= 1) return 1
    let k = 0
    while (k < last - 1 && x > xs[k + 1]) k++
    const s = (x - xs[k]) / width[k], s2 = s * s, s3 = s2 * s
    const y = ys[k] * (2 * s3 - 3 * s2 + 1) + ys[k + 1] * (3 * s2 - 2 * s3) +
      width[k] * (slope[k] * (s3 - 2 * s2 + s) + slope[k + 1] * (s3 - s2))
    return Math.min(1, Math.max(0, y))
  }
}

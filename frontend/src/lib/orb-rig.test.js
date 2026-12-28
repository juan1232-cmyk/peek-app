import { describe, it, expect } from 'vitest'
import { EX, eyeOutline } from './orb-rig.js'

const box = pts => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys),
    x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 }
}
const EYE = [24, 58, 0, 0]

describe('Peek\'s eyes', () => {
  it('stay on the face in every expression, wherever it looks', () => {
    for (const e of Object.values(EX)) for (const [p, y] of [[0, 0], [22, 32], [-22, -32], [22, -32]]) {
      const head = [e.h[0] + p, e.h[1] + y, e.h[2]]
      for (const [eye, side] of [[e.l, -1], [e.r, 1]])
        for (const [x, yy] of eyeOutline(eye, side, e.sp, head)) expect(Math.hypot(x, yy)).toBeLessThanOrEqual(1.0001)
    }
  })
  it('are mirror images looking straight ahead', () => {
    const l = box(eyeOutline(EYE, -1, 56, [0, 0, 0])), r = box(eyeOutline(EYE, 1, 56, [0, 0, 0]))
    expect(l.x).toBeCloseTo(-r.x, 6)
    expect(l.w).toBeCloseTo(r.w, 6)
    expect(l.h).toBeCloseTo(r.h, 6)
  })
  it('follow the head: up is up, right is right', () => {
    const at = head => box(eyeOutline(EYE, 1, 0, head))
    expect(at([15, 0, 0]).y).toBeLessThan(0)
    expect(at([0, 15, 0]).x).toBeGreaterThan(0)
  })
  it('wrap round the sphere: the eye nearer the edge is thinner, and its sides bow outwards', () => {
    const turned = [0, 30, 0]
    expect(box(eyeOutline(EYE, 1, 56, turned)).w).toBeLessThan(box(eyeOutline(EYE, -1, 56, turned)).w * 0.85)
    // the middle of a tall eye sits further out than its ends, as a line of longitude does
    const pts = eyeOutline([10, 80, 0, 0], 1, 60, turned)
    const near = y => Math.max(...pts.filter(p => Math.abs(p[1] - y) < 0.06).map(p => p[0]))
    expect(near(0)).toBeGreaterThan(near(0.28))
  })
})

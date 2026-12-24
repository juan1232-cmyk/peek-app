import { describe, it, expect } from 'vitest'
import es from '../locales/es.js'

// Spanish is the one language the app opens in by itself (COMPLETE in useStore), so it can't have
// holes. This reads every string the source hands straight to t().
const files = import.meta.glob(['../**/*.{js,jsx}', '!../**/*.test.js', '!../locales/**', '!../instr/**', '!../device/**', '!../views/Admin.jsx'], { query: '?raw', import: 'default', eager: true })
const SAME = ['Epley']   // names, not words

describe('Spanish', () => {
  it('has every string the screens ask for', () => {
    const missing = []
    for (const [f, src] of Object.entries(files)) {
      for (const m of src.matchAll(/\bt\((?:[\w.]+ === 1 \? )?(?:'((?:[^'\\\n]|\\.)+)'|"([^"\n]+)")(?: : '((?:[^'\\\n]|\\.)+)')?/g)) {
        for (const k of [m[1] || m[2], m[3]]) if (k && !es[k.replace(/\\'/g, "'")] && !SAME.includes(k)) missing.push(f + ': ' + k)
      }
    }
    expect(missing).toEqual([])
  })
  it('keeps the placeholders of the English', () => {
    const ph = s => [...new Set(s.match(/\{\d\}/g))].sort().join()
    expect(Object.entries(es).filter(([k, v]) => ph(k) !== ph(v)).map(([k]) => k)).toEqual([])
  })
})

import { describe, it, expect } from 'vitest'
import { restFor, restLabel } from './rest.js'

describe('restFor', () => {
  it('falls back to the Settings rest when no exercise sets its own', () => {
    expect(restFor([{ sets: 3 }], 90)).toBe(90)
    expect(restFor([], 90)).toBe(90)
    expect(restFor(undefined, 120)).toBe(120)
  })

  it('uses an exercise’s own rest over the Settings one, longer or shorter', () => {
    expect(restFor([{ rest: 210 }], 90)).toBe(210)
    expect(restFor([{ rest: 60 }], 90)).toBe(60)
  })

  it('gives a superset the longest rest any member asks for', () => {
    expect(restFor([{ rest: 120 }, {}], 90)).toBe(120)
    expect(restFor([{}, { rest: 120 }], 90)).toBe(120)
    expect(restFor([{ rest: 180 }, { rest: 120 }], 90)).toBe(180)
  })

  it('ignores a zero or missing target', () => {
    expect(restFor([{ rest: 0 }, null], 90)).toBe(90)
  })
})

describe('restLabel', () => {
  it('reads as minutes and seconds', () => {
    expect(restLabel(150)).toBe('2:30')
    expect(restLabel(60)).toBe('1:00')
  })
})

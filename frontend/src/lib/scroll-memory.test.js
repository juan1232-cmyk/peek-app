import { describe, it, expect } from 'vitest'
import { saveScroll, scrollFor } from './scroll-memory.js'

describe('scrollFor', () => {
  saveScroll('/library', 900); saveScroll('/home', 300); saveScroll('/exercise/0025', 200)
  it('returns you to your place on a tab, or going back', () => {
    expect(scrollFor('/library', '/exercise/0025', true)).toBe(900)
    expect(scrollFor('/library', '/home', false)).toBe(900)
  })
  it('opens a drill-down at the top, even one seen before', () => {
    expect(scrollFor('/exercise/0025', '/library', false)).toBe(0)
    expect(scrollFor('/exercise/0025', '/plan', true)).toBe(200)
  })
  it('shows the top of Home after a workout', () => expect(scrollFor('/home', '/workout', true)).toBe(0))
  it('starts at the top where nothing is remembered', () => expect(scrollFor('/stats', '/home', false)).toBe(0))
})

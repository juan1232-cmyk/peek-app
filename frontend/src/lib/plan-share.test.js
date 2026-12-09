import { describe, it, expect } from 'vitest'
import { buildPlanBundle, parsePlan, mergePlan } from './plan-share.js'

const mine = () => ({
  routines: [
    { id: 'p', name: 'Push', prog: 'double', ex: [{ id: '0025', sets: 3, reps: 10, repsMin: 6, rest: 210 }, { id: '0178', sets: 3, reps: 20, repsMin: 12 }] },
    { id: 'u', name: 'Upper', ex: [{ id: '0025', sets: 3, reps: 10 }] }
  ],
  week: { 1: 'p' },
  weekLayouts: { 3: { 1: 'p' }, 5: { 1: 'p', 5: 'u' } },
  weekMode: '3',
  customEx: []
})

describe('sharing a plan', () => {
  it('keeps an exercise’s own rest, and leaves it off where there is none', () => {
    const b = buildPlanBundle(mine())
    expect(b.routines[0].ex[0].rest).toBe(210)
    expect(b.routines[0].ex[1]).not.toHaveProperty('rest')
  })

  it('carries the week layouts to the other end, pointed at the new routine ids', () => {
    const s = { routines: [], week: {}, customEx: [] }
    mergePlan(s, parsePlan(JSON.stringify(buildPlanBundle(mine()))), { schedule: true })
    const id = name => s.routines.find(r => r.name === name).id
    expect(s.weekLayouts).toEqual({ 3: { 1: id('Push') }, 5: { 1: id('Push'), 5: id('Upper') } })
    expect(s.weekMode).toBe('3')
    expect(s.week).toEqual({ 1: id('Push') })
  })

  it('drops the old layouts when a plan without any replaces the week', () => {
    const s = mine()
    mergePlan(s, parsePlan({ opengym_plan: 1, routines: [{ id: 'x', name: 'X', ex: [] }], week: { 2: 'x' } }), { schedule: true })
    expect(s.weekLayouts).toBeNull()
    expect(s.weekMode).toBeNull()
  })

  it('keeps the layouts when the week is left alone', () => {
    const s = mine()
    mergePlan(s, parsePlan({ opengym_plan: 1, routines: [{ id: 'x', name: 'X', ex: [] }], week: { 2: 'x' } }))
    expect(s.weekLayouts).toEqual(mine().weekLayouts)
  })
})

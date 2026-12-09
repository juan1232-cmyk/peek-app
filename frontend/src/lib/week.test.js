import { describe, it, expect } from 'vitest'
import { daysOnRoutine, previewList, applyLayout, assignDay } from './week.js'

describe('daysOnRoutine', () => {
  it('lists the days Monday-first, with Sunday last', () => {
    expect(daysOnRoutine({ 0: 'a', 1: 'a', 3: 'b', 5: 'a' }, 'a')).toEqual([1, 5, 0])
  })
  it('is empty for a routine that is on no day', () => {
    expect(daysOnRoutine({ 1: 'a' }, 'b')).toEqual([])
  })
  it('copes with a missing week', () => {
    expect(daysOnRoutine(undefined, 'a')).toEqual([])
  })
})

describe('previewList', () => {
  it('shows everything when it fits', () => {
    expect(previewList(['a', 'b', 'c'])).toEqual({ shown: ['a', 'b', 'c'], more: 0 })
  })
  it('cuts a long list and counts what is left', () => {
    expect(previewList(['a', 'b', 'c', 'd', 'e', 'f', 'g'])).toEqual({ shown: ['a', 'b', 'c', 'd'], more: 3 })
  })
  it('shows the last name rather than a lone "+1 more"', () => {
    expect(previewList(['a', 'b', 'c', 'd', 'e'])).toEqual({ shown: ['a', 'b', 'c', 'd', 'e'], more: 0 })
  })
  it('handles an empty routine', () => {
    expect(previewList([])).toEqual({ shown: [], more: 0 })
  })
})

describe('applyLayout', () => {
  const base = () => ({
    routines: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    week: { 1: 'a', 3: 'b' },
    weekLayouts: { 3: { 1: 'a', 3: 'b' }, 5: { 1: 'a', 2: 'b', 4: 'c' } },
    weekMode: '3', trainDays: [1, 3], days: 2
  })
  it('replaces the week with the picked layout and remembers it', () => {
    const s = base()
    expect(applyLayout(s, '5')).toBe(true)
    expect(s.week).toEqual({ 1: 'a', 2: 'b', 4: 'c' })
    expect(s.weekMode).toBe('5')
    expect(s).toMatchObject({ trainDays: [1, 2, 4], days: 3 })
  })
  it('leaves a day whose routine was deleted as rest', () => {
    const s = base()
    s.routines = s.routines.filter(r => r.id !== 'c')
    applyLayout(s, '5')
    expect(s.week).toEqual({ 1: 'a', 2: 'b' })
  })
  it('does nothing for a layout that is not there', () => {
    const s = base()
    expect(applyLayout(s, '4')).toBe(false)
    expect(applyLayout({ week: { 1: 'a' } }, '3')).toBe(false)
    expect(s.week).toEqual({ 1: 'a', 3: 'b' })
  })
})

describe('assignDay', () => {
  it('puts a routine on a day, or makes it rest', () => {
    const s = { week: { 1: 'a' } }
    assignDay(s, 2, 'b')
    expect(s.week).toEqual({ 1: 'a', 2: 'b' })
    assignDay(s, 1, '')
    expect(s.week).toEqual({ 2: 'b' })
  })
})

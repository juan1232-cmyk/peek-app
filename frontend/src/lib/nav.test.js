import { describe, it, expect, beforeEach, vi } from 'vitest'

// A small stand-in for the browser: a list of history entries, popstate fired a tick after a move,
// and a router that numbers its entries (`idx`) the way react-router does.
let entries, at, onpop, path, sheets, changed, N, H
const tick = () => new Promise(r => setTimeout(r, 30))
const put = (state, url, replace) => { if (!replace) { entries.length = ++at; } entries[at] = { state, url } }
const go = n => setTimeout(() => { if (!entries[at + n]) return; at += n; path = entries[at].url; onpop.forEach(f => f()); N.noteRoute(path) })
const router = (to, opts = {}) => {
  if (typeof to === 'number') { go(to); return }
  put({ idx: (entries[at].state.idx || 0) + (opts.replace ? 0 : 1) }, to, opts.replace); path = to; N.noteRoute(to)
}
const phoneBack = async () => { go(-1); await tick() }
const setSheets = n => { sheets = n; changed() }

beforeEach(async () => {
  vi.resetModules()
  entries = [{ state: { idx: 0 }, url: '/home' }]; at = 0; path = '/home'; sheets = 0; onpop = []
  vi.stubGlobal('history', { get state() { return entries[at].state }, pushState: s => put(s, entries[at].url), back: () => go(-1) })
  vi.stubGlobal('addEventListener', (k, f) => onpop.push(f))
  H = await import('./sheet-history.js'); N = await import('./nav.js')
  H.bindSheetHistory({ sheets: () => sheets, back: () => setSheets(sheets - 1), onChange: f => { changed = f } })
  N.setNav(router); N.noteRoute('/home')
})

describe('tabs', () => {
  it('lead back Home however many were visited, and Home is the way out', async () => {
    for (const p of ['/plan', '/stats', '/library', '/plan']) { N.toTab(p); await tick() }
    expect(at).toBe(1)
    await phoneBack()
    expect([path, at]).toEqual(['/home', 0])
  })
  it('go back to a tab that is already behind instead of opening it again', async () => {
    N.toTab('/plan'); N.nav('/plan/r/a'); N.toTab('/plan'); await tick()
    expect([path, at]).toEqual(['/plan', 1])
    N.toTab('/home'); await tick()
    expect([path, at]).toEqual(['/home', 0])
  })
})

describe('goBack', () => {
  it('steps back, or falls back in place when nothing is behind', async () => {
    N.nav('/settings'); N.goBack('/home'); await tick()
    expect([path, at]).toEqual(['/home', 0])
    N.goBack('/library'); await tick()
    expect([path, at]).toEqual(['/library', 0])
  })
})

describe('Back with a sheet open', () => {
  it('closes the sheet and stays; the next one leaves', async () => {
    N.nav('/plan'); setSheets(1); await tick()
    await phoneBack()
    expect([sheets, path]).toEqual([0, '/plan'])
    await phoneBack()
    expect(path).toBe('/home')
  })
  it('peels stacked sheets one at a time', async () => {
    N.nav('/plan'); setSheets(1); await tick(); setSheets(2); await tick()
    await phoneBack(); expect([sheets, path]).toEqual([1, '/plan'])
    await phoneBack(); expect([sheets, path]).toEqual([0, '/plan'])
    await phoneBack(); expect(path).toBe('/home')
  })
  it('leaves nothing behind when the sheet is closed by hand', async () => {
    N.nav('/plan'); setSheets(1); await tick(); setSheets(0); await tick()
    expect(entries[at].state.sheet).toBeUndefined()
    await phoneBack(); expect(path).toBe('/home')
  })
  it('leaves nothing behind when the sheet closes and navigates in one tap', async () => {
    setSheets(1); await tick(); setSheets(0); N.nav('/plan'); await tick()
    expect([path, at]).toEqual(['/plan', 1])
    await phoneBack(); expect([path, at]).toEqual(['/home', 0])
  })
  it('keeps its entry when one sheet is swapped for another', async () => {
    setSheets(1); await tick(); setSheets(0); setSheets(1); await tick()
    expect(at).toBe(1)
    await phoneBack(); expect([sheets, path]).toEqual([0, '/home'])
  })
})

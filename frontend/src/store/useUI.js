import { create } from 'zustand'
import { uid } from '../lib/format.js'
import { beep, vibrate } from '../lib/sound.js'
import { api } from '../lib/api.js'
import { SERVER_EXTRAS } from '../lib/backend.js'
import { t } from '../lib/i18n.js'
import { useStore } from './useStore.js'

// Fire-and-forget: lets the server push a "rest over" alert if this tab gets suspended
// before the local timer completes. No-ops for guests / offline.
const pushRestTimer = sec => { if (SERVER_EXTRAS && useStore.getState().user) api('/api/push/rest-timer', { method: 'POST', body: JSON.stringify({ seconds: sec }) }).catch(() => {}) }
const cancelPushRestTimer = () => { if (SERVER_EXTRAS && useStore.getState().user) api('/api/push/rest-timer/cancel', { method: 'POST', body: '{}' }).catch(() => {}) }

let toastTm = null
let sheetN = 0

// The rest countdown outlives the page: iOS drops a home-screen app from memory while you're in
// another one, and coming back to a rest that has vanished means guessing. Its own key, not the
// profile — it belongs to this device and is worthless in ten minutes.
const REST_KEY = 'gym_rest'
const saveRest = tm => { try { tm ? localStorage.setItem(REST_KEY, JSON.stringify({ total: tm.total, endsAt: tm.endsAt })) : localStorage.removeItem(REST_KEY) } catch { /* storage full or blocked */ } }
let timerInt = null
let timerTick = null
let workInt = null
let workTick = null
let workDone = null

export const useUI = create((set, get) => ({
  sheets: [],          // { id, n, render:(close)=>JSX, kind:'sheet'|'center'|'full', locked, className, onBack }
  toastMsg: '',
  toastAct: null,      // { label, fn } — the button on a toast that can be undone
  timer: null,         // rest countdown between sets — { left, total, endsAt }
  work: null,          // work countdown DURING a timed set (issue #16) — { left, total, endsAt, label }

  openSheet(render, { kind = 'sheet', locked = false, className = '', onBack = null } = {}) {
    const id = uid()
    set(s => ({ sheets: [...s.sheets, { id, n: ++sheetN, render, kind, locked, className, onBack }] }))
    const close = () => get().closeSheet(id)
    return { id, close, lock: v => set(s => ({ sheets: s.sheets.map(x => x.id === id ? { ...x, locked: v } : x) })) }
  },
  closeSheet(id) { set(s => ({ sheets: s.sheets.filter(x => x.id !== id) })) },
  // Back on the top sheet: its own answer if it has one, else close it — unless it is locked,
  // which means it is waiting for a choice.
  backSheet() {
    const top = get().sheets[get().sheets.length - 1]
    if (!top) return
    if (top.onBack) top.onBack(() => get().closeSheet(top.id))
    else if (!top.locked) get().closeSheet(top.id)
  },

  // `act` adds a button ({ label, fn }), for taking back what was just done; it stays up longer
  // since it has to be read and reached.
  toast(msg, act = null) {
    set({ toastMsg: msg, toastAct: act })
    clearTimeout(toastTm)
    toastTm = setTimeout(() => set({ toastMsg: '', toastAct: null }), act ? 5000 : 2200)
  },

  startRest(sec) {
    get().stopRest()
    get().runRest({ left: sec, total: sec, endsAt: Date.now() + sec * 1000 })
    pushRestTimer(sec)
  },
  // Pick a rest back up after a reload; one that ran out meanwhile is just gone. The server still
  // has its push scheduled, so nothing is sent.
  resumeRest() {
    if (get().timer) return
    let tm = null
    try { tm = JSON.parse(localStorage.getItem(REST_KEY)) } catch { /* nothing usable */ }
    const left = tm ? Math.round((tm.endsAt - Date.now()) / 1000) : 0
    if (left > 0 && left <= tm.total && useStore.getState().S.active) get().runRest({ left, total: tm.total, endsAt: tm.endsAt })
    else saveRest(null)
  },
  runRest(timer) {
    set({ timer })
    saveRest(timer)
    timerTick = () => {
      const tm = get().timer
      if (!tm) return
      const left = Math.max(0, Math.round((tm.endsAt - Date.now()) / 1000))
      if (left === tm.left) return
      const snd = useStore.getState().S.sound
      if (left <= 0) {
        beep(snd, 880, 0.15); beep(snd, 880, 0.15, 0.25); beep(snd, 1320, 0.4, 0.5)
        vibrate([200, 100, 200]); get().toast(t('Rest over — next set!')); get().stopRest(); return
      }
      if (left <= 3) beep(snd, 660, 0.1)
      set({ timer: { ...tm, left } })
    }
    timerInt = setInterval(timerTick, 1000)
    document.addEventListener('visibilitychange', timerTick)
  },
  addRest(sec) {
    const tm = get().timer
    if (!tm) return
    const left = tm.left + sec
    // taking off more than is left means "I'm ready now" — same as skipping, and it keeps a
    // negative duration out of both the progress bar and the server-side push schedule
    if (left <= 0) { get().stopRest(); return }
    const next = { ...tm, left, total: tm.total + sec, endsAt: tm.endsAt + sec * 1000 }
    set({ timer: next })
    saveRest(next)
    pushRestTimer(left)
  },
  stopRest() {
    if (timerInt) clearInterval(timerInt); timerInt = null
    if (timerTick) document.removeEventListener('visibilitychange', timerTick); timerTick = null
    if (get().timer) cancelPushRestTimer()
    set({ timer: null })
    saveRest(null)
  },

  /* ---- work timer (issue #16) ----
     Times the set itself, not the recovery after it. Kept separate from the rest timer on
     purpose: the two mean opposite things, they must never run together, and a work set is
     something you are watching — so it gets no server push (that endpoint says "rest over",
     and a plank does not need a notification you are staring at anyway).
     `onDone(elapsedSec)` is called both when the countdown reaches zero and on an early
     finish; the elapsed time is what actually gets logged, so stopping at 0:38 of a 0:45
     hold records 0:38 rather than crediting the full target. */
  startWork(sec, label, onDone) {
    get().stopWork()
    get().stopRest()
    const total = Math.max(1, Math.round(sec) || 1)
    const endsAt = Date.now() + total * 1000
    workDone = onDone
    set({ work: { left: total, total, endsAt, label } })
    workTick = () => {
      const wk = get().work
      if (!wk) return
      const left = Math.max(0, Math.round((wk.endsAt - Date.now()) / 1000))
      if (left === wk.left) return
      const snd = useStore.getState().S.sound
      if (left <= 0) {
        beep(snd, 880, 0.15); beep(snd, 880, 0.15, 0.25); beep(snd, 1320, 0.4, 0.5)
        vibrate([200, 100, 200])
        const done = workDone
        get().stopWork()
        if (done) done(wk.total)
        return
      }
      if (left <= 3) beep(snd, 660, 0.1)
      set({ work: { ...wk, left } })
    }
    workInt = setInterval(workTick, 1000)
    document.addEventListener('visibilitychange', workTick)
  },
  // Ended the hold early — log what was actually held.
  finishWorkEarly() {
    const wk = get().work
    if (!wk) return
    const elapsed = Math.max(1, wk.total - wk.left)
    const done = workDone
    vibrate(30)
    get().stopWork()
    if (done) done(elapsed)
  },
  // Abandon without logging anything.
  stopWork() {
    if (workInt) clearInterval(workInt); workInt = null
    if (workTick) document.removeEventListener('visibilitychange', workTick); workTick = null
    workDone = null
    set({ work: null })
  }
}))

// Navigation for everything that isn't a route component (sheet flows), and the moves that have
// to respect the back stack. App registers the router's navigate and reports each route.
import { afterSheets } from './sheet-history.js'

let _nav = () => {}
export const setNav = fn => { _nav = fn }

// react-router numbers the app's own history entries (`idx`), so how deep we are is known; which
// screen each one holds isn't, so it's noted here as they're visited.
const depth = () => (typeof history !== 'undefined' && history.state && history.state.idx) || 0
const stack = []
export const noteRoute = path => { const d = depth(); stack.length = d + 1; stack[d] = path }

// Going to the screen you're already on replaces it, so Back doesn't have to be pressed twice.
export const nav = (to, opts) => afterSheets(() => _nav(to, stack[depth()] === to ? { replace: true, ...opts } : opts))

// A screen's ‹. It steps back, the same as the phone's own Back, so the two never disagree and ‹
// doesn't pile up entries; `fallback` is for a deep link, which has nothing behind it.
export const goBack = fallback => afterSheets(() => (depth() > 0 ? _nav(-1) : _nav(fallback, { replace: true })))

// Tabs are places, not steps: a tab that is already behind us is gone back to, and moving between
// two others swaps the entry. So Back from a tab leads Home and Back from Home leaves the app,
// however much you've tapped around — as Android apps do it.
export const toTab = path => afterSheets(() => {
  const d = depth(), at = d > 0 ? stack.lastIndexOf(path, d - 1) : -1
  if (at >= 0) _nav(at - d)
  else _nav(path, { replace: stack[d] !== '/home' })
})

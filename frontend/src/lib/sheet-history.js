// Makes Back (Android's button, the iOS edge swipe, a browser's arrow) close the open sheet
// instead of leaving the screen under it. The browser only goes back through history entries, so
// while any sheet is open one extra entry sits on top — a copy of the current one, same URL,
// flagged `sheet` — and Back uses that up. One entry however many sheets are stacked: it is put
// back while there is still one left.
const marked = () => !!(typeof history !== 'undefined' && history.state && history.state.sheet)

let count = () => 0          // open sheets
let leaving = 0              // timer while our own history.back() is on its way; 0 = none
let waiting = []             // navigations held until the extra entry is gone

const settle = () => {
  clearTimeout(leaving); leaving = 0
  const run = waiting; waiting = []
  run.forEach(f => f())
  sync()
}
const drop = () => {
  if (leaving) return
  // the timeout is only a way out, should the popstate never come
  leaving = setTimeout(settle, 400)
  history.back()
}
function sync() {
  if (leaving) return
  const open = count() > 0
  if (open && !marked()) history.pushState({ ...history.state, sheet: true }, '')
  else if (!open && marked()) drop()
}

// Run a navigation once the sheet's entry is out of the way. Sheets close and navigate in the
// same tap ("Add to my plan" → Plan); going first would leave the extra entry buried in the
// history, as a Back press that does nothing.
export function afterSheets(fn) {
  if (typeof history === 'undefined' || !marked() || count() > 0) { fn(); return }
  waiting.push(fn)
  drop()
}

// `sheets()` is how many are open, `back()` what Back does to the top one, `onChange(fn)`
// subscribes to sheets opening and closing.
export function bindSheetHistory({ sheets, back, onChange }) {
  count = sheets
  addEventListener('popstate', () => {
    // a tick later: the router's own popstate listener has to see this entry before the next move
    if (leaving) { clearTimeout(leaving); leaving = setTimeout(settle); return }
    if (count() > 0) { if (!marked()) { back(); sync() } }
    else if (marked()) drop()     // stepped onto a leftover entry: keep going
  })
  // a tick later, so closing one sheet to open the next keeps the entry instead of swapping it
  onChange(() => setTimeout(sync))
  sync()                          // reloaded with a sheet open: the entry survived, the sheet didn't
}

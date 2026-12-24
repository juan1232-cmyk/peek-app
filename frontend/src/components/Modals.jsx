import { Component, useEffect, useLayoutEffect, useRef } from 'react'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const EASE = 'cubic-bezier(.3,.7,.3,1)'
const OUT = {
  sheet: el => [{ transform: el.style.transform || 'none' }, { transform: 'translateY(100%)' }],
  full: () => [{ transform: 'none', opacity: 1 }, { transform: 'translateY(48px)', opacity: 0 }],
  center: () => [{ opacity: 1 }, { opacity: 0 }],
}

// Slide a closed sheet away. The sheet itself is gone from React the moment it closes — keeping
// it mounted would re-render it against data its own button may just have deleted — so what
// leaves is a picture of it: a copy of the DOM that nothing can tap.
function playOut(root, sheet) {
  if (!root || reduced()) return
  const ghost = root.cloneNode(true)
  const from = root.querySelectorAll('*'), to = ghost.querySelectorAll('*')
  ghost.className = 'sheet-ghost'
  // under a sheet opened in its place, over the ones it was stacked on
  ghost.style.zIndex = useUI.getState().sheets.some(x => x.n > sheet.n) ? 99 : 101
  ghost.setAttribute('aria-hidden', 'true')
  document.body.append(ghost)
  from.forEach((el, i) => { if (el.scrollTop) to[i].scrollTop = el.scrollTop })   // a copy starts at the top
  const opts = { duration: 230, easing: EASE, fill: 'forwards' }
  const back = ghost.querySelector('.mback')
  back?.animate([{ opacity: back.style.opacity || 1 }, { opacity: 0 }], opts)
  const body = ghost.querySelector('.sheet, .center, .fullsheet')
  const gone = () => ghost.remove()
  body.animate(OUT[sheet.kind](body), opts).finished.then(gone, gone)
}

// A sheet that throws used to take the whole app down with it, since nothing above it catches.
class SheetGuard extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err) {
    console.error('openGym sheet error:', err)
    this.props.close()
    useUI.getState().toast(t('Something went wrong'))
  }
  render() { return this.state.failed ? null : this.props.children }
}

// is something inside the sheet, under the finger, already scrolled down?
const scrolledInside = (node, el) => {
  for (; node && node !== el; node = node.parentElement) if (node.scrollTop > 0) return true
  return el.scrollTop > 0
}

// One bottom sheet, centered dialog or full screen over the app.
function Sheet({ sheet }) {
  const { closeSheet } = useUI()
  const root = useRef(null)
  const ref = useRef(null)
  const drag = useRef(null)     // { x, y, on, dy, v, at } while a finger is down that may be dragging

  const back = () => root.current?.querySelector('.mback')
  const settle = () => {
    const el = ref.current
    el.style.transition = 'transform .24s ' + EASE
    el.style.transform = ''
    if (back()) back().style.opacity = ''
  }
  const onTouchStart = e => {
    drag.current = null
    // a gesture that begins on a slider (or opted-out control) belongs to that control,
    // not to the sheet's swipe-to-dismiss — so it keeps working while you drag
    if (e.touches.length > 1 || e.target.closest?.('input[type=range], [data-nodrag]')) return
    if (scrolledInside(e.target, ref.current)) return
    drag.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: false, dy: 0, v: 0, at: e.timeStamp }
  }
  const onTouchMove = e => {
    const el = ref.current, d = drag.current
    if (!d) return
    const dy = e.touches[0].clientY - d.y
    if (!d.on) {
      const dx = Math.abs(e.touches[0].clientX - d.x)
      if (dx < 6 && Math.abs(dy) < 6) return
      // sideways is a chip row being scrolled, up is the sheet's own scroll
      if (dy <= 0 || dx > dy) { drag.current = null; return }
      d.on = true
    }
    e.preventDefault()
    const dt = e.timeStamp - d.at
    if (dt > 0) d.v = (dy - d.dy) / dt
    d.dy = dy; d.at = e.timeStamp
    // a locked sheet gives a little and springs back, so it reads as "not this way", not stuck
    const y = Math.max(0, sheet.locked ? dy * 0.18 : dy)
    el.style.transition = 'none'
    el.style.transform = `translateY(${y}px)`
    if (back()) back().style.opacity = 1 - 0.8 * Math.min(1, y / el.offsetHeight)
  }
  const onTouchEnd = e => {
    const d = drag.current
    drag.current = null
    if (!d?.on) return
    // far enough, or a flick: a finger that stopped before lifting isn't one
    const flick = d.v > 0.5 && d.dy > 20 && e.timeStamp - d.at < 80
    if (!sheet.locked && e.type === 'touchend' && (d.dy > 110 || flick)) closeSheet(sheet.id)
    else settle()
  }

  // non-passive touchmove so preventDefault works (bottom sheets only)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => el.removeEventListener('touchmove', onTouchMove)
  }, [])
  // a layout effect, so the DOM is still there to copy; StrictMode's rehearsal finds it still open
  useLayoutEffect(() => {
    const node = root.current
    return () => { if (!useUI.getState().sheets.some(x => x.id === sheet.id)) playOut(node, sheet) }
  }, [])

  const close = () => closeSheet(sheet.id)
  const body = <SheetGuard close={close}>{sheet.render(close)}</SheetGuard>
  const mback = <div className="mback" onClick={() => { if (!sheet.locked) close() }} />
  return (
    <div ref={root}>
      {/* a whole screen over the app (the finished-workout summary): no backdrop, no swipe — it
          is left through its own buttons */}
      {sheet.kind === 'full' ? <div className={'fullsheet ' + (sheet.className || '')} role="dialog" aria-modal="true">{body}</div>
        : sheet.kind === 'center' ? <>{mback}<div className="center" role="dialog" aria-modal="true">{body}</div></>
          : <>
            {mback}
            <div className="sheet" role="dialog" aria-modal="true" ref={ref} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
              <div className="grab" />
              {body}
            </div>
          </>}
    </div>
  )
}

export default function Modals() {
  const sheets = useUI(s => s.sheets)

  // freeze the screen behind any open sheet; #app is the scroller, so this keeps its position
  useEffect(() => {
    if (!sheets.length) return
    const de = document.documentElement
    de.classList.add('sheet-open')
    const onKey = e => { if (e.key === 'Escape') useUI.getState().backSheet() }
    addEventListener('keydown', onKey)
    return () => { de.classList.remove('sheet-open'); removeEventListener('keydown', onKey) }
  }, [sheets.length > 0])

  if (!sheets.length) return null
  return (
    <div id="modal-root" className="open">
      {sheets.map(s => <Sheet key={s.id} sheet={s} />)}
    </div>
  )
}

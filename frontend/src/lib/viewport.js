// Keeps the bars at the bottom of the screen where they are when the keyboard comes and goes.
// To show the field you're typing in, iOS slides the whole page up, fixed bars and all, and some
// versions don't slide it all the way back. So: `typing` on <html> while the keyboard is up (the CSS
// hides the bars), and the page put back once it's down.
const KEYBOARD = 120   // no browser toolbar is this tall; every keyboard is taller

export function bindViewport() {
  const vv = window.visualViewport, root = document.documentElement
  if (!vv) return
  const check = () => {
    const open = root.clientHeight - vv.height * vv.scale > KEYBOARD
    root.classList.toggle('typing', open)
    if (!open && (window.scrollY || vv.offsetTop) && vv.scale === 1) window.scrollTo(0, 0)
  }
  vv.addEventListener('resize', check)
  // the slide back is animated, so look again when it should be over
  addEventListener('focusout', () => setTimeout(check, 350))
}

// Where each screen was scrolled to. #app is rebuilt on every route change (App keys it on the
// path), so without this, coming back to a list you were halfway down starts it at the top.
const TABS = ['/home', '/plan', '/stats', '/library']
const tops = {}

export const saveScroll = (path, top) => { tops[path] = top }
// Going back, and switching to a tab, return you to your place; anything opened fresh starts at
// the top, and so does Home after a workout, where what just changed is up there.
export function scrollFor(path, from, isBack) {
  if (from && from.startsWith('/workout')) return 0
  return isBack || TABS.includes(path) ? tops[path] || 0 : 0
}

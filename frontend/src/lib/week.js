// Plan screen helpers. The week is stored Sunday-first (S.week keys 0..6, 0 = Sunday), but
// people read it Monday-first, so every list here runs Mon..Sun.
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

// The weekdays a routine is scheduled on, Monday-first (Sunday last).
export const daysOnRoutine = (week, routineId) =>
  WEEK_ORDER.filter(d => week && week[d] === routineId)

// First `max` names for a card, and how many were left off. A card shows "+N more" instead of
// growing with the routine, so the week stays scannable.
export function previewList(names, max = 4) {
  // a list one over the cap would show "+1 more", which takes the same room as the name itself
  const cut = names.length === max + 1 ? max + 1 : max
  return { shown: names.slice(0, cut), more: Math.max(0, names.length - cut) }
}

// A program can carry more than one week (programs.js `weeks`, e.g. a 3-day and a 5-day one);
// they're kept as S.weekLayouts and one at a time is copied into S.week. Everything that reads
// the plan — Home, the coach's missed-day count, the day sheets — keeps reading S.week alone,
// so in a 3-day week the two extra days are rest days, not skipped ones.

// The onboarding's picked days follow the week, or a rest day would read as one missing a routine.
export function syncTrainDays(s) {
  if (!Array.isArray(s.trainDays)) return
  s.trainDays = WEEK_ORDER.filter(d => s.week[d])
  s.days = s.trainDays.length || null
}

// Switch to one of the stored layouts (call inside store.update). A day whose routine was
// deleted since is left as rest rather than pointing at nothing.
export function applyLayout(s, mode) {
  const layout = s.weekLayouts && s.weekLayouts[mode]
  if (!layout) return false
  WEEK_ORDER.forEach(d => { delete s.week[d] })
  Object.entries(layout).forEach(([d, id]) => { if (s.routines.some(r => r.id === id)) s.week[d] = id })
  s.weekMode = mode
  syncTrainDays(s)
  return true
}

// Give one weekday a routine ('' = rest) from the Plan screen (call inside store.update).
export function assignDay(s, day, routineId) {
  if (routineId) s.week[day] = routineId
  else delete s.week[day]
  // TODO(Juan): with a 3/5-day layout active, should this change also be saved into
  // s.weekLayouts[s.weekMode]? Left as is, it lasts until the next switch, which puts the
  // program's day back.
}

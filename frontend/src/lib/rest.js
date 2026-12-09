// How long to rest after a set. An exercise can carry its own `rest` (seconds), from a program
// or the config sheet; without one it falls back to the Settings value, so every routine made
// before this keeps resting exactly as it did.
import { fmtSec } from './history.js'

// What the config sheet offers. Built-in programs may use any number of seconds.
export const REST_OPTIONS = [60, 90, 120, 150, 180, 210, 240, 300]

// A superset rests once, after its last exercise (Workout.jsx), so the whole unit is asked: the
// longest rest any member carries wins. A heavy press paired with a light fly still gets the
// recovery the press was prescribed, whichever of the two happens to come last.
export function restFor(targets, fallback) {
  const own = (targets || []).map(x => x && x.rest).filter(n => n > 0)
  return own.length ? Math.max(...own) : fallback
}

// "2:30" reads better than "150s" once rests go past two minutes.
export const restLabel = sec => fmtSec(sec)

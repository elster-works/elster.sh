// The course the magpie flies. Lengths are in heights of the stage and y runs
// down, so the same course fits every screen.
export const WATER = 0.8
export const SPEED = 0.46
/** Seconds the buffer remembers. */
export const BUFFER = 12
/** Buffered frames per second. */
export const RATE = 30

const GAP = 1.45

function random(n: number) {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

export function towerAt(index: number) {
  return {
    x: index * GAP + (random(index) - 0.5) * 0.4,
    top: 0.36 + random(index + 40) * 0.26,
  }
}

/** A line that clears every mast. The autopilot and the glints follow it. */
export function route(x: number) {
  const index = Math.floor(x / GAP + 0.5)
  const near = towerAt(index)
  const other = towerAt(x < near.x ? index - 1 : index + 1)
  const from = near.x < other.x ? near : other
  const to = near.x < other.x ? other : near
  const t = Math.min(1, Math.max(0, (x - from.x) / (to.x - from.x)))
  // Climb over the masts and swoop to the water between them.
  const dip = 0.12 + random(Math.round(from.x * 10)) * 0.3
  const ease = t * t * (3 - 2 * t)
  const base = from.top + (to.top - from.top) * ease - 0.15
  return Math.min(WATER - 0.09, base + dip * Math.sin(Math.PI * t) ** 2)
}

const SPACING = 0.115
/** Glints come in runs of six with a gap after each. */
export function glintAt(index: number) {
  const x = index * SPACING
  return index % 9 < 6 ? { x, y: route(x) } : undefined
}
export function glintsBetween(from: number, to: number) {
  const found: { index: number; x: number; y: number }[] = []
  for (let i = Math.ceil(from / SPACING); i * SPACING <= to; i++) {
    const glint = glintAt(i)
    if (glint) found.push({ index: i, ...glint })
  }
  return found
}
export function towersBetween(from: number, to: number) {
  const found: { x: number; top: number }[] = []
  for (let i = Math.floor(from / GAP); i <= Math.ceil(to / GAP) + 1; i++) {
    const tower = towerAt(i)
    if (tower.x >= from && tower.x <= to) found.push(tower)
  }
  return found
}

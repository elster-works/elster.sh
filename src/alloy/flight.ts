import {
  BUFFER,
  glintsBetween,
  RATE,
  route,
  SPEED,
  towersBetween,
  WATER,
} from "./world"

/** Everything needed to draw one moment again. */
export interface Frame {
  x: number
  y: number
  angle: number
  /** Counts down from 1 after hitting a mast. */
  hit: number
  streak: number
}

const STEP = 1 / 60

/** A flight that never ends and always remembers its last seconds. */
export class Flight {
  /** Where each collected glint was picked up. Replays read this too. */
  readonly taken = new Map<number, number>()
  readonly buffer: Frame[] = []
  piloted = false
  climbing = false
  best = 0
  private now: Frame = { x: 1.2, y: route(1.2), angle: 0, hit: 0, streak: 0 }
  private speed = 0
  private debt = 0
  private ticks = 0

  constructor() {
    for (let t = 0; t < BUFFER; t += STEP) this.tick()
  }

  get frame() {
    return this.now
  }

  /** Runs the world forward. Returns true when the magpie hits a mast. */
  advance(seconds: number) {
    let crashed = false
    this.debt += seconds
    while (this.debt >= STEP) {
      this.debt -= STEP
      crashed = this.tick() || crashed
    }
    return crashed
  }

  private tick() {
    const next = { ...this.now }
    next.x += SPEED * STEP
    if (this.piloted) {
      this.speed += (this.climbing ? -1.75 : 1.25) * STEP
      this.speed = Math.max(-0.62, Math.min(0.62, this.speed))
    } else {
      const goal = route(next.x + 0.05)
      this.speed += ((goal - next.y) * 60 - this.speed * 13) * STEP
    }
    next.y += this.speed * STEP
    if (next.y < 0.09 || next.y > WATER - 0.03) {
      next.y = Math.min(WATER - 0.03, Math.max(0.09, next.y))
      this.speed = 0
    }

    let crashed = false
    next.hit = Math.max(0, next.hit - STEP * 1.2)
    if (this.piloted && !next.hit) {
      for (const tower of towersBetween(next.x - 0.03, next.x + 0.05)) {
        if (next.y < tower.top) continue
        crashed = true
        next.hit = 1
        next.streak = 0
        this.speed = -0.5
      }
    }
    for (const { index, y } of glintsBetween(next.x - 0.03, next.x + 0.05)) {
      if (this.taken.has(index) || Math.abs(y - next.y) > 0.075) continue
      this.taken.set(index, next.x)
      next.streak++
      if (this.piloted) this.best = Math.max(this.best, next.streak)
    }

    const lean = Math.atan2(this.speed, 0.75) + (next.hit ? next.hit * 9 : 0)
    next.angle += (lean - next.angle) * (next.hit ? 1 : 0.18)
    this.now = next
    if (this.ticks++ % (60 / RATE) === 0) {
      this.buffer.push(next)
      if (this.buffer.length > BUFFER * RATE + 1) this.buffer.shift()
    }
    return crashed
  }
}

/** The moment at a time in seconds, blended from the two nearest frames. */
export function frameAt(frames: readonly Frame[], seconds: number): Frame {
  const at = Math.min(frames.length - 1.001, Math.max(0, seconds * RATE))
  const a = frames[Math.floor(at)]
  const b = frames[Math.floor(at) + 1]
  const t = at % 1
  return {
    ...a,
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: b.hit > a.hit ? b.angle : a.angle + (b.angle - a.angle) * t,
  }
}

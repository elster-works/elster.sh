import { createPrint, readColor, type Color } from "../print/print"
import { shore } from "./shore"
import { readLevels, toggleSound, tuneSound } from "./sound"

interface Station {
  path: string
  section: HTMLElement
  link: HTMLAnchorElement | null
  khz: number
  name: string
  /** Stations the dial does not print. */
  listed: boolean
}

const LOWEST = 300
const HIGHEST = 5000
/** The dial pulls into a station from this far away, in kHz. */
const CAPTURE = 230
const FADE = 360
/** Glide speeds, in kHz a second, where reception starts to break up and where
 *  only scraps are left. Settling onto a station stays below the first. */
const BREAKUP = [1200, 2600]
const SCRAPS = 0.35

const root = document.documentElement
const dial = document.querySelector<HTMLElement>("#dial")!
const needle = document.querySelector<HTMLElement>("#needle")!
const scale = document.querySelector<HTMLElement>("#scale")!
const secret = document.querySelector<HTMLElement>("#secret")!
const readout = document.querySelector<HTMLElement>("#khz")!
const status = document.querySelector<HTMLElement>("#status")!
const empty = document.querySelector<HTMLElement>("#empty")!
const canvas = document.querySelector<HTMLCanvasElement>(".scene")!
const reduced = matchMedia("(prefers-reduced-motion: reduce)")

const stations = [...document.querySelectorAll<HTMLElement>(".station")].map(
  (section): Station => {
    const path = section.dataset.path!
    const link = document.querySelector<HTMLAnchorElement>(
      `#scale a[href="${path}"]`,
    )
    return {
      path,
      section,
      link,
      khz: Number(section.dataset.khz),
      name: section.dataset.name!,
      listed: Boolean(link),
    }
  },
)
const listed = stations.filter((station) => station.listed)

// Letters of a title and words of a paragraph drop out one by one.
for (const { section } of stations) {
  for (const title of section.querySelectorAll("h1, h2")) {
    title.setAttribute("aria-label", title.textContent.trim())
    split(title, "")
  }
  for (const text of section.querySelectorAll("p")) split(text, " ")
}

function split(parent: Element, separator: string) {
  const walker = document.createTreeWalker(parent, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  for (const node of nodes) {
    const parts = node.data.trim().split(separator)
    const lead = /^\s/.test(node.data) ? " " : ""
    const trail = /\s$/.test(node.data) ? " " : ""
    const bits = parts.flatMap((part, index) => {
      if (!part.trim()) return [part]
      const bit = document.createElement("span")
      bit.className = "bit"
      bit.textContent = part
      bit.style.setProperty("--t", (0.25 + Math.random() * 0.45).toFixed(2))
      bit.style.setProperty("--slip", (Math.random() * 2 - 1).toFixed(2))
      if (!separator) bit.ariaHidden = "true"
      return index && separator ? [separator, bit] : [bit]
    })
    node.replaceWith(lead, ...bits, trail)
  }
}

let khz = stationAtLocation().khz
let target: number | undefined
let speed = 0
/** Follows the speed of a glide, with a short lag so reception never jumps. */
let rush = 0
let held = false
let wheel = 0
let wheelDirection = 0
let pixels = 0.2
let current: Station | undefined

function stationAtLocation() {
  // Keep old bookmarks working and replace their fragments with station paths.
  const legacy = stations.find(
    ({ section }) => location.hash === `#${section.id}`,
  )
  if (legacy) {
    history.replaceState(null, "", legacy.path + location.search)
    return legacy
  }
  return stations.find(({ path }) => path === location.pathname) ?? stations[0]
}

function nearest(to = khz) {
  let best = stations[0]
  for (const station of stations)
    if (Math.abs(station.khz - to) < Math.abs(best.khz - to)) best = station
  return best
}

// Glide along the shore between stations and slow down in front of each one.
function camera() {
  if (khz <= stations[0].khz) return (khz - stations[0].khz) / 900
  for (let i = 1; i < stations.length; i++) {
    const from = stations[i - 1].khz
    const to = stations[i].khz
    if (khz <= to) {
      const t = (khz - from) / (to - from)
      return i - 1 + t * t * (3 - 2 * t)
    }
  }
  return stations.length - 1 + (khz - stations.at(-1)!.khz) / 900
}

function signalOf(station: Station) {
  const away = Math.abs(khz - station.khz)
  const t = Math.min(1, Math.max(0, (away - 12) / FADE))
  // A station the dial races past only flickers through the static.
  const [from, to] = BREAKUP
  const r = Math.min(1, Math.max(0, (rush - from) / (to - from)))
  return (1 - t * t * (3 - 2 * t)) * (1 - (1 - SCRAPS) * r * r * (3 - 2 * r))
}

let paper: Color
let water: Color
let feather: Color
let sun: Color
function readPalette() {
  paper = readColor("--ew-surface")
  water = readColor("--ew-water")
  feather = readColor("--ew-text")
  sun = readColor("--ew-sun")
}
readPalette()

const print = createPrint(canvas, shore, () => {
  dirty = true
})
let dirty = true
let elapsed = 40
let frame = 0

function render() {
  dirty = false
  const cam = camera()
  const lock = signalOf(nearest())
  const { width = 0, height = 0 } = print ?? {}
  print?.draw(
    {
      paper,
      inks: [water, sun, feather, sun],
      // Static breaks the sun up, so only a clear signal gets the clean edge.
      disc:
        lock === 1 && cam < 0.5
          ? [
              width * (0.5 - cam * 1.1),
              height * 0.26,
              Math.min(height * 0.091, width * 0.144),
            ]
          : undefined,
    },
    {
      uCam: cam,
      uTime: elapsed,
      uFrame: frame % 4096,
      uLock: lock,
      uFlight: reduced.matches ? 0 : 1,
      uSwing: swing,
    },
  )
}

let limits: number[]
function layout() {
  const span = listed.at(-1)!.khz - listed[0].khz
  // Leave room for adjacent project names even when one sticks to the edge.
  pixels = Math.max(0.15, (Math.min(innerWidth / 2, 720) * 0.88) / span)
  limits = listed.map(({ link }) => innerWidth / 2 - link!.offsetWidth / 2 - 6)
  scale.style.setProperty("--pixels", `${pixels}px`)
  show()
}

function show() {
  // Hold a name at the edge of the screen for a moment instead of cutting it.
  for (const [index, { link, khz: at }] of listed.entries()) {
    const x = (at - khz) * pixels
    const limit = limits[index]
    const pinned = Math.min(limit, Math.max(-limit, x)) - x
    link!.style.marginLeft = `${Math.min(56, Math.max(-56, pinned))}px`
  }
  const near = nearest()
  const signal = signalOf(near)
  scale.style.transform = `translateX(${(-khz * pixels).toFixed(2)}px)`
  readout.textContent = String(Math.round(khz))
  for (const { section } of stations) {
    const on = section === near.section ? signal : 0
    section.style.setProperty("--signal", on.toFixed(3))
    section.inert = on < 0.9
    section.dataset.on = String(on > 0.25)
  }
  needle.ariaValueNow = String(Math.round(khz))
  needle.ariaValueText = `${Math.round(khz)} kilohertz, ${
    signal > 0.9 ? near.name : "static"
  }`
  empty.ariaHidden = String(
    signal > 0.25 || held || wheel !== 0 || target !== undefined,
  )
  tuneSound({
    station: near.section.id,
    signal,
    offset: khz - near.khz,
  })
  const locked = signal > 0.98 ? near : undefined
  if (locked !== current) {
    current = locked
    secret.hidden = locked?.section.id !== "seven"
    for (const { link } of listed) {
      if (link === locked?.link) link?.setAttribute("aria-current", "true")
      else link?.removeAttribute("aria-current")
    }
    if (locked) {
      root.dataset.station = locked.section.id
      status.textContent = `${locked.name}, ${locked.khz} kilohertz`
      if (
        location.pathname !== locked.path &&
        (wheel || target === undefined || target === locked.khz)
      )
        history.replaceState(null, "", locked.path + location.search)
    }
  }
  dirty = true
}

function cancelWheel() {
  window.clearTimeout(wheel)
  wheel = 0
}

function tune(to: number) {
  cancelWheel()
  root.dataset.tuned = "true"
  if (reduced.matches) {
    khz = to
    target = undefined
    show()
    return
  }
  target = to
}

function step(direction: number) {
  const base = target ?? khz
  const next =
    direction > 0
      ? listed.find((station) => station.khz > base + 12)
      : listed.findLast((station) => station.khz < base - 12)
  if (next) tune(next.khz)
}

function settle(at: number) {
  const near = nearest(at)
  if (Math.abs(at - near.khz) < CAPTURE) tune(near.khz)
  show()
}

// The dial can rest between stations after a slow turn. A flick, a drag along
// the shore and the wheel all carry on to the next one.
function release(direction: number, at = khz) {
  const ahead = listed.some((station) =>
    direction > 0 ? station.khz > at : station.khz < at,
  )
  if (direction && ahead && Math.abs(at - nearest(at).khz) > 40) step(direction)
  else settle(at)
}

function move(delta: number) {
  cancelWheel()
  target = undefined
  speed = 0
  khz = Math.min(HIGHEST, Math.max(LOWEST, khz + delta))
  root.dataset.tuned = "true"
  show()
}

// Drag the shore or the dial. Both follow the pointer.
for (const surface of [dial, canvas]) {
  let last = 0
  let when = 0
  let velocity = 0
  let travelled = 0
  surface.addEventListener("pointerdown", (event) => {
    if (event.button) return
    cancelWheel()
    last = event.clientX
    when = event.timeStamp
    velocity = travelled = 0
    held = true
  })
  surface.addEventListener("pointermove", (event) => {
    if (!held || !(event.buttons & 1)) return
    // The shore is much longer than the scale, so it takes a longer drag.
    const grip = surface === canvas ? innerWidth / 2500 : pixels
    const delta = -(event.clientX - last) / grip
    travelled += Math.abs(event.clientX - last)
    if (travelled < 5) return
    if (!surface.hasPointerCapture(event.pointerId))
      surface.setPointerCapture(event.pointerId)
    const seconds = Math.max(1, event.timeStamp - when) / 1000
    velocity += (delta / seconds - velocity) * 0.35
    last = event.clientX
    when = event.timeStamp
    move(delta)
  })
  for (const type of ["pointerup", "pointercancel"] as const)
    surface.addEventListener(type, (event) => {
      if (!held) return
      held = false
      if (travelled < 5) return
      const flick = event.timeStamp - when < 90 && Math.abs(velocity) > 500
      release(surface === canvas || flick ? Math.sign(velocity) : 0)
    })
  // A drag that starts on a station name must not follow its link.
  surface.addEventListener(
    "click",
    (event) => {
      if (travelled < 5) return
      event.preventDefault()
      event.stopPropagation()
    },
    true,
  )
  surface.addEventListener("dragstart", (event) => event.preventDefault())
}

addEventListener(
  "wheel",
  (event) => {
    if (event.ctrlKey) return
    const delta =
      Math.abs(event.deltaX) > Math.abs(event.deltaY)
        ? event.deltaX
        : event.deltaY
    if (!delta || held) return
    const unit =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1
    const amount = Math.max(-160, Math.min(160, delta * unit * 1.4))
    // Accumulate trackpad events between frames. A new gesture takes over
    // from the visible needle, even mid-glide.
    const continuing = wheel && Math.sign(amount) === wheelDirection
    const base = continuing ? (target ?? khz) : khz
    if (!continuing) speed = 0
    wheelDirection = Math.sign(amount)
    root.dataset.tuned = "true"
    window.clearTimeout(wheel)
    wheel = window.setTimeout(() => {
      wheel = 0
      release(wheelDirection, target ?? khz)
    }, 140)
    target = Math.min(HIGHEST, Math.max(LOWEST, base + amount))
    if (reduced.matches) {
      khz = target
      target = undefined
      show()
    }
  },
  { passive: true },
)

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const arrows: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 }
  const direction = arrows[event.key]
  if (direction && event.shiftKey) {
    move(direction * 10)
  } else if (direction) step(direction)
  else if (event.key === "Home") tune(listed[0].khz)
  else if (event.key === "End") tune(listed.at(-1)!.khz)
  else return
  event.preventDefault()
})

for (const link of document.querySelectorAll<HTMLAnchorElement>(
  ".mark, #scale a",
)) {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const station = listed.find(({ path }) => path === link.pathname)
    if (!station) return
    event.preventDefault()
    tune(station.khz)
  })
}
addEventListener("popstate", () => tune(stationAtLocation().khz))

const audio = document.querySelector<HTMLButtonElement>("#audio")!
audio.disabled = !window.AudioContext
audio.onclick = async () => {
  const playing = await toggleSound()
  audio.setAttribute("aria-pressed", String(playing))
  document.querySelector("#state")!.textContent = playing ? "on" : "off"
}

// Bars jump up with the sound and fall back more slowly.
const bars = [...audio.querySelectorAll<HTMLElement>(".wave i")]
const heights = bars.map(() => 0)
function meter(seconds: number) {
  const levels = reduced.matches ? undefined : readLevels(bars.length)
  for (const [index, bar] of bars.entries()) {
    if (!levels) {
      heights[index] = 0
      bar.style.height = ""
      continue
    }
    const change = levels[index] - heights[index]
    heights[index] += change * (1 - Math.exp(-seconds * (change > 0 ? 30 : 7)))
    bar.style.height = `${(2 + heights[index] * 20).toFixed(1)}px`
  }
}

// Travelling along the shore swings the load on the crane, which then settles.
let swing = 0
let swingSpeed = 0
let place = camera()
let pace = 0
function sway(seconds: number) {
  const now = camera()
  if (reduced.matches || !seconds) {
    swing = swingSpeed = pace = 0
    place = now
    return
  }
  const next = (now - place) / seconds
  swingSpeed += (next - pace) * 0.42 - (swing * 6 + swingSpeed * 1.1) * seconds
  swing = Math.max(-0.45, Math.min(0.45, swing + swingSpeed * seconds))
  place = now
  pace = next
}

// The water runs at 24 frames a second. Tuning runs as fast as the display.
let last = 0
let printed = 0
function animate(now: number) {
  requestAnimationFrame(animate)
  const seconds = Math.min(0.05, (now - last) / 1000)
  last = now
  const settling = rush > BREAKUP[0]
  rush += ((held ? 0 : Math.abs(speed)) - rush) * (1 - Math.exp(-seconds * 20))
  if (target !== undefined && !held) {
    // Short steps keep the glide the same length on a slow display.
    const pull = wheel ? 22 : 7.5
    const steps = Math.ceil(seconds / 0.008)
    const step = seconds / steps
    for (let i = 0; i < steps; i++) {
      speed += ((target - khz) * pull * pull - 2 * pull * speed) * step
      // Even a fast flick should spend several frames crossing the fade.
      speed = Math.max(-3200, Math.min(3200, speed))
      const next = khz + speed * step
      if ((target - next) * (target - khz) <= 0) {
        khz = target
        speed = 0
        break
      }
      khz = next
    }
    if (Math.abs(target - khz) < 2 && Math.abs(speed) < 30) {
      khz = target
      target = undefined
      speed = 0
    }
    show()
  } else if (settling) show()
  sway(seconds)
  meter(seconds)
  if (now - printed >= 1000 / 24 - 2) {
    if (!reduced.matches) {
      elapsed += Math.min(0.1, (now - printed) / 1000)
      frame++
      dirty = true
    }
    printed = now
  }
  if (dirty) render()
}

new MutationObserver(() => {
  readPalette()
  dirty = true
}).observe(root, { attributeFilter: ["data-ew-theme"] })
addEventListener("resize", layout)
void document.fonts.ready.then(layout)

// The page comes on slightly off its station and finds it.
if (!reduced.matches && signalOf(nearest()) === 1) {
  target = khz
  khz += khz === stations[0].khz ? 210 : -210
}
layout()
requestAnimationFrame(animate)

import { createPrint, readColor, type Color } from "../print/print"
import { coast } from "./coast"
import { Flight, frameAt, type Frame } from "./flight"
import { BUFFER, glintsBetween, SPEED, towersBetween, WATER } from "./world"

const hero = document.querySelector<HTMLElement>("#hero")!
const scene = document.querySelector<HTMLCanvasElement>(".scene")!
const pitch = document.querySelector<HTMLElement>("#pitch")!
const track = document.querySelector<HTMLElement>("#track")!
const strip = document.querySelector<HTMLCanvasElement>("#strip")!
const keep = document.querySelector<HTMLElement>("#keep")!
const playhead = document.querySelector<HTMLElement>("#playhead")!
const say = document.querySelector<HTMLElement>("#say")!
const flyButton = document.querySelector<HTMLButtonElement>("#fly")!
const clipButton = document.querySelector<HTMLButtonElement>("#clip")!
const handles = [...keep.querySelectorAll<HTMLElement>("[data-edge]")]
const reduced = matchMedia("(prefers-reduced-motion: reduce)")

const SHORTEST = 1
const flight = new Flight()
/** The buffer, frozen when somebody clipped it. */
let clip: Frame[] | undefined
let trim = { start: 0, end: BUFFER }
let time = 0
let idle = 0
let elapsed = 10

let paper: Color
let inks: readonly [Color, Color, Color, Color]
function readPalette() {
  paper = readColor("--ew-surface")
  inks = [
    readColor("--ew-water"),
    readColor("--alloy"),
    readColor("--ew-text"),
    readColor("--ew-sun"),
  ]
}
readPalette()

const print = createPrint(scene, coast, () => {
  dirty = true
})
let dirty = true
let visible = true

function render(frame: Frame) {
  dirty = false
  if (!print) return
  const { width, height } = print
  const tall = width < height
  // On a tall screen the text takes the sky and the flight stays below it.
  const top = tall ? pitch.offsetTop + pitch.offsetHeight - 20 : 0
  const stage = height - top
  const center = width * (tall ? 0.34 : 0.56)
  const left = frame.x - center / stage
  const right = left + width / stage
  const screen = (x: number) => (x - left) * stage
  const glints = glintsBetween(left - 0.05, right + 0.05)
    .slice(-24)
    .flatMap(({ index, x, y }) => {
      const taken = flight.taken.get(index)
      const gone = taken === undefined ? 0 : (frame.x - taken) / 0.12
      const fade = gone < 0 ? 1 : 1 - Math.min(1, gone)
      return [screen(x), top + y * stage, fade, index]
    })
  while (glints.length < 96) glints.push(0)
  const towers = towersBetween(left - 0.15, right + 0.15)
    .slice(0, 6)
    .flatMap((tower) => [screen(tower.x), top + tower.top * stage, 1, 0])
  while (towers.length < 24) towers.push(0)
  const moon = [
    width * (tall ? 0.66 : 0.74),
    top + stage * (tall ? 0.42 : 0.4),
    Math.min(stage * 0.25, width * 0.24),
  ] as const
  print.draw(
    { paper, inks, disc: moon },
    {
      uTime: elapsed,
      uStage: [top, stage],
      uScroll: frame.x,
      uText: tall ? -stage : pitch.offsetWidth,
      uMagpie: [
        center,
        top + frame.y * stage,
        frame.angle,
        reduced.matches ? 0 : 1,
      ],
      uMoon: moon,
      "uGlints[0]": glints,
      "uTowers[0]": towers,
    },
  )
}

// The strip prints how high the magpie flew, with a mark for every glint it
// took and every mast it hit.
const pen = strip.getContext("2d")!
function drawStrip(frames: readonly Frame[]) {
  const width = strip.clientWidth
  const height = strip.clientHeight
  const scale = Math.min(window.devicePixelRatio || 1, 2)
  if (strip.width !== Math.round(width * scale)) {
    strip.width = Math.round(width * scale)
    strip.height = Math.round(height * scale)
  }
  pen.setTransform(scale, 0, 0, scale, 0, 0)
  pen.clearRect(0, 0, width, height)
  const css = getComputedStyle(document.documentElement)
  const [ink, accent, text, red] = [
    "--ew-water",
    "--alloy",
    "--ew-text",
    "--ew-sun",
  ].map((name) => css.getPropertyValue(name))
  const gap = 5
  const start = frames[0].x
  const step = (BUFFER * SPEED * gap) / width
  // Fix the columns to the course so the dots travel with the picture.
  for (let c = Math.ceil(start / step); ; c++) {
    const x = ((c * step - start) / step) * gap
    if (x > width) break
    const frame = frameAt(frames, (x / width) * BUFFER)
    const line = 10 + ((frame.y - 0.09) / (WATER - 0.12)) * (height - 20)
    pen.fillStyle = frame.hit ? red : ink
    pen.beginPath()
    for (let row = 0; row * gap * 0.5 < height; row++) {
      if ((row + c) % 2) continue
      const y = row * gap * 0.5
      if (y < line) continue
      const size = gap * 0.42 * Math.exp((line - y) / (height * 0.42))
      pen.moveTo(x + size, y)
      pen.arc(x, y, size, 0, Math.PI * 2)
    }
    pen.fill()
  }
  const end = frames.at(-1)!.x
  for (const { index } of glintsBetween(start - 0.1, end)) {
    const taken = flight.taken.get(index)
    if (taken === undefined || taken < start || taken > end) continue
    const x = ((taken - start) / (BUFFER * SPEED)) * width
    const { y } = frameAt(frames, (x / width) * BUFFER)
    pen.fillStyle = index % 9 === 5 ? text : accent
    pen.fillRect(x - 1, 4 + ((y - 0.09) / (WATER - 0.12)) * (height - 20), 2, 6)
  }
}

function tell(text: string) {
  if (say.textContent !== text) say.textContent = text
}
const seconds = (value: number) => `${value.toFixed(1)} s`

function showTrim() {
  keep.style.left = `${(trim.start / BUFFER) * 100}%`
  keep.style.right = `${100 - (trim.end / BUFFER) * 100}%`
  for (const handle of handles) {
    const edge = handle.dataset.edge as "start" | "end"
    handle.ariaValueNow = trim[edge].toFixed(1)
    handle.ariaValueText = seconds(trim[edge])
  }
  tell(
    trim.end - trim.start < BUFFER
      ? `${seconds(trim.end - trim.start)} kept. In Alloy you would now name it and choose who can watch.`
      : `Your last ${BUFFER} seconds. Drag either end to trim them.`,
  )
}

function setMode(mode: "auto" | "flying" | "clip") {
  hero.dataset.mode = mode
  flight.piloted = mode === "flying"
  flight.climbing = false
  flyButton.textContent =
    mode === "clip"
      ? "Back to the flight"
      : mode === "flying"
        ? "Let it fly itself"
        : "Fly the magpie"
  clipButton.hidden = mode === "clip"
  for (const handle of handles) handle.tabIndex = mode === "clip" ? 0 : -1
  if (mode !== "clip") clip = undefined
  if (mode === "auto")
    tell(`The buffer always holds the last ${BUFFER} seconds.`)
  if (mode === "flying") {
    idle = 0
    tell("Hold space or press the picture to climb. Press C to clip.")
    scene.focus({ preventScroll: true })
  }
  dirty = true
}

function takeClip() {
  clip = [...flight.buffer]
  trim = { start: 0, end: BUFFER }
  time = 0
  setMode("clip")
  drawStrip(clip)
  showTrim()
  if (!reduced.matches)
    scene.animate([{ opacity: 0.15 }, { opacity: 1 }], {
      duration: 380,
      easing: "ease-out",
    })
}

let returning: "auto" | "flying" = "auto"
flyButton.onclick = () => {
  if (clip) setMode(reduced.matches ? "auto" : returning)
  else setMode(flight.piloted ? "auto" : "flying")
}
clipButton.onclick = () => {
  returning = flight.piloted ? "flying" : "auto"
  takeClip()
  handles[0].focus({ preventScroll: true })
}

document.addEventListener("keydown", (event) => {
  if (!flight.piloted || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key === " " || event.key === "ArrowUp") {
    event.preventDefault()
    flight.climbing = true
    idle = 0
  } else if (event.key === "c") clipButton.click()
  else if (event.key === "Escape") setMode("auto")
})
document.addEventListener("keyup", (event) => {
  if (event.key !== " " && event.key !== "ArrowUp") return
  if (flight.piloted) event.preventDefault()
  flight.climbing = false
})
scene.addEventListener("pointerdown", (event) => {
  if (!flight.piloted || event.button) return
  scene.setPointerCapture(event.pointerId)
  flight.climbing = true
  idle = 0
})
for (const type of ["pointerup", "pointercancel"] as const)
  scene.addEventListener(type, () => {
    flight.climbing = false
  })
scene.addEventListener("contextmenu", (event) => {
  if (flight.piloted) event.preventDefault()
})

// Trimming works like the trimmer in Alloy. Drag an end to resize, drag the
// middle to slide, click anywhere to jump.
let drag: { part: "start" | "end" | "move" | "seek"; grab: number } | undefined
const at = (event: PointerEvent) => {
  const box = track.getBoundingClientRect()
  return ((event.clientX - box.left) / box.width) * BUFFER
}
function setEdge(edge: "start" | "end", to: number) {
  if (edge === "start")
    trim.start = Math.max(0, Math.min(trim.end - SHORTEST, to))
  else trim.end = Math.min(BUFFER, Math.max(trim.start + SHORTEST, to))
  time = edge === "start" ? trim.start : trim.end
  showTrim()
}
function pull(to: number) {
  if (!drag) return
  if (drag.part === "start" || drag.part === "end") setEdge(drag.part, to)
  else if (drag.part === "move") {
    const length = trim.end - trim.start
    const start = Math.max(0, Math.min(BUFFER - length, to - drag.grab))
    trim = { start, end: start + length }
    time = start
    showTrim()
  } else time = Math.max(0, Math.min(BUFFER, to))
  dirty = true
}
track.addEventListener("pointerdown", (event) => {
  if (!clip || event.button) return
  const handle = (event.target as Element).closest<HTMLElement>("[data-edge]")
  const whole = trim.end - trim.start === BUFFER
  const inside = (event.target as Element).closest("#keep")
  drag = {
    part: handle
      ? (handle.dataset.edge as "start" | "end")
      : inside && !whole
        ? "move"
        : "seek",
    grab: at(event) - trim.start,
  }
  track.setPointerCapture(event.pointerId)
  if (drag.part === "seek") pull(at(event))
})
track.addEventListener("pointermove", (event) => pull(at(event)))
for (const type of ["pointerup", "pointercancel"] as const)
  track.addEventListener(type, () => {
    if (drag?.part === "end") time = Math.max(trim.start, trim.end - 1.5)
    drag = undefined
  })
for (const handle of handles)
  handle.addEventListener("keydown", (event) => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!direction) return
    event.preventDefault()
    const edge = handle.dataset.edge as "start" | "end"
    setEdge(edge, trim[edge] + direction * (event.shiftKey ? 1 : 0.1))
    dirty = true
  })

let last = 0
let drawn = 0
function animate(now: number) {
  requestAnimationFrame(animate)
  const delta = Math.min(0.1, (now - last) / 1000)
  last = now
  if (!visible || document.hidden) return
  const moving = !reduced.matches || flight.piloted
  if (moving) elapsed += delta
  if (clip) {
    if (!drag && moving) {
      time += delta
      if (time >= trim.end || time < trim.start) time = trim.start
    }
    playhead.style.left = `${(time / BUFFER) * 100}%`
    render(frameAt(clip, time))
    return
  }
  if (moving) {
    const crashed = flight.advance(delta)
    if (flight.piloted) {
      idle = flight.climbing ? 0 : idle + delta
      const { streak, hit } = flight.frame
      if (crashed) tell("You hit a mast. That one is worth a clip.")
      else if (!hit && streak > 2) tell(`${streak} in a row.`)
      if (idle > 6) setMode("auto")
    }
  }
  // The autopilot can run at half the rate of a flight.
  if (!dirty && (!moving || (!flight.piloted && now - drawn < 30))) return
  drawn = now
  render(flight.frame)
  drawStrip(flight.buffer)
}

new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
}).observe(hero)
new MutationObserver(() => {
  readPalette()
  dirty = true
  if (clip) drawStrip(clip)
}).observe(document.documentElement, { attributeFilter: ["data-ew-theme"] })
new ResizeObserver(() => {
  dirty = true
  if (clip) drawStrip(clip)
}).observe(strip)
setMode("auto")
requestAnimationFrame(animate)

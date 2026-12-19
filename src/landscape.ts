const canvas = document.querySelector<HTMLCanvasElement>(".scene")!
const ctx = canvas.getContext("2d")!

// Each row of the screen is offset by half a cell for a 45° print angle.
function printLandscape() {
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const scale = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  ctx.scale(scale, scale)
  const palette = getComputedStyle(document.documentElement)
  const paper = palette.getPropertyValue("--ew-surface").trim()
  const ink = palette.getPropertyValue("--ew-water").trim()
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, width, height)
  const pitch = Math.min(7, Math.max(4.5, width / 215))
  const radius = Math.min(height * 0.091, width * 0.144)
  const horizon = height * 0.736
  const span = Math.max(width, height)
  let seed = 127
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }

  function dot(x: number, y: number, size: number) {
    ctx.moveTo(x + size, y)
    ctx.arc(x, y, size, 0, Math.PI * 2)
  }

  ctx.fillStyle = ink
  ctx.beginPath()
  for (let i = 0; i < (width * height) / 4200; i++) {
    dot(random() * width, random() * horizon, 0.3 + random() ** 4)
  }
  ctx.fill()

  // Ridge heights in fractions of the frame, from left to right.
  const ranges = [
    [
      0.13, 0.11, 0.15, 0.1, 0.075, 0.086, 0.04, 0.05, 0.026, 0.033, 0.01,
      0.026, 0.04, 0.05, 0.09, 0.08, 0.12, 0.1, 0.165, 0.14, 0.18,
    ],
    [
      0.22, 0.19, 0.17, 0.12, 0.1, 0.061, 0.04, 0.024, 0.012, 0, 0, 0, 0, 0.02,
      0.03, 0.065, 0.06, 0.1, 0.12, 0.11, 0.16,
    ],
    [
      0.155, 0.105, 0.09, 0.06, 0.025, 0.018, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.02,
      0.04, 0.05, 0.075, 0.09, 0.11,
    ],
  ]
  function ridge(points: number[], x: number) {
    const n = Math.min(19.999, (x / width) * 20)
    const i = Math.floor(n)
    const base = points[i] + (points[i + 1] - points[i]) * (n - i)
    const crags =
      Math.sin(x / 8) * 3 + Math.sin(x / 19) * 5 + Math.sin(x * 0.57) * 2
    return base * height + Math.min(1, base * 12) * crags
  }

  ctx.beginPath()
  const red: number[] = []
  for (let row = 0; (row * pitch) / 2 < horizon; row++) {
    const y = (row * pitch) / 2
    const dy = (y - height * 0.26) / radius
    if (Math.abs(dy) > 1 + pitch / radius && y < height * 0.46) continue
    for (let x = ((row % 2) * pitch) / 2; x < width; x += pitch) {
      const dx = (x - width / 2) / radius
      const grain = random()
      if (dx * dx + dy * dy < (1 + pitch / radius) ** 2) {
        red.push(x, y, pitch * (0.53 - 0.39 * ((dy + 1) / 2) ** 2))
        continue
      }
      let tone = 0.45 * Math.exp((y - horizon) / (height * 0.056))
      for (const [layer, points] of ranges.entries()) {
        const below = y - horizon + ridge(points, x)
        if (below > 0) {
          tone = (0.28 - layer * 0.118) * Math.exp(-below / (height * 0.09))
        }
      }
      const size = pitch * tone * (0.76 + grain * 0.46)
      if (size > 0.28) dot(x, y, size)
    }
  }
  ctx.fill()
  ctx.save()
  ctx.beginPath()
  ctx.arc(width / 2, height * 0.26, radius, 0, Math.PI * 2)
  ctx.clip()
  const vermilion = palette.getPropertyValue("--ew-sun").trim()
  ctx.fillStyle = vermilion
  ctx.beginPath()
  for (let i = 0; i < red.length; i += 3) dot(red[i], red[i + 1], red[i + 2])
  ctx.fill()
  ctx.restore()

  // Keep the print grid and its grain fixed. Only wave heights move.
  const waterSeed = seed
  function drawWater(time: number) {
    seed = waterSeed
    red.length = 0
    ctx.fillStyle = paper
    ctx.fillRect(
      0,
      Math.floor(horizon * scale) / scale,
      width,
      height - horizon + 1,
    )
    ctx.fillStyle = ink
    ctx.beginPath()
    for (
      let row = Math.ceil((2 * horizon) / pitch);
      (row * pitch) / 2 < height;
      row++
    ) {
      const y = (row * pitch) / 2
      const depth = (y - horizon) / (height - horizon)
      const swell = 22 * Math.log(depth + 0.16) - time * 0.88
      const fade = 1 - depth ** 0.7
      for (let x = ((row % 2) * pitch) / 2; x < width; x += pitch) {
        const u = (x - width / 2) / span
        const grain = random()
        const wave = Math.sin(
          swell +
            2 * Math.sin(20 * u + depth * 17 - time * 0.29) +
            Math.sin(51 * u - 11 * depth + time * 0.42),
        )
        const ripple = Math.sin(
          137 * depth -
            time * 1.65 +
            Math.sin(67 * u + time * 0.58) * 2 +
            Math.sin(23 * u + depth * 9),
        )
        const tone =
          (0.12 +
            0.34 * ((wave + 1) / 2) ** 4 +
            0.11 * ripple +
            0.12 * Math.exp(-depth * 14)) *
          fade
        const distance = Math.abs(x - width / 2) / radius
        const glint = Math.max(
          0,
          1 - distance / ((0.36 + depth * 0.75) * (grain + 0.4)),
        )
        const reflection = glint * (0.5 + 0.5 * ripple) * (1 - depth * 0.78)
        const size = pitch * tone * (0.76 + grain * 0.46) * (1 - reflection)
        if (size > 0.28) dot(x, y, size)
        if (reflection > 0.03)
          red.push(x, y, pitch * 0.42 * Math.sqrt(reflection))
      }
    }
    ctx.fill()
    ctx.fillStyle = vermilion
    ctx.beginPath()
    for (let i = 0; i < red.length; i += 3) dot(red[i], red[i + 1], red[i + 2])
    ctx.fill()
  }
  water = drawWater
  drawWater(elapsed)
}

const reduced = matchMedia("(prefers-reduced-motion: reduce)")
let water: ((time: number) => void) | undefined
let elapsed = 0
let last = 0
let frame = 0

function animate(now: number) {
  if (now - last >= 1000 / 24) {
    elapsed += Math.min(now - last, 100) / 1000
    last = now
    water?.(elapsed)
  }
  frame = requestAnimationFrame(animate)
}

function updateMotion() {
  cancelAnimationFrame(frame)
  if (document.hidden || reduced.matches) return
  last = performance.now()
  frame = requestAnimationFrame(animate)
}

document.addEventListener("visibilitychange", updateMotion)
reduced.addEventListener("change", updateMotion)
updateMotion()

new ResizeObserver(printLandscape).observe(canvas)
new MutationObserver(printLandscape).observe(document.documentElement, {
  attributeFilter: ["data-ew-theme"],
})

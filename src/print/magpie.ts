// The magpie from the brand artwork (magpie-on-dark.svg, 56 by 48), taken apart
// so its wings can beat. With the wings up it looks exactly like the original.
export const magpie = {
  farWing: "m25 11 1-10 8 15-3 5z",
  body: "M1 46 20 25 26 22 31 24 36 16 43 14 48 18 56 20 46 22 37 32 24 33z",
  tail: "M4 36 18 23 19 26z",
  wing: "M20 25 6 3 25 14 31 24z",
  /** The dark cut in the near wing. It only shows from above. */
  cut: "m16 13 9 6 4 8-7-5z",
}

/** How the parts move from wings up to wings down in the print. The logo in the
 * header is too crisp for this and has its own beat in Magpie.astro. */
export const beat = {
  wing: { hinge: [25, 24.5], stretch: -1.5, sweep: -14 },
  farWing: { hinge: [32, 25], stretch: -1.25, sweep: 4 },
  lift: -4,
} as const

export const POSES = 8

/** Draws every pose side by side, from wings up to wings down, as a texture.
 * Red holds the body, green the cut and blue the eye. */
export function drawPoses() {
  const size = 256
  const canvas = document.createElement("canvas")
  canvas.width = size * POSES
  canvas.height = size
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#000"
  ctx.fillRect(0, 0, canvas.width, size)

  const shape = (path: string) => new Path2D(path)
  function fill(color: string, path: string) {
    ctx.fillStyle = color
    ctx.fill(shape(path))
  }
  function swing(wing: typeof beat.wing | typeof beat.farWing, down: number) {
    const [x, y] = wing.hinge
    const sweep = Math.tan((wing.sweep * down * Math.PI) / 180)
    ctx.translate(x, y)
    ctx.transform(1, 0, sweep, 1 + (wing.stretch - 1) * down, 0, 0)
    ctx.translate(-x, -y)
  }

  for (let pose = 0; pose < POSES; pose++) {
    const down = pose / (POSES - 1)
    // A pose is 64 units wide and high, which leaves room for the wing tips.
    ctx.setTransform(size / 64, 0, 0, size / 64, pose * size, 0)
    ctx.translate(4, 4 + beat.lift * down)
    ctx.save()
    swing(beat.farWing, down)
    fill("#f00", magpie.farWing)
    ctx.restore()
    fill("#f00", magpie.body)
    fill("#f00", magpie.tail)
    ctx.save()
    swing(beat.wing, down)
    fill("#f00", magpie.wing)
    if (down < 0.5) fill("#0f0", magpie.cut)
    ctx.restore()
    fill("#00f", "M39 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0z")
  }
  return canvas
}

// Prints a scene as halftone dots. The first pass asks the scene for the size
// of every dot, one texel per dot. The second pass draws the dots at full
// resolution. Rows are offset by half a cell for a 45° screen angle.
import { drawPoses } from "./magpie"
import { common, ink, vertex } from "./shaders"

export type Color = readonly [number, number, number]
type Value = number | readonly number[]

export interface Palette {
  paper: Color
  /** Inks print in this order, so the last one covers the others. */
  inks: readonly [Color, Color, Color, Color]
  /** Center and radius of a sun printed in the second ink. */
  disc?: readonly [x: number, y: number, radius: number]
}

export interface Print {
  readonly width: number
  readonly height: number
  draw: (palette: Palette, uniforms: Record<string, Value>) => void
}

export function readColor(name: string): Color {
  const hex = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}

/** Returns nothing when the browser has no WebGL2. The page works without. */
export function createPrint(
  canvas: HTMLCanvasElement,
  scene: string,
  onChange: () => void,
): Print | undefined {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  })
  if (!context) return undefined
  const gl = context

  function compile(source: string) {
    const program = gl.createProgram()
    for (const [type, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, source],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, text)
      gl.compileShader(shader)
      if (
        import.meta.env.DEV &&
        !gl.getShaderParameter(shader, gl.COMPILE_STATUS)
      )
        throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error")
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    const locations = new Map<string, WebGLUniformLocation | null>()
    return {
      use: () => gl.useProgram(program),
      set(name: string, value: Value) {
        if (!locations.has(name))
          locations.set(name, gl.getUniformLocation(program, name))
        const at = locations.get(name)!
        if (typeof value === "number") gl.uniform1f(at, value)
        else if (value.length === 2) gl.uniform2fv(at, value)
        else if (value.length === 3) gl.uniform3fv(at, value)
        else gl.uniform4fv(at, value)
      },
    }
  }

  let tone: ReturnType<typeof compile>
  let dots: ReturnType<typeof compile>
  let target: WebGLFramebuffer | null = null
  let sizes: WebGLTexture | null = null
  let bird: WebGLTexture | null = null
  let columns = 0
  let rows = 0
  let pitch = 6
  let scale = 1
  const size = { width: 0, height: 0 }

  function texture(filter: number) {
    const id = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, id)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return id
  }

  function setup() {
    tone = compile(common + scene)
    dots = compile(ink)
    bird = texture(gl.LINEAR)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      drawPoses(),
    )
    sizes = texture(gl.NEAREST)
    target = gl.createFramebuffer()
  }

  function resize() {
    size.width = canvas.clientWidth
    size.height = canvas.clientHeight
    if (!size.width || !size.height) return
    scale = Math.min(window.devicePixelRatio || 1, 2)
    pitch = Math.min(7, Math.max(4.5, size.width / 215))
    canvas.width = Math.round(size.width * scale)
    canvas.height = Math.round(size.height * scale)
    columns = Math.ceil(size.width / pitch) + 1
    rows = Math.ceil((size.height * 2) / pitch) + 1
    gl.bindTexture(gl.TEXTURE_2D, sizes)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      columns,
      rows,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    )
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      sizes,
      0,
    )
    onChange()
  }

  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault())
  canvas.addEventListener("webglcontextrestored", () => {
    setup()
    resize()
  })
  setup()
  new ResizeObserver(resize).observe(canvas)

  return {
    get width() {
      return size.width
    },
    get height() {
      return size.height
    },
    draw(palette, uniforms) {
      if (!columns || gl.isContextLost()) return
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.viewport(0, 0, columns, rows)
      gl.bindTexture(gl.TEXTURE_2D, bird)
      tone.use()
      tone.set("uSize", [size.width, size.height])
      tone.set("uPitch", pitch)
      for (const name in uniforms) tone.set(name, uniforms[name])
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.bindTexture(gl.TEXTURE_2D, sizes)
      dots.use()
      dots.set("uHeight", canvas.height)
      dots.set("uScale", scale)
      dots.set("uPitch", pitch)
      dots.set("uDisc", palette.disc ?? [0, 0, -1e4])
      dots.set("uPaper", palette.paper)
      dots.set("uInkA", palette.inks[0])
      dots.set("uInkB", palette.inks[1])
      dots.set("uInkC", palette.inks[2])
      dots.set("uInkD", palette.inks[3])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}

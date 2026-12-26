import type { Brief } from "../catalogue.ts"
import { drawPattern, patternCount } from "./patterns.ts"
import * as shaders from "./shaders.ts"

export type Theme = "light" | "dark"
export type Handlers = {
  onHover: (entry: Brief | null) => void
  onOpen: (entry: Brief) => void
  /** The opened page has unfolded. */
  onFlat: () => void
  /** The opened page is back in the book. */
  onClosed: () => void
  /** The graphics card gave up. */
  onLost: () => void
}
export type Book = {
  /** Shows another component on the opened page. */
  show: (entry: Brief) => void
  close: () => void
  /** Something else covers the opened page, so drawing can stop until it closes or changes. */
  rest: () => void
  setTheme: (theme: Theme) => void
  destroy: () => void
}

const { width: W, height: H } = shaders.sheet
const columns = 22, rows = 8
const gap = 0.34, snap = 0.17
/** One printed picture with its caption below, in the shared texture. */
const cell = { width: 320, height: 448, picture: 398, across: 6 }
const pickSize = [480, 300] as const
/** The recordings' shapes, from scripts/previews.ts. */
const tallShape = 600 / 740, wideShape = 960 / 600

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ease = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x))
const inOut = (x: number) => ((x = clamp(x)), x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2)
/** Even turning, but sheets cross the front quickly and pack together at the back. */
const angleOf = (u: number) => gap * Math.tanh(u / snap) + Math.sign(u) * (Math.PI - gap) * (1 - (1 - Math.abs(u) / Math.PI) ** 1.18)

/** Null when the browser cannot draw it. */
export function createBook(canvas: HTMLCanvasElement, sheets: (Brief | null)[], theme: Theme, handlers: Handlers): Book | null {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false })
  if (!context || context.isContextLost()) return null
  const gl = context
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
  const count = sheets.length
  const stop = new AbortController()
  const listen = { signal: stop.signal, passive: true }

  /* ---------- programs and geometry ---------- */
  function program([vertex, fragment]: readonly [string, string]) {
    const p = gl.createProgram()
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(kind)!
      gl.shaderSource(s, source)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s)))
      return null
    }
    const u: Record<string, WebGLUniformLocation | null> = {}
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(p, i)!
      u[name] = gl.getUniformLocation(p, name)
    }
    return { p, u }
  }
  const room = program(shaders.room), page = program(shaders.page)
  if (!room || !page) return null

  const grid: number[] = [], triangles: number[] = []
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= columns; x++) grid.push(x / columns, y / rows)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const i = y * (columns + 1) + x
      triangles.push(i, i + 1, i + columns + 1, i + 1, i + columns + 2, i + columns + 1)
    }
  }
  const leaves = gl.createVertexArray(), empty = gl.createVertexArray()
  const data = new Float32Array(count * 8), instances = gl.createBuffer()
  gl.bindVertexArray(leaves)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW)
  gl.bindBuffer(gl.ARRAY_BUFFER, instances)
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
  for (const [location, offset] of [[1, 0], [2, 16]]) {
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 32, offset)
    gl.vertexAttribDivisor(location, 1)
  }

  /* ---------- pictures: every still in one texture, plus two more for the page in use ---------- */
  const entries = [...new Set(sheets.filter((e) => e !== null))]
  const cells = entries.length + (sheets.includes(null) ? patternCount : 0)
  const down = Math.ceil(cells / cell.across)
  const atlas = gl.createTexture()
  const sheet = document.createElement("canvas")
  sheet.width = cell.across * cell.width
  sheet.height = down * cell.height
  const ink = sheet.getContext("2d")!
  const font = `400 17px ${getComputedStyle(canvas).fontFamily}`
  const recording = (entry: Brief, file: string) => (entry.media ? `/previews/${entry.slug}/${file}?v=${entry.media}` : "")

  const stills = entries.map((entry) => {
    const image = new Image()
    image.src = recording(entry, "portrait.webp")
    return image
  })

  function print() {
    for (let i = 0; i < cells; i++) {
      const entry: Brief | undefined = entries[i]
      const x = (i % cell.across) * cell.width, y = Math.floor(i / cell.across) * cell.height
      ink.fillStyle = "#000"
      ink.fillRect(x, y, cell.width, cell.height)
      ink.save()
      ink.beginPath()
      ink.rect(x, y, cell.width, cell.picture)
      ink.clip()
      ink.translate(x, y)
      if (entry) {
        ink.fillStyle = entry.background ?? "#000"
        ink.fillRect(0, 0, cell.width, cell.picture)
        const still = stills[i], scale = Math.max(cell.width / still.naturalWidth, cell.picture / still.naturalHeight)
        const w = still.naturalWidth * scale, h = still.naturalHeight * scale
        if (still.naturalWidth) ink.drawImage(still, (cell.width - w) / 2, (cell.picture - h) / 2, w, h)
      } else drawPattern(ink, i - entries.length, cell.width, cell.picture)
      ink.restore()
      ink.fillStyle = "#fff"
      ink.font = font
      ink.textBaseline = "middle"
      ink.textAlign = "left"
      if (entry) ink.fillText(entry.name, x + 5, y + cell.picture + 25, cell.width - 50)
      ink.textAlign = "right"
      ink.fillText(String(i + 1), x + cell.width - 5, y + cell.picture + 25)
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, atlas)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic")
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8)
  }

  function pictureTexture(unit: number) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return (picture: TexImageSource) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    }
  }

  /** The portrait clip. Loads when first needed and fades in over the printed still. */
  function createTall() {
    const put = pictureTexture(1)
    const video = document.createElement("video")
    Object.assign(video, { muted: true, loop: true, playsInline: true, preload: "auto" })
    let source = "", playing = false, fade = 0, drawn = -1
    const play = (on: boolean) => {
      if (on === playing) return
      playing = on
      if (on) video.play().catch(() => {}) // The first frame, or the still, stays.
      else video.pause()
    }
    return {
      play,
      /** Puts the current frame in the texture. Returns how much of it to show. */
      update(entry: Brief, dt: number) {
        const next = recording(entry, "portrait.mp4")
        if (next !== source) {
          play(false)
          source = next
          fade = 0
          drawn = -1
          if (next) video.src = next
          else video.removeAttribute("src")
        }
        if (!source) return 0
        play(!calm)
        if (video.readyState >= video.HAVE_CURRENT_DATA) {
          if (video.currentTime !== drawn) put(video)
          drawn = video.currentTime
          fade = Math.min(1, fade + dt * 5)
        }
        return ease(fade)
      },
    }
  }

  /** The landscape still. Not the clip: starting a second video can hold the page up for a second, right as a page opens. */
  function createWide() {
    const put = pictureTexture(3)
    let source = "", loaded = false, fade = 0
    return (entry: Brief, dt: number) => {
      const next = recording(entry, "landscape.webp")
      if (next !== source) {
        source = next
        loaded = false
        fade = 0
        const image = new Image()
        image.src = next
        if (next) image.decode().then(() => {
          if (source !== next || stop.signal.aborted) return
          put(image)
          loaded = true
        }, () => {}) // The portrait picture stays.
      }
      if (loaded) fade = Math.min(1, fade + dt * 5)
      return ease(fade)
    }
  }
  const tall = createTall(), wide = createWide()

  /* ---------- picking: draw sheet numbers small, read the one under the pointer ---------- */
  const pickTarget = gl.createFramebuffer(), pickDepth = gl.createRenderbuffer(), pickPixel = new Uint8Array(4)
  gl.activeTexture(gl.TEXTURE2)
  const pickTexture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, pickTexture)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, ...pickSize)
  gl.bindRenderbuffer(gl.RENDERBUFFER, pickDepth)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, ...pickSize)
  gl.bindFramebuffer(gl.FRAMEBUFFER, pickTarget)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pickTexture, 0)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pickDepth)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)

  /* ---------- state ---------- */
  let patterns = 0
  const pages = sheets.map((entry, i) => ({
    entry,
    pattern: entry ? 0 : entries.length + (patterns++ % patternCount),
    hover: 0,
    wobble: Math.sin(i * 12.9898),
    angle: null as number | null,
    lag: 0,
  }))
  const footer = matchMedia("(min-width: 640px)")
  let spin = 0.4, speed = 1, flick = 0, drag: number | null = null, moved = 0
  let hovered = -1, awake = -1, opened = -1, openT = 0, direction = 0, isFlat = false, resting = false
  let toneTo = theme === "dark" ? 1 : 0, tone = toneTo
  let mx = 0, my = 0, sx = 0, sy = 0
  let pointer: [number, number] | null = null, tap: [number, number] | null = null
  let born = performance.now(), then = born, ticks = 0, request = 0

  function hover(i: number) {
    if (i === hovered) return
    hovered = i
    canvas.style.cursor = i >= 0 ? "pointer" : ""
    handlers.onHover(i >= 0 ? pages[i].entry : null)
  }

  function frame(now: number) {
    request = requestAnimationFrame(frame)
    const dt = Math.min(0.12, Math.max(0, now - then) / 1000)
    then = now
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 1.5)
    if (!w || !h) return
    const pixels = [Math.round(w * dpr), Math.round(h * dpr)]
    const resized = canvas.width !== pixels[0] || canvas.height !== pixels[1]
    if (resting && !resized && Math.abs(toneTo - tone) < 0.004) return
    if (resized) [canvas.width, canvas.height] = pixels

    openT = clamp(openT + (direction * dt) / (calm ? 0.01 : 1.7))
    const k = inOut(openT)
    if (direction < 0 && openT === 0 && opened >= 0) {
      opened = -1
      direction = 0
      handlers.onClosed()
    }
    if (direction > 0 && openT === 1 && !isFlat) {
      isFlat = true
      handlers.onFlat()
    }

    tone += (toneTo - tone) * (1 - Math.exp(-dt * 5))
    sx += (mx - sx) * (1 - Math.exp(-dt * 2.5))
    sy += (my - sy) * (1 - Math.exp(-dt * 2.5))
    speed += ((opened >= 0 || calm || hovered >= 0 || drag !== null ? 0 : 1) - speed) * (1 - Math.exp(-dt * 4))
    if (drag === null) {
      if (opened < 0) spin -= (speed * 0.068 + flick) * dt
      flick *= Math.exp(-dt * 2.2)
    }

    const focal = 4.7, aspect = w / h
    const cam = [focal, aspect, Math.max(6.3, (0.98 * focal) / aspect) + k * 0.9, 0]
    const intro = calm ? 9 : (now - born) / 1000
    const light = [ease((intro - 0.1) / 1.8), 1 - 0.78 * k, tone]
    const look = [0.4 + sy * 0.035, sx * 0.07]
    const fan = 1 - (1 - clamp((intro - 0.5) / 2.6)) ** 4
    const slots = pages.map((p, i) => {
      let u = ((i / count) * Math.PI * 2 + spin) % (Math.PI * 2)
      if (u > Math.PI) u -= Math.PI * 2
      if (u < -Math.PI) u += Math.PI * 2
      let a = angleOf(u)
      a = (a < 0 ? -1 : 1) * (Math.PI - (Math.PI - Math.abs(a)) * fan)
      let move = a - (p.angle ?? a)
      if (Math.abs(move) > Math.PI) move = 0
      p.angle = a
      p.lag += (clamp((-move / Math.max(dt, 0.004)) * 1.1, -0.55, 0.55) - p.lag) * (1 - Math.exp(-dt * 6))
      p.hover += (Number(hovered === i || opened === i) - p.hover) * (1 - Math.exp(-dt * 7))
      return [a, p.lag, opened === i ? k : 0, p.hover, p.entry ? entries.indexOf(p.entry) : p.pattern, 0, p.wobble, i]
    })

    // The page in use comes alive. The rest stay printed.
    const foot = footer.matches ? 58 : 92
    const open = { left: w * 0.05, top: h * 0.05, width: w * 0.9, height: h * 0.9 }
    // A tall opened page, as on phones, is closer to the portrait recording and keeps it.
    const widens = (open.width - 16) / (open.height - 8 - foot) > 1.14
    let wideness = 0
    if (opened >= 0) awake = opened
    else if (hovered >= 0) awake = hovered
    const active = awake >= 0 && pages[awake].hover > 0.02 ? pages[awake] : null
    if (active && !(widens && k === 1)) slots[awake][5] = tall.update(active.entry!, dt) * Math.max(ease(active.hover * 2), Math.min(1, k * 8))
    else tall.play(false)
    if (active && opened >= 0 && widens) wideness = wide(active.entry!, dt) * ease((k - 0.12) / 0.5)

    slots.sort((a, b) => b[2] - a[2] || Math.abs(a[0]) - Math.abs(b[0])).forEach((v, i) => data.set(v, i * 8))
    gl.bindBuffer(gl.ARRAY_BUFFER, instances)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data)

    const depth = 2, unit = (2 * depth) / focal / h
    const X = (x: number) => (x - w / 2) * unit, Y = (y: number) => (h / 2 - y) * unit
    const use = ({ p, u }: NonNullable<typeof page>) => {
      gl.useProgram(p)
      gl.uniform4fv(u.cam, cam)
      gl.uniform3fv(u.light, light)
      gl.uniform2fv(u.look, look)
      return u
    }
    const drawPages = (pick: 0 | 1) => {
      const u = use(page!)
      gl.bindVertexArray(leaves)
      gl.uniform1i(u.pick, pick)
      gl.uniform4f(u.rect, X(open.left), Y(open.top + open.height), X(open.left + open.width), Y(open.top))
      gl.uniform1f(u.depth, depth)
      gl.uniform4f(u.pad, 8 * unit, foot * unit, 8 * unit, 8 * unit)
      gl.uniform4f(u.shape, cell.width / cell.picture, tallShape, wideShape, wideness)
      gl.uniform2f(u.cells, cell.across, down)
      gl.uniform1i(u.atlas, 0)
      gl.uniform1i(u.tall, 1)
      gl.uniform1i(u.wide, 3)
      gl.drawElementsInstanced(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0, count)
    }
    /** The sheet at a point, or -1. Pattern pages do not count. */
    const pick = ([x, y]: [number, number]) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, pickTarget)
      gl.viewport(0, 0, ...pickSize)
      gl.enable(gl.DEPTH_TEST)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      drawPages(1)
      gl.readPixels(Math.floor((x / w) * pickSize[0]), Math.floor((1 - y / h) * pickSize[1]), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pickPixel)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      const i = pickPixel[0] - 1
      return pages[i]?.entry ? i : -1
    }

    if (opened < 0 && intro > 2.5) {
      const chosen = tap ? (hovered >= 0 ? hovered : pick(tap)) : -1
      if (chosen >= 0) {
        opened = chosen
        direction = 1
        isFlat = false
        flick = 0
        hover(-1)
        handlers.onOpen(pages[chosen].entry!)
      } else if (pointer && drag === null && ticks++ % 3 === 0) hover(pick(pointer))
    }
    tap = null

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.disable(gl.DEPTH_TEST)
    use(room!)
    gl.bindVertexArray(empty)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.enable(gl.DEPTH_TEST)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    drawPages(0)
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)
  }

  /* ---------- interaction ---------- */
  const at = (e: PointerEvent): [number, number] => {
    const box = canvas.getBoundingClientRect()
    return [e.clientX - box.left, e.clientY - box.top]
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (opened >= 0 || !e.isPrimary || e.button) return
    drag = e.clientX
    moved = 0
    flick = 0
  }, listen)
  window.addEventListener("pointermove", (e) => {
    const mouse = e.pointerType === "mouse"
    pointer = mouse && e.target === canvas ? at(e) : null
    if (!pointer) hover(-1)
    if (mouse && !calm) {
      mx = (e.clientX / innerWidth) * 2 - 1
      my = (e.clientY / innerHeight) * 2 - 1
    }
    if (drag === null || !e.isPrimary) return
    const dx = e.clientX - drag
    drag = e.clientX
    moved += Math.abs(dx)
    if (moved > 5) {
      hover(-1)
      canvas.style.cursor = "grabbing"
    }
    spin += dx * 0.0022
    flick = -dx * 0.035
  }, listen)
  const release = (e: PointerEvent) => {
    if (drag === null || !e.isPrimary) return
    if (e.type === "pointerup" && moved <= 5) tap = at(e)
    else canvas.style.cursor = ""
    drag = null
  }
  window.addEventListener("pointerup", release, listen)
  window.addEventListener("pointercancel", release, listen)
  canvas.addEventListener("wheel", (e) => {
    const lines = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1
    if (opened < 0) flick = clamp(flick + (e.deltaY + e.deltaX) * lines * 0.0012, -1.2, 1.2)
  }, listen)
  window.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (d && opened < 0 && !e.altKey && !e.ctrlKey && !e.metaKey) flick = d * 0.35
  }, listen)
  canvas.addEventListener("webglcontextlost", () => {
    cancelAnimationFrame(request)
    handlers.onLost()
  }, listen)

  // Print once the font and stills are in, or after a second without them. Then draw a hidden frame to warm the shaders and start the clock.
  const loaded = Promise.allSettled([document.fonts.load(font), ...stills.filter((s) => s.src).map((s) => s.decode())])
  const soon = new Promise<"late">((resolve) => setTimeout(resolve, 1000, "late"))
  Promise.race([loaded, soon]).then((first) => {
    if (stop.signal.aborted) return
    print()
    if (first === "late") loaded.then(() => stop.signal.aborted || print())
    request = requestAnimationFrame((now) => {
      frame(now)
      requestAnimationFrame(() => requestAnimationFrame(() => (born = then = performance.now())))
    })
  })

  return {
    show(entry) {
      if (opened < 0) return
      pages[opened].entry = entry
      resting = false
    },
    close() {
      if (opened < 0) return
      direction = -1
      resting = false
    },
    rest() {
      if (!isFlat || direction < 0) return
      resting = true
      tall.play(false)
    },
    setTheme(next) {
      toneTo = next === "dark" ? 1 : 0
    },
    destroy() {
      stop.abort()
      cancelAnimationFrame(request)
      tall.play(false)
      // React mounts twice on the same canvas while developing, and that second book needs the context.
      if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext()
    },
  }
}

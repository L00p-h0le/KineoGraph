export const palettes = {
  Spectrum: ["#8b5cf6", "#d343e1", "#f0416e", "#ffa017", "#ffed80"],
  Lagoon: ["#2544de", "#008aff", "#00c6dd", "#35e6bd", "#ceff94"],
  Ember: ["#9e1240", "#ee2745", "#ff6435", "#ffab42", "#ffe3ae"],
  Iris: ["#4330bd", "#7953ff", "#b38aff", "#f4a6eb", "#ffdfef"],
  Glacier: ["#13265c", "#315bd6", "#589dff", "#97dcff", "#ddfbff"],
} as const

export type RingSettings = {
  dark: boolean
  bloom: boolean
  lines: boolean
  rotation: number
  drift: number
  width: number
  palette: keyof typeof palettes
}

export const defaults: RingSettings = {
  dark: true,
  bloom: true,
  lines: false,
  rotation: 1,
  drift: 1,
  width: 100,
  palette: "Spectrum",
}

const vertex = `
    layout(location=0) in vec2 coords;
    uniform vec2 size;
    uniform float thickness;
    uniform float phase;
    uniform float flow;
    out vec2 arc;
    uniform bool glow;
    out float layer;
    void main(){
      float aspect = size.x/size.y;
      float tilt = aspect < 1. ? min(1.05,atan(1./aspect)-.45) : max(.52,atan(1./aspect)+.45);
      vec2 axis = vec2(cos(tilt),sin(tilt));
      // The inner radius exceeds the viewport's support along the fixed axis.

      float radius = .52 * dot(size,axis) / (1.-thickness);
      vec3 along = vec3(axis,0.);
      vec3 across = vec3(-axis.y*cos(phase),axis.x*cos(phase),sin(phase));
      arc = vec2(cos(coords.x-flow),sin(coords.x-flow));
      // Extend the fixed axis while keeping the face-on arcs inside the crop.
      vec3 radial = 1.10*along*cos(coords.x) + .78*across*sin(coords.x);
      vec3 tangent = .78*across*cos(coords.x) - 1.10*along*sin(coords.x);
      vec2 side = vec2(-axis.y,axis.x);
      float perspective = 1.+.26*radial.z;
      vec2 xy = radial.xy + side*dot(side,radial.xy)*(.26*radial.z);
      vec2 projected = tangent.xy + .26*side*dot(side,tangent.xy*radial.z + radial.xy*tangent.z);
      // Spread the ribbon across the projected curve so the stripes survive an edge-on flip.
      vec2 widthAxis = normalize(vec2(-projected.y,projected.x));
      if(dot(widthAxis,side)<0.) widthAxis = -widthAxis;
      layer = coords.y*(glow ? 1.9 : 1.);
      xy += widthAxis*layer*thickness*(1.+.15*radial.z)*(1.-.18*sin(phase)*sin(phase));
      gl_Position = vec4(2.*radius*xy/size,-radial.z*.8,1.);
    }`
const fragment = `
    precision highp float;
    in vec2 arc;
    uniform bool glow;
    uniform vec3 palette[5];
    uniform vec3 background;
    uniform vec3 glowEdges[2];
    uniform bool lines;
    in float layer;
    out vec4 color;

    void main(){
      // Two opposing fans travel with the ring. Keep the fold off-center as it opens.
      float fan = .5 + arc.x*arc.y;
      float width = .60 + .40*fan;
      float sweep = .12*(1.-fan);
      float t = .5*(1.+(-layer-sweep)/width);
      float aa = max(.0002,.5*fwidth(t));
      if(glow){
        float distanceToEdge = max(0.,abs(layer+sweep)-width);
        float intensity = .25*exp(-5.*distanceToEdge)*(1.-smoothstep(.45,.9,distanceToEdge));
        vec3 tint = mix(glowEdges[0],glowEdges[1],smoothstep(.15,.85,t));
        color = vec4(mix(background,tint,intensity),1.);
        return;
      }
      // Violet holds the fold while the warm bands open at different rates.
      vec4 edges = mix(vec4(.59,.70,.81,.925),vec4(.33,.46,.63,.82),fan);
      vec4 band = smoothstep(edges-aa,edges+aa,vec4(t));
      vec3 rgb = mix(palette[0],palette[1],band.x);
      rgb = mix(rgb,palette[2],band.y);
      rgb = mix(rgb,palette[3],band.z);
      rgb = mix(rgb,palette[4],band.w);
      if(lines){
        float spacing = 40.*t;
        float pixel = fwidth(spacing);
        float line = abs(fract(spacing)-.5);
        float ink = 1.-smoothstep(0.,.13+.5*pixel,line);
        rgb *= 1.-.065*ink*(1.-smoothstep(.24,.50,pixel));
      }
      // Unused margins must leave the rear arc visible in the depth buffer.
      float outside = max(-t,t-1.);
      if(outside > aa) discard;
      color = vec4(rgb,1.-smoothstep(-aa,aa,outside));
    }`

export function createRing(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false })
  if (!context) throw Error("WebGL 2 unavailable")
  const gl = context
  const program = gl.createProgram()
  function attach(type: number, source: string) {
    const stage = gl.createShader(type)
    if (!stage) throw Error("Shader allocation failed")
    gl.shaderSource(stage, "#version 300 es\n" + source)
    gl.compileShader(stage)
    gl.attachShader(program, stage)
    gl.deleteShader(stage)
  }
  attach(gl.VERTEX_SHADER, vertex)
  attach(gl.FRAGMENT_SHADER, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw Error(error || "Ring shader failed to link")
  }
  gl.useProgram(program)
  const vertices = [],
    indices = []
  for (let i = 0; i <= 320; i++) {
    const angle = (i * Math.PI) / 160
    vertices.push(angle, -1, angle, 1)
    const k = i * 2
    if (i < 320) indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
  }
  const positions = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, positions)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const elements = gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)

  const size = gl.getUniformLocation(program, "size")
  const phase = gl.getUniformLocation(program, "phase")
  const flow = gl.getUniformLocation(program, "flow")
  const glow = gl.getUniformLocation(program, "glow")
  let settings = defaults
  let angle = 1.1
  let colorAngle = 0
  let frame = 0
  let previous = 0
  let visible = false
  let paused = false

  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform1f(phase, angle)
    gl.uniform1f(flow, colorAngle)
    if (settings.bloom) {
      gl.uniform1i(glow, 1)
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.uniform1i(glow, 0)
    }
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
  }
  function tick(now: number) {
    const delta = Math.max(0, now - previous) * Math.PI
    angle += (delta * settings.rotation) / 30000
    colorAngle += (delta * settings.drift) / 32000
    previous = now
    draw()
    frame = requestAnimationFrame(tick)
  }
  function refresh() {
    cancelAnimationFrame(frame)
    if (!visible || document.hidden) return
    draw()
    previous = performance.now()
    if (!paused && (settings.rotation || settings.drift)) frame = requestAnimationFrame(tick)
  }
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    const scale = Math.min(devicePixelRatio, 1.5, 1800 / Math.max(w, h))
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(size, canvas.width, canvas.height)
    refresh()
  })
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  })
  resize.observe(canvas)
  visibility.observe(canvas)
  document.addEventListener("visibilitychange", refresh)
  return {
    update(next: RingSettings, stopped: boolean) {
      settings = next
      paused = stopped
      const bg = next.dark ? ([11 / 255, 11 / 255, 12 / 255] as const) : ([1, 1, 1] as const)
      gl.clearColor(...bg, 1)
      gl.uniform3fv(gl.getUniformLocation(program, "background"), [...bg])
      gl.uniform1i(gl.getUniformLocation(program, "lines"), Number(next.lines))
      gl.uniform1f(gl.getUniformLocation(program, "thickness"), (0.16 * next.width) / 100)
      const channels = palettes[next.palette].flatMap((hex) =>
        [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255),
      )
      gl.uniform3fv(gl.getUniformLocation(program, "palette[0]"), channels)
      const tint =
        next.palette === "Spectrum"
          ? [0.55, 0.26, 1, 1, 0.57, 0.12]
          : [...channels.slice(0, 3), ...channels.slice(-3)]
      gl.uniform3fv(gl.getUniformLocation(program, "glowEdges[0]"), tint)
      refresh()
    },
    dispose() {
      cancelAnimationFrame(frame)
      resize.disconnect()
      visibility.disconnect()
      document.removeEventListener("visibilitychange", refresh)
      gl.deleteBuffer(positions)
      gl.deleteBuffer(elements)
      gl.useProgram(null)
      gl.deleteProgram(program)
    },
  }
}

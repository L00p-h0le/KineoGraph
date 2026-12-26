// Quiet prints for the sheets between components while there are still few of them.
type Draw = (c: CanvasRenderingContext2D, w: number, h: number, t: number, m: number, s: number) => void

const inks = [["#d3d1ca", "#2a2a2a"], ["#25272b", "#b8bcc4"], ["#8d9a94", "#1a211e"], ["#c4b49c", "#33291b"], ["#343a4a", "#b9c1d6"], ["#d8d8da", "#7a2f2a"]]
const turn = Math.PI * 2

const draws: Draw[] = [
  // Rings
  (c, w, h, t, m, s) => {
    for (let i = 1; i < 26; i++) {
      c.beginPath()
      c.arc(w / 2 + Math.sin(t * 0.5 + s) * i * m * 0.004, h / 2 + Math.cos(t * 0.5) * i * m * 0.004, i * m * 0.034, 0, turn)
      c.stroke()
    }
  },
  // Bent lines
  (c, w, h, t, m, s) => {
    for (let i = 0; i < 46; i++) {
      const x = (w * (i + 0.5)) / 46
      c.beginPath()
      c.moveTo(x, h * 0.1)
      c.quadraticCurveTo(x + Math.sin(i * 0.2 + t + s) * m * 0.16, h / 2, x, h * 0.9)
      c.stroke()
    }
  },
  // Quarter circles
  (c, w, h, _t, m) => {
    const k = m / 8
    for (let x = 0; x < w; x += k) {
      for (let y = 0; y < h; y += k) {
        const odd = ((x + y) / k) & 1
        c.beginPath()
        c.arc(x + (odd ? k : 0), y, k, odd ? Math.PI / 2 : 0, odd ? Math.PI : Math.PI / 2)
        c.stroke()
      }
    }
  },
  // One large letter
  (c, w, h, _t, m, s) => {
    c.font = `400 ${m * 0.95}px ${getComputedStyle(document.body).fontFamily}`
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillText("&?Rag8"[(s * 2 + 1) % 6], w / 2, h / 2 + m * 0.04)
  },
  // Spokes
  (c, w, h, t, m) => {
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * turn + t * 0.1
      c.beginPath()
      c.moveTo(w / 2 + Math.cos(a) * m * 0.1, h / 2 + Math.sin(a) * m * 0.1)
      c.lineTo(w / 2 + Math.cos(a + 0.5) * m * 0.4, h / 2 + Math.sin(a + 0.5) * m * 0.4)
      c.stroke()
    }
  },
  // Bars
  (c, w, h, t, _m, s) => {
    for (let i = 0; i < 9; i++) c.fillRect(w * 0.14, h * (0.12 + i * 0.088), w * (0.2 + 0.52 * (0.5 + 0.5 * Math.sin(i * 1.7 + s + t))), h * 0.036)
  },
]

export const patternCount = 12

export function drawPattern(c: CanvasRenderingContext2D, i: number, w: number, h: number) {
  const [paper, ink] = inks[(i * 5 + (i > 5 ? 1 : 0)) % 6]
  const m = Math.min(w, h)
  c.save()
  c.fillStyle = paper
  c.fillRect(0, 0, w, h)
  c.fillStyle = c.strokeStyle = ink
  c.lineWidth = m / 260
  draws[i % 6](c, w, h, 1.35 + (i + 12) * 0.21, m, i)
  c.restore()
}

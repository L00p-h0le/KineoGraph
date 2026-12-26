// Records a looping clip and a still of each new or changed component. Needs Chrome and ffmpeg on this computer.
import { spawn, spawnSync } from "node:child_process"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { chromium, type Browser, type Page } from "@playwright/test"
import type { FromFrame } from "../lib/preview.ts"
import type { Entry } from "../lib/types.ts"
import { ownClip, previewHash, previewProblem, shapes, type Previews } from "./previews.ts"
import { scanProject } from "./scan/index.ts"

const project = join(import.meta.dirname, "..")
const components = join(project, "components")
const clips = join(project, "public/previews")
const saved = join(project, "data/previews.json")

const fps = 30
const seconds = 4
const blend = 0.5
const frames = (seconds + blend) * fps
const video = ["-an", "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]

/** Without all of these a browser guesses, and shows small clips in duller colours than the component's. */
const colours = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv"

function ffmpeg(args: string[], input?: Buffer[]) {
  return new Promise<void>((resolve, reject) => {
    const run = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["pipe", "ignore", "pipe"] })
    let log = ""
    run.stderr.on("data", (text) => (log += text))
    run.on("error", reject)
    run.on("close", (code) => (code ? reject(new Error(`ffmpeg failed: ${log}`)) : resolve()))
    run.stdin.on("error", () => {}) // ffmpeg stopped early. Its exit code says why.
    run.stdin.end(input && Buffer.concat(input))
  })
}

/** The address of `npm run dev` if it is already running here, or of one started for this. */
async function openSite() {
  const answers = async (url: string) => (await fetch(url).catch(() => null))?.ok ?? false
  try {
    const { appUrl } = JSON.parse(readFileSync(join(project, ".next/dev/lock"), "utf8"))
    if (await answers(`${appUrl}/components`)) return { url: appUrl as string, close: () => {} }
  } catch {
    // Not running.
  }
  const url = "http://localhost:4310"
  const server = spawn(process.execPath, [join(project, "node_modules/next/dist/bin/next"), "dev", "-p", "4310"], { cwd: project, stdio: "ignore" })
  const close = () => void server.kill()
  for (let i = 0; i < 120; i++) {
    if (await answers(`${url}/components`)) return { url, close }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  close()
  throw new Error("The site did not start. Run npm run dev to see why.")
}

type Watched = Window & { seen: FromFrame[] }

/** Waits, in real time, until the component is showing. Throws what it threw. */
async function shown(page: Page) {
  for (let i = 0; i < 300; i++) {
    const seen = await page.evaluate(() => (window as unknown as Watched).seen)
    const error = seen.find((m) => m.type === "error")
    if (error) throw new Error(error.message)
    if (seen.some((m) => m.type === "ready")) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error("It did not show within 30 seconds.")
}

async function openPage(browser: Browser, [width, height]: readonly [number, number]) {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.addInitScript(() => {
    const seen: FromFrame[] = ((window as unknown as Watched).seen = [])
    window.addEventListener("message", (event) => seen.push(event.data))
  })
  return page
}

/** Throws when the component crashes. Its own clip would hide that. */
async function opens(browser: Browser, url: string) {
  const page = await openPage(browser, shapes.landscape)
  try {
    await page.goto(url)
    await shown(page)
    await page.waitForTimeout(1000)
    await shown(page)
  } finally {
    await page.close()
  }
}

/** Steps the page's clock one frame at a time, so the clip is smooth however slow the component is to draw. */
async function capture(browser: Browser, url: string, size: readonly [number, number]) {
  const [width, height] = size
  const page = await openPage(browser, size)
  try {
    await page.clock.install()
    await page.goto(url)
    await shown(page)
    await page.waitForLoadState("networkidle")
    // Everything has loaded, so stop the clock and start the component again from its beginning.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    await page.evaluate(() => {
      ;(window as unknown as Watched).seen.length = 0
      window.postMessage({ type: "replay" }, location.origin)
    })
    await shown(page)

    const pictures: Buffer[] = []
    for (let i = 0; i < frames; i++) {
      const across = i / (frames - 1)
      await page.mouse.move(width * (0.15 + 0.7 * across), height * (0.7 - 0.4 * across))
      if (i === Math.round(frames / 2)) await page.mouse.click(width / 2, height / 2)
      await page.clock.runFor(1000 / fps)
      // CSS animations do not follow the page's clock, so they are moved by hand.
      await page.evaluate((step) => {
        for (const a of document.getAnimations()) {
          const at = Number(a.currentTime ?? 0) + (a.playState === "paused" ? step : 0)
          if (at >= Number(a.effect?.getComputedTiming().endTime ?? Infinity)) a.finish()
          else {
            a.pause()
            a.currentTime = at
          }
        }
      }, 1000 / fps)
      pictures.push(await page.screenshot({ type: "jpeg", quality: 95 }))
    }
    await shown(page)
    return pictures
  } finally {
    await page.close()
  }
}

async function record(entry: Entry, browser: Browser, site: string) {
  const folder = join(clips, entry.slug)
  mkdirSync(folder, { recursive: true })
  const own = ownClip(entry, components)
  for (const [shape, size] of Object.entries(shapes)) {
    const [width, height] = size
    const mp4 = join(folder, `${shape}.mp4`)
    if (own) {
      await opens(browser, `${site}/preview/${entry.slug}`)
      await ffmpeg(["-i", own, "-t", "10", "-vf", `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${fps},${colours}`, ...video, mp4])
    } else {
      const pictures = await capture(browser, `${site}/preview/${entry.slug}`, size)
      // Starts half a second in, and ends by blending into that first half second, so it loops without a jump.
      const loop = `[0:v]split[a][b];[a]trim=start=${blend},setpts=PTS-STARTPTS,fps=${fps},settb=AVTB[main];[b]trim=end=${blend},setpts=PTS-STARTPTS,fps=${fps},settb=AVTB[head];[main][head]xfade=duration=${blend}:offset=${seconds - blend},${colours}`
      await ffmpeg(["-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-", "-filter_complex", loop, ...video, mp4], pictures)
    }
    await ffmpeg(["-ss", own ? "0" : String(seconds / 2), "-i", mp4, "-frames:v", "1", "-vf", "scale=out_color_matrix=bt601,format=yuv420p", "-c:v", "libwebp", "-quality", "86", join(folder, `${shape}.webp`)])
  }
}

if (spawnSync("ffmpeg", ["-version"]).error) {
  console.error("Recording needs ffmpeg. On Windows, run: winget install ffmpeg")
  process.exit(1)
}
const { entries } = await scanProject()
const previews: Previews = JSON.parse(readFileSync(saved, "utf8"))
const save = () => writeFileSync(saved, JSON.stringify(previews, null, 2) + "\n")
for (const slug of Object.keys(previews).filter((slug) => !entries.some((e) => e.slug === slug))) {
  delete previews[slug]
  rmSync(join(clips, slug), { recursive: true, force: true })
}
const waiting = entries.filter((e) => previewProblem(e, previews, components, clips))
if (waiting.length) {
  const site = await openSite()
  const browser = await chromium.launch({ channel: "chrome" })
  try {
    for (const entry of waiting) {
      const hash = previewHash(entry, components)
      try {
        await record(entry, browser, site.url)
        previews[entry.slug] = { hash, ok: true }
        console.log(`${entry.name}: recorded`)
      } catch (error) {
        const message = (error as Error).message.split("\n")[0].replace(/^clock\.\w+: (Error: )?/, "")
        previews[entry.slug] = { hash, ok: false, error: message }
        console.error(`${entry.name}: ${message}`)
        process.exitCode = 1
      }
    }
  } finally {
    await browser.close()
    site.close()
  }
} else console.log("Every preview is up to date")
// Once, at the end: a running site reloads when this file changes, under the component being recorded.
save()

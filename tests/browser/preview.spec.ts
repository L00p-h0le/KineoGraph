import { expect, test, type Page } from "@playwright/test"

const frame = (page: Page) => page.frameLocator("iframe")
const clip = (page: Page) => page.evaluate(() => navigator.clipboard.readText())

test("Spectrum Ring draws, and a changed setting reaches it", async ({ page }) => {
  await page.goto("/components/spectrum-ring")
  const canvas = frame(page).locator("canvas")
  await expect(canvas).toBeVisible()
  // It fills the stage, with nothing of the site's pushing it down.
  expect((await canvas.boundingBox())!.y).toBeCloseTo((await page.locator("iframe").boundingBox())!.y, 0)
  await expect(page.getByRole("row", { name: /settings\.rotation/ })).toContainText("1")
  // Compare the stage before and after switching to the white background.
  const brightness = async () => {
    const shot = (await canvas.screenshot()).toString("base64")
    return page.evaluate(async (data) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const c = document.createElement("canvas").getContext("2d")!
      c.drawImage(image, 0, 0, 40, 40)
      const px = c.getImageData(0, 0, 40, 40).data
      let sum = 0, most = 0
      for (let i = 0; i < px.length; i += 4) { const v = (px[i] + px[i + 1] + px[i + 2]) / 3; sum += v; most = Math.max(most, v) }
      return { mean: sum / 1600, most }
    }, shot)
  }
  await expect.poll(async () => (await brightness()).most).toBeGreaterThan(80)
  await page.getByRole("switch", { name: "Dark background" }).click()
  await expect.poll(async () => (await brightness()).mean).toBeGreaterThan(150)
})

test("a component that crashes is contained, and Reset recovers it", async ({ page }) => {
  await page.goto("/components/fragile")
  await expect(frame(page).getByText("Still here", { exact: true })).toBeVisible()
  await page.getByRole("switch", { name: "Explode" }).click()
  await expect(page.getByText("This component stopped working")).toBeVisible()
  await expect(page.getByText("Boom", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Reset" }).last().click()
  await expect(frame(page).getByText("Still here", { exact: true })).toBeVisible()
  await expect(page.getByText("This component stopped working")).toBeHidden()
})

test("the preview stops while it is off screen and carries on afterwards", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 })
  await page.goto("/components/ticker")
  const count = async () => Number(await frame(page).getByTestId("count").textContent())
  await expect.poll(count).toBeGreaterThan(5)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(400)
  const stopped = await count()
  await page.waitForTimeout(400)
  expect(await count()).toBe(stopped)
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(count).toBeGreaterThan(stopped)
})

test("the copied example follows the settings", async ({ page }) => {
  await page.goto("/components/spectrum-ring", { waitUntil: "networkidle" })
  await page.getByRole("combobox", { name: "Palette" }).selectOption("Ember")
  await page.getByRole("button", { name: "Copy example" }).click()
  await expect.poll(() => clip(page)).toContain(`<SpectrumRing settings={{ palette: "Ember" }} />`)
  await page.getByRole("button", { name: "Copy for AI" }).click()
  await expect.poll(() => clip(page)).toContain("File: renderer.ts")
  await page.getByRole("tab", { name: "Code" }).click()
  await page.getByRole("button", { name: "Copy renderer.ts" }).click()
  await expect.poll(() => clip(page)).toMatch(/^export const palettes/)
})

test("widths, the resize handle and moving between components", async ({ page }) => {
  await page.goto("/components/plain-blue", { waitUntil: "networkidle" })
  await page.getByRole("radio", { name: "Phone" }).click()
  await expect.poll(async () => (await page.locator("iframe").boundingBox())!.width).toBe(390)
  await page.getByRole("slider", { name: "Preview width" }).press("ArrowRight")
  await expect.poll(async () => (await page.locator("iframe").boundingBox())!.width).toBeGreaterThan(390)
  await page.locator("h1").click()
  const start = page.url()
  await page.keyboard.press("]")
  await expect(page).not.toHaveURL(start)
  await page.keyboard.press("[")
  await expect(page).toHaveURL(start)
})

test("an interrupted play() does not count as a crash", async ({ page }) => {
  await page.goto("/components/ticker")
  await expect.poll(async () => Number(await frame(page).getByTestId("count").textContent())).toBeGreaterThan(20)
  await expect(page.getByText("This component stopped working")).toBeHidden()
})

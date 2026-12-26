import { expect, test, type Page } from "@playwright/test"

const dialog = (page: Page) => page.getByRole("dialog")
const book = (page: Page) => page.getByRole("img", { name: /book/ })

/** Real components are on every fourth sheet, so wait for one to come round under the pointer. */
async function hoverPage(page: Page) {
  const box = (await book(page).boundingBox())!
  let n = 0
  await expect(async () => {
    await page.mouse.move(box.x + box.width * 0.56, box.y + box.height * 0.55 + (n++ % 2))
    await expect(page.getByTestId("under-pointer")).toHaveAttribute("data-on", "", { timeout: 250 })
  }).toPass({ timeout: 30_000 })
  return (await page.getByTestId("under-pointer").locator("b").textContent())!
}
async function openPage(page: Page) {
  const name = await hoverPage(page)
  await page.mouse.down()
  await page.mouse.up()
  // Starting a shader can hold the page up for a second, which must not land in the unfolding.
  await expect(dialog(page)).toBeVisible()
  expect(await dialog(page).locator("iframe").count()).toBe(0)
  await expect(dialog(page)).toHaveAttribute("data-flat", { timeout: 20_000 })
  return name
}

test("a page opens to its live component, steps to the next, and folds back", async ({ page }) => {
  await page.goto("/")
  const name = await openPage(page)
  await expect(dialog(page).locator("iframe")).toHaveAttribute("title", `${name}, live preview`)
  await expect(dialog(page).getByRole("button", { name: "Close" })).toBeFocused()
  await dialog(page).getByRole("button", { name: "Next" }).click()
  await expect(dialog(page).locator("iframe")).not.toHaveAttribute("title", `${name}, live preview`)
  await dialog(page).getByRole("button", { name: "Previous" }).click()
  await expect(dialog(page).locator("iframe")).toHaveAttribute("title", `${name}, live preview`)
  await page.keyboard.press("Escape")
  await expect(dialog(page)).toBeHidden({ timeout: 20_000 })
  await expect(book(page)).toBeFocused()
})

test("Get the code goes to the component's page", async ({ page }) => {
  await page.goto("/")
  const name = await openPage(page)
  await dialog(page).getByRole("link", { name: "Get the code" }).click()
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible()
})

test("a tap opens a page too", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await page.goto("/")
  await expect(async () => {
    await page.touchscreen.tap(238, 470)
    await expect(dialog(page)).toBeVisible({ timeout: 300 })
  }).toPass({ timeout: 30_000 })
  await expect(dialog(page)).toHaveAttribute("data-flat", { timeout: 20_000 })
  for (const name of ["Previous", "Next", "Close"]) await expect(dialog(page).getByRole("button", { name })).toBeInViewport({ ratio: 1 })
  await expect(dialog(page).getByRole("link", { name: "Get the code" })).toBeInViewport({ ratio: 1 })
  await context.close()
})

test("the book follows the theme", async ({ page }) => {
  await page.goto("/")
  const corner = async () => {
    const shot = (await page.screenshot({ clip: { x: 4, y: 300, width: 4, height: 4 } })).toString("base64")
    return page.evaluate(async (data) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const c = new OffscreenCanvas(1, 1).getContext("2d")!
      c.drawImage(image, 0, 0)
      return c.getImageData(0, 0, 1, 1).data[0]
    }, shot)
  }
  await expect.poll(corner).toBeLessThan(20)
  await page.getByRole("button", { name: /light theme/i }).click()
  await expect.poll(corner, { timeout: 20_000 }).toBeGreaterThan(215)
})

test("the same components are there as a list of links", async ({ page }) => {
  await page.goto("/")
  const links = page.getByRole("navigation", { name: "Components in the book" }).getByRole("link")
  await expect(links).toHaveCount(6)
  await links.first().focus()
  await expect(links.first()).toBeInViewport()
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/\/components\/.+/)
})

test("without WebGL the newest components are shown as cards", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === "webgl2" ? null : (original as (...a: unknown[]) => unknown).call(this, kind, ...rest)
    } as typeof original
  })
  await page.goto("/")
  await expect(page.getByRole("main").getByRole("article")).toHaveCount(6)
})

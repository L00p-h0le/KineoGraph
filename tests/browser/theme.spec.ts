import { expect, test } from "@playwright/test"

const paper = (page: import("@playwright/test").Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
const dark = "rgb(10, 10, 11)", light = "rgb(229, 229, 227)"

test("follows the system, then the visitor's choice, from the first moment", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" })
  await page.goto("/components", { waitUntil: "commit" })
  await page.waitForFunction(() => document.body)
  expect(await paper(page)).toBe(light)
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: /dark theme/i }).click()
  await expect.poll(() => paper(page)).toBe(dark)
  await page.goto("/components", { waitUntil: "commit" })
  await page.waitForFunction(() => document.body)
  expect(await paper(page)).toBe(dark)
})

test("works when browser storage is blocked", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  await page.addInitScript(() => {
    for (const name of ["localStorage", "sessionStorage"]) Object.defineProperty(window, name, { get() { throw new DOMException("blocked", "SecurityError") } })
  })
  await page.goto("/components/plain-red")
  await page.getByRole("button", { name: /light theme/i }).click()
  await expect.poll(() => paper(page)).toBe(light)
  await page.getByRole("button", { name: "Favourite", exact: true }).click()
  await expect(page.getByRole("button", { name: "Favourite", exact: true })).toHaveAttribute("aria-pressed", "true")
  expect(errors).toEqual([])
})

test("favourites still change for the visit when storage is full", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("favourites", '["plain-red"]')
    Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError") }
  })
  await page.goto("/components/plain-red", { waitUntil: "networkidle" })
  const heart = page.getByRole("button", { name: "Favourite", exact: true })
  for (const pressed of ["true", "false", "true", "false"]) {
    await expect(heart).toHaveAttribute("aria-pressed", pressed)
    await heart.click()
  }
})

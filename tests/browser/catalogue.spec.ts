import { expect, test } from "@playwright/test"

test("search and category are kept in the link", async ({ page }) => {
  await page.goto("/components")
  const cards = page.getByRole("main").getByRole("article")
  await expect(cards).toHaveCount(7) // six that work, and one that says what is wrong
  await page.getByRole("searchbox", { name: "Search components" }).fill("plain")
  await expect(cards).toHaveCount(3)
  await expect(page).toHaveURL(/q=plain/)
  await cards.first().getByRole("link").click()
  await expect(page).toHaveURL(/\/components\/plain-/)
  await page.goBack()
  await expect(page.getByRole("searchbox", { name: "Search components" })).toHaveValue("plain")
  await expect(cards).toHaveCount(3)
})

test("what is typed before the page's code arrives is kept", async ({ page }) => {
  let go = () => {}
  const held = new Promise<void>((resolve) => (go = resolve))
  await page.route(/\.js/, async (route) => { await held; await route.continue() })
  await page.goto("/components", { waitUntil: "commit" })
  await page.getByRole("searchbox", { name: "Search components" }).pressSequentially("plain")
  go()
  await expect(page.getByRole("main").getByRole("article")).toHaveCount(3)
  await expect(page.getByRole("searchbox", { name: "Search components" })).toHaveValue("plain")
})

test("nothing found, and links to things that are gone, still help", async ({ page }) => {
  await page.goto("/components?q=zzzz")
  await expect(page.getByText("Nothing matches")).toBeVisible()
  await page.getByRole("button", { name: "Clear filters" }).click()
  await expect(page.getByRole("main").getByRole("article")).toHaveCount(7)
  await page.goto("/components?category=gone&sort=odd")
  await expect(page.getByRole("main").getByRole("article")).toHaveCount(7)
  expect((await page.goto("/components/gone"))!.status()).toBe(404)
  await expect(page.getByRole("link", { name: "Browse all components" })).toBeVisible()
})

test("a broken component says what is wrong and where", async ({ page }) => {
  await page.goto("/components")
  await expect(page.getByText("components/animations/unfinished/Unfinished.tsx")).toBeVisible()
  await expect(page.getByText(/needs a value for "text"/)).toBeVisible()
})

test("a category with no components is not offered", async ({ page }) => {
  await page.goto("/components")
  const options = page.getByRole("combobox", { name: "Category" }).locator("option")
  await expect(options).toHaveText(["All components", "Animations", "Text animations", "Backgrounds"])
})

test("favourites are remembered", async ({ page }) => {
  await page.goto("/components/plain-red")
  await page.getByRole("button", { name: "Favourite", exact: true }).click()
  await page.goto("/components")
  await page.getByRole("button", { name: "Favourites" }).click()
  await expect(page.getByRole("main").getByRole("article")).toHaveCount(1)
})

test("the sidebar is a drawer on phones", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto("/components")
  await page.getByRole("button", { name: "All components" }).click()
  await page.getByRole("dialog").getByRole("link", { name: "Ticker" }).click()
  await expect(page).toHaveURL(/ticker/)
  await expect(page.getByRole("dialog")).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

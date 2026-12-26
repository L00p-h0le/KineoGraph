import { expect, test } from "@playwright/test"
import { dialog, openPage } from "./book.ts"

for (const colorScheme of ["dark", "light"] as const) {
  test(`from the book to copied code, in the ${colorScheme} theme`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme, permissions: ["clipboard-read", "clipboard-write"] })
    const page = await context.newPage()
    await page.goto("/")
    let name = await openPage(page)
    while (name !== "Spectrum Ring") {
      await dialog(page).getByRole("button", { name: "Next" }).click()
      await expect(dialog(page).locator("iframe")).not.toHaveAttribute("title", `${name}, live preview`)
      name = (await dialog(page).locator("iframe").getAttribute("title"))!.replace(", live preview", "")
    }
    await dialog(page).getByRole("link", { name: "Get the code" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Spectrum Ring" })).toBeVisible()
    await page.getByRole("combobox", { name: "Palette" }).selectOption("Lagoon")
    await page.getByRole("button", { name: "Copy example" }).click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(`<SpectrumRing settings={{ palette: "Lagoon" }} />`)
    await context.close()
  })
}

test("the licence is one click from the code", async ({ page }) => {
  await page.goto("/components/spectrum-ring", { waitUntil: "networkidle" })
  await page.getByRole("tab", { name: "Code" }).click()
  await page.getByRole("link", { name: "Read the licence" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Licence" })).toBeVisible()
  await expect(page.getByText("Commons Clause").first()).toBeVisible()
  await expect(page.getByText("waiting for approval")).toBeVisible()
})

test("shared links have their own title, text and picture", async ({ request }) => {
  const tags = async (path: string) => {
    const html = await (await request.get(path)).text()
    const read = (name: string) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1]
    return { title: read("og:title"), text: read("og:description"), image: read("og:image"), card: read("twitter:card") }
  }
  const home = await tags("/"), all = await tags("/components"), ring = await tags("/components/spectrum-ring"), licence = await tags("/license")
  expect(new Set([home.title, all.title, ring.title, licence.title]).size).toBe(4)
  expect(ring.title).toContain("Spectrum Ring")
  expect(ring.text).toContain("ribbon of colour")
  expect(ring.image).toContain("/previews/spectrum-ring/landscape.webp")
  for (const { text, image, card } of [home, all, ring, licence]) {
    expect(text).toBeTruthy()
    expect((await request.get(new URL(image!).pathname)).ok()).toBe(true)
    expect(card).toBe("summary_large_image")
  }
})

test("search engines get every page, and not the bare previews", async ({ request }) => {
  const map = await (await request.get("/sitemap.xml")).text()
  for (const path of ["/components<", "/components/spectrum-ring<", "/license<"]) expect(map).toContain(path)
  expect(map).not.toContain("/preview/")
  expect(await (await request.get("/robots.txt")).text()).toContain("/sitemap.xml")
})

import { expect, type Page } from "@playwright/test"

export const dialog = (page: Page) => page.getByRole("dialog")
export const book = (page: Page) => page.getByRole("img", { name: /book/ })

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

export async function openPage(page: Page) {
  const name = await hoverPage(page)
  await page.mouse.down()
  await page.mouse.up()
  // Starting a shader can hold the page up for a second, which must not land in the unfolding.
  await expect(dialog(page)).toBeVisible()
  expect(await dialog(page).locator("iframe").count()).toBe(0)
  await expect(dialog(page)).toHaveAttribute("data-flat", { timeout: 20_000 })
  return name
}

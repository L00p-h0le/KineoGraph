// Runs last and alone, because it adds components while the site is running.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { expect, test } from "@playwright/test"

const project = join(import.meta.dirname, "../..")
const from = join(project, "components/backgrounds/spectrum-ring")
const to = join(project, "tests/.tmp/site/components/backgrounds")

/** Spectrum Ring's own two files and nothing else. Only its name changes, because the site already has one. */
function drop(name: string, folder: string) {
  mkdirSync(join(to, folder), { recursive: true })
  writeFileSync(join(to, folder, `${name}.tsx`), readFileSync(join(from, "SpectrumRing.tsx"), "utf8").replaceAll("SpectrumRing", name))
  writeFileSync(join(to, folder, "renderer.ts"), readFileSync(join(from, "renderer.ts")))
}

for (const [how, name, title, folder] of [["as a folder", "FolderRing", "Folder Ring", "folder-ring"], ["as loose files", "LooseRing", "Loose Ring", ""]]) {
  test(`files dropped in ${how} become a page and a card`, async ({ page }) => {
    drop(name, folder)
    const path = `/components/${title.toLowerCase().replace(" ", "-")}`
    // The site refreshes itself when a file arrives, which can interrupt this visit.
    await expect(async () => expect((await page.goto(path))!.status()).toBe(200)).toPass({ timeout: 30_000 })
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible()
    await expect(page.frameLocator("iframe").locator("canvas")).toBeVisible()
    await expect(page.getByRole("row", { name: /settings\.palette/ })).toContainText("Lagoon")
    await page.goto("/components")
    await expect(page.getByRole("main").getByRole("article").filter({ hasText: title })).toBeVisible()
  })
}

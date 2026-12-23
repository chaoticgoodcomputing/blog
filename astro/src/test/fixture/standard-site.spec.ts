import { standardSite } from "../../site.config.ts"
import { expect, test } from "../site.ts"

const LINK = 'head link[rel="site.standard.document"]'

test("the site says which publication it is, where readers of ATProto look", async ({ request }) => {
  const response = await request.get("/.well-known/site.standard.publication")
  expect(response.status()).toBe(200)
  expect(await response.text()).toBe(standardSite.publication)
})

test("a post's page links to its record, and a page with none links to nothing", async ({ page }) => {
  await page.goto("/content/seo/small-models")
  await expect(page.locator(LINK)).toHaveAttribute(
    "href",
    "at://did:plc:s32mh6y2zypju45mbyvid4wp/site.standard.document/3fixturemodels",
  )
  for (const address of ["/", "/content/notes/alpha", "/content/notes/secret"]) {
    await page.goto(address)
    await expect(page.locator(LINK)).toHaveCount(0)
  }
})

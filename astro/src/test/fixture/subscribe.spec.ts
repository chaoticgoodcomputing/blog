import { subscribe } from "../../site.config.ts"
import { expect, test } from "../site.ts"
import type { Page } from "@playwright/test"

const newsletter = subscribe.ways.find((way) => "buttondown" in way)!
const feed = subscribe.ways.find((way) => "url" in way && way.copied !== undefined) as { copied: string }
const atproto = subscribe.ways.find((way) => "services" in way)!

/** Follows the message's link to a dialog. */
const open = (page: Page, which: "subscribe" | "share") => page.locator(`[data-opens=offer-${which}]`).click()

test("an announced note and a tag's page offer every way to subscribe, in order, each in its own words", async ({ page }) => {
  for (const [address, { title, message }] of [
    ["/content/notes/alpha", subscribe],
    ["/tags/garden", subscribe.tagPage],
  ] as const) {
    await page.goto(address)
    const box = page.getByRole("region", { name: title, exact: true })
    const words = message.replaceAll(/\[([^\]]+)\]\(\w+\)/g, "$1")
    await expect(box.locator(".message p")).toHaveText(words.split(/\n\s*\n/))
    await open(page, "subscribe")
    await expect(box.getByRole("dialog", { name: subscribe.headings.subscribe, exact: true }).locator("li > .option")).toHaveText(subscribe.ways.map((way) => way.label))
    await expect(box.getByRole("link", { name: "RSS" })).toHaveAttribute("href", "/index.xml")
  }
})

test("the ATProto button opens a list of the services, each a link in a new tab", async ({ page }) => {
  await page.goto("/content/notes/alpha")
  await open(page, "subscribe")
  await page.getByRole("button", { name: atproto.label, exact: true }).click()
  const links = page.getByRole("dialog", { name: atproto.label }).getByRole("link")
  await expect(links).toHaveText(atproto.services.map((service) => service.label))
  for (const [index, { url }] of atproto.services.entries()) {
    await expect(links.nth(index)).toHaveAttribute("href", url)
    await expect(links.nth(index)).toHaveAttribute("target", "_blank")
  }
})

test("a note with a record is shared on ATProto from a dialog too, and a page with none on Bluesky, by a link", async ({ page }) => {
  const share = page.getByRole("dialog", { name: subscribe.headings.share, exact: true })
  await page.goto("/content/seo/small-models")
  await open(page, "share")
  await share.getByRole("button", { name: "Bluesky" }).click()
  const links = page.getByRole("dialog", { name: "Bluesky" }).getByRole("link")
  await expect(links).toHaveText(["Bluesky", "Redthat"])
  await expect(links.last()).toHaveAttribute("href", /^https:\/\/redth\.at\/submit\?article=at%3A%2F%2F.*3fixturemodels$/)
  await page.keyboard.press("Escape")
  await expect(links.first()).toBeHidden()
  await page.goto("/tags/garden")
  await open(page, "share")
  await expect(share.getByRole("link", { name: "Bluesky" })).toHaveAttribute("href", /^https:\/\/bsky\.app\/intent\/compose/)
  await expect(share.getByRole("button", { name: "Bluesky" })).toHaveCount(0)
})

test("a tag's page has the section over its posts, and a private tag's has none", async ({ page }) => {
  await page.goto("/tags/garden")
  await expect(page.locator(".after-body > *").first()).toContainText(subscribe.tagPage.title)
  const [box, posts] = [await page.locator(".subscribe-and-share").boundingBox(), await page.locator(".post-listing").boundingBox()]
  expect(box!.y + box!.height).toBeLessThanOrEqual(posts!.y)
  await page.goto("/tags/private")
  await expect(page.locator(".subscribe-and-share")).toHaveCount(0)
})

test("the message's links each open their dialog, which fits a phone, and nothing is offered in the page's header", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto("/content/notes/alpha")
  for (const which of ["subscribe", "share"] as const) {
    const dialog = page.getByRole("dialog", { name: subscribe.headings[which], exact: true })
    await expect(dialog).toBeHidden()
    await open(page, which)
    await expect(dialog).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    await dialog.getByRole("button", { name: "Close" }).click()
    await expect(dialog).toBeHidden()
  }
  await expect(page.locator("main > header share-links")).toHaveCount(0)
})

test("the home page, and a note that isn't announced, have no such section", async ({ page }) => {
  for (const address of ["/", "/content/notes/secret", "/content/seo/undescribed", "/tags"]) {
    await page.goto(address)
    await expect(page.locator(".subscribe-and-share")).toHaveCount(0)
  }
})

test("the email button opens the newsletter's form, which sends the address to Buttondown alone, and only an address", async ({
  page,
  context,
}) => {
  const sent: string[] = []
  await context.route("https://buttondown.com/**", (route) => {
    sent.push(`${route.request().method()} ${route.request().url()} ${route.request().postData()}`)
    return route.fulfill({ contentType: "text/html", body: "Thanks" })
  })
  await page.goto("/content/notes/alpha")
  const dialog = page.getByRole("dialog", { name: newsletter.label })
  await expect(dialog).toBeHidden()

  await open(page, "subscribe")
  await page.getByRole("button", { name: "Email", exact: true }).click()
  const field = dialog.getByRole("textbox")
  await expect(field).toBeFocused()
  await field.fill("not an address")
  await dialog.getByRole("button", { name: "Subscribe" }).click()
  await expect(dialog).toBeVisible()
  expect(sent).toEqual([])

  await field.fill("reader@example.com")
  const [answer] = await Promise.all([context.waitForEvent("page"), dialog.getByRole("button", { name: "Subscribe" }).click()])
  await expect(answer.locator("body")).toHaveText("Thanks")
  await expect(dialog).toBeHidden()
  await expect(page.locator("dialog[open]")).toHaveCount(0)
  expect(sent).toEqual([
    `POST https://buttondown.com/api/emails/embed-subscribe/${newsletter.buttondown} email=reader%40example.com`,
  ])
})

test("a way with a dialog opens it in place of the first, and the ✕, Escape and a click outside its box close it", async ({ page }) => {
  await page.goto("/content/notes/alpha")
  for (const [which, label] of [
    ["subscribe", newsletter.label],
    ["subscribe", atproto.label],
    ["share", "QR code"],
  ] as const) {
    const first = page.getByRole("dialog", { name: subscribe.headings[which], exact: true })
    const second = page.getByRole("dialog", { name: label, exact: true })
    for (const close of [
      () => second.getByRole("button", { name: "Close" }).click(),
      () => page.keyboard.press("Escape"),
      () => page.mouse.click(5, 5),
    ]) {
      await open(page, which)
      await first.getByRole("button", { name: label, exact: true }).click()
      await expect(first).toBeHidden()
      await second.click({ position: { x: 6, y: 6 } })
      await expect(second).toBeVisible()
      await close()
      await expect(page.locator("dialog[open]")).toHaveCount(0)
      await expect(page.locator(`[data-opens=offer-${which}]`)).toBeFocused()
    }
  }
})

test("the RSS link copies the feed's address and says so, and is followed where it can't be copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/content/notes/alpha")
  await open(page, "subscribe")
  const box = page.getByRole("dialog", { name: subscribe.headings.subscribe, exact: true })
  await box.getByRole("link", { name: "RSS" }).click()
  await expect(box.getByRole("status")).toHaveText(feed.copied!)
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL("/index.xml", page.url()).href)

  await page.evaluate(() => (navigator.clipboard.writeText = () => Promise.reject(new Error("Not allowed"))))
  const followed = page.waitForRequest("**/index.xml")
  await box.getByRole("link", { name: "RSS" }).click()
  await followed
})

import { expect, test } from "vitest"
import { hasIcon } from "../src/lib/icons.ts"
import { shareMethods } from "../src/lib/share.ts"

const page = { title: "Pruning roses & more", address: "https://blog.chaoticgood.computer/garden/pruning-roses" }
const methods = shareMethods(page)
const intent = (name: string) => new URL(methods.find((method) => method.name === name)!.href!)

test("a page is shared by copying its address, its QR code, Bluesky and Hacker News, in that order", () => {
  expect(methods.map((method) => method.name)).toEqual(["Copy link", "QR code", "Bluesky", "Hacker News"])
})

test("a page with a record has Bluesky and Redthat in one dialog, where Bluesky was: Redthat is given the record", () => {
  const record = "at://did:plc:example/site.standard.document/3kabc"
  const withRecord = shareMethods({ ...page, record })
  expect(withRecord.map((method) => method.name)).toEqual(methods.map(({ name }) => (name === "Bluesky" ? "Atmosphere" : name)))
  const { services } = withRecord.find((method) => method.name === "Atmosphere")!
  expect(services!.map((service) => service.label)).toEqual(["Bluesky", "Redthat"])
  expect(services![0]!.url).toBe(intent("Bluesky").href)
  const redthat = new URL(services![1]!.url)
  expect(redthat.origin + redthat.pathname).toBe("https://redth.at/submit")
  expect([...redthat.searchParams]).toEqual([["article", record]])
  for (const service of services!) expect(hasIcon(service.icon), service.icon).toBe(true)
})

// Not offered for now (src/lib/share.ts).
// test("Reddit's submit form opens with the address and the title", () => {
//   const url = intent("Reddit")
//   expect(url.origin + url.pathname).toBe("https://www.reddit.com/submit")
//   expect([...url.searchParams]).toEqual([["url", page.address], ["title", page.title]])
// })

test("every way to share is drawn with an icon some collection has", () => {
  for (const method of methods) expect(hasIcon(method.icon), method.icon).toBe(true)
})

test("each way is the page's own action or a service's intent, never both", () => {
  for (const method of methods) expect(method.action === undefined).toBe(method.href !== undefined)
})

test("Bluesky's composer opens with the title in quotes, a mention of the site's account, and the address as the post's text", () => {
  const url = intent("Bluesky")
  expect(url.origin + url.pathname).toBe("https://bsky.app/intent/compose")
  expect(url.searchParams.get("text")).toBe(`"${page.title}" by @chaoticgood.computer\n\n${page.address}`)
})

test("Hacker News's submit form opens with the address and the title", () => {
  const url = intent("Hacker News")
  expect(url.origin + url.pathname).toBe("https://news.ycombinator.com/submitlink")
  expect(url.searchParams.get("u")).toBe(page.address)
  expect(url.searchParams.get("t")).toBe(page.title)
  // A `+` would be filled in as one: Hacker News reads no `+` as a space.
  expect(url.search).toContain("t=Pruning%20roses%20%26%20more")
})

// Not offered for now (src/lib/share.ts).
// test("LinkedIn is given the address alone", () => {
//   const url = intent("LinkedIn")
//   expect(url.origin + url.pathname).toBe("https://www.linkedin.com/sharing/share-offsite/")
//   expect([...url.searchParams]).toEqual([["url", page.address]])
// })

// Not offered for now (src/lib/share.ts).
// test("X's composer is given the title and the address apart", () => {
//   const url = intent("X")
//   expect(url.origin + url.pathname).toBe("https://x.com/intent/post")
//   expect(url.searchParams.get("text")).toBe(page.title)
//   expect(url.searchParams.get("url")).toBe(page.address)
// })

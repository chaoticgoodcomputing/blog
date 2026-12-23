import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import type { Vault } from "@chaoticgoodcomputing/obsidian-markdown"
import { afterAll, beforeAll, expect, test } from "vitest"
import { getRssString } from "@astrojs/rss"
import { feedItems, feedCategories, feedOptions } from "../src/lib/feed.ts"
import { feed } from "../src/site.config.ts"
import { indexNotes, lacksDescription, type Note } from "../src/lib/notes.ts"
import { openVault } from "../src/lib/vault.ts"

// A vault of this file's own: five articles of 2026, one with no description, two fragments, and forty-two older articles, a
// day apart.
const FILES: Record<string, string> = {
  "index.md": "---\ntitle: Home\ndate: 2026-06-01\n---\n\nNot under the article folder.\n",
  "content/essay.md":
    "---\ntitle: Essay\ndate: 2026-02-01T08:30:00Z\ndescription: An essay.\ntags: [writing/essays, garden]\n---\n\nAn essay.\n",
  "content/plain.md": "---\ntitle: Plain\ndate: 2026-01-31\ndescription: Plainly.\n---\n\nNo description and no tags.\n",
  "content/undescribed.md": "---\ntitle: Undescribed\ndate: 2026-04-03\ndescription:\n---\n\nIts first paragraph is no description.\n",
  "content/diary.md": "---\ntitle: Diary\ndate: 2026-05-01\ntags: [private/work]\n---\n\nA private page.\n",
  "content/Widget Note.mdx": "---\ntitle: Widget\ndate: 2026-01-30\ndescription: Described.\n---\n\nAn MDX note.\n",
  "content/weekly/2026-W06.md": "---\ntitle: Week six\ndate: 2026-01-29\ndescription: Described.\n---\n\nA name with a capital.\n",
  "content/highlight.md": "---\ntitle: Highlight\ndate: 2026-04-01\ntags: [writing/fragments]\n---\n\nA fragment.\n",
  "content/standup.md":
    "---\ntitle: Standup\ndate: 2026-04-02\ntags: [writing/fragments/meetings]\n---\n\nA fragment by a tag under one.\n",
}
for (let day = 1; day <= 42; day++) {
  const dd = String(day).padStart(2, "0")
  const date = new Date(Date.UTC(2020, 0, day)).toISOString().slice(0, 10)
  FILES[`content/old/day-${dd}.md`] = `---\ntitle: Day ${dd}\ndate: ${date}\ndescription: Described.\n---\n\nAn old article.\n`
}
const SITE = new URL("https://example.com")

let root: string
let vault: Vault
let notes: Note[]

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "astro-feed-"))
  for (const [file, contents] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    fs.writeFileSync(path.join(root, file), contents)
  }
  vault = await openVault(root)
  notes = indexNotes(vault, []).notes
})

afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

test("an article is an item with its title, its page's address, its date, its description and its tags", () => {
  expect(feedItems(notes, SITE)[0]).toEqual({
    title: "Essay",
    link: "/content/essay",
    pubDate: new Date("2026-02-01T08:30:00Z"),
    description: "An essay.",
    categories: ["essays", "garden"],
  })
})

test("the feed holds the forty newest articles that are posts, newest first", () => {
  const titles = feedItems(notes, SITE).map((item) => item.title)
  expect(titles).toHaveLength(40)
  expect(titles.slice(0, 6)).toEqual(["Essay", "Plain", "Widget", "Week six", "Day 42", "Day 41"])
  expect(titles.at(-1)).toBe("Day 07")
  expect(titles).not.toContain("Diary")
  expect(titles).not.toContain("Home")
})

test("the feed holds no fragment, so the deploy never posts one to Bluesky", () => {
  const titles = feedItems(notes, SITE).map((item) => item.title)
  expect(titles).not.toContain("Highlight")
  expect(titles).not.toContain("Standup")
})

test("a post with no description of its own is not in the feed, and an item with no tags has no categories", () => {
  const items = feedItems(notes, SITE)
  expect(items.map((item) => item.title)).not.toContain("Undescribed")
  expect(items.find((item) => item.title === "Plain")).toMatchObject({ description: "Plainly.", categories: [] })
  expect(notes.filter(lacksDescription).map((note) => note.title)).toEqual(["Undescribed"])
})

test("an item keeps the identifier the site's feed has always given its note: lower case, and an MDX note's with its extension", () => {
  const byTitle = new Map(feedItems(notes, SITE).map((item) => [item.title, item]))
  expect(byTitle.get("Widget")).toMatchObject({
    link: "/content/Widget-Note",
    customData: '<guid isPermaLink="false">https://example.com/content/widget-note.mdx</guid>',
  })
  expect(byTitle.get("Week six")).toMatchObject({
    link: "/content/weekly/2026-W06",
    customData: '<guid isPermaLink="false">https://example.com/content/weekly/2026-w06</guid>',
  })
  // Where that identifier is the page's own address, the item's link is its identifier.
  expect(byTitle.get("Essay")!.customData).toBeUndefined()
})

test("an item's categories are the parts its note's tags name, then those they imply, the nearest first", () => {
  expect(feedCategories(["horticulture/seasons/stamps", "writing/notes"], ["writing"])).toEqual([
    "stamps",
    "notes",
    "seasons",
    "horticulture",
  ])
  // `engineering` is named as well as implied: it is explicit, in the note's order.
  const tags = ["engineering", "engineering/ai", "economics/management", "writing/essays"]
  expect(feedCategories(tags, ["writing"])).toEqual(["engineering", "ai", "management", "essays", "economics"])
  expect(feedCategories(tags, [])).toEqual(["engineering", "ai", "management", "essays", "economics", "writing"])
  expect(feedCategories(["engineering/ai"], [])).toEqual(["ai", "engineering"])
  expect(feedCategories([], [])).toEqual([])
})

test("the feed names its WebSub hub and its own address, so a reader subscribed at the hub hears of a new note at once", async () => {
  const xml = await getRssString(feedOptions([], new URL("https://blog.example.com")))
  expect(xml).toContain('xmlns:atom="http://www.w3.org/2005/Atom"')
  expect(xml).toContain(`<atom:link rel="hub" href="${feed.hub}"/>`)
  expect(xml).toContain('<atom:link rel="self" href="https://blog.example.com/index.xml" type="application/rss+xml"/>')
})

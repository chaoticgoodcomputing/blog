import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, beforeAll, expect, test } from "vitest"
import { linksOf, pageFields, shareCardOfPage, themeOf, type PageSource } from "../src/lib/document-records.ts"
import { indexNotes, type Note } from "../src/lib/notes.ts"
import { openVault } from "../src/lib/vault.ts"
import { site as siteConfig, standardSite } from "../src/site.config.ts"

const SITE = new URL("https://site.example")
const RECORD = "at://did:plc:abcdefghijklmnopqrstuvwx/site.standard.document/3aaaaaaaaaaaa"
const FILES: Record<string, string> = {
  "post.md": "---\ndate: 2026-03-26\ntags: [engineering/ai, reading]\n---\nBody.\n",
  "other post.md": "---\ndate: 2026-03-26\ntags: [garden]\n---\nBody.\n",
  "plain.md": "---\ndate: 2026-03-26\n---\nBody.\n",
  "secret.md": "---\ntags: [private]\n---\nA secret.\n",
}

let root: string
let source: PageSource
let post: Note
beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "astro-document-records-"))
  for (const [file, contents] of Object.entries(FILES)) fs.writeFileSync(path.join(root, file), contents)
  const index = indexNotes(await openVault(root))
  source = { index, site: SITE, recordOf: (url) => (url === urlOf("other post.md") ? RECORD : undefined) }
  post = index.notes.find(({ file }) => file.path === "post.md")!
})
afterAll(() => fs.rmSync(root, { recursive: true, force: true }))

const urlOf = (file: string) => source.index.notes.find((each) => each.file.path === file)!.url
const hrefOf = (file: string) => urlOf(file).replace(/ /g, "%20")
const page = (body: string) => `<html><head><meta property="og:image" content="https://site.example/share-cards/two%20words.png"></head>
  <body><main><header><a href="https://shell.example/">x</a></header><article class="prose">${body}</article></main></body></html>`
const textOf = (body: string) => {
  const { content, textContent } = pageFields(post, page(body), source)
  const { markdown } = (content as unknown as { text: { markdown: string } }).text
  expect(markdown.startsWith(NOTICE())).toBe(true)
  return { markdown: markdown.slice(NOTICE().length), plain: textContent }
}
/** What each record's Markdown starts with. */
const NOTICE = () => `*This post is best viewed on its original page, at [${siteConfig.title}](${new URL(post.url, SITE).href}).*\n\n---\n\n`

test("a record's text is the page's, as Markdown and as plain text", () => {
  expect(textOf(`<h2>One<a class="heading-anchor" href="#one">#</a></h2><p>Some <em>words</em> and <a href="${hrefOf("other post.md")}">a link</a>.</p><ul><li>a</li><li>b</li></ul>`)).toEqual({
    markdown: `## One\n\nSome *words* and [a link](${new URL(hrefOf("other post.md"), SITE)}).\n\n-   a\n-   b`,
    plain: "One\n\nSome words and a link.\n\na\n\nb",
  })
})

test("a record's Markdown starts with a link to the page, and its plain text does not", () => {
  const { content, textContent } = pageFields(post, page("<p>Body.</p>"), source)
  expect((content as unknown as { text: { markdown: string } }).text.markdown).toBe(`${NOTICE()}Body.`)
  expect(textContent).toBe("Body.")
})

test("what needs the page to work is a link to it", () => {
  const { markdown, plain } = textOf(
    `<p>See:</p><astro-island><div><astro-island>x</astro-island></div></astro-island><p><video src="/a.mp4">/a.mp4</video></p><iframe title="A talk" src="https://tube.example/"></iframe>`,
  )
  const at = new URL(post.url, SITE).href
  expect(markdown).toBe(`See:\n\n[Interactive: see it on the page](${at})\n\n[Video: watch it on the page](${at})\n\n[Embedded: A talk, on the page](${at})`)
  expect(plain).toBe("See:\n\nInteractive: see it on the page\n\nVideo: watch it on the page\n\nEmbedded: A talk, on the page")
})

test("code is its text, a footnote's number is apart from its word, and a drawing is there once", () => {
  const { markdown, plain } = textOf(
    `<p>Science<sup><a data-footnote-ref href="#fn-1">1</a></sup>.</p><pre data-language="js"><code><span class="line"><span style="color:red">if</span> (a &lt; b)</span>\n<span class="line">  go()</span></code></pre>
     <p><img src="/d.light.svg" alt="d"><img src="/d.dark.svg" alt="d"></p>`,
  )
  expect(plain).toBe("Science [1].\n\nif (a < b)\n  go()")
  expect(markdown).toBe("Science \\[1\\].\n\n```js\nif (a < b)\n  go()\n```\n\n![d](https://site.example/d.light.svg)")
})

test("links are what the text links to, a post of the site's by its address and its record's", () => {
  const { refs } = linksOf(
    post,
    page(`<p><a href="https://a.example/x#part">a</a> <a href="https://a.example/x">again</a> <a href="${hrefOf("other post.md")}#later">b</a> <a href="${hrefOf("plain.md")}">c</a>
      <a href="${hrefOf("secret.md")}">secret</a> <a href="/tags/garden">tag</a> <a href="#here">here</a> <a href="${post.url}">itself</a> <a href="mailto:a@b.example">mail</a></p>
      <figure data-no-webmention><a href="https://charted.example/">x</a></figure>`),
    source,
  ) as unknown as { refs: { rel: string; uri: string }[] }
  expect(refs.map(({ uri }) => uri)).toEqual(["https://a.example/x", new URL(hrefOf("other post.md"), SITE).href, RECORD, new URL(hrefOf("plain.md"), SITE).href])
  expect(new Set(refs.map(({ rel }) => rel))).toEqual(new Set(["related"]))
})

test("a post's accent is its first tag's light colour, and the site's own with none", () => {
  expect(themeOf("engineering/ai").accent).toMatchObject({ r: 0, g: 0x70, b: 0xcc })
  expect(themeOf("nowhere").accent).toEqual(themeOf().accent)
  expect(themeOf("engineering/ai").background).toEqual(themeOf().background)
})

test("the theme is what the stylesheet draws the page, its text and its links in", () => {
  const css = fs.readFileSync(new URL("../src/styles/global.css", import.meta.url), "utf8")
  const drawn = (selector: string, property: string) => {
    const token = new RegExp(`^${selector} \\{[^}]*\\b${property}: var\\((--\\w+)\\)`, "m").exec(css)![1]
    return new RegExp(`${token}: light-dark\\((#\\w+)`).exec(css)![1]
  }
  expect(standardSite.theme).toEqual({ background: drawn("body", "background"), foreground: drawn("body", "color"), accent: drawn("a", "color") })
})

test("a page's share card is the one its head names", () => {
  expect(shareCardOfPage(page(""))).toBe("/share-cards/two words.png")
  expect(shareCardOfPage("<main></main>")).toBeUndefined()
})

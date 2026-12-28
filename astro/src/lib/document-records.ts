// What an announced note's document record says that only its built page knows: its text, what it
// links to, its share card and its colours. scripts/announce.ts reads them after the build. The rest
// of the record is the note's own, and is written before it (.github/workflows/deploy.yaml).

import type { Post, Typed } from "@chaoticgoodcomputing/astro-standard-site"
import { basicTheme, type BasicTheme } from "@chaoticgoodcomputing/astro-standard-site"
import { NodeType, parse, type HTMLElement, type Node } from "node-html-parser"
import { isExternal } from "./external-links.ts"
import { NOT_TEXT, toMarkdown } from "./markdown-copies.ts"
import { mentionTarget, NO_WEBMENTION } from "./mention-excerpts.ts"
import type { Note, NoteIndex } from "./notes.ts"
import { restoreFootnotes } from "./sidenotes.ts"
import { sitePageAt } from "./site-pages.ts"
import { tagColor } from "./tag-dictionary.ts"
import { site as siteConfig, standardSite } from "../site.config.ts"

/** The lexicon of the site's `links`: `refs`, each a `rel` and a `uri`, as Skyreader's records have them. */
export const LINKS = "computer.chaoticgood.links"

export interface PageSource {
  index: NoteIndex
  site: URL
  /** The `at://` address of the document record of the note at an address, if it has one. */
  recordOf: (url: string) => string | undefined
}

/** What a note's page adds to its record, but for its share card, which is a file. */
export function pageFields(note: Note, html: string, source: PageSource): Pick<Post, "content" | "textContent" | "links" | "basicTheme"> {
  const { markdown, plain } = textOf(note, html, source.site)
  return {
    content: { $type: "at.markpub.markdown", flavor: "gfm", text: { $type: "at.markpub.text", markdown } },
    textContent: plain,
    links: linksOf(note, html, source),
    basicTheme: themeOf(note.tags[0]),
  }
}

/** The address of a page's share card, from the site's root, as its `og:image` names it. */
export function shareCardOfPage(html: string): string | undefined {
  const image = parse(html).querySelector('meta[property="og:image"]')?.getAttribute("content")
  return image && decodeURI(new URL(image).pathname)
}

const bodyOf = (note: Note, html: string): HTMLElement => {
  // Without this the parser keeps what is in a `pre` as it is written, its tags as text.
  const body = parse(html, { blockTextElements: { script: false, style: false } }).querySelector("main article.prose")
  if (!body) throw new Error(`${note.url} has no text on its page`)
  return body
}

// ─── Text ───────────────────────────────────────────────────────────────────────────────────────

/** What a record's text can't show, and what a link to it on its page says instead. */
const ON_THE_PAGE: [selector: string, says: (element: HTMLElement) => string][] = [
  ["astro-island", () => "Interactive: see it on the page"],
  ["video", () => "Video: watch it on the page"],
  ["audio", () => "Audio: listen to it on the page"],
  ["iframe, object, embed", (element) => `Embedded: ${element.getAttribute("title")?.trim() || "see it"}, on the page`],
]

/** A note's text as its page has it, as Markdown and as plain text. What needs the page to work is a link to it. */
function textOf(note: Note, html: string, site: URL): { markdown: string; plain: string } {
  const body = bodyOf(note, html)
  const address = new URL(note.url, site).href
  restoreFootnotes(body)
  for (const [selector, says] of ON_THE_PAGE) {
    for (const element of body.querySelectorAll(selector)) {
      const inside = element.closest("p") !== null || element.parentNode?.closest("astro-island")
      const link = `<a href="${address}">${says(element)}</a>`
      element.replaceWith(inside ? link : `<p>${link}</p>`)
    }
  }
  for (const selector of NOT_TEXT) for (const element of body.querySelectorAll(selector)) element.remove()
  // A footnote's number, apart from the word it follows, and without the arrow back to it.
  for (const back of body.querySelectorAll("[data-footnote-backref]")) back.remove()
  for (const reference of body.querySelectorAll("[data-footnote-ref]")) {
    const number = reference.closest("sup") ?? reference
    number.replaceWith(` [${reference.text.trim()}]`)
  }
  // A drawing is on the page once for each colour scheme: the light one is kept.
  const drawings = new Set(body.querySelectorAll("img").map((image) => image.getAttribute("src")))
  for (const image of body.querySelectorAll("img")) {
    const src = image.getAttribute("src") ?? ""
    if (src.endsWith(".dark.svg") && drawings.has(src.replace(/\.dark\.svg$/, ".light.svg"))) image.remove()
  }
  const markdown = `${notice(address)}\n\n---\n\n${toMarkdown(body.innerHTML, site)}`.trim()
  return { markdown, plain: plainOf(body) }
}

/** What a record's Markdown starts with, for who reads it elsewhere. Not its plain text, which is for search and excerpts. */
const notice = (address: string) => `*This post is best viewed on its original page, at [${siteConfig.title}](${address}).*`

const BLOCK = new Set(["P", "DIV", "SECTION", "ARTICLE", "ASIDE", "BLOCKQUOTE", "UL", "OL", "LI", "PRE", "TABLE", "TR", "H1", "H2", "H3", "H4", "H5", "H6", "HR", "FIGURE", "FIGCAPTION", "DETAILS", "SUMMARY", "DL", "DT", "DD", "TIME"])

/** An element's words alone: each block on a line of its own, and math as the TeX it was written in. */
function plainOf(root: HTMLElement): string {
  const read = (node: Node, verbatim: boolean): string => {
    if (node.nodeType === NodeType.TEXT_NODE) return verbatim ? node.text : node.text.replace(/\s+/g, " ")
    if (node.nodeType !== NodeType.ELEMENT_NODE) return ""
    const element = node as HTMLElement
    if (element.classList.contains("katex")) return element.querySelector('annotation[encoding="application/x-tex"]')?.text.trim() ?? ""
    if (element.tagName === "BR") return "\n"
    const inside = element.childNodes.map((child) => read(child, verbatim || element.tagName === "PRE")).join("")
    if (element.tagName === "TD" || element.tagName === "TH") return `${inside} `
    return BLOCK.has(element.tagName) ? `\n${inside}\n` : inside
  }
  return read(root, false)
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/^ +(?=\S)/gm, (indent) => (indent.length === 1 ? "" : indent))
    .replace(/\n{2,}/g, "\n\n")
    .trim()
}

// ─── Links ──────────────────────────────────────────────────────────────────────────────────────

/**
 * What a note's text links to, each once, in its order: another site's page by its address, and one of
 * the site's own by its address and then, if it has a document record, by that. Not a private page,
 * nor a tag's, nor what a widget charts. None, where it links to nothing.
 */
export function linksOf(note: Note, html: string, { index, site, recordOf }: PageSource): Typed {
  const page = new URL(note.url, site).href
  const uris = new Set<string>()
  for (const link of bodyOf(note, html).querySelectorAll("a[href]")) {
    const href = link.getAttribute("href")!
    if (link.closest(`[${NO_WEBMENTION}]`) || !URL.canParse(href, page)) continue
    if (isExternal(href, site)) {
      uris.add(mentionTarget(href))
      continue
    }
    const url = new URL(href, page)
    if (url.origin !== site.origin) continue
    const linked = sitePageAt(index, decodeURI(url.pathname))
    if (!linked?.discoverable || linked.kind === "tag" || linked.url === note.url) continue
    uris.add(new URL(linked.url, site).href)
    const record = recordOf(linked.url)
    if (record) uris.add(record)
  }
  return { $type: LINKS, refs: [...uris].map((uri) => ({ rel: "related", uri })) }
}

// ─── Colours ────────────────────────────────────────────────────────────────────────────────────

/** A colour value's light one, as `#rrggbb`, if that is how it is written. */
const lightOf = (value: string | undefined): string | undefined => /^(?:light-dark\(\s*)?(#[0-9a-f]{6})\b/i.exec(value ?? "")?.[1]

/** The site's theme, with the colour of `tag`, a note's first, as its accent; the site's own accent for none. */
export function themeOf(tag?: string): BasicTheme {
  const { theme } = standardSite
  return basicTheme({ ...theme, accent: (tag && lightOf(tagColor(tag))) || theme.accent })
}

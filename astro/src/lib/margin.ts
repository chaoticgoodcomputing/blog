// The site's annotations on Margin (https://margin.at): what each public one says there. A note
// gives its annotations by its `annotation-public` property, the one the Annotator plugin publishes
// to Hypothesis by. The records are `atproto-annotations`' to make and write; scripts/publish-annotations.ts
// runs it, after a deploy.
//
// A record is plain text, so a comment is rendered as its page renders it, its links resolved, and
// read back as text. An image is only named in its place: the record ends with a link to the
// annotation on its page.

import { pathToFileURL } from "node:url"
import path from "node:path"
import { obsidianFeatures, obsidianResolve, obsidianSyntax, type Vault, type VaultFile } from "@chaoticgoodcomputing/obsidian-markdown"
import { readNote, tagsOf } from "@chaoticgoodcomputing/web-annotations"
import type { MarginNote } from "@chaoticgoodcomputing/atproto-annotations"
import { parse, NodeType, type HTMLElement, type Node } from "node-html-parser"
import { markdownToHtml } from "satteri"
import { annotationPropertiesOf } from "./annotations.ts"
import type { Note, NoteIndex } from "./notes.ts"
import { SYNTAX } from "./vault.ts"

/** The property of a note that publishes its annotations. */
export const PUBLIC_PROPERTY = "annotation-public"

/** Whether a note publishes its annotations: it says so, and its page is not a private one. */
export function publishesAnnotations(note: Pick<Note, "frontmatter" | "isPrivate">): boolean {
  const value = note.frontmatter[PUBLIC_PROPERTY]
  return !note.isPrivate && (value === true || (typeof value === "string" && value.trim().toLowerCase() === "true"))
}

export interface MarginNotes {
  notes: MarginNote[]
  /** The annotations not published, and why. */
  skipped: { link: string; why: string }[]
  /** The annotated documents with no title in `titles`. */
  untitled: string[]
}

export interface MarginSource {
  index: NoteIndex
  vault: Vault
  site: URL
  /** Annotated documents' titles, by address: site configuration's. */
  titles?: Record<string, string>
}

/** An address on the site, whole. Its parentheses are encoded: it is written between them. */
const whole = (address: string, site: URL): string => new URL(address, site).href.replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29"))

/**
 * Every public annotation note's annotations, as Margin is given them, each once, as its page shows
 * it. An annotation that can't be read throws, naming its note.
 */
export function marginNotes({ index, vault, site, titles = {} }: MarginSource): MarginNotes {
  const out: MarginNotes = { notes: [], skipped: [], untitled: [] }
  for (const note of index.notes) {
    const properties = publishesAnnotations(note) ? annotationPropertiesOf(note) : undefined
    if (!properties) continue
    const read = readNote(vault.read(note.file) ?? "")
    const page = whole(note.url, site)
    // The document is where the note says it is. An annotation can hold an address it had before,
    // and Margin would show it there, apart from the rest.
    const source = properties.target
    const title = titles[source]
    // A block written twice is read once, and nothing is lost. Any other that can't be read stops
    // the sync: left out, its record would be deleted, for a slip in the note.
    const ids = new Set(read.annotations.map(({ blockId }) => blockId))
    const [repeated, lost] = [read.errors.filter(({ blockId }) => ids.has(blockId!)), read.errors.filter(({ blockId }) => !ids.has(blockId!))]
    if (lost.length > 0) throw new Error(`${note.file.path}: ${lost.map(({ message }) => message).join("; ")}`)
    for (const { blockId } of repeated) out.skipped.push({ link: `${page}#^${blockId}`, why: "it is in its note more than once, and published once" })
    const toText = commentReader(note, { index, vault, site })
    for (const { blockId, record, comment } of read.annotations) {
      const link = `${page}#^${blockId}`
      const skip = (why: string) => out.skipped.push({ link, why })
      const { target } = record
      if (typeof target === "string") {
        skip("a reply, which Margin keeps as another kind of record")
        continue
      }
      if (!/^https?:\/\//i.test(source)) {
        skip("its document is not on the web")
        continue
      }
      const text = toText(comment)
      if (!text) {
        skip("it has no comment")
        continue
      }
      const quote = target.selector?.find(({ type }) => type === "TextQuoteSelector")
      const said = (value: unknown) => (typeof value === "string" && value !== "" ? value : undefined)
      const exact = said(quote?.exact)
      if (title === undefined && !out.untitled.includes(source)) out.untitled.push(source)
      out.notes.push({
        id: record.id,
        text,
        link,
        source,
        title,
        quote: exact === undefined ? undefined : { exact, prefix: said(quote?.prefix), suffix: said(quote?.suffix) },
        tags: tagsOf(record),
        createdAt: record.created,
        modifiedAt: record.modified,
      })
    }
  }
  return out
}

/** Reads `note`'s comments as plain text, each link to a private page, or to none, its words alone. */
function commentReader(note: Note, { index, vault, site }: Omit<MarginSource, "titles">): (markdown: string) => string {
  const urlFor = (file: VaultFile) => {
    const linked = index.byPath.get(file.path)
    return linked?.isPrivate ? undefined : index.urlOf(file)
  }
  const page = new URL(note.url, site)
  const fileURL = pathToFileURL(path.join(vault.root, note.file.path))
  return (markdown) => {
    if (!markdown.trim()) return ""
    const rendered = markdownToHtml(markdown, {
      fileURL,
      features: { gfm: true, ...obsidianFeatures },
      mdastPlugins: [
        ...obsidianSyntax(SYNTAX),
        obsidianResolve({ vault, urlFor, urlForPath: index.urlOfPath }),
      ],
    })
    // Each plugin here is synchronous, which their types don't say.
    if (rendered instanceof Promise) throw new Error("A comment's Markdown was not read synchronously")
    return plainText(rendered.html, page)
  }
}

const BLOCKS = new Set(["P", "DIV", "SECTION", "ARTICLE", "BLOCKQUOTE", "UL", "OL", "PRE", "TABLE", "H1", "H2", "H3", "H4", "H5", "H6", "HR", "FIGURE", "DETAILS"])

/** A comment's HTML as plain text: paragraphs apart, quotes and lists marked as in Markdown, and each link's address after its words. */
export function plainText(html: string, page: URL): string {
  const root = parse(html, { blockTextElements: { script: false, style: false } })
  return blocks(root.childNodes, page).join("\n\n").replace(/\n{3,}/g, "\n\n").trim()
}

const isElement = (node: Node): node is HTMLElement => node.nodeType === NodeType.ELEMENT_NODE

/** Each block's text; a run of inline nodes between blocks is a block. */
function blocks(nodes: Node[], page: URL): string[] {
  const out: string[] = []
  let run = ""
  const flush = () => {
    if (run.trim()) out.push(run.trim())
    run = ""
  }
  for (const node of nodes) {
    if (isElement(node) && (BLOCKS.has(node.tagName))) {
      flush()
      const text = block(node, page)
      if (text) out.push(text)
    } else run += inline(node, page)
  }
  flush()
  return out
}

const prefixed = (text: string, first: string, rest = first) =>
  text.split("\n").map((line, i) => `${i === 0 ? first : rest}${line}`.trimEnd()).join("\n")

function block(element: HTMLElement, page: URL): string {
  const inside = () => blocks(element.childNodes, page).join("\n\n")
  if (element.hasAttribute("data-callout")) {
    const title = element.querySelector(".callout-title")?.text.trim() ?? ""
    const kind = element.getAttribute("data-callout") ?? ""
    const content = element.querySelector(".callout-content")
    const said = [title.toLowerCase() === kind.toLowerCase() ? "" : title, content ? blocks(content.childNodes, page).join("\n\n") : ""]
    return prefixed(said.filter(Boolean).join("\n\n"), "> ")
  }
  switch (element.tagName) {
    case "BLOCKQUOTE":
      return prefixed(inside(), "> ")
    case "UL":
    case "OL": {
      const from = Number(element.getAttribute("start") ?? 1)
      const items = element.childNodes.filter(isElement)
      return items
        .map((item, i) => {
          const marker = element.tagName === "OL" ? `${from + i}. ` : "- "
          return prefixed(blocks(item.childNodes, page).join("\n"), marker, " ".repeat(marker.length))
        })
        .join("\n")
    }
    case "PRE":
      return element.text.replace(/\n$/, "")
    case "TABLE":
      return element.querySelectorAll("tr").map((row) => row.querySelectorAll("th, td").map((cell) => inlineAll(cell.childNodes, page).trim()).join(" | ")).join("\n")
    case "HR":
      return "---"
    default:
      return inside()
  }
}

const inlineAll = (nodes: Node[], page: URL): string => nodes.map((node) => inline(node, page)).join("")

function inline(node: Node, page: URL): string {
  if (!isElement(node)) return node.nodeType === NodeType.TEXT_NODE ? node.text : ""
  if (node.tagName === "BR") return "\n"
  if (node.tagName === "IMG" || node.tagName === "VIDEO" || node.tagName === "AUDIO") return `[${node.tagName === "IMG" ? "image" : node.tagName.toLowerCase()}]`
  if (node.tagName === "CODE" && node.classList.contains("math-inline")) return `$${node.text}$`
  const text = inlineAll(node.childNodes, page)
  if (node.tagName !== "A") return text
  const href = node.getAttribute("href")
  if (!href || href.startsWith("#") || node.classList.contains("is-unresolved") || !URL.canParse(href, page)) return text
  const url = whole(href, page)
  if (!/^https?:/.test(url)) return text
  // A link that is its own address is written once.
  return text.trim() === "" || text === href || url.replace(/^https?:\/\//, "").replace(/\/$/, "") === text.replace(/^https?:\/\//, "").replace(/\/$/, "") ? url : `${text} (${url})`
}

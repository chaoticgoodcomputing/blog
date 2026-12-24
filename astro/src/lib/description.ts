// A description as a reader reads it. A note's `description` property is written in Markdown, like
// the note: `*A Pattern Language*` names a book. Where the site shows it as HTML, in a listing, its
// formatting is drawn; where it can only be text, in a page's head, the feed or a share card, its
// markup is taken off.
//
// It is one line of text, so only inline Markdown is read in it: `1984. A review` is no list. A
// link is the words it shows, since a description stands beside the link to its own note; HTML and
// math are text, as written.

import { obsidianFeatures, obsidianSyntax } from "@chaoticgoodcomputing/obsidian-markdown"
import { defineMdastPlugin, markdownToHtml } from "satteri"
import { SYNTAX } from "./vault.ts"

export interface Description {
  /** Its words, without their markup. */
  text: string
  /** Its words with their formatting, as HTML that holds no link. */
  html: string
}

interface Node {
  type: string
  value?: string
  alt?: string | null
  children?: Node[]
}

// The formatting a description keeps, by the element each is drawn as.
const ELEMENTS: Record<string, string> = {
  emphasis: "em",
  strong: "strong",
  delete: "del",
  inlineCode: "code",
  highlight: "mark",
}

const escape = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

function read(node: Node): Description {
  const inside = (node.children ?? []).map(read)
  const own = node.type === "inlineMath" ? `$${node.value}$` : (node.value ?? node.alt ?? "")
  const text = node.children ? inside.map((each) => each.text).join("") : own
  const html = node.children ? inside.map((each) => each.html).join("") : escape(own)
  const element = ELEMENTS[node.type]
  return { text, html: element ? `<${element}>${html}</${element}>` : html }
}

// What a description is read after, and is then taken off: with it at the line's start, nothing
// after it is a heading's, a list's or a quote's marker, and emphasis opens as at a line's start.
const OPENING = "("

/** Read a description, as written in frontmatter. */
export function readDescription(written: string): Description {
  const line = written.replace(/\s+/g, " ").trim()
  let found: Description | undefined
  markdownToHtml(OPENING + line, {
    features: { gfm: true, ...obsidianFeatures },
    mdastPlugins: [
      ...obsidianSyntax(SYNTAX),
      defineMdastPlugin({
        name: "description",
        after(root) {
          found = read(root as unknown as Node)
        },
      }),
    ],
  })
  const of = (value: string) => value.slice(OPENING.length).trim()
  // One that is nothing but a comment, say, is shown as written.
  return found && of(found.text) ? { text: of(found.text), html: of(found.html) } : { text: line, html: escape(line) }
}

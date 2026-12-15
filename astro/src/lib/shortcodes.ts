// A shortcode, a name between colons as Discord and Slack write an emoji, `:linkedin:`, is an icon in
// a note's text: the icon the shortcode dictionary names for it (site.config.ts), drawn inline at
// the size of the text and in its colour. A name with no entry is left as written, as Discord leaves
// one, so a time, `12:30:45`, or a typo stays text. Code, and text already drawn, holds no shortcode.
//
// The icon carries meaning, as a word would, so it is an image to a screen reader, named by its
// entry's label: unlike a callout's icon, which its title already says.
//
// Obsidian has no shortcodes, so the vault shows `:linkedin:` as written: it is the site's syntax,
// and the site's plugin (docs/adr/0003-icon-shortcodes.md). It works on the HAST, where an icon is
// an element, after every Markdown plugin has read the text, so it never splits text another reads.

import { defineHastPlugin, type HastNode } from "satteri"
import { shortcodes as siteDictionary } from "../site.config.ts"
import type { ShortcodeDictionary } from "../site.config.types.ts"
import { iconElement } from "./icons.ts"

// A name as an icon's is written: lower-case letters and digits, words joined by `-` or `_`.
const SHORTCODE = /:([a-z0-9]+(?:[-_][a-z0-9]+)*):/g

// Where text is shown as written, or is no text a reader reads: code, an icon's or a formula's
// drawing, a script.
const VERBATIM = new Set(["code", "pre", "kbd", "samp", "script", "style", "svg", "math", "textarea"])

type Parent = { type: string; tagName?: string }

/** The text cut at each shortcode the dictionary has, an icon in each one's place. */
export function split(value: string, icons: ReadonlyMap<string, HastNode>): HastNode[] | undefined {
  const nodes: HastNode[] = []
  let last = 0
  SHORTCODE.lastIndex = 0
  for (let match = SHORTCODE.exec(value); match; match = SHORTCODE.exec(value)) {
    const icon = icons.get(match[1]!)
    if (!icon) {
      // Its closing colon may open the next: in `a:b:linkedin:`, `:b:` is no shortcode, and
      // `:linkedin:` is.
      SHORTCODE.lastIndex = match.index + match[0].length - 1
      continue
    }
    if (match.index > last) nodes.push({ type: "text", value: value.slice(last, match.index) } as HastNode)
    nodes.push(structuredClone(icon))
    last = match.index + match[0].length
  }
  if (last === 0) return undefined
  if (last < value.length) nodes.push({ type: "text", value: value.slice(last) } as HastNode)
  return nodes
}

/**
 * Each shortcode's icon, drawn once when the plugin is made: an entry whose icon the site can't draw
 * fails the config, and so the dev server and the build, the day it is written.
 */
function drawn(dictionary: ShortcodeDictionary): Map<string, HastNode> {
  return new Map(
    Object.entries(dictionary).map(([name, { icon, label }]) => {
      try {
        return [name, iconElement(icon, { className: ["shortcode"], role: "img", ariaLabel: label }) as HastNode]
      } catch (error) {
        throw new Error(`The shortcode :${name}: names an icon the site can't draw, ${icon}.`, { cause: error })
      }
    }),
  )
}

export function shortcodes(dictionary: ShortcodeDictionary = siteDictionary) {
  const icons = drawn(dictionary)
  return defineHastPlugin({
    name: "shortcodes",
    text(node, ctx) {
      if (!node.value.includes(":")) return
      for (let parent = ctx.parent(node) as Parent | undefined; parent; parent = ctx.parent(parent as never) as Parent | undefined) {
        if (parent.tagName && VERBATIM.has(parent.tagName)) return
      }
      const nodes = split(node.value, icons)
      if (nodes) ctx.replaceNode(node, nodes as never)
    },
  })
}

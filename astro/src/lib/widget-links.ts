// What a widget is where none of the site's scripts run: a link to the page it is on. A reader that
// makes its own copy of a page, as Pckt and a browser's reader mode do, keeps the text and drops the
// widget, with nothing to say one was there. So each widget is followed by a link, which the
// stylesheet hides on the site (src/styles/prose/note-body.css), and which such a reader, having the
// page without its styles, shows. It has to be hidden there alone: they drop what the page's HTML
// says is hidden. What the site itself makes of its pages leaves it out (./markdown-copies.ts,
// `NOT_TEXT`), since each has words of its own for a widget.

import { fileURLToPath } from "node:url"
import { defineHastPlugin, type HastVisitorContext, type PluginFactoryContext } from "satteri"
import { importedComponents } from "./islands.ts"
import { urlOf } from "./notes.ts"
import { getVault } from "./vault.ts"

/** The class of the link after a widget. */
export const WIDGET_LINK = "widget-link"

/** The link after a widget on the page at `href`. */
const linkTo = (href: string) => ({
  type: "element" as const,
  tagName: "a",
  properties: { href, className: [WIDGET_LINK] },
  children: [{ type: "text" as const, value: "Interactive: see it on the page" }],
})

/** A hast plugin per document: only an MDX note has widgets. `addressOf` is the page's address, from its file's path. */
export function widgetLinks(
  addressOf = (file: string): string | undefined => {
    const found = getVault().getFileByAbsolutePath(file)
    return found ? urlOf(found) : undefined
  },
) {
  return ({ source, sourceFormat, fileURL }: PluginFactoryContext) => {
    if (sourceFormat !== "mdx" || !fileURL) return null
    const filter = [...importedComponents(source)]
    const href = filter.length > 0 ? addressOf(fileURLToPath(fileURL)) : undefined
    if (href === undefined) return null

    // A widget in another is part of it.
    const outermost = (node: never, ctx: HastVisitorContext) => {
      for (let parent = ctx.parent(node); parent; parent = ctx.parent(parent as never)) {
        if ("name" in parent && filter.includes(String(parent.name))) return false
      }
      return true
    }
    return defineHastPlugin({
      name: "widget-links",
      mdxJsxFlowElement: {
        filter,
        visit(node, ctx) {
          if (outermost(node as never, ctx)) ctx.insertAfter(node, { type: "element", tagName: "p", properties: { className: [WIDGET_LINK] }, children: [{ ...linkTo(href), properties: { href } }] })
        },
      },
      mdxJsxTextElement: {
        filter,
        visit(node, ctx) {
          if (outermost(node as never, ctx)) ctx.insertAfter(node, linkTo(href))
        },
      },
    })
  }
}

// A table is a wide block, as a widget is: it may grow past the text's --noteWidth into the margins
// either side, up to the wide block's limit (src/styles/prose/note-body.css, `.wide`). The table
// itself can't take the class: a wide block is as wide as its limit, and a table narrower than that
// would sit to its left. So the table is put in a wide block of its own, which scrolls when the table
// is wider still, and is centred in it.
//
// Only a table at the note's top level is one: a table in a quote, a callout or a list keeps to the
// block it is in. Only a table written in Markdown is seen here: an MDX note's JSX table is the
// writer's.

import { defineHastPlugin } from "satteri"

/** The class of the wide block a table is put in, beside `wide`. */
export const TABLE_BLOCK = "table-block"

export function wideTables() {
  return defineHastPlugin({
    name: "wide-tables",
    element: {
      filter: ["table"],
      visit(node, ctx) {
        if (ctx.parent(node)?.type !== "root") return
        ctx.wrapNode(node, {
          type: "element",
          tagName: "div",
          properties: { className: ["wide", TABLE_BLOCK] },
          children: [],
        })
      },
    },
  })
}

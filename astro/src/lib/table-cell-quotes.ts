// A table's cell that opens with `>` is a quote, and so, when its first line is `[!type]`, a
// callout: each `<br>` in the cell ends one of the quote's lines. GFM holds only inline Markdown in a
// cell, so the parser leaves the cell as text that begins with `>`, and Obsidian shows that text as
// written: the site goes further than Obsidian here.
//
//   | LinkedIn                                  | Bluesky                              |
//   | ----------------------------------------- | ------------------------------------ |
//   | > [!PARAPHRASE]<br> You are irrelevant.   | > [!PARAPHRASE]<br> You are complicit. |
//
// A line of the quote that holds only `>` ends a paragraph of it; a line without its own `>` goes on
// the paragraph before, as a lazy line of a quote does. The quote holds paragraphs only: a cell has
// no room for the rest of Markdown's blocks.
//
// It runs before Obsidian's syntax plugins, so the callout plugin finds a quote and makes it a
// callout as it would any other. The quote's nodes are the cell's own, so they keep their source
// positions, save the text from which a line's `>` is taken.

import { defineMdastPlugin } from "satteri"

interface Node {
  type: string
  children?: Node[]
  value?: string
  name?: string | null
  position?: { start: { offset: number } }
  [key: string]: unknown
}

/** A line break written in a cell: `<br>` as HTML in a Markdown note, `<br />` as JSX in an MDX one. */
const isBreak = (node: Node): boolean =>
  (node.type === "html" && /^<br\s*\/?>$/i.test(node.value ?? "")) ||
  (node.type === "mdxJsxTextElement" && node.name === "br")

/** The cell's inline nodes, a line each, split at its line breaks. */
function lines(children: Node[]): Node[][] {
  const result: Node[][] = [[]]
  for (const child of children) {
    if (isBreak(child)) result.push([])
    else result[result.length - 1]!.push(child)
  }
  return result
}

const QUOTE_MARK = /^[ \t]*>[ \t]?/

/** The line without the white space it begins with, which a line of Markdown doesn't keep. */
function trimmed(line: Node[]): Node[] {
  const [first, ...rest] = line
  if (first?.type !== "text") return line
  const after = (first.value ?? "").replace(/^[ \t]+/, "")
  if (after === first.value) return line
  return after ? [{ type: "text", value: after }, ...rest] : rest
}

/**
 * The line with the `>` that begins it taken off, or nothing when it doesn't begin with one. The
 * parser has taken the backslash off an escaped `\>`, so whether it was written is read from the
 * source.
 */
function unquoted(line: Node[], source: string): Node[] | null {
  const [first, ...rest] = trimmed(line)
  if (first?.type !== "text") return null
  const mark = QUOTE_MARK.exec(first.value ?? "")
  if (!mark) return null
  const start = first === line[0] ? first.position?.start.offset : undefined
  if (start !== undefined && source.slice(start).trimStart().startsWith("\\")) return null
  return trimmed([{ type: "text", value: (first.value ?? "").slice(mark[0].length) }, ...rest])
}

/** Whether a line holds nothing but white space. */
const isBlank = (line: Node[]): boolean =>
  line.every((node) => node.type === "text" && (node.value ?? "").trim() === "")

/** The quote's paragraphs: its lines, a break between each, and a paragraph ended by a blank line. */
function paragraphs(quoteLines: Node[][]): Node[] {
  const result: Node[] = []
  let current: Node[] = []
  const end = () => {
    if (current.length) result.push({ type: "paragraph", children: current })
    current = []
  }
  for (const line of quoteLines) {
    if (isBlank(line)) end()
    else {
      if (current.length) current.push({ type: "break" })
      current.push(...line)
    }
  }
  end()
  return result
}

export function tableCellQuotes() {
  return defineMdastPlugin({
    name: "table-cell-quotes",
    tableCell(cell, ctx) {
      const [first, ...rest] = lines(((cell as unknown as Node).children ?? []) as Node[])
      const opening = unquoted(first ?? [], ctx.source)
      if (opening === null) return
      const quoteLines = [opening, ...rest.map((line) => unquoted(line, ctx.source) ?? trimmed(line))]
      const quote: Node = { type: "blockquote", children: paragraphs(quoteLines) }
      ctx.replaceNode(cell, { ...copyCell(cell as unknown as Node), children: [quote] } as never)
    },
  })
}

/** A new cell like `cell`: its type and what an earlier plugin set on it. */
const copyCell = (cell: Node): Node => ({ type: cell.type, ...(cell.data ? { data: cell.data } : {}) })

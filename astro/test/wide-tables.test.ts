import { markdownToHtml } from "satteri"
import { expect, test } from "vitest"
import { wideTables } from "../src/lib/wide-tables.ts"

function render(source: string): string {
  const { html } = markdownToHtml(source, { hastPlugins: [wideTables()] })
  return html.trim()
}

const TABLE = "| A |\n| --- |\n| a |\n"

test("a table at the note's top level is in a wide block", () => {
  expect(render(TABLE)).toMatch(/^<div class="wide table-block"><table>[\s\S]*<\/table><\/div>$/)
})

test("a table in a quote or a list keeps to the block it is in", () => {
  const quoted = TABLE.replace(/^/gm, "> ")
  expect(render(quoted)).not.toContain("table-block")
  expect(render(`- item\n\n  ${TABLE.replace(/\n(?=.)/g, "\n  ")}`)).not.toContain("table-block")
})

import { obsidianFeatures, obsidianSyntax } from "@chaoticgoodcomputing/obsidian-markdown"
import { markdownToHtml, mdxToJs } from "satteri"
import { expect, test } from "vitest"
import { tableCellQuotes } from "../src/lib/table-cell-quotes.ts"

const plugins = () => [tableCellQuotes(), ...obsidianSyntax({ tags: false })]

/** A note rendered with the plugin and Obsidian's syntax, as the site renders one. */
async function render(source: string): Promise<string> {
  const { html } = await markdownToHtml(source, { features: obsidianFeatures, mdastPlugins: plugins() })
  return html.trim()
}

const table = (cell: string) => `| A |\n| --- |\n| ${cell} |\n`

test("a cell that opens with > is a quote, each <br> a line of it", async () => {
  expect(await render(table("> one<br> *two*"))).toContain(
    "<td><blockquote>\n<p>one<br>\n<em>two</em></p>\n</blockquote></td>",
  )
})

test("a cell's quote that opens with [!type] is a callout, its first line the title", async () => {
  const html = await render(table("> [!PARAPHRASE] LinkedIn<br> You are irrelevant."))
  expect(html).toContain('<td><div class="callout" data-callout="paraphrase">')
  expect(html).toContain('<div class="callout-title">LinkedIn</div>')
  expect(html).toContain('<div class="callout-content"><p>You are irrelevant.</p>')
})

test("a callout with no title takes its kind's, and its body the lines after", async () => {
  const html = await render(table("> [!PARAPHRASE]<br> You are irrelevant."))
  expect(html).toContain('<div class="callout-title">Paraphrase</div>')
  expect(html).toContain("<p>You are irrelevant.</p>")
})

test("a line of only > ends a paragraph of the quote", async () => {
  expect(await render(table("> one<br>><br>> two"))).toContain("<blockquote>\n<p>one</p>\n<p>two</p>\n</blockquote>")
})

test("a cell that doesn't open with > is left as it is, a > later in it included", async () => {
  expect(await render(table("a > b<br>> c"))).toContain("<td>a &gt; b<br>&gt; c</td>")
})

test("an escaped > is no quote", async () => {
  expect(await render(table("\\> a"))).toContain("<td>&gt; a</td>")
})

test("an MDX note's <br /> breaks a cell's quote as <br> does", async () => {
  const { code } = await mdxToJs(table("> [!note] Title<br /> Body."), {
    features: obsidianFeatures,
    mdastPlugins: plugins(),
  })
  expect(code).toContain('"data-callout": "note"')
  expect(code).toContain('"Body."')
})

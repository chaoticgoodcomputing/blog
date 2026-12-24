import assert from "node:assert/strict"
import { test } from "node:test"
import { markdownToHtml } from "satteri"
import { obsidianFeatures, obsidianSyntax, type SyntaxOptions } from "../src/index.ts"

// A wikilink's alias is text. Obsidian's reading view shows `[[note|**bold**]]` with its asterisks,
// as written, where a Markdown link's text, `[**bold**](note.md)`, is formatted
// (https://forum.obsidian.md/t/support-markdown-markup-in-wikilink-alias-including-math-like-standard-markdown-links/49519).
// The host's smart punctuation is still the alias's, as it is every other piece of the note's text.

async function link(source: string, options: SyntaxOptions = {}): Promise<string> {
  const { html } = await markdownToHtml(source, {
    features: { ...obsidianFeatures, gfm: true, smartPunctuation: true },
    mdastPlugins: obsidianSyntax(options),
  })
  const match = /<a class="internal-link"[^>]*>(.*?)<\/a>/s.exec(html)
  assert.ok(match, html)
  return match[1]!
}

test("emphasis in an alias is shown as written", async () => {
  assert.equal(await link("[[notes/a|**bold** alias]]"), "**bold** alias")
})

test("code in an alias is shown with its backticks", async () => {
  assert.equal(await link("[[notes/a|`engineering`]]"), "`engineering`")
})

test("HTML in an alias is shown as text, not put in the page", async () => {
  assert.equal(await link("[[notes/a|<b>hi</b>]]"), "&lt;b&gt;hi&lt;/b&gt;")
})

test("math in an alias is shown as written", async () => {
  assert.equal(await link("[[notes/a|$x$ squared]]"), "$x$ squared")
})

test("an alias is trimmed of the spaces around it", async () => {
  assert.equal(await link("[[notes/a| spaced out ]]"), "spaced out")
})

test("an alias with markup in it still has smart punctuation", async () => {
  assert.equal(await link(`[[notes/a|"it's" **so** -- there]]`), "“it’s” **so** – there")
})

// A host may ask for an alias to be read as Markdown instead, as a Markdown link's text is.

const formatted = (source: string) => link(source, { formatAliases: true })

test("with formatAliases, an alias is formatted as a Markdown link's text is", async () => {
  assert.equal(await formatted("[[notes/a|*Maybe.*]]"), "<em>Maybe.</em>")
  assert.equal(await formatted("[[notes/a|I can't *not* bring **it** up]]"), "I can’t <em>not</em> bring <strong>it</strong> up")
  assert.equal(await formatted("[[notes/a|the `code` and ~~gone~~]]"), "the <code>code</code> and <del>gone</del>")
})

test("with formatAliases, a highlight in an alias is one, and a tag is still text", async () => {
  assert.equal(await formatted("[[notes/a|a ==high *light*== #tag]]"), "a <mark>high <em>light</em></mark> #tag")
})

test("with formatAliases, HTML in an alias is still text", async () => {
  assert.equal(await formatted("[[notes/a|*so <b>hi</b>*]]"), "<em>so &lt;b&gt;hi&lt;/b&gt;</em>")
})

test("with formatAliases, an alias in a table is formatted, its pipe escaped", async () => {
  assert.equal(await formatted("| a |\n| --- |\n| [[notes/a\\|*b* c]] |"), "<em>b</em> c")
})

test("with formatAliases, a link with no alias still shows its target as written", async () => {
  assert.equal(await formatted("[[notes/*a*]]"), "notes/*a*")
})

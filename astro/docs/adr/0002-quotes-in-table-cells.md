---
authors: [spelkington]
contexts: [site]
areas: [markdown, styling]
exemplars: []
status: accepted
---

# Quotes in table cells, and tables as wide blocks

A table's cell that opens with `>` is a quote, each `<br>` in the cell ending one of its lines, and
a quote whose first line is `[!type]` is a callout, as it is anywhere else. So a note can set two
callouts side by side:

```md
| LinkedIn                                | Bluesky                               |
| --------------------------------------- | ------------------------------------- |
| > [!PARAPHRASE]<br> You are irrelevant. | > [!PARAPHRASE]<br> You are complicit. |
```

A table at the note's top level is also now a wide block, as a widget is: it may grow past the
text's `--noteWidth` into the margins either side.

This goes further than Obsidian, and further than Markdown. GFM holds only inline Markdown in a
table's cell, so the parser leaves such a cell as text that begins with `>`. Obsidian follows it: in
its Reading view the cell is that text, `> [!PARAPHRASE]`, a line break, and the paraphrase. The
site's Markdown plugins are otherwise Obsidian's syntax and no more
([`@chaoticgoodcomputing/obsidian-markdown`](https://github.com/chaoticgoodcomputing/blog/tree/677b61a5756612b1c9e59382d393bac5c1710a29/packages/obsidian-markdown)),
so this is the site's own: a plugin of the site's, `tableCellQuotes` in
`astro/src/lib/table-cell-quotes.ts`, that runs before Obsidian's syntax, so the package's callout
plugin
([`callouts`](https://github.com/chaoticgoodcomputing/blog/blob/677b61a5756612b1c9e59382d393bac5c1710a29/packages/obsidian-markdown/src/syntax/callouts.ts#L45-L104))
finds a quote and makes it a callout as it would any other.

We decided this for a post that sets two takes on one story against each other, a callout each, in a
table's two columns (*The Crisis in Collaboration*, `content/public/content/collaboration-crisis.mdx`).
In the vault the cells read as written, which says what they mean; on the site they are what they
mean.

## What changed

- **A cell's quote.** A cell whose first line, up to its first `<br>`, opens with `>` is a quote of
  the cell's lines. A line of only `>` ends a paragraph of it, and a line without its own `>` goes on
  the paragraph before, as a lazy line of any quote does. The quote holds paragraphs only: a list or
  a code block in a cell stays text. An escaped `\>` is no quote, and a cell that doesn't open with
  `>` is left as it was.
- **A table is a wide block.** A table at the note's top level is put in a `div.wide.table-block`
  (`wideTables` in `astro/src/lib/wide-tables.ts`): the wide block grows into the margins as a
  widget's does, and scrolls when the table is wider still, and the table is centred in it. The
  table can't take the `wide` class itself: a wide block is as wide as its limit, and a table
  narrower than that would sit at its left. A table in a quote, a callout or a list keeps to
  the block it is in.
- **A table of quotes fills its wide block.** A table with a quote or a callout in a cell is as wide
  as its wide block, its columns sharing it alike, its cells' words wrapping and its cells' content
  set at their top (`astro/src/styles/prose/note-body.css`). A quote is prose: a line of it as wide
  as its words would be a table far wider than any column.

## Considered options

- **In `obsidian-markdown`.** Where Obsidian's syntax is. But the package says what Obsidian says,
  so that what is built from it reads a note as Obsidian does; this is not that.
- **Callouts side by side in a `<div>`.** An MDX note may hold Markdown in JSX, and a callout in a
  `<div>` is a callout. It needs a class of its own for the columns, and Obsidian draws none of it:
  it doesn't read Markdown inside HTML, so the vault shows the bare `>` lines inside an empty box.
- **A component.** A `<CalloutPair>` beside the site's other widgets says what it is to a reader of
  the source. But a table says the same in Markdown that both Obsidian and any Markdown reader can
  show, and its header row titles the columns.
- **Every cell's Markdown read as blocks.** Reading each cell as Markdown, its `<br>` as line breaks,
  would let a cell hold a list too. But a cell that opens with `-` or `1.` is ordinary in a table, and
  every such table would change.

## Consequences

An MDX note writes the break `<br />`: MDX reads a tag as JSX, which must close, and fails at a bare
`<br>` before any plugin runs. Obsidian shows either alike.

A table in a note embedded in another is not reached: the resolver compiles an embedded note with
Obsidian's syntax and then the site's `beforeLinks` plugins, after the callout plugin, so such a
cell stays the text it was written as there.

Every top-level table may now grow past the text, which only a wide one does: a narrow table's wide
block is as wide as any, and the table sits at its centre, where it sat before. With sidenotes
beside the text, each table now clears them, as every wide block does.

## Status

**Accepted.**

## Changelog

- **2026-12-14**: Recorded.

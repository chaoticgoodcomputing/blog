---
authors: [spelkington]
contexts: [site]
areas: [markdown]
exemplars: []
status: accepted
---

# Markdown in wikilink aliases and descriptions

A wikilink's alias and a note's `description` property are read as Markdown. `[[note|*Maybe.*]]` is a
link whose word is emphasized, and a description that names *A Pattern Language* sets it in italics
where a post listing shows it.

Obsidian does neither. Its reading view shows an alias's asterisks, and a property is plain text to
it. The site followed it in both
([the alias](https://github.com/chaoticgoodcomputing/blog/blob/2a075f47ac7f82b76930c878dac66c014356de97/packages/obsidian-markdown/src/syntax/wikilinks.ts),
[the description](https://github.com/chaoticgoodcomputing/blog/blob/2a075f47ac7f82b76930c878dac66c014356de97/astro/src/lib/notes.ts)),
so a reader met the asterisks. The notes are written as if both were Markdown, *The Wild Web* among
them.

## What changed

- **An alias is formatted as a Markdown link's text is.** Emphasis, code, highlights and math are
  drawn. HTML in an alias is still text.
- **The package asks its host.** `formatAliases` in `obsidian-markdown` is off by default, so the
  package still reads a note as Obsidian does. The site turns it on once, in `SYNTAX`
  (`astro/src/lib/vault.ts`), for the vault's cache and the pages alike.
- **A description is one line of inline Markdown.** `astro/src/lib/description.ts` reads it as HTML
  for a listing, and as its words alone for what holds only text: a page's head, the feed, a share
  card, the note's record on ATProto. The Markdown copies and `llms.txt` quote it as written.
- **A link in a description is the words it shows.** It stands beside the link to its own note.

## Considered options

- **A plugin of the site's for aliases.** But the vault's cache reads each note without the site's
  plugins, so a note's excerpt would keep the asterisks its page had lost.
- **Rewriting the notes, `[*Maybe.*](note.md)` for `[[note|*Maybe.*]]`.** But a wikilink is what
  Obsidian writes, and the next one would have the same fault.
- **Links in descriptions.** But a page's head and a share card can't hold one.

## Consequences

Obsidian still shows an alias's markup as written, so a note reads differently there.

A literal `*` or `_` pair in a description or an alias now needs a backslash.

---
authors: [spelkington]
contexts: [site]
areas: [markdown, styling]
exemplars: []
status: accepted
---

# Icon shortcodes

A name between colons in a note's text, `:linkedin:`, is an icon, as Discord and Slack draw an emoji
written that way. Which icon is site configuration's to say, in the shortcode dictionary
(`shortcodes` in `astro/src/site.config.ts`): each name's icon id, from any icon collection the site
has, and the label a screen reader reads in its place.

```md
| :linkedin: LinkedIn | :bluesky: Bluesky |
| ------------------- | ----------------- |
```

Neither Obsidian nor Markdown has this. Obsidian has no shortcodes without a community plugin, so
the vault shows `:linkedin:` as written. The site's Markdown plugins are otherwise Obsidian's syntax
and no more
([`@chaoticgoodcomputing/obsidian-markdown`](https://github.com/chaoticgoodcomputing/blog/tree/98600f88c0a1ad57e78f99d0fa5f8b2eec14ac9b/packages/obsidian-markdown)),
so this is the site's own: a HAST plugin of the site's, `shortcodes` in
`astro/src/lib/shortcodes.ts`.

We decided this for a post that sets the takes of two sites against each other, in a table's two
columns, each headed by the site's logo (*The Crisis in Collaboration*,
`content/public/content/collaboration-crisis.mdx`).

## What changed

- **A shortcode is its icon.** `:name:` in text, its name lower-case letters and digits with words
  joined by `-` or `_`, is the icon the dictionary names for it: an inline `<svg class="shortcode">`,
  1em square, in the colour of the text, sitting on the line as a letter does.
- **A name with no entry stays text.** As Discord leaves one. So `12:30:45` and a misspelt name read
  as written, and the dictionary, not the syntax, says what is a shortcode.
- **Code shows it as written.** Text in `code`, `pre`, `kbd`, `samp`, an `<svg>` or a `<math>` is
  left alone.
- **It is an image to a screen reader.** `role="img"`, named by the entry's label. A callout's icon
  is hidden, as its title says what it is; a shortcode's may stand in for a word.
- **An icon is drawn from any collection.** `iconElement` in `astro/src/lib/icons.ts` draws any icon
  id as elements: an installed Iconify set's, or one of the site's own SVG files, without what a
  page doesn't use (its namespaces, an editor's attributes, its size). `noteIcon` draws only
  Material Design Icons of one path.
- **An entry the site can't draw fails the config.** Each icon is drawn once, as the plugin is made,
  so a misspelt icon id stops the dev server and the build the day it is written.

## Considered options

- **In `obsidian-markdown`.** But the package says what Obsidian says, so that what is built from
  it reads a note as Obsidian does; this is not that.
- **On the MDAST, beside Obsidian's inline syntax.** Where `==highlights==` and `#tags` are read.
  But a shortcode cut out of the text there would split text that a later Markdown plugin reads, a
  wikilink's or a callout's title, and an icon would need a node type of its own, to be made an
  element later anyway. On the HAST every Markdown plugin has run, and an icon is an element.
- **Any icon id as the name, `:mdi-linkedin:`.** No dictionary to keep. But a note would name an
  icon set, and changing a logo would mean changing every note that shows it; a screen reader would
  have no label; and a misspelt id could only be found by searching every note.
- **A component, `<Icon name="mdi:linkedin" />`.** MDX notes could, Markdown ones couldn't, and the
  vault would show the tag. A shortcode reads as a name in both.
- **Unicode emoji, or GitHub's emoji shortcodes.** Emoji have no logos of other sites, and
  `:+1:`-style names would fill the dictionary with names nobody writes.

## Consequences

The vault shows `:linkedin:` as written, in Obsidian's Reading view as in its editor.

The icon is no text: a note's search entry, its feed item's text and a heading's id have no word in
its place, and its Markdown copy (`llms.txt`'s) keeps `:linkedin:` as written.

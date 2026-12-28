# The Astro site

The blog as Astro builds it: the Obsidian vault at `content/public`, rendered through
`@chaoticgoodcomputing/obsidian-markdown`, in a site organised the way Astro's documentation
organises one. It replaces the Quartz site under `quartz/`, and keeps that site's words for what a
reader sees where they still fit. How the project is laid out and worked on is in
[README.md](./README.md); why it departs from an Astro default, where it does, is in
[docs/adr](./docs/adr).

## Language

### The vault and its notes

**Vault**:
The Obsidian vault the site is built from: the assembled vault, or the folder `VAULT_ROOT` names.
Its sources stay where Obsidian has them, outside this project.
_Avoid_: content folder, content directory

**Vault source**:
A folder the assembled vault is put together from, mounted at its root: `content/public`, then the
private notes' stubs in `dist/vault-private`. The site only reads one.
_Avoid_: input vault

**Assembled vault**:
`dist/vault`, which `astro:vault` writes from the vault sources (`src/lib/assembly.ts`): each
note copied, with the `public/` and `private/` its links start with taken off
(`src/lib/link-prefixes.ts`), each attachment linked, without dotfiles and what git ignores. Its
manifest, `.sources.json`, names each file's source file, which is where the file's git history is.
_Avoid_: merged vault, build vault

**Note**:
A Markdown or MDX file of the vault.
_Avoid_: page (what a published note has), document, file (a note is one kind)

**Description**:
What a note is about, said outside its text for whoever meets it before reading it: in a search
result, a share card, a listing. Its `description` property, or when that is missing or empty, its
first paragraph; a private page's is site configuration's private description instead, never its
text. Every place that shows a note's description shows this one. The property is inline Markdown: a
listing draws its formatting, and what can only hold text shows its words.
_Avoid_: summary, excerpt, blurb

**Attachment**:
A file of the vault that is not a note: an image, a PDF, a drawing's exported SVG.
_Avoid_: asset (that is a file of this project's, under `src/assets`), static file

**Attachment address**:
Where the site publishes an attachment: its path in the vault, from the site's root and not
percent-encoded, `/assets/Thesis Draft.pdf`. What `publishedAttachments()` is keyed by, and what
`attachmentAddressOf()` reads from a link's `href` or a request's URL.
_Avoid_: attachment URL, pathname

**Slug**:
A note's path as its address writes it: the path in the vault without its extension, with a space
as `-`. Also the id of the note's collection entry. A tag's path is a **tag slug**, never just a
slug.
_Avoid_: id (except for the collection entry's), permalink

**Notes query**:
`src/lib/notes.ts`: the one module that says which notes are published and what each one knows.
Every listing, the feed, the sitemap, search, the graph and the tag pages ask it, and so does the
Markdown pipeline, for where a link goes.
_Avoid_: content index (Quartz's), `getCollection` (the collection renders a note's body, and is
asked nothing else)

**Published note**:
A note with a page of its own. What the notes query returns unless asked otherwise.
_Avoid_: public note (a published note may be a private page)

**Unpublished note**:
A note taken out of publication for a named reason: a drawing, a tag description note. It has no
page at its own address, and is still a note: another note embeds it, or a tag page shows its body.
A link to one goes where its kind says, or is unresolved.
_Avoid_: hidden note, draft (a draft is no note of the site's), excluded note

**Draft**:
A note whose frontmatter says `draft: true`. It is no file of the site's vault, as a file git
ignores is none (`openVault()`, `src/lib/vault.ts`): it has no page, no other note embeds it, a
link to it is unresolved, and what only it links to is not published.
_Avoid_: unpublished note (which is still a note of the vault), hidden note

**Drawing**:
An Excalidraw drawing: a note that opens with the `excalidraw-plugin` frontmatter key and holds the
scene, which only Obsidian's Excalidraw plugin draws. An unpublished note: where another note
embeds it, the page shows its export.
_Avoid_: doodle (the vault's folder for them), diagram, canvas (Obsidian's other format)

**Export**:
An SVG the Excalidraw plugin writes beside a drawing: `<name>.light.svg` and `<name>.dark.svg`, one
for each colour scheme, or one `<name>.svg` for both. An attachment, and published as well, under
`/drawings`, without the canvas it was drawn on.
_Avoid_: image (any picture), render, preview

**Note's date**:
The one date a note has: its frontmatter's `date`, else the time of the last commit to touch its
file, else the file's modification time. Read and printed in UTC: a frontmatter date is written as
ISO 8601, and one with no zone is UTC. A note also has the time it was last modified: its
frontmatter's `updated`, which the vault's pre-commit hook stamps only when a commit changes what a
reader sees of the note (content/utils/updated-dates.ts), then git, then the file system. Never
before its date. It is the sitemap's `lastmod`.
_Avoid_: created date, published date (the vault writes neither)

**Reading time**:
How long a note takes to read, in whole minutes: the words of its text, without frontmatter,
comments or markup, at two hundred a minute. Printed `3 min read`, beside the note's date.
_Avoid_: read time, length

**Private tag**:
A tag that site configuration names as private.
_Avoid_: noindex tag, hidden tag

**Private page**:
A page under a private tag, or under a tag under one. It is built and served like any page; it
asks not to be indexed, and whatever lists pages leaves it out or shows it marked, as site
configuration says for each.
_Avoid_: hidden page, unlisted page, draft (which has no page at all)

**Post**:
A published note whose page is not private, as a listing shows it.
_Avoid_: entry, item

**Article**:
A note under one of the site's article folders. The feed holds the articles that are announced.
_Avoid_: blog post

**Announced note**:
An article the site tells other places about: in the feed, by a Bluesky post and by a document
record. It is not private, a fragment or a draft, and its author gave it a `description`, which each
of those shows. A post with none keeps its page and is announced nowhere; the commit hook refuses
one (`content/utils/guard-descriptions.ts`), and the build warns of one that came past it.
_Avoid_: published note (that is any with a page)

**Subscribe & Share**:
The section under each announced note: a line of text, in which one link
opens a dialog of the ways to hear of a new note, and another a dialog of the ways to share the page.
A way is a link, or a button: the newsletter's opens a form, which sends the reader's address straight
to Buttondown, and the ATProto one a list of services, each in place of the first dialog; the feed's copies
its address. Site configuration's `subscribe`.
_Avoid_: subscribe box, share panel

**Document record**:
An announced note's `site.standard.document` on the site's ATProto account: its title, description,
dates, tags and address, and from its built page its text, as Markdown and as plain text, what it
links to, its share card and its first tag's colour. A widget, a video or an embed is in the text as a
link to the page, and its Markdown starts with a notice that the page is the best place to read it.
Long-form readers such as Leaflet list the note by it, and Bluesky draws the note's
link card as an article by it. The deploy makes the records match the notes before it builds
(`scripts/announce.ts`), so the note's page links to its own, and adds what the page says once the site
is published (`--built`).
_Avoid_: ATProto post, cross-post

**Margin record**:
An annotation's `at.margin.note` on the site's ATProto account, which [Margin](https://margin.at) shows
beside the annotated document: the comment as plain text, the passage it is on, and a link to its card.
Made for each annotation, but for a reply, of a note that says `annotation-public: true`. The deploy makes the
records match the notes once the site is published (`scripts/publish-annotations.ts`).
_Avoid_: Margin note, cross-post

**Publication record**:
The `site.standard.publication` that every document record is of: the site itself. Site
configuration's `standardSite`; `/.well-known/site.standard.publication` proves the site is its.

**Article type**:
The schema.org type an article's page says it is in its JSON-LD (`TechArticle`, `HowTo`), and its
section: those of the first of site configuration's rules whose tag the note is under, else the
default type, with no section.
_Avoid_: page type, schema

**Discoverable page**:
A page the site helps a reader find: in its own search, with a share card, and for a note's page a
Markdown copy. Every page is one except a private page, a private tag page, the 404 page and the
graph page.
_Avoid_: public page, listed page

**Indexable page**:
A page the site asks search engines to index, and lists in its sitemap: a discoverable page that is
no tag page. Every other page's head says `noindex`.
_Avoid_: public page, listed page

**Markdown copy**:
A discoverable note's page as Markdown, for agents, at its address with `.md` after it (the home
page's is `/index.md`): what the note is, then the page's text as built. A tag page has none.
`/llms.txt` lists every copy. Search engines' crawlers are asked not to fetch copies (robots.txt),
so a copy is never a search result in its page's place.
_Avoid_: raw page, source (a copy is made from the page, not the note's source)

**Private tag page**:
The tag page of a private tag, or of a tag under one: `tags/private`, `tags/private/work`. Not a
private page, since it is no note's, and kept out of search engines the same way.
_Avoid_: private page (for the tag's own page)

### Tags

**Tag**:
A path of levels, `engineering/ai`, which puts a note under itself and under each of its ancestors.
The site's tags are frontmatter's; a `#word` in a note's body is text.

**Tag slug**:
A tag's full path, every level from the top with `/` between them and no `#`:
`engineering/languages/typescript`. How every module and rule names a tag.
_Avoid_: tag path, full tag

**Tag name**:
The last level of a tag slug: `typescript`. What a reader reads a tag by.
_Avoid_: label, leaf, short name

**Tag dictionary**:
The one table of what a tag is drawn with, its colour and its icon, by tag slug, in site
configuration. The only place either is written.
_Avoid_: tag table, tag config

**Colour value**:
Anything CSS accepts as a colour, a `light-dark()` pair or a `var(--…)` reference included. Every
colour in site configuration is one, never a hex-only string.
_Avoid_: hex, colour code

**Tag colour**:
The colour value a tag carries, its own or its nearest ancestor's. It is decorative: it paints a
tag bubble's rim, and never text.

**Icon id**:
A `prefix:name` string naming one icon: `mdi:robot`, `custom:d20`.
_Avoid_: icon name, icon key

**Icon collection**:
A set of icons under one prefix: an installed set (`mdi`), or the site's own SVG files (`custom`).
_Avoid_: icon pack, icon library

**Shortcode**:
A name between colons in a note's text, as Discord writes an emoji: `:linkedin:`. On the site it is
the icon its entry in the shortcode dictionary names, drawn in the line of text; a name with no
entry stays text. Obsidian shows it as written.
_Avoid_: emoji, emote, icon tag

**Shortcode dictionary**:
The one table of the shortcodes, by name, in site configuration: each one's icon id, and the label a
screen reader reads in its place.

**Tag icon**:
The icon a tag is drawn with: its own icon id's, or its nearest ancestor's. A tag with none in its
lineage has no icon.

**Tag bubble**:
The circle that holds a tag's icon, in a rim of the tag colour. It holds no text, and is drawn the
same in a badge and as a graph node.
_Avoid_: ring, dot, icon badge

**Tag badge**:
A tag bubble, then `#` and the tag name. How a tag appears among text: under a note's title, and
in the post listing.
_Avoid_: pill, chip, tag link

**Tag page**:
The one page a tag has, at `tags/<tag slug>`: one for each tag a published note carries, a private
page included, and each ancestor of one. Its tag description note, its subtags, and the posts under
it. No tag page is an indexable page; each is a discoverable page unless its tag is private. The
page of a tag that only private pages carry lists no posts, and is still discoverable.
_Avoid_: tag listing, folder page

**Tags index**:
The page at `tags` that lists the top-level tags but a private tag, and every post.

**Tag description note**:
The note at `tags/<tag slug>.md`, whose body is the body of that tag's page. An unpublished note:
its page is the tag page.
_Avoid_: description file (the Quartz name), tag note

### Pages and layout

**Site configuration**:
`src/site.config.ts`: the values that say what site this is, each of a type in
`src/site.config.types.ts`. The site's address is the one such value kept elsewhere, in
`astro.config.ts`, where Astro has it.
_Avoid_: site config (Quartz's YAML file), settings

**Site shell**:
What is around a page's content on every page, `src/layouts/Page.astro`: the graph column, the
header over the content, and what follows the body.
_Avoid_: frame (Quartz's), chrome, template

**Graph column**:
The column beside the note on every page, in view while the note scrolls: the site's title and
the search box, the local graph, and the footer.
_Avoid_: sidebar, rail

**Page kind**:
Which page the site shell is around: a note, the home page, a tag page, an annotation page, the
404 page. A feature is shown on some kinds and not others.
_Avoid_: page type (Quartz's), layout

**Note text size**:
How large a note's text is, the site configuration's `layout.noteFontSize`, which pages read as
`--noteFontSize`. The one size the reading scale is worked out from.
_Avoid_: base font size, root size (the root's is 16px, and the interface's)

**Reading scale**:
The sizes of what a reader reads, each a step of the note text size: headings, body, small and
caption (`--text-*`, `src/styles/global.css`). A note's text, a post listing, what follows the body,
a sidenote and a link's preview are each set in a step, and move together when the note text size
does. A place that sets the note text size of its own has the whole scale at that size.
_Avoid_: type scale, font tokens

**Interface text**:
What a reader works rather than reads, the graph column, the search box, a button, a tag badge, a
chip: sized in `rem`, apart from the reading scale, and the same whatever the note text size.
_Avoid_: chrome, UI text

**Sidenote**:
A footnote shown beside the block that cites it: in the margin where the margin is wide enough, the
odd ones to the right of the text and the even to the left, each level with the line that cites it;
under the block where it isn't (`src/lib/sidenotes.ts`). Its number, `4.`, flashes the sentence
that cites it when clicked. The footnotes under the body stay in the page, undrawn, for the feed and
the Markdown copies.
_Avoid_: margin note, footnote (the Markdown it is made from)

**Image carousel**:
Two or more images a note embeds on adjacent lines, with no blank line between them, shown one at a
time, with an arrow either side and a dot for each (`src/lib/image-carousels.ts`). Images with a
blank line between them stay stacked, and images on one line stay side by side. Text in the same
paragraph stays a paragraph either side of it. In the feed and a Markdown copy, its images are
stacked.
_Avoid_: gallery, slideshow, lightbox

**Named place**:
A region of a layout that features are put into: the head, the graph column's header and footer,
the header over the content, after the body, the end of the body.
_Avoid_: slot (Astro's word, for content a page passes in), position

**Reserved line**:
The one line of a shared file that names a ticket, and that the ticket's feature replaces. How
features written side by side reach one file without their branches conflicting.

**Annotation page**:
A note with an annotation target, shown as its annotations beside the document they were written
against.
_Avoid_: annotated note, PDF page

**Annotation target**:
The address a note's `annotation-target` property holds.

**Annotated document**:
The file at an annotation target. Somebody else's, and always named by its address.
_Avoid_: source document (the Quartz name), PDF, original

**Annotation**:
One passage of an annotated document, with the comment written on it in Markdown and its tags, as
the Annotator plugin keeps it: an `[!annotation]` callout in the note, holding a W3C Web Annotation
as JSON and then the comment, which `web-annotations` reads. It is addressed by its block id, `#^id`.
_Avoid_: highlight (that is the passage as the page marks it), card

**Preface**:
What an annotation page's note says before its first annotation.
_Avoid_: intro, description

**Epilogue**:
What an annotation page's note says after its first annotation that is not one.
_Avoid_: conclusion, outro

**Mirror**:
The site's own pinned copy of an annotated document, served from the site under
assets/annotated-documents. Saved in the mirror directory, the repository's dist/mirrors, and never
in the vault, under the document's file name, and never fetched again once saved.
_Avoid_: download, cached PDF

**Page range**:
The pages of its annotated document a note's annotations are on, which its `annotation-pages`
property holds (`12-40`, `3-5, 9`), and which the Annotator plugin shows alone. A set of pages:
the order and overlap of what is written mean nothing. A note with none is on every page; one that
can't be read fails the build.
_Avoid_: chapter (what a range often is, not what it is called)

**Slice**:
A mirror cut down to a page range: those pages alone, cut from the saved mirror by `astro:mirrors`,
kept beside it and named for them (`Book.p12-40.pdf`), and shown in its place by every note with
that range. A document is downloaded once however many slices are cut from it, and a mirror no note
shows whole is neither recognized nor published.
_Avoid_: excerpt, chapter PDF

**Mirror's text file**:
The text of a scanned mirror's pages, which they don't have of their own, recognized once beside the
mirror (`packages/pdf-ocr/CONTEXT.md`): the text the Annotator plugin recognized the same scans to,
in which the annotations' passages are found. Served beside the mirror while it is that mirror's.
_Avoid_: OCR, transcript

**Annotation viewer**:
The island on an annotation page that draws the mirror with its highlights, the whole of the
note's room wide, and shows the page's cards in a drawer and in highlight popovers. A page whose
document has no mirror has none.
_Avoid_: PDF viewer (that is a widget), reader

**Card**:
One annotation as the page shows it: its passage, quoted, the comment on it, its tags and its
date, in a box. Without the document, the cards are the page, in one column.
_Avoid_: comment, annotation (that is the thing the card shows)

**Annotation anchor**:
The link icon in a card's top right corner, to the card's own place on the page, `#^id`, shown while
the pointer is on the card, as a heading anchor is on its heading.
_Avoid_: permalink, card link

**Highlight**:
The annotation viewer's mark over each line of an annotation's passage, where it finds it in the
document: a link to the annotation.
_Avoid_: annotation, selection

**Highlight popover**:
A highlight's card, and any replies to it, beside the highlight while the pointer rests on it, as a
link's preview is beside its link. None on a touch screen.
_Avoid_: tooltip, margin (what the cards were beside the document before)

**Drawer**:
On an annotation page, every card, in order, coming in from the right edge, from its tab or a
clicked highlight. A phone's covers most of the screen.
_Avoid_: sidebar, sheet

### Features

**Backlinks**:
The notes that link to a note, an embed counting as a link. Headed "Incoming Links" for readers.

**Outlinks**:
The notes a note links to, an embed counting as a link. Headed "Outgoing Links" for readers.
_Avoid_: forward links

**Mention**:
A page on another site that links to a note and told the site so, by webmention: received by
webmention.io and read back as the site builds. A top comment of its Hacker News thread is one
too. Under a note, its mentions, each with what its page says of the note: its paragraphs that
link there. A like or a repost is no mention.
_Avoid_: reply, comment, web backlink

**Reaction**:
A like or a repost of a note, which says nothing: a webmention like a mention's, from Bridgy for a
like or repost of the site's Bluesky post of the note. Under a note, its source's discussion panel
shows who made them, a picture of each, one of each kind for each person, apart from its mentions.
_Avoid_: mention, engagement, facepile

**Discussion**:
A public note's panels of its **Connections** after its links: one for each **Discussion source**,
each with its mentions and a `+` to where a reader answers there, its Bluesky post or its Hacker
News thread. A reply on Bluesky reaches it as a mention, by Bridgy.
_Avoid_: comments, comments section

**Discussion source**:
Where a note's discussion comes from, each on or off in site configuration: `webmentions` (other
sites' webmentions, "Around the Web"), `bluesky` (the note's Bluesky post, and the replies
Bridgy sends back) and `hackerNews` (the note's Hacker News thread). One that is off has no panel,
and reads nothing as the site builds.
_Avoid_: provider, integration

**Hacker News thread**:
The submission of a note's page to Hacker News with the most comments, read as the site builds. A
note's discussion links to it, with its count of comments, and shows its top comments as mentions.
A note with none has no link: there is no account to send a reader to.
_Avoid_: HN post

**Bluesky post**:
The site's Bluesky account's first post that links to a note, made by the deploy once the note is
in the feed, and read back as the site builds. A note's discussion links to it, or to the account
while the note has none; the note's h-entry names it as its copy (`u-syndication`).
_Avoid_: syndication, cross-post, skeet

**Feed content**:
A feed item's HTML: its note's page's body as built, as plain HTML for wherever the feed is read.
A callout is a quote, and what only works on the page (a widget, a diagram, an annotated
document's annotations) is a quote that links to the page. It ends with a link to the page.
_Avoid_: full text, feed body

**Feed category**:
One of a feed item's categories: a part of one of its note's tags, flattened, since a site that
imports the feed has no tag hierarchy. Explicit parts first (the part a tag names, `stamps` of
`horticulture/seasons/stamps`), then implicit ones, nearest first (`seasons`, then `horticulture`).
Site configuration names parts that are never one. Each is a **Tag name**, so each names one tag.
_Avoid_: feed tag

**Tag name**:
The last level of a tag: `ai` of `engineering/ai`. No two tags share one, whatever the case, and
`site:tag-names`, which git:commit runs, refuses a vault where two do. A nested tag's page is also
at its name's address: `/tags/ai` forwards to `/tags/engineering/ai`.
_Avoid_: leaf tag, terminal tag

**Feed hub**:
The WebSub hub the feed names, beside its own address, so a reader subscribed there hears of a new
note at once rather than when it next polls. After a deploy that changed the feed, the deploy tells
it, once the live site serves the new feed. Site configuration's `feed.hub`.
_Avoid_: ping server, push

**Home card**:
The home page's representative h-card: who the site is, for the IndieWeb's readers and for the sites
a note sends a webmention to, which show its author by it. The author's name, the home page's
address, the site's icon and the author's own profiles (`rel="me"`). Not shown.
_Avoid_: profile, author card (a note's author is its h-entry's)

**Mention excerpt**:
The page the site sends as a webmention's source when a note links to another site: only the
note's paragraphs that link there, as one h-entry, at `/mentions/<the note's slug>/<a hash of the
page>`. A reader who comes to one is sent on to the note, at the first of them. A link inside
what is marked `data-no-webmention`, such as a widget's links to the sites it charts, has none.
_Avoid_: reply page, source page

**IndieNews submission**:
A note's link to one of IndieNews's language pages (`https://news.indieweb.org/en`), written as an
ordinary Markdown link. The build marks it as the note's copy there (`u-syndication`), as IndieNews
asks, and its mention excerpt's webmention submits the note. A link to IndieNews's home page
submits nothing.
_Avoid_: IndieNews post, syndication link

**Connections**:
Under a note, one carousel, a panel at a time: its outlinks and its backlinks, each with its date
and description, then its discussion. Site configuration names the panels, in order, and their
headings. A links panel with nothing in it is left out. Each panel's list is a **Paged list**.
_Avoid_: related content (its old name), links panel (it was two columns once), backlinks panel

**Post listing**:
Posts in one of two orders, newest first or most central first: all of them on the home page and
the 404 page, a tag's on its tag page. Every page has the same listings, set out one under the
other on the home page and a tag page, where the most central are essays alone, and in a carousel on
the 404 page. Each is a **Paged list**.
_Avoid_: recent posts (its heading), feed (that is the RSS)

**Paged list**:
A list shown a few items at a time: its first `show`, then "Show more", which shows `more` more,
until every one is in view. With no script, every item is shown. Site configuration sets both for
every list, and a post listing or a connections panel may set its own.
_Avoid_: pagination (there are no pages to go to), collapsed list

**Graph index**:
The file the site publishes of its notes, its tags and the links between them, which every graph
is drawn from.

**Trail**:
The notes a reader came through to the note shown, oldest first, ending with it, and at most a
configured number of them. Following a link goes on to its note, or back to it if the trail has
it already. The address carries the trail, so a trail can be shared.
_Avoid_: stack, path, history (the browser's)

**Local graph**:
The graph in the graph column: every note of the reader's trail, what is next to each, and their
tags, with the trail drawn through them.
_Avoid_: mini graph

**Global graph**:
Every note and tag of the site, in a dialog opened from the local graph, over the time period and
with or without the private pages the reader chooses.
_Avoid_: full graph, site graph

**Time period**:
Which notes the global graph draws by their date: those of the last month, of the last year, or
all. It opens on site configuration's, widened until it holds enough posts.
_Avoid_: date range, time filter

**Graph shell**:
The ring through the middle of the global graph that its pinned tags are held on, each with its
notes settled around it; what has no way along its edges to a pinned tag is kept inside it.
_Avoid_: orbit, circle, shell alone (that is the site shell)

**Pinned tag**:
A top-level tag that site configuration names to be held on the graph shell.
_Avoid_: anchor tag, root tag

**Node**:
One circle of a graph: a note, or a tag. A tag's node is its tag bubble, and so is a note's, of its
first tag; a note with no tags is a plain disc. A node's id is its page's address.
_Avoid_: vertex, point

**Edge**:
A line between two nodes, of one of three kinds, each with its own settings: a tag to a tag under
it, a note to a tag it carries, a note to a note it links to.
_Avoid_: link (in prose; a link is what a note writes)

**Text alternative**:
The list inside a graph's canvas of every node it draws, linking to its page, with the nodes it has
an edge to. Never shown; read by assistive technology in the drawing's place.
_Avoid_: fallback, hidden list

**Share card**:
The image a page's `og:image` names, drawn when the site builds.
_Avoid_: social card, OG image, thumbnail

**Alias redirect**:
A small page at one of a note's old names, which forwards the reader to the note. A tag description
note's aliases are its tag's old names, and forward to its tag's page. The vault's pre-commit hook
gives a moved public note its old path as an alias (`content/utils/alias-moves.ts`).
_Avoid_: alias page

**Trailing-slash redirect**:
A small page at a page's or an alias's address with a `/` after it, `a/index.html`, which forwards
the reader to the address without it: GitHub Pages answers `/a/` only from a folder's index.
_Avoid_: slash redirect

**Former address**:
The address the Quartz site served a page or an attachment at: a note's address in lower case, and
an MDX note's with `.mdx` after it; an alias's in lower case; an attachment's path with a space as
`-`, in lower case; `/tags/index` for the tags index. Where it is not the address of the page or the
attachment, it forwards the reader there, as an alias redirect does. A feed item's identifier is
its note's former address.
_Avoid_: old URL, legacy address, Quartz URL

**Link popover**:
The preview of a note shown while the pointer is over a link to it, headed by the note's title. A
click anywhere on it opens the note.
_Avoid_: tooltip, hover card

**Heading anchor**:
The link icon at the end of a heading in a note, to the heading's own place on the page, shown
while the pointer is on the heading.
_Avoid_: permalink, autolink

**External link**:
A link in a note to another site: a whole `http:` or `https:` address not on the site's own host.
It opens in a new tab.
_Avoid_: outbound link, absolute link (a link to the site may be written whole too)

**Search box**:
The button in the graph column's header, and the dialog it opens, that searches the site's full
text: the discoverable pages', and no other's. Ctrl+K or ⌘K opens it.
_Avoid_: search bar, search modal

**Widget**:
A component an MDX note imports and renders in its body.
_Avoid_: shortcode, embed (that is Obsidian's `![[…]]`)

**Island**:
One use of a component that is hydrated in the reader's browser. Every widget is one.
_Avoid_: mount point

**Colour scheme**:
Light or dark: which of the site's two palettes a reader is seeing. The reader's choice, else
their system's. Anything that paints in script paints again when it changes.
_Avoid_: theme, mode, dark mode (for the scheme itself)

### Tests

**Seam**:
One of the three places the site is tested through: the library's public interface, the pure
modules under `src/lib`, and the built site in a browser.
_Avoid_: layer, level

**Fixture vault**:
The small vault under `test/fixtures/vault` that the unit tests read and the end-to-end suite
builds.
_Avoid_: test content, sample vault

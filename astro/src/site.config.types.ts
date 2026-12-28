// The shape of the site's configuration: one type for each block of site.config.ts, which holds the
// values. Types only; nothing here is a value, so a change of setting never touches this file, and a
// value of the wrong shape is a type error, which stops the build (`astro:build` depends on
// `astro:check`).
//
// One block per feature, in site.config.ts's order, each with a blank line on either side. What a
// setting means is said here, once; site.config.ts says only why a value is what it is.

/** How something that lists pages treats a private page: leaves it out, or shows it marked. */
export type PrivateTreatment = "omit" | "mark"

/** Someone the site names, and the page that says who they are. */
export interface SiteParty {
  name: string
  url: string
}
/** What site this is: its name, whose it is, where its source is, and which pages are private. */
export interface SiteConfig {
  title: string
  /** The title as the collapsed sidebar shows it, under the site's icon: a few letters. */
  shortTitle: string
  /** Follows every page's title in its `<title>`. */
  titleSuffix: string
  locale: string
  author: SiteParty
  publisher: SiteParty
  /**
   * Where the vault's files are on GitHub: `<url>/blob/<branch>/<a file's path in the repository>`.
   * In the assembled vault, a file's path is its source file's, as the manifest names it
   * (src/lib/source-link.ts); in any other vault, `<vaultPath>/<its path in the vault>`.
   */
  repository: { url: string; branch: string; vaultPath: string }
  /** Whether a note's page ends with a link to its file in `repository` (SourceLink.astro). */
  sourceLink: boolean
  /** A note under one of these folders of the vault is an article: what the feed holds. */
  articleFolders: string[]
  private: {
    /** The private tags. A page under one of them, or under a tag under one, is a private page. */
    tags: string[]
    /** What a private page is described as, wherever a description is shown, instead of its own. */
    description: string
    backlinks: PrivateTreatment
    explorer: PrivateTreatment
  }
  /**
   * Fragments: pages published in full, listed on their tags' pages, but not on the home page or in
   * the feed (and so never posted to Bluesky), such as the highlights made of other sites' pages. A page under one of these tags,
   * or under a tag under one, is a fragment.
   */
  fragments: {
    tags: string[]
  }
}

/** What the tag dictionary holds for one tag. A tag without either takes its nearest ancestor's. */
export interface TagDefinition {
  /** Any colour value CSS accepts, `light-dark()` included. */
  color?: string
  /**
   * An icon id, `prefix:name`: `mdi:robot` from Material Design Icons, or `custom:d20` from the
   * site's own SVG files, `src/icons/d20.svg`.
   */
  icon?: string
}
/**
 * The tag dictionary, by tag slug: one entry for each tag that is drawn differently from its
 * parent. Every other tag takes its nearest ancestor's colour and icon (src/lib/tag-dictionary.ts),
 * and a tag with neither in its lineage is drawn without them. The build reports an entry that no
 * note's tag is, or is under, and fails on an icon id no collection has.
 */
export type TagDictionary = Record<string, TagDefinition>

/** The tag badges under a note's title, and those a tag page links to. */
export interface TagListConfig {
  /**
   * Whether each tag's ancestors are shown too, each before the tags under it. On a tag page, the
   * ancestors of its tag, before its subtags.
   */
  showParents: boolean
}

/** What a shortcode is drawn as: an icon, and what a screen reader says in its place. */
export interface ShortcodeDefinition {
  /** An icon id, `prefix:name`, as a tag's is: `mdi:linkedin`, or `custom:bluesky`. */
  icon: string
  /** The icon's name, read out in its place: "LinkedIn". */
  label: string
}
/**
 * The shortcodes, by name: `:linkedin:` in a note's text is the icon its entry names, drawn inline
 * at the size of the text (src/lib/shortcodes.ts). A name with no entry is left as written. An icon
 * id the site can't draw fails the build.
 */
export type ShortcodeDictionary = Record<string, ShortcodeDefinition>

/** A link the site writes out: what it reads as, and where it goes. */
export interface SiteLink {
  label: string
  url: string
  /**
   * Whether the page is the author's own profile, which the link says with `rel="me"`. A profile
   * that links back to the site is how webmention.io's sign-in, IndieLogin, knows the site is theirs.
   */
  me?: boolean
  /**
   * Whose profile on another site the page is, which their JSON-LD names it as (`sameAs`): the
   * author's, unless it says the publisher's.
   */
  of?: "author" | "publisher"
  /** The icon the collapsed sidebar shows the link as, an icon id (src/lib/icons.ts). */
  icon?: string
}
/**
 * The footer: its links, in order, and who the copyright line names. The holders are `site.author`
 * and `site.publisher`, each linked where the footer has always linked them, which is not their
 * `url`, the page that says who they are.
 */
export interface FooterConfig {
  /** How to reach the site's author, or follow it: a page, a profile, a `mailto:` address, the feed. */
  contacts: SiteLink[]
  /** Who the copyright is held by, each linked. */
  copyright: SiteLink[]
  /** A line under the copyright: what the site promises of its content. */
  notice: string
  /** The webring the site is a member of, which the footer links to. */
  webring?: WebringConfig
}

/**
 * The section under each announced note (SubscribeAndShare.astro): the ways to hear of a new note, in
 * order, beside the ways to share the page (src/lib/share.ts).
 */
export interface SubscribeConfig {
  title: string
  /**
   * The text under the title: paragraphs, with a blank line between them, of plain text and links.
   * `[any words](subscribe)` opens the ways to subscribe, and `[any words](share)` the ways to share.
   * It must have one of each.
   */
  message: string
  /** What heads each dialog. */
  headings: { subscribe: string; share: string }
  ways: SubscribeWay[]
}

/** A way to hear of a new note: a link, or a button that opens a dialog. */
export type SubscribeWay = { label: string; icon: string } & (
  | {
      url: string
      /** What a reader is told once the link's address is copied, which clicking it then does in place of following it. */
      copied?: string
    }
  | {
      /** The username of a newsletter on Buttondown, which the dialog's form signs a reader up to. */
      buttondown: string
      /** The line over the form. */
      description: string
    }
  | {
      /** Services that each have a page to subscribe on, which the dialog lists. */
      services: { label: string; icon: string; url: string }[]
      /** The line over the list. */
      description: string
    }
)

/**
 * A webring: a ring of sites, each linking to the one before it and the one after. The ring checks
 * that a member's pages link to its `previous` and `next` addresses, which send a reader on round it.
 */
export interface WebringConfig {
  /** The ring itself: what the footer calls it, and its home page. */
  ring: SiteLink
  /** The address that sends a reader to the member before this site. */
  previous: string
  /** The address that sends a reader to the member after this site. */
  next: string
}

/**
 * An order a post listing can put its posts in: `recent`, newest first; `central`, the posts most
 * linked to by other posts first (src/lib/post-listing.ts).
 */
export type PostOrder = "recent" | "central"

/**
 * How a list is shown a page at a time (PagedList.astro): how many items are in view at first, and
 * how many more each press of its button shows.
 */
export interface Paging {
  show: number
  more: number
}

/**
 * Every list of pages, posts, links or mentions, shown a page at a time: a post listing and what is
 * related to a note alike, where nothing else says.
 */
export type ListsConfig = Paging

/** One post listing: the order its posts are in, its heading, and how it is paged. */
export interface PostListingOrder extends Partial<Paging> {
  order: PostOrder
  title: string
}

/** The kinds of page a post listing is on. */
export type ListingPageKind = "home" | "tag" | "404"

/** How the listings are set out on one kind of page. */
export interface ListingPageConfig {
  /** One listing under the other, or a carousel the reader moves through one at a time. */
  layout: "stacked" | "carousel"
  /** How each listing is paged on this kind of page, in place of its own paging. */
  paging?: Partial<Record<PostOrder, Partial<Paging>>>
  /**
   * What each listing is on this kind of page, in place of what it is everywhere: its heading, and a
   * tag its posts are narrowed to, those carrying it or a tag under it (on a tag page, as well as
   * the page's own).
   */
  listings?: Partial<Record<PostOrder, { title?: string; tag?: string }>>
}

/**
 * The post listings, after the body of the home page, a tag page and the 404 page: the same
 * listings on each, set out as that kind of page says. Each is shown a page at a time, its paging
 * the page's, else the listing's, else `lists` (src/lib/post-listing.ts). A private page is in none.
 */
export interface PostListingConfig {
  /**
   * The listings, in order. One with no posts is left out, unless every one has none: then the first
   * is shown, saying `emptyText`.
   */
  listings: PostListingOrder[]
  /** How each kind of page with listings sets them out. */
  pages: Record<ListingPageKind, ListingPageConfig>
  /**
   * What one mention of a post is worth beside one backlink from another post, in how central the
   * post is: `3`, and a mention counts as three backlinks.
   */
  mentionWeight: number
  /** Whether each post's tag badges say how many posts are under the tag. */
  showTagCounts: boolean
  /** What a listing with no posts says. */
  emptyText: string
}

/**
 * The feed, at `/index.xml`: the site's newest articles that are posts. What the
 * channel says it is names the limit and the site's title, "Last 40 notes on …".
 */
export interface FeedConfig {
  /** The most articles it holds. */
  limit: number
  /**
   * Parts of tags never written as an item's category: those nearly every post has, which say
   * nothing of one (src/lib/feed.ts, `feedCategories`).
   */
  excludedCategories: string[]
  /**
   * The WebSub hub the feed names (https://www.w3.org/TR/websub/): a reader subscribed there hears
   * of a new note when the deploy tells the hub the feed changed
   * (.github/workflows/scripts/websub.mjs), rather than when it next polls.
   */
  hub: string
}

/**
 * The schema.org type an article's page says it is, in its JSON-LD. Every one but `HowTo` is an
 * Article in schema.org, and only an Article has a section there.
 */
export type ArticleType = "Article" | "BlogPosting" | "HowTo" | "Report" | "ScholarlyArticle" | "TechArticle"
/** A note under `tag`, or under a tag under it, is a `type`, in `section`. */
export interface ArticleTypeRule {
  tag: string
  type: ArticleType
  section: string
}
/**
 * What a page's head tells search engines and link previews. The author and publisher it names are
 * `site.author` and `site.publisher`, and its logo is the site's icon.
 */
export interface SeoConfig {
  /** A page's description when it has none of its own: what the site is. */
  description: string
  /** The rules that give an article its type and section. The first whose tag the note is under wins. */
  articleTypes: ArticleTypeRule[]
  /** An article's type when no rule matches. It has no section. */
  defaultArticleType: ArticleType
}

/**
 * The three kinds of edge in a graph: a tag to a tag under it, a note to a tag it carries, a note
 * to a note it links to.
 */
export type EdgeKind = "tagTag" | "tagNote" | "noteNote"
/** One value for each kind of edge. */
export type PerEdge<T> = Record<EdgeKind, T>
/** How a node's radius, in CSS pixels, grows: `base + scaling × √n`. */
export interface NodeSize {
  base: number
  scaling: number
}
/**
 * One graph's settings: what it draws, and the forces, sizes and opacities it is drawn with. The
 * forces are d3-force's (src/lib/graph-layout.ts).
 */
export interface GraphSettings {
  /** Tags left out, as tag slugs, each with every tag under it. A note under one is still drawn. */
  removeTags: string[]
  /** Whether a private page is left out, or drawn, smaller by `sizes.private` and marked as one. */
  privatePages: PrivateTreatment
  forces: {
    /** Each node's many-body strength: below zero, it pushes every other node away. */
    charge: number
    /** How strongly the graph is pulled to the middle of its box. */
    center: number
    /**
     * Each kind of edge's length at rest, as a share of the shell's diameter (`shellSize`): at 1,
     * an edge reaches right across the shell.
     */
    linkDistance: PerEdge<number>
    /**
     * How strongly each kind of edge pulls towards its length. Without it, d3-force's own: an
     * edge pulls more weakly the more edges its better-connected end has.
     */
    linkStrength?: PerEdge<number>
    /**
     * How strongly two nodes, or a node and a tag's label, or two tags' labels, closer than
     * `sizes.gap` are pushed apart, from 0, not at all, to 1, the whole way in a tick. It weakens
     * as the layout cools, as the other forces do, so a drag, which warms it, doesn't change the
     * graph's shape. A trail's band (`trailThickness`) is kept clear at its whole strength.
     */
    collision: number
    /**
     * The width of the band along a reader's trail, in CSS pixels, half of it each side of the line,
     * that every node is kept out of by the collision force, as nodes keep `sizes.gap` between them.
     * At 0, nodes may sit on the trail.
     */
    trailThickness: number
  }
  sizes: {
    /** A tag's radius, by how many notes in the graph are under it. */
    tag: NodeSize
    /** A note's radius, by how many edges it has in the graph. */
    note: NodeSize
    /** A private page's radius, as a share of a public page's. */
    private: number
    /** How far the page's own node swells and shrinks, as a multiple of its radius. */
    current: number
    /** A label's size in the graph, in CSS pixels, which the view zooms with everything else. */
    label: number
    /**
     * The least room kept between two nodes, in CSS pixels, and between a node and a tag's label, or
     * two tags' labels: an invisible margin the layout's collisions keep clear.
     */
    gap: number
  }
  edges: {
    /** Each kind's opacity: `max` at half its length or nearer, `min` at twice it or further. */
    opacity: PerEdge<{ min: number; max: number }>
    style: PerEdge<"solid" | "dotted">
  }
  /**
   * The shell's radius, in CSS pixels, by how many nodes the graph has: `base + scaling × √n`. Every
   * graph has a shell size, the unit its link distances are measured in, though only a graph with
   * `shell` draws the ring or pins tags to it.
   */
  shellSize: NodeSize
  /** A ring the chosen top-level tags are pinned to, which the notes settle around. */
  shell?: ShellSettings
  /** How a hovered node's lit edges pulse. With none, they are lit whole. */
  hoverPulse?: HoverPulse
}
/**
 * The pseudo-shell: a ring through the middle of the graph's box, `shellSize` in radius, which the
 * pinned tags are fixed on, evenly spaced. Each note is pulled towards its tags, so the
 * notes settle in a shell around each one.
 */
export interface ShellSettings {
  /** The tags fixed on the ring, as tag slugs, in their order round it. */
  pinnedTags: string[]
  /** The room kept round the ring when the view fits the graph to its box, in the graph's pixels. */
  zoomMargin: number
  /** How the ring is drawn, in the palette's `--lightgray`. */
  style: { opacity: number; lineStyle: "solid" | "dotted"; lineWidth: number }
}
/**
 * A pulse along a hovered node's lit edges, in milliseconds: each swells and fades over `on`, rests
 * faint for `off`, and starts `delay` later for each tag further down a hovered tag's subtags.
 */
export interface HoverPulse {
  on: number
  off: number
  delay: number
}
/** The local graph's settings: a graph's, with how far from the page it reaches. */
export interface LocalGraphSettings extends GraphSettings {
  /**
   * How many edges from the note shown a node may be, and be drawn, besides the trail's own notes.
   * Below zero, every node is.
   */
  depth: number
  /**
   * How far the graph opens zoomed in, centred on the note shown, where 1 draws the graph at its
   * own size: the most, since a trail too long to show whole at it is zoomed out until its notes
   * fit round the note. What is off the trail may run past the edges. It follows the note as the graph settles, until the reader pans, zooms or drags.
   */
  focusZoom: number
}
/** Which notes the global graph draws, by date: those of the last month, of the last year, or all. */
export type TimePeriod = "month" | "year" | "all"
/** The global graph's settings: a graph's, with the filters it opens with. */
export interface GlobalGraphSettings extends GraphSettings {
  shell: ShellSettings
  hoverPulse: HoverPulse
  filters: {
    /** The period it opens on, widened until it holds `minPosts` posts: to a year, then to all. */
    timePeriod: TimePeriod
    /** Whether it opens with private pages drawn. A reader may choose otherwise. */
    includePrivate: boolean
    minPosts: number
  }
}
/**
 * Tickets 22 and 23: the local graph's settings, then the global graph's. How a graph treats a
 * private page is among them, and not under `site.private`: the global graph lets a reader choose
 * whether private pages are shown, which neither "omit" nor "mark" says.
 */
/** A reader's trail: the notes they came through to the note shown (src/lib/trail.ts). */
/** How the page is laid out. */
export interface LayoutConfig {
  /**
   * How wide a note's text is: any CSS length, as wide as a line reads well. Where the window is
   * narrower, the text is as wide as the window, less its gutters. Pages read it as `--noteWidth`.
   */
  noteWidth: string
  /**
   * How large a note's text is: any CSS length. Headings are sized from it, each level the same
   * multiple of it wherever it is (global.css). Pages read it as `--noteFontSize`.
   */
  noteFontSize: string
  /**
   * How large a block of code's text is: any CSS length. It is its own size, not a step of
   * `noteFontSize`, so a change to the note's text size leaves it as it is. Inline code is sized
   * with the text it is in. Pages read it as `--codeFontSize`.
   */
  codeFontSize: string
  /**
   * How wide a sidenote is, a footnote beside the paragraph that cites it (src/lib/sidenotes.ts): any
   * CSS length. Where the margin to the right of the text is too narrow for it, the sidenote is
   * under its paragraph.
   */
  sidenoteWidth: string
  /** The room between the text and its sidenotes in the margin: any CSS length. */
  sidenoteGap: string
}

export interface TrailConfig {
  /** The most notes a trail holds, the note shown among them. Following a link past it lets the oldest go. */
  length: number
}

export interface GraphConfig {
  /** The graph in a page's right sidebar: the page, the notes it links to and from, and their tags. */
  local: LocalGraphSettings
  /**
   * The graph of every note and tag, in a dialog opened from the local graph. Its `privatePages` is
   * how a private page is drawn when the reader has asked for them.
   */
  global: GlobalGraphSettings
}

/**
 * Webmentions: where other sites send theirs, and which of them a note's mentions leave out. The
 * site sends its own from the deploy (.github/workflows/scripts/webmention.mjs).
 */
export interface WebmentionsConfig {
  /** The webmention endpoint every page names in its head, `<link rel="webmention">`. */
  endpoint: string
  /**
   * Where the build reads the webmentions the endpoint received, as JF2, with the token in
   * `WEBMENTION_IO_TOKEN`. A build without the token shows none.
   */
  api: string
  /** Sites whose mentions are never shown: a host, and every host under it. */
  blockedDomains: string[]
  /**
   * People whose mentions are never shown, the site's author's own among them: an address of theirs
   * (their site, or a Bluesky profile, `https://bsky.app/profile/<handle>`), whose pages under it are
   * theirs too, or a Bluesky account's DID, which outlasts its handle.
   */
  blockedAuthors?: string[]
}

/**
 * The site's Bluesky account, which the deploy posts each new feed item from
 * (.github/workflows/scripts/post-to-bluesky.mjs). Under a note, its discussion links to the
 * account's first post of the note, or to the account where it has none yet (src/lib/bluesky-posts.ts).
 */
export interface BlueskyConfig {
  /** The account's handle, without the `@`. */
  handle: string
}

/**
 * The site's records on ATProto (https://standard.site), kept by its account, which long-form readers
 * and Bluesky's link cards know its posts by. Before each build the deploy makes the account's match
 * the site's (scripts/announce.ts), and each post's page links to its own.
 */
export interface StandardSiteConfig {
  /** The publication's record, `at://…`: the site itself. */
  publication: string
  /**
   * The colours a reader may draw a post's text in, each `#rrggbb`: the site's own, in the light
   * scheme, since a theme holds one. A post's accent, for its links and buttons, is its first tag's colour.
   */
  theme: { background: string; foreground: string; accent: string }
}

/**
 * The site's annotations on Margin (https://margin.at), kept as records by the site's ATProto account,
 * the one its publication's record is of. After each deploy the records are made to match the public
 * annotation notes (scripts/publish-annotations.ts).
 */
export interface MarginConfig {
  /** What marks a record as the site's: an address of its own. Changing it orphans every record made. */
  generatorId: string
  /**
   * The annotated documents' own titles, by address, which the notes don't hold. Margin names a
   * document with none by its host.
   */
  documentTitles: Record<string, string>
}

/** A source of a note's discussion: what it links to under the note, and the mentions it gives. */
export type DiscussionSourceId = "webmentions" | "bluesky" | "hackerNews"

/**
 * A note's discussion (src/lib/discussion.ts): which of its sources are on. A source that is off
 * shows no link and no mentions, and its loader reads nothing, so one that becomes unmanageable is
 * turned off here alone.
 */
export interface DiscussionConfig {
  /**
   * Each source, on or off: `webmentions`, the webmentions other sites send (and the form a reader
   * sends one with); `bluesky`, the site's account's post of the note and the replies to it, which
   * Bridgy sends as webmentions; `hackerNews`, the note's Hacker News thread and its top comments.
   */
  sources: Record<DiscussionSourceId, boolean>
}

/** A panel of a note's connections: its outgoing links, its incoming links, or a discussion source's. */
export type ConnectionPanelId = "outlinks" | "backlinks" | DiscussionSourceId

/** One panel of a note's connections: which it is, its heading, and how its list is paged. */
export interface ConnectionPanel extends Partial<Paging> {
  panel: ConnectionPanelId
  title: string
}

/**
 * A note's connections, under its body (Connections.astro): one carousel of panels, in the order
 * given here. A panel left out isn't shown; a discussion source must also be on in `discussion` to
 * have one. Each panel's list is paged as it says, else as `lists`.
 */
export interface ConnectionsConfig {
  panels: ConnectionPanel[]
}

/** A note's Hacker News thread, read as the site builds (src/lib/hacker-news.ts). */
export interface HackerNewsConfig {
  /** How many of its top-level comments are shown as mentions, in Hacker News's own order. */
  comments: number
}

/**
 * Analytics, sent to PostHog: a page view for each page shown, and for each link the client router
 * follows, the kind of link it was. Never from the dev server, and never for a reader whose browser
 * asks not to be tracked.
 */
export interface AnalyticsConfig {
  /** The PostHog project's key, `phc_…`. It is public: every page carries it. */
  posthogKey: string
  /** Where PostHog is reached. Its library is fetched from there, or from PostHog's asset host. */
  posthogHost: string
  /**
   * The kinds of link, each a CSS selector and the name a `navigation` event records for a link
   * that matches it or is inside what matches it. The first that matches, in this order, names the
   * link; a link none matches is `other`.
   */
  navigationSources: Record<string, string>
  /**
   * What follows a note's body, as a CSS selector: a `read_to_end` event is recorded, once for each
   * page shown, when it first comes into view. A page with nothing that matches records none.
   */
  endOfNote: string
}

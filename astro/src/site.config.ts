// The site's configuration: the values a page, a component, an endpoint or the Astro config reads
// to know what site this is. Values only; their types, and what each setting means, are in
// site.config.types.ts, and a value of the wrong shape stops the build. Nothing here computes.
//
// The site's address is not here. It is `site` in astro.config.ts, where Astro keeps it, and is
// read as `Astro.site`, as `import.meta.env.SITE`, or as an endpoint's `context.site`. An address
// below that starts with `/` is on the site: a link on a page writes it as it is, and where a whole
// address is needed (the head, a feed) it is made whole with `new URL(path, Astro.site)`.
//
// One block per feature, each with a blank line on either side. A comment that names a ticket is a
// label, not a reserved line; a change to this file is recorded in README.md, "Working in parallel".

import type {
  AnalyticsConfig,
  BlueskyConfig,
  ConnectionsConfig,
  DiscussionConfig,
  FeedConfig,
  FooterConfig,
  GraphConfig,
  HackerNewsConfig,
  LayoutConfig,
  ListingPageConfig,
  ListsConfig,
  PostListingConfig,
  SeoConfig,
  ShortcodeDictionary,
  SiteConfig,
  MarginConfig,
  StandardSiteConfig,
  SubscribeConfig,
  TagDictionary,
  TagListConfig,
  TrailConfig,
  WebmentionsConfig,
} from "./site.config.types.ts"

export const site: SiteConfig = {
  title: "Chaotic Good Computing",
  shortTitle: "CGC",
  titleSuffix: " | Spencer Elkington",
  locale: "en-US",
  author: { name: "Spencer Elkington", url: "/contact" },
  publisher: { name: "Chaotic Good Computing", url: "/contact" },
  repository: {
    url: "https://github.com/chaoticgoodcomputing/blog",
    branch: "main",
    vaultPath: "content/public",
  },
  // Off for now: a note's page has no "View source on GitHub" button.
  sourceLink: false,
  articleFolders: ["content"],
  private: {
    tags: ["private"],
    description: "This is a private note.",
    backlinks: "omit",
    explorer: "omit",
  },
  // Highlights of other sites' pages (the Annotator extension's): theirs, quoted, more than ours.
  fragments: {
    tags: ["writing/fragments"],
  },
}

// One colour for two top-level tags.
const red = "light-dark(#cc0000, #FF0000)"

export const tags: TagDictionary = {
  economics: { color: "light-dark( #B35F00, #de8200)", icon: "mdi:earth" },
  "economics/finance": { icon: "mdi:currency-usd" },
  "economics/markets": { icon: "mdi:handshake" },
  "economics/policy": { icon: "mdi:script" },
  "economics/strategy": { icon: "mdi:arrow-decision" },
  "economics/management": { icon: "mdi:account-group" },
  engineering: { color: "light-dark( #0070CC, #008CFF)", icon: "mdi:wrench" },
  "engineering/ai": { icon: "mdi:robot" },
  "engineering/bio": { icon: "mdi:dna" },
  "engineering/data": { icon: "mdi:pulse" },
  "engineering/devops": { icon: "mdi:cloud" },
  "engineering/frontend": { icon: "mdi:palette" },
  "engineering/languages": { icon: "mdi:code-braces" },
  "engineering/languages/csharp": { icon: "mdi:language-csharp" },
  "engineering/languages/lua": { icon: "mdi:language-lua" },
  "engineering/languages/python": { icon: "mdi:language-python" },
  "engineering/languages/scratch": { icon: "mdi:cat" },
  "engineering/languages/typescript": { icon: "mdi:language-typescript" },
  horticulture: { color: "light-dark( #FF00CC, #FF00CC)", icon: "mdi:flower" },
  "horticulture/seasons": { icon: "mdi:weather-sunny" },
  "horticulture/seasons/rhythm": { icon: "mdi:music-note" },
  "horticulture/seasons/systems": { icon: "mdi:connection" },
  "horticulture/seasons/stamps": { icon: "mdi:check-decagram" },
  private: { color: red, icon: "mdi:lock" },
  projects: { color: "light-dark( #CC0000, #DD0000)", icon: "mdi:source-branch" },
  "projects/dayjob": { icon: "mdi:vote" },
  "projects/agile-cert": { icon: "mdi:weather-windy" },
  "projects/flowthru": { icon: "custom:flowthru" },
  "projects/games": { icon: "custom:d20" },
  "projects/games/magic-atlas": { icon: "mdi:cards-outline" },
  "projects/games/roblox": { icon: "custom:roblox" },
  "projects/games/the-neighborhood": { icon: "mdi:plane-train" },
  "projects/homelab": { icon: "mdi:home-sound-out" },
  "projects/site": { icon: "custom:cgc-simple" },
  "projects/site/quartz": { icon: "custom:quartz-filled" },
  "projects/teaching": { icon: "mdi:school" },
  "projects/undergrad": { icon: "custom:uofu" },
  "projects/a-pattern-language": { icon: "mdi:home-city" },
  writing: { color: "light-dark( #1A8A1A, #00FF00)", icon: "mdi:pencil" },
  "writing/notes": { icon: "mdi:sprout" },
  "writing/fragments/meetings": { icon: "mdi:microphone" },
  "writing/notes/emails": { icon: "mdi:email" },
  "writing/essays": { icon: "mdi:pine-tree" },
  "writing/fragments": { icon: "mdi:seed" },
  reading: { color: "light-dark( #128db6, #00e5ff)", icon: "mdi:book-open-blank-variant" },
  "reading/lit": { icon: "mdi:book-open-blank-variant" },
  "reading/papers": { icon: "mdi:file-document-outline" },
  "reading/web": { icon: "mdi:web" },
}

export const tagList: TagListConfig = {
  showParents: false,
}

export const shortcodes: ShortcodeDictionary = {
  bluesky: { icon: "custom:bluesky", label: "Bluesky" },
  github: { icon: "mdi:github", label: "GitHub" },
  linkedin: { icon: "mdi:linkedin", label: "LinkedIn" },
  rss: { icon: "mdi:rss", label: "RSS" },
}

export const footer: FooterConfig = {
  contacts: [
    // Says `rel="me"`: the GitHub profile links back to the site, which signs in to webmention.io.
    { label: "GitHub", url: "https://github.com/spelkington", me: true, icon: "mdi:github" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/spelkington", icon: "mdi:linkedin" },
    // The site's own account, which posts each new note (`bluesky` below).
    { label: "Bluesky", url: "https://bsky.app/profile/chaoticgood.computer", of: "publisher", icon: "custom:bluesky" },
    // The feed (src/pages/index.xml.ts).
    { label: "RSS", url: "/index.xml", icon: "mdi:rss" },
  ],
  copyright: [
    { label: "Spencer Elkington", url: "https://chaoticgood.computer/contact" },
    // { label: "Chaotic Good Computing", url: "https://github.com/chaoticgoodcomputing" },
  ],
  notice: "Human writing, for human reading.",
  // The IndieWeb Webring (https://xn--sr8hvo.ws), which drops a member whose pages stop linking
  // to both `previous` and `next`.
  webring: {
    // Its own wording is "An IndieWeb Webring 🕸💍"; it checks only for the two addresses.
    ring: { label: "Webring", url: "https://xn--sr8hvo.ws" },
    previous: "https://xn--sr8hvo.ws/previous",
    next: "https://xn--sr8hvo.ws/next",
  },
}

export const subscribe: SubscribeConfig = {
  title: "Thanks for reading!",
  // `[any words](subscribe)` and `[any words](share)` each open their dialog. Keep one of each.
  message: `Congratulations: you made it to the end! My writing can be weird and long, so it means a ton that you made it this far. If you found this post interesting, consider [subscribing](subscribe) for updates about new posts or [sharing](share) it with the people in your life cursed enough to find this type of stuff interesting!
  
  \t-- Spencer`,
  headings: { subscribe: "Subscribe", share: "Share" },
  ways: [
    { label: "Email", icon: "mdi:email", buttondown: "chaoticgoodcomputing", description: "The newsletter, by email:" },
    // A feed is for a reader's own app, and a browser shows it as code.
    { label: "RSS", icon: "mdi:rss", url: "/index.xml", copied: "RSS feed address copied!" },
    // One ATProto account works on them all, which most readers know as a Bluesky one. Bluesky's link
    // is to the site's own account, and the others' to its publication record (`standardSite` below),
    // or on Pckt, to the account that has it.
    {
      label: "Bluesky",
      icon: "custom:bluesky",
      description: "Follow with your ATProto account, on:",
      services: [
        { label: "Bluesky", icon: "custom:bluesky", url: "https://bsky.app/profile/chaoticgood.computer" },
        {
          label: "Leaflet",
          icon: "mdi:leaf",
          url: "https://leaflet.pub/lish/did:plc:s32mh6y2zypju45mbyvid4wp/3n5dzryznwc22/subscribe",
        },
        { label: "Pckt", icon: "mdi:notebook", url: "https://pckt.blog/@did:plc:s32mh6y2zypju45mbyvid4wp" },
        {
          label: "Redthat",
          icon: "mdi:forum",
          url: "https://redth.at/publication/did:plc:s32mh6y2zypju45mbyvid4wp/3n5dzryznwc22",
        },
      ],
    },
    { label: "LinkedIn", icon: "mdi:linkedin", url: "https://www.linkedin.com/in/spelkington" },
  ],
}

export const lists: ListsConfig = { show: 5, more: 5 }

// The home page's and a tag page's: one under the other, the three newest posts, then the five most
// central essays, more on asking.
const recentAndEssays: ListingPageConfig = {
  layout: "stacked",
  paging: { recent: { show: 3 } },
  listings: { central: { title: "Core Essays", tag: "writing/essays" } },
}

export const postListing: PostListingConfig = {
  listings: [
    { order: "recent", title: "Recent Posts" },
    { order: "central", title: "Core Posts" },
  ],
  pages: {
    home: recentAndEssays,
    tag: recentAndEssays,
    404: { layout: "carousel" },
  },
  mentionWeight: 3,
  showTagCounts: false,
  emptyText: "No posts found.",
}

export const feed: FeedConfig = {
  limit: 40,
  // Every post is writing.
  excludedCategories: ["writing"],
  // Superfeedr's public hub: free, and the one feed readers such as Feedly and Inoreader subscribe through.
  hub: "https://pubsubhubbub.superfeedr.com/",
}

export const seo: SeoConfig = {
  description:
    "Articles for the data and engineering consulting practice Chaotic Good Computing, as well as personal notes by Spencer Elkington.",
  articleTypes: [
    { tag: "reading", type: "ScholarlyArticle", section: "Annotations" },
    { tag: "writing/notes", type: "HowTo", section: "Tutorials" },
    { tag: "writing/essays", type: "Article", section: "Articles" },
    { tag: "engineering", type: "TechArticle", section: "Engineering" },
    { tag: "economics", type: "Article", section: "Economics" },
    { tag: "horticulture", type: "BlogPosting", section: "Digital Garden" },
    { tag: "projects", type: "Report", section: "Projects" },
  ],
  defaultArticleType: "Article",
}

export const layout: LayoutConfig = {
  // About 65 characters to a line of the body font, as the New York Times sets its own: 20px text in
  // a 600px column.
  noteWidth: "37.5rem",
  noteFontSize: "1.25rem",
  // A block of code a little smaller than the text around it: 12pt is 16px.
  codeFontSize: "10pt",
  // About 35 characters to a line of a sidenote's smaller sans.
  sidenoteWidth: "10rem",
  sidenoteGap: "2rem",
}

export const trail: TrailConfig = {
  length: 4,
}

export const graph: GraphConfig = {
  // The graph column's: every note of the trail, and what is next to the note shown.
  local: {
    depth: 1,
    focusZoom: 1.5,
    removeTags: site.private.tags,
    // A private page is never in the graph column's graph.
    privatePages: "omit",
    forces: {
      charge: -30,
      center: 0.05,
      linkDistance: { tagTag: 0.08, tagNote: 0.08, noteNote: 0.08 },
      collision: 0.1,
      trailThickness: 16,
    },
    // Never drawn, with no shell: the unit the link distances are measured in.
    shellSize: { base: 150, scaling: 15 },
    sizes: {
      tag: { base: 10, scaling: 1 },
      note: { base: 3, scaling: 3 },
      private: 0.5,
      current: 1.5,
      label: 9,
      gap: 60,
    },
    edges: {
      opacity: {
        tagTag: { min: 0.8, max: 1 },
        tagNote: { min: 0.8, max: 1 },
        noteNote: { min: 0.8, max: 1 },
      },
      style: { tagTag: "solid", tagNote: "solid", noteNote: "dotted" },
    },
    hoverPulse: { on: 800, off: 1000, delay: 200 },
  },
  global: {
    removeTags: site.private.tags,
    privatePages: "mark",
    forces: {
      charge: -30,
      center: 0.05,
      linkDistance: { tagTag: 0.08, tagNote: 0.08, noteNote: 0.08 },
      collision: 0.1,
      trailThickness: 16,
    },
    shellSize: { base: 50, scaling: 32 },
    sizes: {
      tag: { base: 10, scaling: 1 },
      note: { base: 3, scaling: 3 },
      private: 0.5,
      current: 1.5,
      label: 9,
      gap: 90,
    },
    edges: {
      opacity: {
        tagTag: { min: 0.8, max: 1 },
        tagNote: { min: 0.25, max: 1 },
        noteNote: { min: 0.8, max: 1 },
      },
      style: { tagTag: "solid", tagNote: "solid", noteNote: "dotted" },
    },
    shell: {
      pinnedTags: ["engineering", "writing", "horticulture", "projects", "economics", "reading"],
      zoomMargin: 40,
      style: { opacity: 1, lineStyle: "dotted", lineWidth: 3 },
    },
    hoverPulse: { on: 800, off: 1000, delay: 200 },
    filters: { timePeriod: "month", includePrivate: false, minPosts: 3 },
  },
}

// webmention.io receives the site's webmentions; the build reads them back (src/lib/mentions.ts).
export const webmentions: WebmentionsConfig = {
  endpoint: "https://webmention.io/blog.chaoticgood.computer/webmention",
  api: "https://webmention.io/api/mentions.jf2",
  blockedDomains: [],
  // The author's own Bluesky account (speen.us), whose likes, reposts and replies are no discussion.
  blockedAuthors: ["https://bsky.app/profile/speen.us", "did:plc:n4tz2nbbhlpmcu7gwrhioxjv"],
}

export const bluesky: BlueskyConfig = {
  handle: "chaoticgood.computer",
}

export const standardSite: StandardSiteConfig = {
  publication: "at://did:plc:s32mh6y2zypju45mbyvid4wp/site.standard.publication/3n5dzryznwc22",
  // What the site's page, text and links are drawn in, in the light scheme: `--light`, `--darkgray` and
  // `--secondary` (src/styles/global.css).
  theme: { background: "#faf8f8", foreground: "#4e4e4e", accent: "#284b63" },
}

export const margin: MarginConfig = {
  generatorId: "https://blog.chaoticgood.computer/#annotations",
  documentTitles: {
    "https://cucumber.io/docs/bdd/better-gherkin/": "Writing better Gherkin",
    "https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/union": "Union types - C# reference",
    "https://maggieappleton.com/fortune-telling": "Fortune Telling and Speculative Design",
    "https://maggieappleton.com/planning-agents": "Planning with Agents: Divided Worlds, Boundary Objects, and Thicker Interfaces",
    "https://martinfowler.com/articles/data-contracts.html": "Data Contracts",
    "https://media.steampowered.com/apps/valve/Valve_Handbook_LowRes.pdf": "Valve: Handbook for New Employees",
    "https://ohhelloana.blog/tell-the-speakers/": "Tell the speakers that you liked their talks",
    "https://pablo.rauzy.name/dev/naur1985programming.pdf": "Programming as Theory Building",
    "https://pantherspassionpolitics.com/wp-content/uploads/2026/06/greiner-organisational-growth.pdf": "Evolution and Revolution as Organizations Grow",
    "https://raw.githubusercontent.com/chaoticgoodcomputing/blog/refs/heads/main/content/public/assets/utah_office_update.pdf": "A Status Update From the Utah Office",
    "https://worrydream.com/refs/Brooks_1986_-_No_Silver_Bullet.pdf": "No Silver Bullet",
    "https://www.ida.liu.se/~729G12/mtrl/suchman_1983.pdf": "Office Procedure as Practical Action: Models of Work and System Design",
    "https://www.math.utoronto.ca/mccann/assignments/477/GaleShapley62.pdf": "College Admissions and the Stability of Marriage",
    "https://www.nature.com/articles/s41587-023-01840-6.pdf": "Design of a mucin-selective protease for targeted degradation of cancer-associated mucins",
    "https://www.nature.com/articles/s41592-022-01488-1.pdf": "ColabFold: making protein folding accessible to all",
    "https://www.nber.org/system/files/working_papers/w7600/w7600.pdf": "The Simple Economics of Open Source",
    "https://www.onthewing.org/user/Bonhoeffer%20-%20Theory%20of%20Stupidity.pdf": "Theory of Stupidity",
    "https://www.seangoedecke.com/working-with-designers/": "Working with designers",
    "https://www2.ccs.neu.edu/research/demeter/demeter-method/LawOfDemeter/general-formulation.html": "Law of Demeter (General Formulation)",
  },
}

export const hackerNews: HackerNewsConfig = {
  comments: 5,
}

// What is under a note's body: its panels, in order, each with its heading (Connections.astro).
export const connections: ConnectionsConfig = {
  panels: [
    { panel: "outlinks", title: "Outgoing Links" },
    { panel: "backlinks", title: "Incoming Links" },
    { panel: "webmentions", title: "Around the Web" },
    { panel: "bluesky", title: "On Bluesky" },
    { panel: "hackerNews", title: "On Hacker News" },
  ],
}

// A note's discussion: each source on or off (src/lib/discussion.ts).
export const discussion: DiscussionConfig = {
  sources: { webmentions: true, bluesky: true, hackerNews: true },
}

export const analytics: AnalyticsConfig = {
  posthogKey: "phc_BviHJVml66FIB1RFmgeAzZpKRWA0nntGdIOo47hTA3X",
  posthogHost: "https://app.posthog.com",
  // The first that matches names the link, so a list of posts inside a panel is named for the
  // panel, and a tag badge for itself wherever it is.
  navigationSources: {
    "global-graph": "global-graph",
    "local-graph": "local-graph",
    ".search": "search",
    ".link-popover": "link-popover",
    ".tag-badge": "tag-badge",
    ".connection.outlinks": "outgoing-links",
    ".connection.backlinks": "incoming-links",
    ".posts": "post-list",
    ".prose a": "inline-link",
    ".site-title, .menu-bar-title": "site-title",
    ".site-footer": "footer",
  },
  // What Page.astro puts after a note's body: its connections, and the link to its source.
  endOfNote: '.page[data-kind="note"] .after-body',
}

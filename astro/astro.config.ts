import { fileURLToPath } from "node:url"
import { satteri } from "@astrojs/markdown-satteri"
import mdx from "@astrojs/mdx"
import preact from "@astrojs/preact"
import { obsidianFeatures, obsidianResolve, obsidianSyntax } from "@chaoticgoodcomputing/obsidian-markdown"
import { defineConfig } from "astro/config"
import { islands } from "./src/lib/islands.ts"
import { widgetLinks } from "./src/lib/widget-links.ts"
import { getNoteIndex, urlOf, urlOfPath } from "./src/lib/notes.ts"
import { tagUrl } from "./src/lib/tags.ts"
import { getVault, SYNTAX } from "./src/lib/vault.ts"

// A feature that is part of this configuration is imported here, apart from the others, and used
// below. A comment that names a ticket is a label, not a reserved line; a change to this file is
// recorded in README.md, "Working in parallel".

import { attachments } from "./src/integrations/attachments.ts"
import { widgetAddresses } from "./src/lib/widget-addresses.ts"

import { attachmentLinks } from "./src/lib/attachment-links.ts"

import { obsidianExcalidraw } from "@chaoticgoodcomputing/obsidian-markdown"
import { drawingExportUrl } from "./src/lib/drawings.ts"

import { mermaidDiagrams } from "./src/lib/mermaid.ts"

// 05 math
import { math } from "./src/lib/math.ts"

// 07 fonts
import { fontProviders } from "astro/config"

// 11 icons
import icon from "astro-icon"
import { tagDictionary } from "./src/integrations/tag-dictionary.ts"

import sitemap from "@astrojs/sitemap"
import { sitemapEntry } from "./src/lib/sitemap.ts"

import { sitemapAddress } from "./src/integrations/sitemap-address.ts"

import { getAstroRedirects } from "./src/lib/addresses.ts"

import { search } from "./src/integrations/search.ts"

import { markdownCopies } from "./src/integrations/markdown-copies.ts"

import { mentionExcerpts } from "./src/integrations/mention-excerpts.ts"

import { feedContentIntegration } from "./src/integrations/feed-content.ts"

import { annotatedDocument, annotationAnchors, annotationDate, annotationSection, passageLinks } from "./src/lib/annotations.ts"

import { mirrors } from "./src/integrations/mirrors.ts"

import { resume } from "./src/integrations/resume.ts"

import { externalLinks } from "./src/lib/external-links.ts"
import { indieNews } from "./src/lib/indienews.ts"
import { headingAnchors } from "./src/lib/heading-anchors.ts"
import { calloutIcons } from "./src/lib/callouts.ts"
import { shortcodes } from "./src/lib/shortcodes.ts"
import { quotes } from "./src/lib/quotes.ts"

import { imageCarousels } from "./src/lib/image-carousels.ts"
import { tableCellQuotes } from "./src/lib/table-cell-quotes.ts"
import { wideTables } from "./src/lib/wide-tables.ts"

import { standardSite } from "@chaoticgoodcomputing/astro-standard-site/integration"
import { standardSite as standardSiteConfig } from "./src/site.config.ts"

import { footnoteCheck } from "./src/integrations/footnote-check.ts"
import { sidenotes } from "./src/lib/sidenotes.ts"

// The site's address, named once here because a Markdown plugin, which can't read `Astro.site`,
// must know a link to the site from a link to another (src/lib/external-links.ts).
const site = "https://blog.chaoticgood.computer"

const widgets = fileURLToPath(new URL("./src/components/widgets/", import.meta.url))
const icons = fileURLToPath(new URL("./src/icons/", import.meta.url))

// The end-to-end suite builds a site of its own beside the real build, and names a cache for it
// (playwright.config.ts).
const e2eCache = process.env.E2E_CACHE_DIR

// What works on the syntax's own nodes, a wikilink or an embed as written, goes here, before the
// resolver turns each into a link.
const beforeLinks = [
  // An embed of an Excalidraw drawing is the SVGs exported beside it, each at the address the
  // site publishes it at (src/pages/drawings), rather than a link to the drawing's note.
  obsidianExcalidraw({ vault: getVault, urlFor: drawingExportUrl }),

  // A note with an annotation target is its preface, its annotations and its epilogue, in place of
  // its annotation blocks, and opens with a link to the annotated document, which the
  // resolver then gives the address the site publishes it at when it is in the vault
  // (src/lib/annotations.ts).
  annotationSection({ vault: getVault, formatDate: annotationDate }),
  annotatedDocument(),
]


export default defineConfig({
  // The site's address, kept here as Astro has it. A page reads it as `Astro.site`.
  site,
  // One file per page, `content/notes/a.html`, so a note keeps the address it has today, without a
  // trailing slash. Every page's styles are written into the page, so no stylesheet holds its first
  // paint back.
  build: { format: "file", inlineStylesheets: "always" },
  ...(e2eCache ? { cacheDir: e2eCache } : {}),

  // 07 fonts
  // Fraunces, a serif, for text and headings; Lato for whatever asks for a sans; Hack for code and
  // tags. Fraunces and Lato are downloaded from Google Fonts when the site builds; Hack, which Google
  // Fonts doesn't have, is the `hack-font` package's files. Each is served by the site itself
  // (Base.astro), and each is a property under the name the vault's widgets read it by.
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Fraunces",
      cssVariable: "--bodyFont",
      // From the text's light 300 to the headings' bold.
      weights: ["300 700"],
      styles: ["normal", "italic"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["Georgia", "serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Lato",
      cssVariable: "--sansFont",
      weights: [400, 700],
      styles: ["normal", "italic"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["system-ui", "sans-serif"],
    },
    {
      provider: fontProviders.local(),
      name: "Hack",
      cssVariable: "--codeFont",
      options: {
        variants: [
          { src: ["hack-font/build/web/fonts/hack-regular.woff2"], weight: 400, style: "normal" },
          { src: ["hack-font/build/web/fonts/hack-italic.woff2"], weight: 400, style: "italic" },
          { src: ["hack-font/build/web/fonts/hack-bold.woff2"], weight: 700, style: "normal" },
          { src: ["hack-font/build/web/fonts/hack-bolditalic.woff2"], weight: 700, style: "italic" },
        ],
      },
      fallbacks: ["ui-monospace", "monospace"],
    },
  ],

  // Each address of the address map forwards the reader to its page or file, as a page Astro writes
  // (src/lib/addresses.ts): each alias of a note, and each address the Quartz site served a page or
  // an attachment at that this site serves elsewhere. Read once, as the config loads: the dev server
  // takes a new alias on a restart. And each page and forwarding address with a trailing slash,
  // which GitHub Pages answers from a folder's index: since each page is a file (`build` above), it
  // would otherwise be the 404 page (src/lib/trailing-slashes.ts).
  redirects: getAstroRedirects(),

  integrations: [
    mdx(),
    preact(),

    // The vault's attachments, each at its path in the vault.
    attachments(),

    // The mirrors of the annotated documents, kept in dist/mirrors, each under
    // assets/annotated-documents.
    mirrors(),

    // The resume, compiled by `resume:build` outside the vault, at the address the vault's copy had.
    resume(),

    // 11 icons
    // An icon id drawn as inline SVG when the site builds: Material Design Icons, and the site's own
    // SVG files in src/icons. The tag dictionary is checked against the vault.
    icon(),
    tagDictionary(),

    // Each note's footnotes that don't work, a reference with no definition or a definition with no
    // reference, reported when the site builds (src/lib/footnotes.ts).
    footnoteCheck(),

    // The indexable pages, each with when it last changed (src/lib/sitemap.ts).
    sitemap({
      filter: (page) => sitemapEntry(page, getNoteIndex()) !== undefined,
      serialize: (item) => ({ ...item, lastmod: sitemapEntry(item.url, getNoteIndex())?.lastModified?.toISOString() }),
    }),

    // The sitemap at /sitemap.xml too, the address search consoles have on file.
    sitemapAddress(),

    // The search index: the indexable pages, each as the build wrote it.
    search(),

    // A Markdown copy of each indexable note's page, at its address with `.md` after it, and
    // llms.txt, which lists them for agents (src/lib/markdown-copies.ts).
    markdownCopies(),

    // For each site a note links to, the page of its paragraphs that link there, which the deploy
    // sends as a webmention, and the manifest of them all (src/lib/mention-excerpts.ts).
    mentionExcerpts(),

    // The feed, written again with each item's content, from its page (src/lib/feed-content.ts).
    feedContentIntegration(),

    // The address of the site's publication record on ATProto, which proves the site is its.
    standardSite(standardSiteConfig),
  ],
  markdown: {
    // 08 code themes
    // Code is highlighted in GitHub's light and dark themes, each token's colour a `light-dark()`
    // pair, so a block follows the page's colour scheme as the palette does.
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: "light-dark()",
      // A Cucumber `.feature` file's block, written by its extension or its tool's name: Gherkin,
      // which Shiki has under that name alone.
      langAlias: { feature: "gherkin", cucumber: "gherkin" },
    },

    processor: satteri({
      features: obsidianFeatures,
      mdastPlugins: [
        // A table's cell that opens with `>` is a quote, which Obsidian's syntax then makes a
        // callout when it is one (src/lib/table-cell-quotes.ts).
        tableCellQuotes(),
        ...obsidianSyntax(SYNTAX),
        ...beforeLinks,

        // The vault is asked for on every render, so a note is resolved against the vault as the
        // dev server last read it. Where a link goes is the notes query's answer. An embedded note
        // is compiled by the resolver on its own, and runs `beforeLinks` there too.
        obsidianResolve({ vault: getVault, urlFor: urlOf, urlForPath: urlOfPath, tagUrl, beforeResolve: beforeLinks }),

        mermaidDiagrams(),
      ],
      hastPlugins: [
        islands(),
        // A widget that names an attachment as Quartz addressed it gets the attachment's own
        // address.
        widgetAddresses(),
        // A widget is followed by a link to the page, for a reader that can't run it.
        widgetLinks(),

        // A link to an attachment is the browser's to follow, not the client router's.
        attachmentLinks(),

        // 05 math
        math(),

        // A link to another site opens in a new tab.
        externalLinks(site),

        // A link to an IndieNews language page is the note's copy there, which submits the note
        // (src/lib/indienews.ts).
        indieNews(),

        // A web page's passage, in its card, is a quote callout linking to it in the page
        // (src/lib/annotations.ts).
        passageLinks(),

        // A shortcode, `:linkedin:`, is the icon the shortcode dictionary names for it, in the text
        // (src/lib/shortcodes.ts).
        shortcodes(),

        // A callout's title begins with its kind's icon, and a folding one's ends with a fold icon.
        calloutIcons(),

        // A quote, of any kind, sets its words alike, and sets apart a last line saying who said it
        // (src/lib/quotes.ts).
        quotes(),

        // Images on adjacent lines are a carousel, one in view at a time (src/lib/image-carousels.ts).
        imageCarousels(),

        // A table is a wide block, as a widget is (src/lib/wide-tables.ts).
        wideTables(),

        // Each heading ends with a link to itself. It gives the headings their ids
        // before Astro does, so it stays after every plugin that adds or renames a heading.
        headingAnchors(),

        // Each annotation's card ends with a link to itself, as a heading does (src/lib/annotations.ts).
        annotationAnchors(),

        // Each footnote is a sidenote beside the block that cites it, a copy of the footnote as the
        // plugins above left it (src/lib/sidenotes.ts).
        sidenotes(),
      ],
    }),
  },
  vite: {
    resolve: {
      alias: [
        // The widgets the vault's MDX notes import by package name are this site's own components:
        // `@chaoticgoodcomputing/widgets/pdf-viewer` is src/components/widgets/pdf-viewer.
        { find: /^@chaoticgoodcomputing\/widgets\/(.+)$/, replacement: `${widgets}$1` },
        // And the site's own icons, by file: `@chaoticgoodcomputing/icons/d20.svg?raw` is
        // src/icons/d20.svg, as text, for a widget that draws one into its own SVG.
        { find: /^@chaoticgoodcomputing\/icons\/(.+)$/, replacement: `${icons}$1` },
      ],
      // A widget kept in the vault sits outside this project, where none of these is installed: it
      // takes this site's.
      dedupe: ["preact", "d3-selection", "d3-zoom"],
    },
    server: {
      // The vault sits outside this project, and its images are served from where they are.
      fs: { allow: [".."] },
      // The end-to-end suite's builds are not the dev server's to follow.
      watch: { ignored: ["**/.e2e/**"] },
    },
    // The end-to-end suite's server takes the port it is given or fails, so a spec never reads
    // another checkout's site.
    preview: { strictPort: e2eCache !== undefined },
    // What the dev server bundles as it starts, though a page only imports it when asked: the QR
    // code's library (ArticleTitle.astro). Found later, on the first click, it would be bundled
    // then, and the page asking for it would be answered with the bundle it replaced.
    optimizeDeps: { include: ["uqr"] },
  },
})

import fs from "node:fs"
import { obsidianFeatures, obsidianSyntax } from "@chaoticgoodcomputing/obsidian-markdown"
import { markdownToHtml, mdxToJs } from "satteri"
import { expect, test } from "vitest"
import { iconElement } from "../src/lib/icons.ts"
import { shortcodes } from "../src/lib/shortcodes.ts"
import { tableCellQuotes } from "../src/lib/table-cell-quotes.ts"

const dictionary = {
  linkedin: { icon: "mdi:linkedin", label: "LinkedIn" },
  bluesky: { icon: "custom:bluesky", label: "Bluesky" },
}

/** A note rendered with Obsidian's syntax and the shortcodes, as the site renders one. */
async function render(source: string): Promise<string> {
  const { html } = await markdownToHtml(source, {
    features: obsidianFeatures,
    mdastPlugins: [tableCellQuotes(), ...obsidianSyntax({ tags: false })],
    hastPlugins: [shortcodes(dictionary)],
  })
  return html.trim()
}

/** The HTML with each icon's drawing left out, and its `<svg>` named by its label. */
const outline = (html: string) => html.replace(/<svg [^>]*aria-label="([^"]+)"[^>]*>.*?<\/svg>/g, "[$1]")

test("a shortcode is its icon, an image named by its label, at the size and colour of the text", async () => {
  const html = await render("Find me on :linkedin:.")
  expect(outline(html)).toBe("<p>Find me on [LinkedIn].</p>")
  expect(html).toMatch(
    /<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" class="shortcode" role="img" aria-label="LinkedIn"><path /,
  )
})

test("the site's own icon is drawn from its file", async () => {
  const html = await render(":bluesky:")
  expect(outline(html)).toBe("<p>[Bluesky]</p>")
  expect(html).toContain('<path d="M12 10.8c')
})

test("shortcodes side by side are each an icon", async () => {
  expect(outline(await render(":linkedin::bluesky: and :linkedin:"))).toBe("<p>[LinkedIn][Bluesky] and [LinkedIn]</p>")
})

test("a name the dictionary doesn't have is left as written, and doesn't hide one that follows", async () => {
  expect(outline(await render("At 12:30:45, :nope: then a:b:linkedin:"))).toBe(
    "<p>At 12:30:45, :nope: then a:b[LinkedIn]</p>",
  )
})

test("code shows a shortcode as written", async () => {
  expect(await render("`:linkedin:`\n\n```\n:linkedin:\n```")).toBe(
    "<p><code>:linkedin:</code></p>\n<pre><code>:linkedin:\n</code></pre>",
  )
})

test("a shortcode in a table's header, emphasis, a link, or a callout in a cell is an icon", async () => {
  const html = outline(
    await render(
      "| :linkedin: LinkedIn | *:bluesky:* |\n| --- | --- |\n| > [!PARAPHRASE] :bluesky: says<br> [:linkedin:](https://example.com) |  |\n",
    ),
  )
  expect(html).toContain("<th>[LinkedIn] LinkedIn</th>")
  expect(html).toContain("<th><em>[Bluesky]</em></th>")
  expect(html).toContain('<div class="callout-title">[Bluesky] says</div>')
  expect(html).toContain('<a href="https://example.com">[LinkedIn]</a>')
})

test("an MDX note's shortcode is an icon, as JSX", async () => {
  const { code } = mdxToJs("Find me on :bluesky: and :linkedin:.", {
    features: obsidianFeatures,
    hastPlugins: [shortcodes(dictionary)],
  })
  expect(code).toContain('"aria-label": "Bluesky"')
  expect(code).toContain('"aria-label": "LinkedIn"')
  expect(code).not.toContain(":bluesky:")
})

test("an icon the site can't draw fails as the plugin is made", () => {
  expect(() => shortcodes({ nope: { icon: "mdi:no-such-icon", label: "Nope" } })).toThrow(/:nope:.*mdi:no-such-icon/)
})

test("each of the site's own icons is drawn as JSX can hold it: no namespaces, no size of its own", async () => {
  const files = fs.readdirSync(new URL("../src/icons/", import.meta.url)).filter((file) => file.endsWith(".svg"))
  for (const file of files) {
    const svg = iconElement(`custom:${file.replace(/\.svg$/, "")}`)
    const keys = JSON.stringify(svg).match(/"[^"]+":/g) ?? []
    expect(keys.filter((key) => /^"(?::|xmlns|xml[A-Z:]|[a-z]+:)/.test(key)), file).toEqual([])
    expect(svg.properties.width, file).toBe("1em")
  }
  // And each as JSX, which fails at an attribute it can't name.
  const names = Object.fromEntries(
    files.map((file) => {
      const id = file.replace(/\.svg$/, "")
      return [id.replace(/[^a-z0-9]+/g, "-"), { icon: `custom:${id}`, label: id }]
    }),
  )
  const source = Object.keys(names).map((name) => `:${name}:`).join(" ")
  const { code } = mdxToJs(source, { features: obsidianFeatures, hastPlugins: [shortcodes(names)] })
  for (const { label } of Object.values(names)) expect(code).toContain(`"aria-label": "${label}"`)
})

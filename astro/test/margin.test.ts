import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { addAnnotation, type AnnotationContent } from "@chaoticgoodcomputing/web-annotations"
import { afterAll, beforeAll, expect, test } from "vitest"
import { marginNotes, plainText, type MarginNotes } from "../src/lib/margin.ts"
import { indexNotes } from "../src/lib/notes.ts"
import { openVault } from "../src/lib/vault.ts"

const SITE = new URL("https://site.example")
const PAPER = "https://example.com/paper.pdf"
let uuids = 0
function annotate(text: string, blockId: string, content: AnnotationContent): string {
  const uuid = () => `00000000-0000-4000-8000-${String(++uuids).padStart(12, "0")}`
  return addAnnotation(text, content, { now: () => "2026-03-26T16:16:11.698Z", blockId: () => blockId, uuid }).text
}
const on = (exact: string, source = PAPER) => ({ source, selector: [{ type: "TextPositionSelector", start: 3, end: 9 }, { type: "TextQuoteSelector", exact, prefix: "before ", suffix: "" }] })
const front = (more = "annotation-public: true\n", target = PAPER) => `---\nannotation-target: "${target}"\n${more}---\nThe preface.\n`

let paper = annotate(front(), "first", { comment: "See [[other note|the *other*]], [[secret]], and [this](https://example.org/a_(b)).", tags: ["legal"], target: on("A passage") })
paper = annotate(paper, "reply", { comment: "Quite.", replyTo: "first" })
paper = annotate(paper, "bare", { comment: "", target: on("Unremarked") })
const once = annotate(front(), "twice", { comment: "Said once.", target: on("A passage") })
const block = once.slice(once.indexOf("> [!annotation]"))

const FILES: Record<string, string> = {
  "notes/paper (one).md": paper,
  "notes/twice.md": `${once}\n${block}`,
  "notes/unsaid.md": annotate(front(""), "unsaid1", { comment: "Kept here.", target: on("A passage") }),
  "notes/refused.md": annotate(front("annotation-public: false\n"), "refused1", { comment: "Kept here.", target: on("A passage") }),
  "notes/hidden.md": annotate(front("annotation-public: true\ntags: [private]\n"), "hidden1", { comment: "Kept here.", target: on("A passage") }),
  "notes/draft.md": annotate(front("annotation-public: true\ndraft: true\n"), "draft1", { comment: "Kept here.", target: on("A passage") }),
  "notes/local.md": annotate(front("annotation-public: true\n", "papers/a.pdf"), "local1", { comment: "On a file.", target: on("A passage", "papers/a.pdf") }),
  "other note.md": "Another.\n",
  "secret.md": "---\ntags: [private]\n---\nA secret.\n",
}

const roots: string[] = []
async function read(files: Record<string, string>, titles = {}): Promise<MarginNotes> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astro-margin-"))
  roots.push(root)
  for (const [file, contents] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    fs.writeFileSync(path.join(root, file), contents)
  }
  const vault = await openVault(root)
  return marginNotes({ index: indexNotes(vault), vault, site: SITE, titles })
}
let found: MarginNotes
beforeAll(async () => {
  found = await read(FILES, { [PAPER]: "A Paper" })
})
afterAll(() => roots.forEach((root) => fs.rmSync(root, { recursive: true, force: true })))

test("an annotation of a public note is given whole, on its document", () => {
  expect(found.notes.find(({ link }) => link.endsWith("#^first"))).toEqual({
    id: expect.stringMatching(/^urn:uuid:/),
    text: "See the other (https://site.example/other-note), secret, and this (https://example.org/a_%28b%29).",
    link: "https://site.example/notes/paper-%28one%29#^first",
    source: PAPER,
    title: "A Paper",
    quote: { exact: "A passage", prefix: "before ", suffix: undefined },
    tags: ["legal"],
    createdAt: "2026-03-26T16:16:11.698Z",
    modifiedAt: "2026-03-26T16:16:11.698Z",
  })
})

test("only a note that says so is published: not one that doesn't, a private one or a draft", () => {
  expect(found.notes.map(({ link }) => link.split("#^")[1])).toEqual(["first", "twice"])
  expect(JSON.stringify(found)).not.toMatch(/unsaid|refused|hidden|draft/)
})

test("what isn't published of a public note is told", () => {
  const why = (id: string) => found.skipped.filter(({ link }) => link.endsWith(`#^${id}`)).map(({ why }) => why)
  expect(why("reply")).toEqual([expect.stringContaining("a reply")])
  expect(why("bare")).toEqual(["it has no comment"])
  expect(why("local1")).toEqual(["its document is not on the web"])
  expect(why("twice")).toEqual([expect.stringContaining("more than once")])
})

test("an annotation is on the document its note names, not an address it had before", async () => {
  const moved = annotate(front(), "moved1", { comment: "Still here.", target: on("A passage", "https://old.example/paper.pdf") })
  expect((await read({ "a.md": moved })).notes.map(({ source }) => source)).toEqual([PAPER])
})

test("a document with no title is told", async () => {
  expect(found.untitled).toEqual([])
  expect((await read({ "a.md": once })).untitled).toEqual([PAPER])
})

test("an annotation that can't be read stops it, naming its note", async () => {
  const broken = once.replace('{"@context"', '{"@context":')
  await expect(read({ "broken.md": broken })).rejects.toThrow(/broken\.md/)
})

test("text keeps what Markdown's marks say", () => {
  const text = (html: string) => plainText(html, new URL("https://site.example/a"))
  expect(text("<p>One <strong>bold</strong><br>line &amp; <code>code</code>.</p><p>Two.</p>")).toBe("One bold\nline & code.\n\nTwo.")
  expect(text("<blockquote><p>Said.</p><p>Twice.</p></blockquote>")).toBe("> Said.\n>\n> Twice.")
  expect(text('<ol start="3"><li>C<ul><li>c1</li></ul></li><li>D</li></ol>')).toBe("3. C\n   - c1\n4. D")
  expect(text('<p><img src="/a.png" alt="a.png"></p>')).toBe("[image]")
  expect(text('<p><a href="https://example.com/">https://example.com</a> and <a href="#x">here</a></p>')).toBe("https://example.com/ and here")
  expect(text("<pre><code>a\n  b\n</code></pre>")).toBe("a\n  b")
})

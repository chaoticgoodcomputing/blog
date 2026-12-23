import assert from "node:assert/strict"
import { test } from "node:test"
import { lacksDescription } from "./guard-descriptions.ts"

const note = (frontmatter: string, body = "Text.") => `---\ntitle: A\n${frontmatter}\n---\n\n${body}\n`

test("a post needs a description, and a blank one is none", () => {
  assert.equal(lacksDescription("content/notes/a.md", note("description: What it says.")), false)
  assert.equal(lacksDescription("content/notes/a.md", note("date: 2026-01-01")), true)
  assert.equal(lacksDescription("content/notes/a.mdx", note("description:")), true)
  assert.equal(lacksDescription("content/notes/a.md", note('description: "  "')), true)
  assert.equal(lacksDescription("content/notes/a.md", "No frontmatter.\n"), true)
})

test("a note that is not announced needs none", () => {
  assert.equal(lacksDescription("contact.md", note("")), false)
  assert.equal(lacksDescription("tags/garden.md", note("")), false)
  assert.equal(lacksDescription("content/notes/a.png", ""), false)
  assert.equal(lacksDescription("content/notes/a.md", note("draft: true")), false)
  assert.equal(lacksDescription("content/notes/a.md", note('draft: "true"')), false)
  assert.equal(lacksDescription("content/notes/a.md", note("excalidraw-plugin: parsed")), false)
  assert.equal(lacksDescription("content/notes/a.md", note("tags: [private/work]")), false)
  assert.equal(lacksDescription("content/notes/a.md", note("tags:\n  - writing/fragments/meetings")), false)
  assert.equal(lacksDescription("content/notes/a.md", note("", "Text #writing/fragments here.")), false)
})

test("a tag that only begins like a fragment's or a private one exempts nothing", () => {
  assert.equal(lacksDescription("content/notes/a.md", note("tags: [privateer, writing/fragmentsish]")), true)
})

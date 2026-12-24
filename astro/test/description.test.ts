import { expect, test } from "vitest"
import { readDescription } from "../src/lib/description.ts"
import { getNote } from "../src/lib/notes.ts"

test("a description's formatting is drawn as HTML, and taken off its text", () => {
  expect(readDescription("*A Pattern Language* on **towns**, `code` and ==light==")).toEqual({
    text: "A Pattern Language on towns, code and light",
    html: "<em>A Pattern Language</em> on <strong>towns</strong>, <code>code</code> and <mark>light</mark>",
  })
  expect(readDescription("_Letters_ and ~~papers~~").html).toBe("<em>Letters</em> and <del>papers</del>")
})

test("a link in a description is the words it shows, formatted", () => {
  const { text, html } = readDescription("On [*this*](https://example.com), [[note|*that*]], [[other]] and https://example.com")
  expect(text).toBe("On this, that, other and https://example.com")
  expect(html).toBe("On <em>this</em>, <em>that</em>, other and https://example.com")
})

test("a description is one line: what would open a block is its text", () => {
  for (const line of ["1984. A review", "# One", "- a dash", "> a quote", "#tag first", "(aside) first"]) {
    expect(readDescription(line).text).toBe(line)
  }
  expect(readDescription("Over\n\n  two lines").text).toBe("Over two lines")
})

test("HTML, math and lone markers in a description are text as written", () => {
  expect(readDescription("The <dialog> element & $x$, 2 * 3 * 4, snake_case_name, $5 or $10")).toEqual({
    text: "The <dialog> element & $x$, 2 * 3 * 4, snake_case_name, $5 or $10",
    html: "The &lt;dialog&gt; element &amp; $x$, 2 * 3 * 4, snake_case_name, $5 or $10",
  })
})

test("a note's description is text wherever it can only be text, and keeps its formatting beside it", () => {
  expect(getNote("post-listing/ledger-three")).toMatchObject({
    writtenDescription: "Two *tags*, one of them the site's.",
    description: "Two tags, one of them the site's.",
    descriptionHtml: "Two <em>tags</em>, one of them the site's.",
  })
  // A private page's own description is shown nowhere, formatted or not.
  expect(getNote("content/notes/secret")!.descriptionHtml).toBeUndefined()
  expect(getNote("content/notes/undated")!.descriptionHtml).toBeUndefined()
})

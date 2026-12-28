import { mdxToJs } from "satteri"
import { expect, test } from "vitest"
import { widgetLinks } from "../src/lib/widget-links.ts"

const compiled = (source: string, address: string | undefined = "/notes/dice") => {
  const result = mdxToJs(source, { fileURL: new URL("file:///vault/dice.mdx"), hastPlugins: [widgetLinks(() => address)] })
  return typeof result === "string" ? result : (result as { code: string }).code
}
const links = (code: string) => code.split("Interactive: see it on the page").length - 1

test("each widget is followed by a link to its page, and one within another is not", () => {
  const code = compiled(`import { Dice, Row } from "widgets"\n\nBefore.\n\n<Dice />\n\nIn a line, <Dice />, too.\n\n<Row>\n\n<Dice />\n\n</Row>\n`)
  expect(links(code)).toBe(3)
  expect(code).toContain('"/notes/dice"')
  expect(code).toContain("widget-link")
})

test("a note with no widget, or that isn't the vault's, has none", () => {
  expect(links(compiled("Just text.\n"))).toBe(0)
  const result = mdxToJs(`import { Dice } from "widgets"\n\n<Dice />\n`, { fileURL: new URL("file:///elsewhere.mdx"), hastPlugins: [widgetLinks(() => undefined)] })
  expect(links(typeof result === "string" ? result : (result as { code: string }).code)).toBe(0)
})

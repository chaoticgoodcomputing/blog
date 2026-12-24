import fs from "node:fs"
import type { Page } from "@playwright/test"
import { PDFDocument, PDFName } from "pdf-lib"
import { expect, test } from "../site.ts"

// A JPEG 2000 image in a PDF, which PDF.js draws only with a decoder of its own file, and otherwise
// leaves out without a word (src/lib/pdfjs.ts). Each viewer is asked for its own PDF and answered with
// one made here: a dozen pages, each all one image, test/fixtures/red.jp2, 16 pixels of red each way.

async function pdfOfRed(): Promise<Buffer> {
  const pdf = await PDFDocument.create()
  const jp2 = fs.readFileSync(new URL("../../../test/fixtures/red.jp2", import.meta.url))
  const image = pdf.context.stream(jp2, {
    Type: "XObject",
    Subtype: "Image",
    Width: 16,
    Height: 16,
    ColorSpace: "DeviceRGB",
    BitsPerComponent: 8,
    Filter: "JPXDecode",
  })
  const red = pdf.context.register(image)
  const contents = pdf.context.register(pdf.context.stream("q 200 0 0 200 0 0 cm /Red Do Q"))
  for (let n = 0; n < 12; n++) {
    const page = pdf.addPage([200, 200])
    page.node.setXObject(PDFName.of("Red"), red)
    page.node.set(PDFName.of("Contents"), contents)
  }
  return Buffer.from(await pdf.save())
}

// The colour in the middle of a page that is drawn, as "r,g,b", or "" before one is.
const middle = (page: Page, viewer: string) =>
  page.locator(viewer).evaluate((el) => {
    const canvas = el.querySelector("canvas")
    if (!canvas?.width) return ""
    const pixel = canvas.getContext("2d")!.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data
    return [...pixel.slice(0, 3)].map((value) => (value > 200 ? 255 : value < 60 ? 0 : value)).join()
  })

for (const { name, address, viewer, drawnIn } of [
  { name: "the annotation viewer", address: "/annotation-viewer/on-meetings", viewer: "annotation-viewer", drawnIn: ".document-page" },
  { name: "the PDF viewer widget", address: "/attachments/viewer", viewer: "article.prose", drawnIn: "canvas" },
]) {
  test(`${name} draws a PDF's JPEG 2000 images`, async ({ page }) => {
    const body = await pdfOfRed()
    await page.route(/\.pdf$/, (route) => route.fulfill({ contentType: "application/pdf", body }))
    await page.goto(address)
    // The annotation viewer draws a page as it comes near the window, which the last does only now.
    await page.locator(`${viewer} ${drawnIn}`).last().scrollIntoViewIfNeeded()
    await expect.poll(() => middle(page, viewer)).toBe("255,0,0")
  })
}

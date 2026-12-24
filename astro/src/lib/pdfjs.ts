// PDF.js as the site sets it up, for the two viewers that draw a PDF with it: the annotation viewer
// (src/components/annotation-viewer/document.ts) and the PDF viewer widget
// (src/components/widgets/pdf-viewer/document.ts). Imported only by those, which are themselves
// imported dynamically, so PDF.js stays out of every other page.
import { getDocument, GlobalWorkerOptions, VerbosityLevel, type PDFDocumentLoadingTask } from "pdfjs-dist"
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url"
import openjpegUrl from "pdfjs-dist/wasm/openjpeg.wasm?url"

// PDF.js runs its parser in a worker, which needs a script URL. Vite emits the worker as an asset
// of the site and gives its URL.
GlobalWorkerOptions.workerSrc ||= workerUrl

// The decoders PDF.js keeps outside its worker, by the name it asks for each, emitted as the worker
// is. It asks for one only when a PDF needs it: OpenJPEG, for a JPEG 2000 image. Without it, PDF.js
// leaves the image out of the page and says so only in a warning.
const decoders: Record<string, string> = { "openjpeg.wasm": openjpegUrl }

/** Gives PDF.js a decoder from its asset's URL, which `wasmUrl`, a folder of files by name, can't. */
class WasmFactory {
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const url = decoders[filename]
    if (!url) throw new Error(`The site publishes no ${filename} for PDF.js`)
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${url} answered ${response.status}`)
    return new Uint8Array(await response.arrayBuffer())
  }
}

/** Starts opening the PDF at `src`, an address as the page would link it. */
export const openPdf = (src: string): PDFDocumentLoadingTask =>
  getDocument({ url: new URL(src, document.baseURI).href, verbosity: VerbosityLevel.ERRORS, WasmFactory })

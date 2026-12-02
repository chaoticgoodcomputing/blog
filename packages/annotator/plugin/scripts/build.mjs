// Builds the plugin into the repository's dist/annotator/, laid out as its folder in a vault is:
//
//   main.js, manifest.json,    the plugin, as Obsidian loads one (src/main.ts, bundled), and
//   styles.css                 its styles in Obsidian
//   frames/viewer.html, .js    the viewer page: the PDF, with the Hypothesis client in it (frames/)
//   frames/sidebar.html, .js   the sidebar page, with the fake service's fetch
//   frames/hypothesis/build/   the Hypothesis client, as the `hypothesis` package publishes it
//   frames/pdfjs/              PDF.js's worker, viewer styles, and the data it loads (CMaps, fonts, …)
//   ocr/                       recognizing scanned PDFs (@chaoticgoodcomputing/pdf-ocr): the worker,
//                              Tesseract's pinned build, and its English data, unzipped
//   LICENSE.TXT, NOTICE.md,    the plugin's license, and the notices of the work in it
//   licenses/
//
// Obsidian serves files of a plugin's folder by resource URL, which is how the plugin opens its
// pages (src/view.ts). `--watch` rebuilds on every change, unminified, with source maps.

import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import { gunzipSync } from "node:zlib"
import esbuild from "esbuild"

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
// The repository's dist/, where every project's build goes, this one's in a folder of its own.
const dist = path.join(root, "..", "..", "..", "dist", "annotator")
const frames = path.join(dist, "frames")
const watch = process.argv.includes("--watch")
const require = createRequire(path.join(root, "package.json"))

/** A package's folder, as this package resolves it. */
const packageDir = (name) => path.dirname(require.resolve(`${name}/package.json`))

// The modules Obsidian provides to a plugin at run time, which are never bundled.
// Node's own modules too: the plugin is desktop only, and Obsidian's Node has them (src/server.ts).
const provided = ["obsidian", "electron", "@codemirror/*", "@lezer/*", "node:*"]

/** Copies files and folders into the build, as [from, to] pairs, `to` relative to it. */
function copy(pairs) {
  for (const [from, to] of pairs) {
    const target = path.join(dist, to)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.cpSync(from, target, { recursive: true })
  }
}

const hypothesis = packageDir("hypothesis")
const pdfjs = packageDir("pdfjs-dist")
// The engine and its data, as pdf-ocr pins them (its src/engine.ts: BUILD_FILE, DATA_FILE).
const ocrRequire = createRequire(require.resolve("@chaoticgoodcomputing/pdf-ocr/package.json"))
const ocrPackageDir = (name) => path.dirname(ocrRequire.resolve(`${name}/package.json`))
const tesseractCore = ocrPackageDir("tesseract.js-core")
const tesseractData = ocrPackageDir("@tesseract.js-data/eng")

function copyAssets() {
  const clientBuild = path.join(hypothesis, "build")
  const clientTests = /^scripts[\\/](test-inputs|tests\.bundle)\./
  copy([
    [path.join(root, "manifest.json"), "manifest.json"],
    [path.join(root, "styles.css"), "styles.css"],
    [path.join(root, "LICENSE.TXT"), "LICENSE.TXT"],
    [path.join(root, "NOTICE.md"), "NOTICE.md"],
    [path.join(root, "licenses"), "licenses"],
    ...["viewer.html", "sidebar.html"].map((page) => [path.join(root, "frames", page), `frames/${page}`]),
    // The client, with its license; not its source maps, which are most of its size, nor its tests,
    // which its test run leaves in its build.
    ...fs
      .readdirSync(clientBuild, { recursive: true })
      .filter((file) => !file.endsWith(".map") && !clientTests.test(file) && fs.statSync(path.join(clientBuild, file)).isFile())
      .map((file) => [path.join(clientBuild, file), `frames/hypothesis/build/${file}`]),
    [path.join(hypothesis, "LICENSE"), "frames/hypothesis/LICENSE"],
    // PDF.js: the worker, the viewer's styles and images, and the data a document may need. Each
    // folder carries its own licenses.
    [path.join(pdfjs, "build", "pdf.worker.min.mjs"), "frames/pdfjs/build/pdf.worker.min.mjs"],
    [path.join(pdfjs, "web", "pdf_viewer.css"), "frames/pdfjs/web/pdf_viewer.css"],
    [path.join(pdfjs, "web", "images"), "frames/pdfjs/web/images"],
    ...["cmaps", "standard_fonts", "wasm", "iccs"].map((folder) => [path.join(pdfjs, folder), `frames/pdfjs/${folder}`]),
    [path.join(pdfjs, "LICENSE"), "frames/pdfjs/LICENSE"],
    // Tesseract's SIMD, LSTM-only build, its WebAssembly inside it, and its license.
    [path.join(tesseractCore, "tesseract-core-simd-lstm.wasm.js"), "ocr/tesseract-core-simd-lstm.wasm.js"],
    [path.join(tesseractCore, "LICENSE"), "ocr/tesseract.js-core.LICENSE"],
    [path.join(root, "licenses", "tesseract.js-data.NOTICE.md"), "ocr/tesseract.js-data.NOTICE.md"],
  ])
  // English, unzipped: the worker has no gunzip of its own.
  fs.writeFileSync(path.join(dist, "ocr", "eng.traineddata"), gunzipSync(fs.readFileSync(path.join(tesseractData, "4.0.0_best_int", "eng.traineddata.gz"))))
}

const shared = {
  absWorkingDir: root,
  bundle: true,
  minify: !watch,
  sourcemap: watch ? "inline" : false,
  legalComments: "eof",
  logLevel: "info",
  define: { "process.env.NODE_ENV": JSON.stringify(watch ? "development" : "production") },
}

const builds = [
  // The plugin, as Obsidian loads one: CommonJS, Obsidian's own modules left out.
  {
    ...shared,
    entryPoints: ["src/main.ts"],
    outfile: path.join(dist, "main.js"),
    format: "cjs",
    platform: "browser",
    target: "es2022",
    external: provided,
    // The logo the sidebar shows by its group's name (src/service.ts), inline: the sidebar in the
    // browser may not load an image from the local service.
    loader: { ".svg": "dataurl" },
    plugins: [{ name: "copy-assets", setup: (build) => build.onEnd(copyAssets) }],
  },
  // The pages' scripts, loaded as classic scripts in Obsidian's Chromium.
  {
    ...shared,
    entryPoints: { viewer: "frames/viewer.ts", sidebar: "frames/sidebar.ts" },
    // Bundling drops PDF.js's license comments, which esbuild doesn't know to keep; its license is
    // copied beside the page (frames/pdfjs/LICENSE), and named here.
    banner: { js: "/*! The Annotator's viewer page. Includes PDF.js (pdfjs-dist), Apache-2.0, (c) Mozilla Foundation: see pdfjs/LICENSE. */" },
    outdir: frames,
    format: "iife",
    platform: "browser",
    target: "chrome120",
  },
  // The OCR worker: a classic worker, which importScripts the engine's build.
  {
    ...shared,
    entryPoints: { "ocr-worker": "frames/ocr-worker.ts" },
    banner: { js: "/*! The Annotator's OCR worker. Includes PDF.js (pdfjs-dist), Apache-2.0, (c) Mozilla Foundation: see ../frames/pdfjs/LICENSE. */" },
    outdir: path.join(dist, "ocr"),
    format: "iife",
    platform: "browser",
    target: "chrome120",
  },
]

if (watch) {
  for (const options of builds) await (await esbuild.context(options)).watch()
} else {
  fs.rmSync(dist, { recursive: true, force: true })
  await Promise.all(builds.map((options) => esbuild.build(options)))
}

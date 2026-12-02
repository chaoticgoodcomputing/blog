// The Hypothesis client the plugin runs, the fork's (packages/annotator/hypothesis-client), carries
// the Markdown hook, its patch of @hypothesis/annotation-ui (patches/README.md): if the client is
// built without it, this fails before anything subtler does.

import assert from "node:assert/strict"
import fs from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { test } from "node:test"

const require = createRequire(import.meta.url)
const bundle = fs.readFileSync(path.join(path.dirname(require.resolve("hypothesis/package.json")), "build/scripts/sidebar.bundle.js"), "utf8")

test("the sidebar's Markdown renderer defers to the plugin's hook, once, sanitizing what it renders", () => {
  assert.equal(bundle.split("window.__annotatorRenderMarkdown(e)").length - 1, 1)
  // At the start of the function after the one `"{math:"`, which is the renderer, and through the
  // renderer's own sanitizer.
  assert.match(
    bundle,
    /"\{math:"\+e\.toString\(\)\+"\}"\}function [A-Za-z_$][\w$]*\(e\)\{if\(window\.__annotatorRenderMarkdown\)return [A-Za-z_$][\w$]*\.sanitize\(window\.__annotatorRenderMarkdown\(e\),/,
  )
})

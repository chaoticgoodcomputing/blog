# Patches

The plugin no longer patches its dependencies here. The Hypothesis client it runs is the fork's,
built from source in `../../hypothesis-client/` (`nx run hypothesis-client:build`), and the fork's
changes are commits there.

## The Markdown hook

The sidebar renders an annotation's comment with `renderMathAndMarkdown` of
`@hypothesis/annotation-ui`, which has no setting to replace it. The fork patches that package
(`../../hypothesis-client/subtree/.yarn/patches/`, by `yarn patch`) to defer to
`window.__annotatorRenderMarkdown` when the sidebar page defines one (`../frames/sidebar.ts`),
which the plugin answers with Obsidian's rendering of the comment. `../test/patches.test.ts`
checks the built client has the hook, and the end-to-end suite that the sidebar uses it.

**The patch's license.** It is under the **BSD 2-Clause license**, the client's own, © 2026
Spencer Elkington: written for this repository, holding nothing of Obsidian Annotator's, so it
ships in the Annotator extension's BSD build as well as in the plugin's.

**Making it again for a new version of `@hypothesis/annotation-ui`**, in `subtree/`:

1. `corepack yarn patch @hypothesis/annotation-ui`
2. In the extracted folder's `lib/utils/render-markdown.js`, at the start of
   `renderMathAndMarkdown(markdown)`, insert:
   `if (window.__annotatorRenderMarkdown) { return window.__annotatorRenderMarkdown(markdown); }`
3. `corepack yarn patch-commit -s <folder>`, then `corepack yarn install`, deleting the old
   version's patch and resolution.
4. `nx run annotator:test`.

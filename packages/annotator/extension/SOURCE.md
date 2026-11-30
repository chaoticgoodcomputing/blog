# Building the Annotator extension from source

For a reviewer of a signed build: how the extension's files come from this source.

The extension is a fork of the Hypothesis browser extension (NOTICE.md). Its own code is in
`src/`, bundled by Rollup into `extension.bundle.js`. The sidebar and the scripts it injects into a
page are the Hypothesis client (`client/build/`), built from its source in
`packages/annotator/hypothesis-client/client/`: upstream's release 1.1769.0, with the fork's
commits on top, as https://github.com/chaoticgoodcomputing/hypothesis-client has them at the
commit the archive holds, built with upstream's own yarn and lockfile. PDF.js 2.14.137 is upstream's own vendored build (`src/vendor/pdfjs/`).

## Building

With Node 22 and pnpm 11, from the repository's root (the archive keeps its layout):

```sh
git init  # the build reads the version name with `git describe`; the archive has no history
pnpm install --filter @chaoticgoodcomputing/annotator-extension...
(cd packages/annotator/hypothesis-client/client && corepack yarn install --immutable && corepack yarn build)
cd packages/annotator/extension
make clean-build && make build SETTINGS_FILE=settings/firefox-local.json
```

`dist/annotator-extension/unpacked/`, at the repository's root, is then the extension, as signed.

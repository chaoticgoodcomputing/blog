---
authors: [spelkington]
areas: [tooling, upstream]
exemplars:
  - packages/annotator/hypothesis-client/client/docs/developers/developing.rst
  - packages/annotator/hypothesis-client/project.json
  - .prettierignore
status: accepted
---

# The client follows upstream's development guide, not the monorepo's

Work in the Hypothesis client (`client/`, the fork checked out as a submodule), an upstream
contribution or a fork change alike (0001), follows upstream's own development guide and nothing
of this repository's: the guide as the client has it,
[`docs/developers/developing.rst`](https://github.com/hypothesis/client/blob/a7b7400d0d706d4357ec37c2a3610b25dcca89d5/docs/developers/developing.rst),
with the guides it sends a contributor to (Hypothesis's Contributor's Guide for pull requests, its
CSS guide for styles). We decided this so that the fork's code reads as upstream's: a contribution
is reviewed by upstream as upstream's own code, and a fork change sits in a file upstream keeps
changing, which `hypothesis-client:pull` rebases more cleanly the less it differs.

That means, in the client:

- **Its tools, as upstream runs them.** Upstream's yarn, lockfile, Vitest, ESLint and Prettier,
  with upstream's configuration, through the project's targets (`hypothesis-client:test`, `:lint`,
  `:typecheck`), which run upstream's own scripts. No tool of this repository runs on it: the
  root Prettier configuration is the opposite of upstream's, and the root `.prettierignore` keeps
  the client out of it; no ESLint configuration but upstream's lints it, and none is to be added
  that reaches it, an Nx plugin that infers a lint target included.
- **Its conventions, not ours.** Upstream's code style, its tests in its own suite, its commit
  messages, and its comments in its own voice: this repository's prose conventions, its
  `CONTEXT.md` vocabulary and its agents' writing rules stop at the client's edge.
- **Its build, where upstream puts it.** The client builds into `client/build/`, not the
  repository's `dist/`, where its own projects' builds belong: the paths are upstream's and its
  build tool's. The plugin and the extension take the build from there into their own.

What drives the client from outside it, the project (`project.json`, `scripts/`, `docs/`), is this
repository's, and follows this repository's conventions. Where the two meet, as in a fork change's
`yarn patch`, the patched code follows upstream's.

## Consequences

The client's changes are committed in the client, by `hypothesis-client:commit`, with a message
written for upstream, and this repository records only the commit it points at. `git:commit`,
whose message is written for this repository, refuses while the client has changes not committed
(`hypothesis-client:check-committed`). The client's first fork changes, committed before this
decision, carry this repository's commit style.

Every change to the client has a review by a reviewer who knows nothing of this repository, before
it is pushed (`../../CONTEXT.md`, **Client review**).

## Status

**Accepted.**

## Changelog

- **2026-11-30**: The client's build stays in `client/build/`.
- **2026-11-27**: The client is a submodule, not a subtree; changes to it are reviewed apart
  from this repository.
- **2026-11-27**: Recorded.

---
authors: [spelkington]
areas: [tooling, upstream]
exemplars:
  - packages/annotator/hypothesis-client/subtree/docs/developers/developing.rst
  - packages/annotator/hypothesis-client/project.json
  - .prettierignore
status: accepted
---

# The subtree follows upstream's development guide, not the monorepo's

Work in the Hypothesis client's subtree (`subtree/`), an upstream contribution or a fork change
alike (0001), follows upstream's own development guide and nothing of this repository's: the
guide as the subtree has it,
[`docs/developers/developing.rst`](https://github.com/hypothesis/client/blob/a7b7400d0d706d4357ec37c2a3610b25dcca89d5/docs/developers/developing.rst),
with the guides it sends a contributor to (Hypothesis's Contributor's Guide for pull requests, its
CSS guide for styles). We decided this so that the fork's code reads as upstream's: a contribution
is reviewed by upstream as upstream's own code, and a fork change sits in a file upstream keeps
changing, which `hypothesis-client:pull` merges more cleanly the less it differs.

That means, in the subtree:

- **Its tools, as upstream runs them.** Upstream's yarn, lockfile, Vitest, ESLint and Prettier,
  with upstream's configuration, through the project's targets (`hypothesis-client:test`, `:lint`,
  `:typecheck`), which run upstream's own scripts. No tool of this repository runs on it: the
  root Prettier configuration is the opposite of upstream's, and the root `.prettierignore` keeps
  the subtree out of it; no ESLint configuration but upstream's lints it, and none is to be added
  that reaches it, an Nx plugin that infers a lint target included.
- **Its conventions, not ours.** Upstream's code style, its tests in its own suite, its commit
  messages, and its comments in its own voice: this repository's prose conventions, its
  `CONTEXT.md` vocabulary and its agents' writing rules stop at the subtree's edge.

What drives the subtree from outside it, the project (`project.json`, `scripts/`, `docs/`), is this
repository's, and follows this repository's conventions. Where the two meet, as in a fork change's
`yarn patch`, the patched code follows upstream's.

## Consequences

The subtree's changes are committed on their own, by `hypothesis-client:commit`, with a message
written for upstream. `git:commit`, whose message is written for this repository, never commits
them: it refuses while the subtree has any (`hypothesis-client:check-committed`), since staging
the whole repository would take them in. The subtree's first fork changes, committed before this
decision, carry this repository's commit style.

## Status

**Accepted.**

## Changelog

- **2026-11-27**: Recorded.

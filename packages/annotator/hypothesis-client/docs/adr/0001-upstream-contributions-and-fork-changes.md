---
authors: [spelkington]
areas: [git, upstream]
exemplars:
  - packages/annotator/hypothesis-client/scripts/client.sh
  - packages/annotator/hypothesis-client/project.json
status: accepted
---

# Upstream contributions and fork changes are separate commits

Every commit to the Hypothesis client (`client/`, the fork checked out as a submodule) is one of two
kinds, and never both:

- An **upstream contribution**: a change meant for `hypothesis/client`, such as finding a
  selection inside a shadow root (hypothesis/client#2952). Its message ends with an `Upstream:`
  trailer naming the upstream issue it answers (`Upstream: hypothesis/client#2952`). It is written
  to upstream's standard, as its pull request will carry it: upstream's commit style, tests in
  upstream's suite, and upstream's lint and formatting passing (`hypothesis-client:test`, `:lint`).
- A **fork change**: a change the Annotator needs and upstream doesn't, such as the Markdown hook.
  It has no `Upstream:` trailer, and never leaves the fork.

The fork, `chaoticgoodcomputing/hypothesis-client`, holds two kinds of branch:

- **`annotator`**: every commit of both kinds, on upstream's release tag. It is what the plugin and
  the extension run, and where both kinds are made, so a contribution is tested in the Annotator
  before it is proposed.
- **A pull request branch**, one per contribution: the commits of `annotator` carrying
  `Upstream:`, cherry-picked in order onto upstream's current `main`, without the trailer, which
  is the fork's (upstream's pull request names the issue in its description). It is made again
  from `annotator` whenever the contribution changes, never edited by hand
  (`hypothesis-client:upstream-branch`, which lists the commits it takes and those it leaves). A
  change asked for in review is a new upstream contribution on `annotator`, and the branch is made
  again.

A fork change stays out of the files an upstream contribution changes wherever it can, so a
contribution's commits cherry-pick onto upstream's `main` without the fork's changes beneath them.
When upstream releases a contribution, `hypothesis-client:pull` rebases `annotator` onto that
release, and the contribution's own commits drop out as upstream's code.

Nothing checks that a commit is one kind and not both: `upstream-branch`'s listing is where a mixed
commit shows.

## Considered options

- **Developing each contribution on its own branch, off upstream's `main`**, and merging it into
  `annotator`. Contributions would be made where the Annotator doesn't run, and tested there only
  after they were proposed.
- **Keeping fork changes as patch files**, applied on building. The fork's changes would be diffs
  against built or extracted code, not commits.
- **Telling the kinds apart by branch alone**, not by a trailer. `annotator` holds both kinds, as
  the Annotator needs both; a trailer travels with the commit.

## Status

**Accepted.**

## Changelog

- **2026-11-27**: The client is a submodule, not a subtree: both kinds are made on the fork's
  `annotator` branch, and a pull request branch drops the trailer.
- **2026-11-27**: A pull request branch is made by `hypothesis-client:upstream-branch`, not by hand.
- **2026-11-27**: Recorded.

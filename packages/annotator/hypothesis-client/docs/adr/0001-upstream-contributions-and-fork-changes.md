---
authors: [spelkington]
areas: [git, upstream]
exemplars:
  - packages/annotator/hypothesis-client/scripts/subtree.sh
  - packages/annotator/hypothesis-client/project.json
status: accepted
---

# Upstream contributions and fork changes are separate commits

Every commit to the Hypothesis client's subtree (`subtree/`) is one of two kinds, and never both:

- An **upstream contribution**: a change meant for `hypothesis/client`, such as finding a
  selection inside a shadow root (hypothesis/client#2952). Its message ends with an `Upstream:`
  trailer naming the upstream issue it answers (`Upstream: hypothesis/client#2952`). It is written
  to upstream's standard, as its pull request will carry it: upstream's commit style, tests in
  upstream's suite, and upstream's lint and formatting passing (`hypothesis-client:test`, `:lint`).
- A **fork change**: a change the Annotator needs and upstream doesn't, such as stamping the
  build's version or the Markdown hook. It has no `Upstream:` trailer, and never leaves the fork.

The subtree is the one place the code of both lives. The fork, `chaoticgoodcomputing/hypothesis-client`,
holds two kinds of branch made from it:

- **`annotator`**: every commit, on upstream's release tag, as `hypothesis-client:push` splits
  it out. It is what the plugin and the extension run.
- **A pull request branch**, one per contribution: the commits carrying `Upstream:`, cherry-picked
  in order onto upstream's current `main`. It is made again from the subtree whenever the
  contribution changes, never edited by hand. A change asked for in review is a new upstream
  contribution in the subtree, and the branch is made again.

A fork change stays out of the files an upstream contribution changes wherever it can, so a
contribution's commits cherry-pick onto upstream's `main` without the fork's changes beneath them.
When upstream releases a contribution, `hypothesis-client:pull` takes its release, and the
contribution's own commits are upstream's code thereafter.

`hypothesis-client:upstream-branch <branch>` makes a pull request branch, and lists the commits it
takes and those it leaves (`--dry-run` lists them alone). Nothing checks that a commit is one kind
and not both: the listing is where a mixed commit shows.

## Considered options

- **Developing contributions in a separate clone of the fork**, on a branch off upstream's `main`,
  and copying them into the subtree. What the Annotator runs and what it proposes upstream would
  be two copies of the same change, free to drift.
- **Keeping fork changes as patch files outside the subtree**, applied on building. The subtree
  would be upstream's code alone, but the fork's changes would be diffs against built or extracted
  code again, which is what moving to the subtree left behind.
- **Telling the kinds apart by a branch or a folder in this repository**, not by a trailer. The
  subtree has one history here; a trailer travels with the commit through `subtree split`, which
  a branch here does not.

## Status

**Accepted.**

## Changelog

- **2026-11-27**: A pull request branch is made by `hypothesis-client:upstream-branch`, not by hand.
- **2026-11-27**: Recorded.

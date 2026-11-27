# Hypothesis client

The Hypothesis client, forked: the fork checked out as a git submodule (`client/`), on its
`annotator` branch, which is upstream's release with the fork's commits on top. The Annotator
plugin and the Annotator extension run its build (`../plugin/CONTEXT.md`,
`../extension/CONTEXT.md`), where they call it the **Hypothesis client**. This project is what
drives the client from outside it: its targets, its scripts and its decisions (`docs/adr/`).

## Language

### The fork

**Upstream**:
Hypothesis's own client, `hypothesis/client`, as it publishes it.
_Avoid_: original, the real client

**Fork**:
`chaoticgoodcomputing/hypothesis-client`: upstream's repository with the fork's branches, where
pull requests to upstream are opened from.
_Avoid_: mirror, our client

**Client submodule**:
The fork, checked out in this repository at the commit it points at (`client/`). It is upstream's
project, kept to upstream's development guide (0002).
_Avoid_: subtree (it was one), vendored client

**Annotator branch**:
The fork's `annotator` branch: upstream's release tag with every fork commit on top, of both kinds.
What this repository points at is always on it.
_Avoid_: main (that is upstream's), fork branch

**Upstream contribution**:
A commit to the client meant for upstream, which names the upstream issue it answers with an
`Upstream:` trailer (0001).
_Avoid_: upstream patch, PR commit

**Fork change**:
A commit to the client that the Annotator needs and upstream doesn't, with no `Upstream:` trailer,
which never leaves the fork (0001).
_Avoid_: local patch, customization

**Pull request branch**:
A branch of the fork holding one contribution's commits alone, on upstream's `main`, made from the
annotator branch, never by hand (0001).
_Avoid_: feature branch, PR branch (in prose)

### Reviewing

**Client review**:
A review of a change to the client by a reviewer who knows nothing of this repository: given the
client and the change alone, it judges the change by upstream's development guide and by the
client's own code and contracts, as upstream's maintainers would. Every change to the client has
one before it is pushed, an upstream contribution or a fork change alike; nothing of this
repository's conventions is a reason to accept or reject it.
_Avoid_: code review (where a review by this repository's standards could be meant)

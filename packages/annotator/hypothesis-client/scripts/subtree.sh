#!/bin/bash
# The Hypothesis client's subtree (subtree/): upstream's source, squashed in at a release tag, with
# the fork's commits on top. Run from the repository's root, by the hypothesis-client project's
# targets (project.json).
#
#   subtree.sh pull <tag>        upstream's release <tag> (v1.1770.0, say), merged in, squashed
#   subtree.sh commit <message>  the changes under subtree/ alone, as one commit
#   subtree.sh push [branch]     the subtree's history, split out, to the fork's [branch]

set -euo pipefail

PREFIX="packages/annotator/hypothesis-client/subtree"
UPSTREAM="https://github.com/hypothesis/client.git"
FORK="git@github.com:chaoticgoodcomputing/hypothesis-client.git"
FORK_BRANCH="annotator"

# Upstream is public: read over HTTPS even where git rewrites https:// to SSH for pushing.
upstream_git() {
  git -c url.https://github.com/.insteadOf=https://github.com/ "$@"
}

command="${1:-}"
shift || true

case "$command" in
  pull)
    tag="${1:?Usage: subtree.sh pull <tag>, as upstream tags a release: v1.1770.0}"
    # Only the tag's commit: the subtree is squashed, so upstream's history isn't kept.
    upstream_git fetch --depth=1 --no-tags "$UPSTREAM" "refs/tags/$tag:refs/hypothesis-client/$tag"
    git subtree pull --prefix="$PREFIX" "$UPSTREAM" "refs/hypothesis-client/$tag" --squash \
      -m "chore(hypothesis-client): pull upstream $tag"
    echo "Pulled $tag. Set subtree/package.json's version to match, as upstream's release does."
    ;;

  commit)
    if [ $# -eq 0 ]; then
      echo "Usage: subtree.sh commit <message>" >&2
      exit 1
    fi
    message="$*"
    if [ -z "$(git status --porcelain -- "$PREFIX")" ]; then
      echo "No changes to the Hypothesis client to commit."
      exit 0
    fi
    # The subtree's changes alone, so each of its commits splits out whole, for the fork and for
    # upstream pull requests. The rest of the repository is git:commit's.
    git add -A -- "$PREFIX"
    git commit -m "$message" -- "$PREFIX"
    ;;

  push)
    branch="${1:-$FORK_BRANCH}"
    git subtree push --prefix="$PREFIX" "$FORK" "$branch"
    ;;

  *)
    echo "Usage: subtree.sh pull <tag> | commit <message> | push [branch]" >&2
    exit 1
    ;;
esac

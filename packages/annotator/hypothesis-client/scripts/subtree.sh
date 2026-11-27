#!/bin/bash
# The Hypothesis client's subtree (subtree/): upstream's source, squashed in at a release tag, with
# the fork's commits on top. Run from the repository's root, by the hypothesis-client project's
# targets (project.json).
#
#   subtree.sh pull <tag>        upstream's release <tag> (v1.1770.0, say), merged in, squashed
#   subtree.sh commit <message>  the changes under subtree/ alone, as one commit
#   subtree.sh check-committed   fails while subtree/ has changes not committed
#   subtree.sh push [branch]     the subtree's history, split out, to the fork's [branch]
#   subtree.sh upstream-branch <branch> [--dry-run]
#                                the upstream contributions alone (docs/adr/0001), cherry-picked
#                                onto upstream's main, to the fork's <branch>, for a pull request

set -euo pipefail

PREFIX="packages/annotator/hypothesis-client/subtree"
UPSTREAM="https://github.com/hypothesis/client.git"
FORK="${HYPOTHESIS_CLIENT_FORK:-git@github.com:chaoticgoodcomputing/hypothesis-client.git}"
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
    # upstream pull requests. The rest of the repository is git:commit's. Without the
    # repository's hooks: they are for its vault, and would stage the vault's files into the
    # commit (docs/adr/0001).
    git add -A -- "$PREFIX"
    git commit --no-verify -m "$message" -- "$PREFIX"
    ;;

  check-committed)
    # The repository's own commit (git:commit) stages everything: the subtree's changes would go
    # in with a message in this repository's style, not upstream's (docs/adr/0002).
    if [ -n "$(git status --porcelain -- "$PREFIX")" ]; then
      echo "The Hypothesis client's subtree has changes not committed:" >&2
      git status --short -- "$PREFIX" >&2
      echo "Commit them on their own, with a message in upstream's style, first:" >&2
      echo "  nx run hypothesis-client:commit \"<message>\"" >&2
      exit 1
    fi
    ;;

  push)
    branch="${1:-$FORK_BRANCH}"
    git subtree push --prefix="$PREFIX" "$FORK" "$branch"
    ;;

  upstream-branch)
    branch=""
    dry_run=false
    for arg in "$@"; do
      case "$arg" in
        --dry-run) dry_run=true ;;
        *) branch="$arg" ;;
      esac
    done
    if [ -z "$branch" ]; then
      echo "Usage: subtree.sh upstream-branch <branch> [--dry-run]" >&2
      exit 1
    fi
    if [ "$branch" = "$FORK_BRANCH" ]; then
      echo "$FORK_BRANCH is the fork's whole history (push), not a pull request's." >&2
      exit 1
    fi

    # The subtree's history as the fork's, on upstream's release commit, as push makes it.
    split="$(git subtree split --prefix="$PREFIX" 2>/dev/null)"
    root="$(git log --format=%H --max-parents=0 "$split")"

    # An upstream contribution carries an Upstream: trailer; a fork change, none. The release
    # commit the history starts from, upstream's own, is neither, and is left out by its message.
    # Fields split by the unit separator, not a tab: read merges a run of tabs, so an empty
    # trailer would take the subject's place.
    picks=()
    picked=()
    left=()
    while IFS=$'\x1f' read -r sha trailer subject; do
      if [ -n "$trailer" ]; then
        picks+=("$sha")
        picked+=("  + ${sha:0:9} $subject ($trailer)")
      else
        left+=("  - ${sha:0:9} $subject")
      fi
    done < <(git log --reverse --format='%H%x1f%(trailers:key=Upstream,valueonly,separator=%x2C )%x1f%s' "$split" --not "$root")
    echo "Upstream contributions, onto upstream's main:"
    if [ ${#picked[@]} -eq 0 ]; then echo "  (none)"; else printf '%s\n' "${picked[@]}"; fi
    echo "Fork changes, left out:"
    if [ ${#left[@]} -eq 0 ]; then echo "  (none)"; else printf '%s\n' "${left[@]}"; fi

    if [ ${#picks[@]} -eq 0 ]; then
      echo "No upstream contributions: nothing to push."
      exit 0
    fi
    if [ "$dry_run" = true ]; then
      echo "Dry run: $branch not made."
      exit 0
    fi

    # Upstream's main, as it is now: only its last commit, which the picks need as a base.
    upstream_git fetch --depth=1 --no-tags "$UPSTREAM" "refs/heads/main:refs/hypothesis-client/upstream-main"

    # In a worktree of its own, so the repository's checkout is never touched; with no hooks, as
    # the repository's are for its own tree, not the client's.
    work="$(mktemp -d)/upstream-branch"
    git worktree add --detach "$work" refs/hypothesis-client/upstream-main >/dev/null
    if ! git -C "$work" -c core.hooksPath=/dev/null cherry-pick "${picks[@]}"; then
      echo "A contribution doesn't apply to upstream's main. Resolve it in $work" >&2
      echo "(git -C $work cherry-pick --continue), push it to the fork's $branch, then" >&2
      echo "git worktree remove $work." >&2
      exit 1
    fi
    git -C "$work" push --force "$FORK" "HEAD:refs/heads/$branch"
    git worktree remove "$work"
    echo "Pushed $branch: open its pull request against hypothesis/client:main."
    ;;

  *)
    echo "Usage: subtree.sh pull <tag> | commit <message> | check-committed | push [branch] | upstream-branch <branch> [--dry-run]" >&2
    exit 1
    ;;
esac

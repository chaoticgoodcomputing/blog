#!/bin/bash
# The Hypothesis client's submodule (client/): a clone of the fork, chaoticgoodcomputing/hypothesis-client,
# whose `annotator` branch is upstream's release with the fork's commits on top. Run from the
# repository's root, by the hypothesis-client project's targets (project.json).
#
#   client.sh init               clones the client, if it isn't checked out (run by pnpm install)
#   client.sh pull <tag>         rebases `annotator` onto upstream's release <tag> (v1.1770.0, say)
#   client.sh commit <message>   commits the client's changes, in the client, as one commit
#   client.sh check-committed    fails while the client has changes not committed
#   client.sh push               pushes `annotator` to the fork, which the repository's pointer must be on
#   client.sh upstream-branch <branch> [--dry-run]
#                                the upstream contributions alone (docs/adr/0001), cherry-picked onto
#                                upstream's main, to the fork's <branch>, for a pull request

set -euo pipefail

CLIENT="packages/annotator/hypothesis-client/client"
UPSTREAM="https://github.com/hypothesis/client.git"
BRANCH="annotator"

# Upstream is public: read over HTTPS even where git rewrites https:// to SSH for pushing.
upstream_git() {
  git -C "$CLIENT" -c url.https://github.com/.insteadOf=https://github.com/ "$@"
}

client_git() {
  git -C "$CLIENT" "$@"
}

require_clean() {
  if [ -n "$(client_git status --porcelain)" ]; then
    echo "The Hypothesis client has changes not committed:" >&2
    client_git status --short >&2
    echo "Commit them on their own, with a message in upstream's style, first:" >&2
    echo "  nx run hypothesis-client:commit \"<message>\"" >&2
    exit 1
  fi
}

command="${1:-}"
shift || true

if [ "$command" = "init" ]; then
  # Run by pnpm install (postinstall), where failing would fail the install: there it warns.
  during_install=false
  if [ "${npm_lifecycle_event:-}" = "postinstall" ]; then
    during_install=true
  fi

  if [ -e "$CLIENT/.git" ] || [ -e "$CLIENT/package.json" ]; then
    # Checked out already, or its files are here without git (the extension's source archive).
    exit 0
  fi
  if [ "$during_install" = true ] && [ -n "${CI:-}" ]; then
    echo "CI: not cloning the Hypothesis client; nx run hypothesis-client:init clones it."
    exit 0
  fi
  if ! git config -f .gitmodules --get "submodule.$CLIENT.url" >/dev/null 2>&1; then
    echo "No submodule at $CLIENT in .gitmodules: not cloning the Hypothesis client."
    exit 0
  fi

  echo "Cloning the Hypothesis client into $CLIENT..."
  # This submodule's path alone: the vault's, content/private, is another's to fetch. Shallow, as
  # .gitmodules recommends. Then on a branch, `annotator`, which push needs, not a detached head.
  # A shallow clone fetches only the default branch: `annotator` is added to what origin fetches.
  if git -c url.https://github.com/.insteadOf=https://github.com/ submodule update --init -- "$CLIENT" &&
    client_git config --add remote.origin.fetch "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH" &&
    client_git fetch --quiet origin &&
    client_git checkout --quiet -B "$BRANCH" &&
    client_git branch --quiet --set-upstream-to="origin/$BRANCH"; then
    client_git remote get-url upstream >/dev/null 2>&1 || client_git remote add upstream "$UPSTREAM"
    echo "Cloned the Hypothesis client, on $BRANCH."
    exit 0
  fi
  if [ "$during_install" = true ]; then
    echo "Warning: couldn't clone the Hypothesis client. Building the Annotator needs it:" >&2
    echo "  nx run hypothesis-client:init" >&2
    exit 0
  fi
  exit 1
fi

if [ ! -e "$CLIENT/.git" ]; then
  echo "The Hypothesis client isn't checked out: nx run hypothesis-client:init" >&2
  exit 1
fi

case "$command" in
  pull)
    tag="${1:?Usage: client.sh pull <tag>, as upstream tags a release: v1.1770.0}"
    require_clean
    upstream_git fetch --no-tags upstream "refs/tags/$tag:refs/tags/$tag"
    client_git checkout "$BRANCH"
    client_git rebase "$tag"
    echo "Rebased $BRANCH onto $tag. Set client/package.json's version to match, as upstream's"
    echo "release does, then commit the repository's new pointer to the client (git:commit)."
    ;;

  commit)
    if [ $# -eq 0 ]; then
      echo "Usage: client.sh commit <message>" >&2
      exit 1
    fi
    if [ -z "$(client_git status --porcelain)" ]; then
      echo "No changes to the Hypothesis client to commit."
      exit 0
    fi
    client_git add -A
    client_git commit -m "$*"
    ;;

  check-committed)
    # The repository's own commit (git:commit) records the client's commit, not its changes: they
    # are committed in the client first, with a message in upstream's style (docs/adr/0002).
    require_clean
    ;;

  push)
    # The repository's pointer, in its last commit, must be on `annotator`: what it points at is
    # what anyone who clones the repository fetches.
    pointer="$(git rev-parse "HEAD:$CLIENT")"
    if ! client_git merge-base --is-ancestor "$pointer" "$BRANCH"; then
      echo "The repository points at ${pointer:0:9}, which isn't on the client's $BRANCH branch." >&2
      echo "Check out $BRANCH in $CLIENT, with the commit on it, and commit the pointer again." >&2
      exit 1
    fi
    client_git push origin "$BRANCH"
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
    if [ -z "$branch" ] || [ "$branch" = "$BRANCH" ] || [ "$branch" = "main" ]; then
      echo "Usage: client.sh upstream-branch <branch> [--dry-run], a branch other than $BRANCH and main" >&2
      exit 1
    fi

    upstream_git fetch --no-tags upstream main
    base="$(client_git merge-base "$BRANCH" upstream/main)"

    # An upstream contribution carries an Upstream: trailer; a fork change, none. Fields are split
    # by the unit separator, not a tab: read merges a run of tabs, so an empty trailer would take
    # the subject's place.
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
    done < <(client_git log --reverse \
      --format='%H%x1f%(trailers:key=Upstream,valueonly,separator=%x2C )%x1f%s' "$base..$BRANCH")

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

    # In a worktree of its own, so the client's checkout is never touched.
    work="$(mktemp -d)/upstream-branch"
    client_git worktree add --detach "$work" upstream/main >/dev/null
    for sha in "${picks[@]}"; do
      if ! git -C "$work" cherry-pick "$sha"; then
        echo "${sha:0:9} doesn't apply to upstream's main. Resolve it in $work" >&2
        echo "(git -C $work cherry-pick --continue), then run this again." >&2
        exit 1
      fi
      # The trailer is the fork's: upstream's pull request names the issue in its description.
      git -C "$work" commit --amend --quiet \
        -m "$(git -C "$work" log -1 --format=%B | sed '/^Upstream: /d' | sed -e :a -e '/^\n*$/{$d;N;ba' -e '}')"
    done
    git -C "$work" push --force origin "HEAD:refs/heads/$branch"
    client_git worktree remove "$work"
    echo "Pushed $branch: open its pull request against hypothesis/client:main, naming the issue."
    ;;

  *)
    echo "Usage: client.sh init | pull <tag> | commit <message> | check-committed | push | upstream-branch <branch> [--dry-run]" >&2
    exit 1
    ;;
esac

#!/usr/bin/env bash
# What must hold before a merge. Usage: scripts/check.sh [<base commit>]
# With a base, a plugin whose files changed since then must have another version than it had:
# Claude Code hands an update out only under a new version.
set -euo pipefail
cd "$(dirname "$0")/.."
base="${1:-}"
[ "$base" != 0000000000000000000000000000000000000000 ] || base="" # a branch's first push has forty zeros for the commit before
bad=0
say() { echo "✘ $1"; bad=1; }
[ -z "$base" ] || git rev-parse --verify --quiet "$base^{commit}" >/dev/null || { say "the base $base is not a commit here"; base=""; }

claude plugin validate --strict . || bad=1

listed="$(jq -r '.plugins[] | "\(.name) \(.source)"' .claude-plugin/marketplace.json | sort)"
found="$(for d in plugins/*/; do [ ! -d "$d" ] || echo "$(jq -r .name "$d.claude-plugin/plugin.json" 2>/dev/null || echo '?') ./${d%/}"; done | sort)"
[ "$listed" = "$found" ] || say "the marketplace lists [$listed], and plugins/ holds [$found]"

# The checks of Anthropic's plugin directory: they need a licence, and count from the day there is one.
directory=""
[ ! -e LICENSE ] || directory="--profile directory"

while read -r name source; do
  [ -n "$name" ] && [ "$name" != "?" ] || continue
  dir="${source#./}"
  claude plugin validate --strict $directory "$dir" || bad=1
  if [ -n "$base" ] && ! git diff --quiet "$base" -- "$dir"; then
    before="$(git show "$base:$dir/.claude-plugin/plugin.json" 2>/dev/null | jq -r .version || true)"
    [ "$before" != "$(jq -r .version "$dir/.claude-plugin/plugin.json")" ] || say "$name changed and is still version $before"
  fi
  if compgen -G "$dir/tests/*.test.ts" >/dev/null; then claude plugin test "$dir" || bad=1; fi
done <<<"$found"

# Without a session of a person's: what heypippy leans on in Claude Code, and what it does there.
scripts/answer-trial.mjs || bad=1

# Its one skill is a link into plugins/heypippy, which only a copy shows to the validation.
copy="$(mktemp -d)"; trap 'rm -rf "$copy"' EXIT
cp -RL chief-of-staff/replies "$copy/replies"
validated="$(claude plugin validate --strict "$copy/replies" 2>&1)" || { echo "$validated"; bad=1; }
claude plugin test chief-of-staff/replies || bad=1
scripts/chief-trial.mjs || bad=1
tested="$(chief-of-staff/test.sh)" || say "chief-of-staff's scripts: $(grep '✘' <<<"$tested")"
tested="$(scripts/evening.test.sh)" || say "heypippy-diary's evening.sh: $(grep '✘' <<<"$tested")"

# A home folder of somebody's computer, or the value of a key: the place is shown, never the line.
if git grep -nIE '/(Users|home)/[A-Za-z0-9]|(^|[^A-Za-z0-9_])(p[a-z]1\.[A-Za-z0-9_-]{8}|sk-[A-Za-z0-9-]{20}|gh[pousr]_[A-Za-z0-9]{20})|PRIVATE KEY-----' -- . ':!scripts/check.sh' | cut -d: -f1,2; then
  say "a home folder or a key stands at the places above"
fi

# What stands here is used by a person or looked up by an AI: a picture is a plugin's icon, or some page shows it.
while read -r picture; do
  if [[ "$picture" =~ ^plugins/[^/]+/icon\.png$ ]]; then continue; fi
  git grep -qF "$picture" -- '*.md' || say "$picture is shown on no page"
done < <(git -c core.quotePath=false ls-files | grep -iE '\.(png|jpe?g|webp|avif|gif|ico|svg|ttf|otf|woff2?)$')
# And each picture of this folder that a page shows is there.
while IFS=: read -r page picture; do
  picture=${picture##*[\"(]}
  case "$picture" in *://*) continue ;; esac
  [ -f "$(dirname "$page")/$picture" ] || say "$page shows $picture, which is not there"
done < <(git grep -oE '(src="|!\[[^]]*\]\()[^")]+' -- '*.md')

[ "$bad" != 0 ] || echo "✔ all checks passed"
exit "$bad"

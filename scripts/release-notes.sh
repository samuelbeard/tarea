#!/bin/sh
# Prints a version's section of CHANGELOG.md, for use as its GitHub release notes.
# Fails when the changelog has no section for that version.
# Usage: scripts/release-notes.sh 1.3.0   (a leading v, as in a tag, is fine)
set -eu

version="${1#v}"
changelog="$(dirname "$0")/../CHANGELOG.md"

# The lines between "## [version]" and the next heading or the links at the bottom,
# without the blank lines at either end.
notes=$(awk -v v="$version" '
  index($0, "## [" v "]") == 1 { found = 1; next }
  found && /^## \[/ { exit }
  found && /^\[[^]]*\]: / { exit }
  found { print }
' "$changelog" | awk '
  NF { for (; blanks > 0; blanks--) print ""; started = 1; print; next }
  started { blanks++ }
')

if [ -z "$notes" ]; then
  echo "CHANGELOG.md has no section for $version." >&2
  exit 1
fi

printf '%s\n' "$notes"

link=$(awk -v v="$version" 'index($0, "[" v "]: ") == 1 { print substr($0, length(v) + 5) }' "$changelog")
if [ -n "$link" ]; then
  printf '\n**Full changelog:** %s\n' "$link"
fi

#!/usr/bin/env bash
set -euo pipefail
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
version=$(<"$root/VERSION")
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { printf 'VERSION must be MAJOR.MINOR.PATCH.\n' >&2; exit 1; }
mkdir -p "$root/dist"
gnome-extensions pack --force --extra-source=chooser.js --extra-source=icons --extra-source=README.md --extra-source=LICENSE --out-dir="$root/dist" "$root/extension"
# Build from a fixed source allowlist; exclude local Git state and generated files.
tar -czf "$root/dist/owly-gnome-$version-source.tar.gz" --transform="s,^,owly-gnome-$version/," -C "$root" \
    VERSION README.md LICENSE CHANGELOG.md CONTRIBUTING.md .gitignore .gitattributes .github extension scripts tests docs
printf 'Release artifacts written to %s/dist\n' "$root"

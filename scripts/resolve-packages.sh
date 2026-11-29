#!/bin/sh
# Print the final package list for `make image PACKAGES=...`.
# usage: resolve-packages.sh <imagebuilder-dir> <packages.txt> <packages-optional.txt>
# Required packages missing from the feeds => exit 1. Optional ones are skipped with a warning.
set -eu
IB="$1"; REQ="$2"; OPT="$3"
tmp="$(mktemp)"; trap 'rm -f "$tmp"' EXIT

awk '$1=="src/gz" || $1=="src" {print $NF}' "$IB/repositories.conf" | while read -r url; do
	if curl -fsSL "$url/Packages.gz" 2>/dev/null | gunzip 2>/dev/null; then :; else curl -fsSL "$url/Packages" 2>/dev/null || true; fi
done | awk '/^Package: /{print $2}' | sort -u > "$tmp"

[ -s "$tmp" ] || { echo "ERROR: could not read package indexes from repositories.conf" >&2; exit 1; }

clean() { sed -e 's/#.*//' -e 's/[[:space:]]*$//' -e '/^$/d' "$1"; }
out=""; missing=0
for p in $(clean "$REQ"); do
	n="${p#-}"
	if grep -qx "$n" "$tmp"; then out="$out $p"; else echo "ERROR: required package '$n' not found in feeds" >&2; missing=1; fi
done
for p in $(clean "$OPT"); do
	if grep -qx "$p" "$tmp"; then out="$out $p"; else echo "WARNING: optional package '$p' not available, skipped" >&2; fi
done
[ "$missing" -eq 0 ] || exit 1
echo $out

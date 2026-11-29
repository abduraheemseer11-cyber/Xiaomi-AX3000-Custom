#!/bin/sh
# Print the final package list for `make image PACKAGES=...`.
# Supports both OpenWrt 25.12+ (apk) and 24.10- (opkg) ImageBuilders.
# usage: resolve-packages.sh <imagebuilder-dir> <packages.txt> <packages-optional.txt>
set -eu
IB="$1"; REQ="$2"; OPT="$3"
tmp="$(mktemp)"; WORK="$(mktemp -d)"; trap 'rm -rf "$tmp" "$WORK"' EXIT

if [ -f "$IB/repositories" ]; then
	# OpenWrt 25.12+ (apk-based ImageBuilder)
	APK_BIN="$IB/staging_dir/host/bin/apk"
	[ -x "$APK_BIN" ] || APK_BIN="$(command -v apk)"
	mkdir -p "$WORK/apk-root/etc/apk" "$WORK/apk-root/var/cache/apk"
	cp "$IB/repositories" "$WORK/apk-root/etc/apk/repositories"
	[ -d "$IB/keys" ] && cp -a "$IB/keys" "$WORK/apk-root/etc/apk/"
	"$APK_BIN" --root "$WORK/apk-root" --allow-untrusted update >/dev/null
	"$APK_BIN" --root "$WORK/apk-root" --allow-untrusted search -q | sort -u > "$tmp"
else
	# OpenWrt 24.10 and earlier (opkg-based ImageBuilder)
	awk '$1=="src/gz" || $1=="src" {print $NF}' "$IB/repositories.conf" | while read -r url; do
		if curl -fsSL "$url/Packages.gz" 2>/dev/null | gunzip 2>/dev/null; then :; else curl -fsSL "$url/Packages" 2>/dev/null || true; fi
	done | awk '/^Package: /{print $2}' | sort -u > "$tmp"
fi

[ -s "$tmp" ] || { echo "ERROR: could not read package indexes" >&2; exit 1; }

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

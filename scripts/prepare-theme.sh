#!/bin/sh
# Builds the rootfs overlay (build/overlay) from files/ and the upstream luci-theme-bootstrap.
# Supports both OpenWrt 25.12+ (apk) and 24.10- (opkg) ImageBuilders.
# usage: prepare-theme.sh <imagebuilder-dir> <output-overlay-dir>
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IB="$1"; OUT="$2"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT

rm -rf "$OUT"; mkdir -p "$OUT"
cp -a "$ROOT/files/." "$OUT/"

mkdir -p "$WORK/data"

if [ -f "$IB/repositories" ]; then
	# OpenWrt 25.12+ (apk-based ImageBuilder)
	APK_BIN="$IB/staging_dir/host/bin/apk"
	[ -x "$APK_BIN" ] || APK_BIN="$(command -v apk)"
	mkdir -p "$WORK/apk-root/etc/apk" "$WORK/apk-root/var/cache/apk" "$WORK/dl"
	cp "$IB/repositories" "$WORK/apk-root/etc/apk/repositories"
	[ -d "$IB/keys" ] && cp -a "$IB/keys" "$WORK/apk-root/etc/apk/"
	"$APK_BIN" --root "$WORK/apk-root" --allow-untrusted update >/dev/null
	"$APK_BIN" --root "$WORK/apk-root" --allow-untrusted fetch --output "$WORK/dl" luci-theme-bootstrap
	PKG_FILE="$(ls "$WORK/dl"/luci-theme-bootstrap-*.apk | head -n 1)"
	[ -f "$PKG_FILE" ] || { echo "ERROR: luci-theme-bootstrap apk not downloaded" >&2; exit 1; }
	echo "Upstream theme package: $(basename "$PKG_FILE")"
	tar -xzf "$PKG_FILE" -C "$WORK/data"
else
	# OpenWrt 24.10 and earlier (opkg-based ImageBuilder)
	find_pkg() {
		awk '$1=="src/gz" || $1=="src" {print $NF}' "$IB/repositories.conf" | while read -r url; do
			fn="$( { curl -fsSL "$url/Packages.gz" 2>/dev/null | gunzip 2>/dev/null || curl -fsSL "$url/Packages" 2>/dev/null; } |
				awk -v p="$1" 'BEGIN{RS="";FS="\n"} {n="";f=""; for(i=1;i<=NF;i++){ if($i ~ /^Package: /)n=substr($i,10); if($i ~ /^Filename: /)f=substr($i,11)} if(n==p){print f; exit}}')"
			[ -n "$fn" ] && { echo "$url/$fn"; break; }
		done
	}
	URL="$(find_pkg luci-theme-bootstrap)"
	[ -n "$URL" ] || { echo "ERROR: luci-theme-bootstrap not found in the feeds" >&2; exit 1; }
	echo "Upstream theme package: $URL"
	curl -fsSL -o "$WORK/pkg.ipk" "$URL"
	mkdir -p "$WORK/outer"
	( cd "$WORK/outer" && { tar -xzf ../pkg.ipk 2>/dev/null || ar x ../pkg.ipk; } )
	tar -xzf "$WORK/outer/data.tar.gz" -C "$WORK/data"
fi

CSS="$WORK/data/www/luci-static/bootstrap/cascade.css"
TPL="$WORK/data/usr/share/ucode/luci/template/themes/bootstrap"
fail() { echo "ERROR: upstream theme layout changed: $1 - review theme/ before building" >&2; exit 1; }

[ -f "$CSS" ] || fail "cascade.css missing"
[ -f "$TPL/header.ut" ] || fail "template header.ut missing"
[ -f "$TPL/sysauth.ut" ] || fail "template sysauth.ut missing"
grep -q 'cascade.css'    "$TPL/header.ut" || fail "header.ut does not load cascade.css"
grep -q 'maincontent'    "$TPL/header.ut" || fail "header.ut has no #maincontent"
grep -rq 'menu-bootstrap' "$TPL" || fail "templates do not load menu-bootstrap"

if   [ -f "$WORK/data/www/luci-static/resources/menu-bootstrap.js" ]; then MENU_DST="www/luci-static/resources/menu-bootstrap.js"
elif [ -f "$WORK/data/www/luci-static/bootstrap/menu-bootstrap.js" ]; then MENU_DST="www/luci-static/bootstrap/menu-bootstrap.js"
else fail "menu-bootstrap.js not found in the package"; fi

mkdir -p "$OUT/www/luci-static/bootstrap" "$OUT/$(dirname "$MENU_DST")"
{ cat "$CSS"; printf '\n'; cat "$ROOT/theme/skin.css"; } > "$OUT/www/luci-static/bootstrap/cascade.css"
cp "$ROOT/theme/menu-bootstrap.js" "$OUT/$MENU_DST"
chmod 755 "$OUT"/etc/uci-defaults/*
echo "Overlay ready: $OUT (menu module -> $MENU_DST)"

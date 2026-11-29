#!/bin/sh
# Local build helper (same steps as the GitHub workflow). Needs: curl tar zstd make gawk python3 + ImageBuilder deps.
# usage: scripts/build.sh            (reads build.env)
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
. ./build.env
VER="${OPENWRT_VERSION:-}"
BASE=https://downloads.openwrt.org/releases
if [ -z "$VER" ]; then
	VER="$(curl -fsSL "$BASE/" | grep -o '24\.10\.[0-9]*/' | tr -d / | sort -V | uniq | tail -n 1)"
fi
[ -n "$VER" ] || { echo "cannot resolve OpenWrt version" >&2; exit 1; }
NAME="openwrt-imagebuilder-$VER-$TARGET-$SUBTARGET.Linux-x86_64"
mkdir -p work && cd work
[ -d "$NAME" ] || { curl -fsSLO "$BASE/$VER/targets/$TARGET/$SUBTARGET/$NAME.tar.zst"; tar --zstd -xf "$NAME.tar.zst"; }
IB="$PWD/$NAME"; cd "$ROOT"
sh scripts/prepare-theme.sh "$IB" "$ROOT/build/overlay"
make -C "$IB" info | grep -qx "$PROFILE:" || { echo "Profile $PROFILE not found. Xiaomi profiles:"; make -C "$IB" info | grep -i -A1 xiaomi; exit 1; }
PKGS="$(sh scripts/resolve-packages.sh "$IB" packages.txt packages-optional.txt)"
make -C "$IB" image PROFILE="$PROFILE" PACKAGES="$PKGS" FILES="$ROOT/build/overlay" DISABLED_SERVICES="$DISABLED_SERVICES" EXTRA_IMAGE_NAME=almakhdhi
ls -la "$IB/bin/targets/$TARGET/$SUBTARGET/"

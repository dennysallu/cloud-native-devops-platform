#!/usr/bin/env bash

set -euo pipefail

VERSION="1.5.0"
ARCHIVE="oras_${VERSION}_linux_amd64.tar.gz"
SHA256="a3f9600ede822fa0eacc1160cb27243c1253f62cf2ddada7bebe203c551e6bb6"

INSTALL_DIR="${1:?Provide installation directory}"

test "$(uname -s)" = "Linux"
test "$(uname -m)" = "x86_64"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TMP_DIR"' EXIT

echo "===== DOWNLOAD ORAS v${VERSION} ====="

curl -fsSL --retry 3 \
    "https://github.com/oras-project/oras/releases/download/v${VERSION}/${ARCHIVE}" \
    -o "$TMP_DIR/$ARCHIVE"

echo "===== VERIFY ORAS CHECKSUM ====="

(
    cd "$TMP_DIR"
    printf '%s  %s\n' "$SHA256" "$ARCHIVE" |
        sha256sum -c -
)

tar -xzf "$TMP_DIR/$ARCHIVE" \
    -C "$TMP_DIR" oras

mkdir -p "$INSTALL_DIR"

install -m 0755 \
    "$TMP_DIR/oras" "$INSTALL_DIR/oras"

"$INSTALL_DIR/oras" version

echo "PASS: Checksum-verified ORAS installed"

#!/usr/bin/env bash

set -euo pipefail

VERSION="3.1.7"
BINARY="cosign-linux-amd64"
SHA256="51c91de4d1a42872db0067b48518175e8cb08f6c1d53c21bdc8cb1c552f53afe"

INSTALL_DIR="${1:?Provide installation directory}"

test "$(uname -s)" = "Linux"
test "$(uname -m)" = "x86_64"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TMP_DIR"' EXIT

echo "===== DOWNLOAD COSIGN v${VERSION} ====="

curl -fsSL --retry 3 \
    "https://github.com/sigstore/cosign/releases/download/v${VERSION}/${BINARY}" \
    -o "$TMP_DIR/$BINARY"

echo "===== VERIFY COSIGN CHECKSUM ====="

(
    cd "$TMP_DIR"

    printf '%s  %s\n' "$SHA256" "$BINARY" |
        sha256sum -c -
)

mkdir -p "$INSTALL_DIR"

install -m 0755 \
    "$TMP_DIR/$BINARY" "$INSTALL_DIR/cosign"

"$INSTALL_DIR/cosign" version

echo "PASS: Checksum-verified Cosign installed"

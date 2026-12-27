#!/usr/bin/env bash

set -euo pipefail

# Pinned Trivy release for Linux x86_64.
readonly VERSION="0.77.0"
readonly ARCHIVE="trivy_${VERSION}_Linux-64bit.tar.gz"
readonly EXPECTED_SHA256="c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6"
readonly DOWNLOAD_URL="https://github.com/aquasecurity/trivy/releases/download/v${VERSION}/${ARCHIVE}"

if [[ "$#" -ne 1 || -z "${1:-}" ]]; then
    echo "Usage: $0 <installation-directory>" >&2
    exit 1
fi

if [[ "$(uname -s)" != "Linux" ||
      "$(uname -m)" != "x86_64" ]]; then
    echo "ERROR: Only Linux x86_64 is supported" >&2
    exit 1
fi

for TOOL in curl sha256sum tar install mktemp; do
    if ! command -v "$TOOL" >/dev/null 2>&1; then
        echo "ERROR: Required utility not found: $TOOL" >&2
        exit 1
    fi
done

mkdir -p -- "$1"
INSTALL_DIR="$(cd -- "$1" && pwd -P)"

TEMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TEMP_DIR"' EXIT

echo "Installing Trivy v${VERSION}"

curl --fail --silent --show-error --location \
    --proto '=https' \
    --proto-redir '=https' \
    --retry 3 \
    --connect-timeout 10 \
    --max-time 300 \
    --output "$TEMP_DIR/$ARCHIVE" \
    "$DOWNLOAD_URL"

echo "Verifying pinned SHA-256 checksum..."

(
    cd "$TEMP_DIR"
    printf '%s  %s\n' "$EXPECTED_SHA256" "$ARCHIVE" |
        sha256sum --check --strict
)

tar -xzf "$TEMP_DIR/$ARCHIVE" \
    -C "$TEMP_DIR" trivy

install -m 0755 \
    "$TEMP_DIR/trivy" \
    "$INSTALL_DIR/trivy"

VERSION_OUTPUT="$("$INSTALL_DIR/trivy" --version)"
INSTALLED_VERSION="$(printf '%s\n' "$VERSION_OUTPUT" |
    awk '/^Version:/ {print $2; exit}')"

if [[ "$INSTALLED_VERSION" != "$VERSION" ]]; then
    echo "ERROR: Installed Trivy version mismatch" >&2
    exit 1
fi

echo "Installed version: $INSTALLED_VERSION"
echo "Executable: $INSTALL_DIR/trivy"
echo "PASS: Trivy installation completed successfully"

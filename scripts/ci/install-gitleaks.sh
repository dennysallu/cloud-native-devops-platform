#!/usr/bin/env bash

set -euo pipefail

# Pinned Gitleaks release for Linux x86_64.
readonly VERSION="8.30.1"
readonly ARCHIVE="gitleaks_${VERSION}_linux_x64.tar.gz"
readonly EXPECTED_SHA256="551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"
readonly DOWNLOAD_URL="https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${ARCHIVE}"

# Require an explicit installation directory.
if [[ "$#" -ne 1 || -z "${1:-}" ]]; then
    echo "Usage: $0 <installation-directory>" >&2
    exit 1
fi

# Validate supported operating system and architecture.
if [[ "$(uname -s)" != "Linux" ||
      "$(uname -m)" != "x86_64" ]]; then
    echo "ERROR: Only Linux x86_64 is supported" >&2
    exit 1
fi

# Verify required utilities.
for TOOL in curl sha256sum tar install mktemp; do
    if ! command -v "$TOOL" >/dev/null 2>&1; then
        echo "ERROR: Required utility not found: $TOOL" >&2
        exit 1
    fi
done

# Prepare the installation directory.
mkdir -p -- "$1"
INSTALL_DIR="$(cd -- "$1" && pwd -P)"

# Isolate temporary download and extraction files.
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TEMP_DIR"' EXIT

echo "Installing Gitleaks v${VERSION}"
echo "Installation directory: $INSTALL_DIR"

# Download the pinned release archive.
echo "Downloading official Gitleaks release..."

curl --fail --silent --show-error --location \
    --proto '=https' \
    --proto-redir '=https' \
    --retry 3 \
    --connect-timeout 10 \
    --max-time 180 \
    --output "$TEMP_DIR/$ARCHIVE" \
    "$DOWNLOAD_URL"

# Verify the archive against the pinned checksum.
echo "Verifying pinned SHA-256 checksum..."

(
    cd "$TEMP_DIR"
    printf '%s  %s\n' "$EXPECTED_SHA256" "$ARCHIVE" |
        sha256sum --check --strict
)

# Extract only the required executable.
echo "Extracting Gitleaks executable..."

tar -xzf "$TEMP_DIR/$ARCHIVE" \
    -C "$TEMP_DIR" gitleaks

# Install without requiring elevated privileges.
install -m 0755 \
    "$TEMP_DIR/gitleaks" \
    "$INSTALL_DIR/gitleaks"

# Verify the installed executable version.
INSTALLED_VERSION="$("$INSTALL_DIR/gitleaks" version)"

if [[ "$INSTALLED_VERSION" != "$VERSION" ]]; then
    echo "ERROR: Installed Gitleaks version mismatch" >&2
    exit 1
fi

echo "Installed version: $INSTALLED_VERSION"
echo "Executable: $INSTALL_DIR/gitleaks"
echo "PASS: Gitleaks installation completed successfully"

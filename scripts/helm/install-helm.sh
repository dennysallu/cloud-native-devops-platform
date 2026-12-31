#!/usr/bin/env bash

set -euo pipefail
umask 077

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

TOOLING_DIR="$ROOT/helm/tooling"

VERSION="$(cat "$TOOLING_DIR/version.txt")"
SHA256="$(cat "$TOOLING_DIR/sha256-linux-amd64.txt")"
KEY_FPR="$(cat "$TOOLING_DIR/signing-key-fingerprint.txt")"

INSTALL_PATH="/usr/local/bin/helm"
CUSTOM_INSTALL="false"

if [[ $# -gt 1 ]]; then
    echo "Usage: install-helm.sh [ABSOLUTE_INSTALL_DIRECTORY]" >&2
    exit 1
fi

if [[ $# -eq 1 ]]; then
    if [[ "$1" != /* || "$1" == "/" ]]; then
        echo "ERROR: An absolute installation directory is required" >&2
        exit 1
    fi

    CUSTOM_INSTALL="true"
    INSTALL_PATH="${1%/}/helm"
fi

die() {
    echo "ERROR: $*" >&2
    exit 1
}

echo "===== VERSION-PINNED HELM INSTALLATION ====="

date -u

echo
echo "===== VERIFY INSTALLATION PREREQUISITES ====="

[[ "$(uname -s)" == "Linux" ]] \
    || die "Only Linux is supported"

[[ "$(uname -m)" == "x86_64" ]] \
    || die "Only Linux amd64 is supported by the approved release references"

[[ "$VERSION" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] \
    || die "Invalid Helm version reference"

[[ "$SHA256" =~ ^[a-f0-9]{64}$ ]] \
    || die "Invalid SHA-256 checksum reference"

[[ "$KEY_FPR" =~ ^[A-F0-9]{40}$ ]] \
    || die "Invalid signing-key fingerprint reference"

for CMD in curl tar sha256sum gpg awk cmp stat install mktemp; do
    command -v "$CMD" >/dev/null 2>&1 \
        || die "Required command not found: $CMD"
done

ARCHIVE="helm-${VERSION}-linux-amd64.tar.gz"

CURRENT_HELM="$(command -v helm || true)"

if [[ "$CUSTOM_INSTALL" == "false" &&
      -n "$CURRENT_HELM" &&
      "$CURRENT_HELM" != "$INSTALL_PATH" ]]; then
    die "Unexpected Helm installation detected: $CURRENT_HELM"
fi

if [[ -L "$INSTALL_PATH" ]]; then
    die "Helm installation path is a symbolic link"
fi

if [[ -e "$INSTALL_PATH" && ! -f "$INSTALL_PATH" ]]; then
    die "Helm installation path is not a regular file"
fi

TMP_DIR="$(mktemp -d)"

trap 'rm -rf -- "$TMP_DIR"' EXIT

GPG_HOME="$TMP_DIR/gnupg"

mkdir -m 700 "$GPG_HOME"

GPG=(gpg --no-options --homedir "$GPG_HOME" --batch --no-tty)

download() {
    curl --disable \
        --fail \
        --silent \
        --show-error \
        --location \
        --proto '=https' \
        --proto-redir '=https' \
        --retry 3 \
        --output "$2" \
        "$1"
}

echo "Approved Helm version: $VERSION"
echo "PASS: Installation prerequisites verified"

echo
echo "===== DOWNLOAD APPROVED HELM RELEASE ====="

download \
    "https://get.helm.sh/$ARCHIVE" \
    "$TMP_DIR/$ARCHIVE"

echo "PASS: Official version-pinned release downloaded"

echo
echo "===== VERIFY PINNED SHA-256 CHECKSUM ====="

(
    cd "$TMP_DIR"

    printf '%s  %s\n' "$SHA256" "$ARCHIVE" |
        sha256sum --check --strict -
)

echo "PASS: Release archive integrity verified"

echo
echo "===== DOWNLOAD RELEASE SIGNATURE ====="

download \
    "https://github.com/helm/helm/releases/download/${VERSION}/${ARCHIVE}.asc" \
    "$TMP_DIR/${ARCHIVE}.asc"

echo
echo "===== DOWNLOAD AND VERIFY RELEASE SIGNING KEY ====="

download \
    "https://keys.openpgp.org/vks/v1/by-fingerprint/${KEY_FPR}" \
    "$TMP_DIR/helm-signing-key.asc"

ACTUAL_FPR="$(
    "${GPG[@]}" \
        --with-colons \
        --fingerprint \
        --show-keys "$TMP_DIR/helm-signing-key.asc" |
        awk -F: '
            $1 == "pub" { primary = 1; next }
            $1 == "sub" { primary = 0 }
            $1 == "fpr" && primary {
                print $10
                primary = 0
            }
        '
)"

[[ "$ACTUAL_FPR" == "$KEY_FPR" ]] \
    || die "Release signing-key fingerprint mismatch"

"${GPG[@]}" --import "$TMP_DIR/helm-signing-key.asc"

echo "Signing-key fingerprint: $ACTUAL_FPR"

echo "PASS: Expected signing-key fingerprint verified"

echo
echo "===== VERIFY CRYPTOGRAPHIC RELEASE SIGNATURE ====="

SIGNATURE_STATUS="$(
    "${GPG[@]}" \
        --no-auto-key-retrieve \
        --status-fd 1 \
        --verify \
        "$TMP_DIR/${ARCHIVE}.asc" \
        "$TMP_DIR/$ARCHIVE"
)"

printf '%s\n' "$SIGNATURE_STATUS" |
    awk -v expected="$KEY_FPR" '
        $1 == "[GNUPG:]" && $2 == "VALIDSIG" &&
        ($3 == expected || $NF == expected) {
            valid = 1
        }
        END { exit !valid }
    ' || die "Signature does not match the approved signing key"

echo "PASS: Release signature verified against expected signing key"

echo
echo "===== EXTRACT VERIFIED HELM BINARY ====="

tar -xzf "$TMP_DIR/$ARCHIVE" \
    -C "$TMP_DIR" \
    linux-amd64/helm

VERIFIED_BINARY="$TMP_DIR/linux-amd64/helm"

test -f "$VERIFIED_BINARY"

test -x "$VERIFIED_BINARY"

echo "PASS: Verified Helm binary extracted"

echo
echo "===== INSTALL OR VERIFY EXISTING HELM BINARY ====="

if [[ -e "$INSTALL_PATH" ]]; then

    cmp -s "$VERIFIED_BINARY" "$INSTALL_PATH" \
        || die "Existing Helm binary differs from approved release"

    echo "PASS: Existing Helm binary matches verified release"
    echo "PASS: Existing installation preserved"

else

    if [[ "$CUSTOM_INSTALL" == "true" ]]; then

        mkdir -p "$(dirname "$INSTALL_PATH")"

        install -m 0755 "$VERIFIED_BINARY" "$INSTALL_PATH"

    elif [[ "$EUID" -eq 0 ]]; then

        install -o root -g root -m 0755 \
            "$VERIFIED_BINARY" "$INSTALL_PATH"

    else

        command -v sudo >/dev/null 2>&1 \
            || die "sudo is required for system-wide installation"

        sudo install -o root -g root -m 0755 \
            "$VERIFIED_BINARY" "$INSTALL_PATH"

    fi

    echo "PASS: Verified Helm binary installed"

fi

echo
echo "===== VERIFY INSTALLED HELM BINARY ====="

hash -r

if [[ "$CUSTOM_INSTALL" == "false" ]]; then

    [[ "$(command -v helm)" == "$INSTALL_PATH" ]] \
        || die "Unexpected Helm executable path"

fi

cmp -s "$VERIFIED_BINARY" "$INSTALL_PATH" \
    || die "Installed Helm binary verification failed"

INSTALLED_VERSION="$("$INSTALL_PATH" version --template '{{.Version}}')"

[[ "$INSTALLED_VERSION" == "$VERSION" ]] \
    || die "Installed Helm version mismatch"

if [[ "$CUSTOM_INSTALL" == "true" ]]; then

    [[ "$(stat -c '%u:%g:%a' "$INSTALL_PATH")" == "$(id -u):$(id -g):755" ]] \
        || die "Unexpected custom Helm binary ownership or permissions"

else

    [[ "$(stat -c '%u:%g:%a' "$INSTALL_PATH")" == "0:0:755" ]] \
        || die "Unexpected Helm binary ownership or permissions"

fi

echo
echo "===== FINAL HELM INSTALLATION RESULT ====="

date -u

echo "Installed Helm version: $INSTALLED_VERSION"
echo "Binary location: $INSTALL_PATH"
echo "Binary ownership: $(stat -c '%U:%G' "$INSTALL_PATH")"
echo "Binary permissions: 755"
echo "Archive SHA-256: $SHA256"
echo "Signing-key fingerprint: $KEY_FPR"

echo
echo "PASS: Approved Helm release verified"
echo "PASS: SHA-256 checksum verified"
echo "PASS: Cryptographic release signature verified"
echo "PASS: Installed binary matches verified release"
echo "PASS: Helm version and permissions verified"
echo "PASS: Helm installation automation completed"

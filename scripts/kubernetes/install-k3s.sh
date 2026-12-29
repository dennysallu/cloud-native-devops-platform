#!/usr/bin/env bash

set -euo pipefail
umask 077

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"

CONFIG="$ROOT/kubernetes/cluster/k3s/config.yaml"
VERSION_FILE="$ROOT/kubernetes/cluster/k3s/version.txt"

usage() {
    echo "Usage: $0 --check | --install"
    echo ""
    echo "  --check    Validate installation inputs without changes."
    echo "  --install  Install K3s on a fresh Linux amd64 host."
}

case "${1:-}" in
    --check|--install)
        MODE="$1"
        ;;
    *)
        usage
        exit 1
        ;;
esac

test -s "$CONFIG"
test -s "$VERSION_FILE"

VERSION="$(cat "$VERSION_FILE")"

[[ "$VERSION" =~ ^v[0-9]+\.[0-9]+\.[0-9]+\+k3s[0-9]+$ ]]

test "$(uname -s)" = "Linux"
test "$(uname -m)" = "x86_64"
test -d /run/systemd/system

for TOOL in curl sudo python3 ip ss; do
    command -v "$TOOL" >/dev/null
done

echo "===== K3S INSTALLATION CONFIGURATION ====="
echo "Version: $VERSION"
echo "Configuration: $CONFIG"
echo "Architecture: $(uname -m)"
echo "Logical CPUs: $(nproc)"

if [[ "$MODE" == "--check" ]]; then
    echo "PASS: Installation inputs validated"
    echo "PASS: No system changes performed"
    exit 0
fi

echo
echo "===== VERIFY FRESH INSTALLATION TARGET ====="

if command -v k3s >/dev/null 2>&1; then
    echo "ERROR: K3s is already installed"
    exit 1
fi

sudo -v

sudo test ! -e /etc/rancher/k3s/config.yaml
sudo test ! -e /var/lib/rancher/k3s/server
sudo test ! -e /etc/systemd/system/k3s.service

test "$(nproc)" -ge 2

MEMORY_KIB="$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)"
test "$MEMORY_KIB" -ge 2097152

if [[ -n "$(swapon --noheadings --show=NAME)" ]]; then
    echo "ERROR: Swap is enabled"
    exit 1
fi

if ss -H -lnt | awk '{print $4}' |
    grep -E ':(6443|10250)$' > /dev/null; then
    echo "ERROR: Existing Kubernetes port conflict"
    exit 1
fi

echo
echo "===== VERIFY NETWORK RANGE COMPATIBILITY ====="

python3 <<'PY'
import ipaddress
import json
import subprocess

networks = [
    ipaddress.ip_network("10.42.0.0/16"),
    ipaddress.ip_network("10.43.0.0/16"),
]

routes = json.loads(
    subprocess.check_output(
        ["ip", "-j", "-4", "route", "show", "table", "main"],
        text=True,
    )
)

for network in networks:
    for route in routes:
        destination = route.get("dst", "default")

        if destination == "default":
            continue

        existing = ipaddress.ip_network(
            destination, strict=False
        )

        if network.overlaps(existing):
            raise SystemExit(
                f"ERROR: {network} overlaps {existing}"
            )

    print(f"PASS: No route conflicts for {network}")
PY

echo
echo "===== DOWNLOAD OFFICIAL VERSION-PINNED INSTALLER ====="

TMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TMP_DIR"' EXIT

curl -fsSL \
    --proto '=https' \
    --retry 3 \
    --max-time 120 \
    "https://raw.githubusercontent.com/k3s-io/k3s/${VERSION}/install.sh" \
    -o "$TMP_DIR/install.sh"

test -s "$TMP_DIR/install.sh"
sh -n "$TMP_DIR/install.sh"

echo
echo "===== INSTALL DECLARATIVE CLUSTER CONFIGURATION ====="

sudo install -d \
    -m 0750 \
    /etc/rancher/k3s

sudo install \
    -m 0600 \
    "$CONFIG" \
    /etc/rancher/k3s/config.yaml

echo
echo "===== INSTALL K3S SERVER ====="

sudo env \
    INSTALL_K3S_VERSION="$VERSION" \
    sh "$TMP_DIR/install.sh" server

test "$(k3s --version | awk 'NR == 1 {print $3}')" \
    = "$VERSION"

systemctl is-enabled k3s
systemctl is-active k3s

echo "PASS: Version-pinned K3s installation completed"

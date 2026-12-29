#!/usr/bin/env bash

set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"

VERSION="$(cat "$ROOT/kubernetes/cluster/k3s/version.txt")"

CONFIG="$ROOT/kubernetes/cluster/k3s/config.yaml"
LIVE_CONFIG="/etc/rancher/k3s/config.yaml"
KUBECONFIG_FILE="/etc/rancher/k3s/k3s.yaml"

K=(sudo /usr/local/bin/k3s kubectl --kubeconfig "$KUBECONFIG_FILE")

echo "===== K3S CLUSTER BASELINE VERIFICATION ====="

date -u

echo
echo "===== VERIFY VERSION AND SYSTEMD SERVICE ====="

test "$(k3s --version | awk 'NR == 1 {print $3}')" \
    = "$VERSION"

echo "K3s version: $VERSION"

systemctl is-enabled k3s
systemctl is-active k3s

echo
echo "===== VERIFY DECLARATIVE CONFIGURATION ====="

sudo cmp -s "$CONFIG" "$LIVE_CONFIG"

echo "PASS: Live configuration matches repository"

test "$(sudo stat -c '%a' "$KUBECONFIG_FILE")" = "600"
test "$(sudo stat -c '%U:%G' "$KUBECONFIG_FILE")" = "root:root"

echo "PASS: Administrative kubeconfig permissions restricted"

echo
echo "===== VERIFY API SERVER AND NODE READINESS ====="

test "$("${K[@]}" get --raw='/readyz')" = "ok"

"${K[@]}" wait \
    --for=condition=Ready \
    node/devops-lab \
    --timeout=120s

"${K[@]}" get nodes -o json |
    jq -e --arg version "$VERSION" '
        (.items | length) == 1 and
        .items[0].metadata.name == "devops-lab" and
        .items[0].status.nodeInfo.architecture == "amd64" and
        .items[0].status.nodeInfo.kubeletVersion == $version and
        (.items[0].status.nodeInfo.containerRuntimeVersion |
            startswith("containerd://"))
    ' > /dev/null

"${K[@]}" get nodes

echo "PASS: Single-node Kubernetes baseline verified"

echo
echo "===== VERIFY CORE SYSTEM COMPONENTS ====="

"${K[@]}" -n kube-system wait \
    --for=condition=Available \
    deployment/coredns \
    deployment/local-path-provisioner \
    deployment/metrics-server \
    --timeout=120s

"${K[@]}" get pods -n kube-system

echo
echo "===== VERIFY DEFAULT STORAGE CLASS ====="

"${K[@]}" get storageclass local-path -o json |
    jq -e '
        .metadata.annotations[
            "storageclass.kubernetes.io/is-default-class"
        ] == "true" and
        .provisioner == "rancher.io/local-path"
    ' > /dev/null

echo "PASS: Default Local Path storage class verified"

echo
echo "===== VERIFY KUBERNETES SECRETS ENCRYPTION ====="

ENCRYPTION="$(sudo /usr/local/bin/k3s secrets-encrypt status)"

printf '%s\n' "$ENCRYPTION"

grep -Fq "Encryption Status: Enabled" <<< "$ENCRYPTION"

echo "PASS: Secrets encryption at rest enabled"

echo
echo "===== VERIFY INITIAL NETWORK COMPONENTS ====="

test -z "$("${K[@]}" -n kube-system \
    get deployment traefik \
    --ignore-not-found \
    -o name)"

"${K[@]}" get daemonsets -A -o json |
    jq -e '
        [.items[] |
            select(.metadata.name | startswith("svclb-"))
        ] | length == 0
    ' > /dev/null

echo "PASS: Initial ingress and ServiceLB baseline verified"

echo
echo "===== HOST RESOURCE UTILIZATION ====="

free -h
df -h /

echo
echo "PASS: K3s cluster baseline verification completed"

#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

MODE="${1:---plan}"
NAMESPACE="observability"
RELEASE="monitoring"

MONITORING_DIR="$ROOT_DIR/observability/monitoring"
VALUES="$MONITORING_DIR/values-kodebox.yaml"

K=(sudo /usr/local/bin/k3s kubectl \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

H=(sudo /usr/local/bin/helm \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

die() {
    echo "ERROR: $*" >&2
    exit 1
}

[[ "$#" -le 1 ]] || die "Usage: $0 [--plan|--apply]"

case "$MODE" in
    --plan|--apply) ;;
    *) die "Usage: $0 [--plan|--apply]" ;;
esac

VERSION="$(cat "$MONITORING_DIR/chart-version.txt")"
APP_VERSION="$(cat "$MONITORING_DIR/app-version.txt")"
SHA256="$(cat "$MONITORING_DIR/sha256.txt")"

[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] \
    || die "Invalid chart version"

[[ "$SHA256" =~ ^[a-f0-9]{64}$ ]] \
    || die "Invalid chart checksum"

CACHE_DIR="$HOME/.cache/devops-platform/monitoring/$VERSION"
CHART="$CACHE_DIR/kube-prometheus-stack-$VERSION.tgz"

echo "===== MONITORING DEPLOYMENT ====="
echo "Mode: $MODE"
echo "Release: $RELEASE"
echo "Namespace: $NAMESPACE"
echo "Chart version: $VERSION"
echo "Application version: $APP_VERSION"

for command in curl jq sha256sum python3; do
    command -v "$command" >/dev/null \
        || die "Missing required command: $command"
done

echo
echo "===== VERIFY CLUSTER READINESS ====="

"${K[@]}" --request-timeout=30s get --raw='/readyz'
echo

echo
echo "===== VERIFY PINNED MONITORING CHART ====="

mkdir -p "$CACHE_DIR"

if [[ ! -f "$CHART" ]]; then
    TMP_CHART="$(mktemp "$CACHE_DIR/.chart.XXXXXX")"
    trap 'rm -f -- "$TMP_CHART"' EXIT

    curl -fLsS --retry 3 \
        "https://github.com/prometheus-community/helm-charts/releases/download/kube-prometheus-stack-$VERSION/kube-prometheus-stack-$VERSION.tgz" \
        -o "$TMP_CHART"

    printf '%s  %s\n' "$SHA256" "$TMP_CHART" \
        | sha256sum --check -

    mv "$TMP_CHART" "$CHART"
    trap - EXIT
fi

printf '%s  %s\n' "$SHA256" "$CHART" \
    | sha256sum --check -

/usr/local/bin/helm lint "$CHART" \
    --values "$VALUES" --strict

echo
echo "===== INSPECT EXISTING MONITORING RELEASE ====="

RELEASE_INFO="$("${H[@]}" list \
    --namespace "$NAMESPACE" \
    --filter "^${RELEASE}$" \
    --max 0 \
    -o json)"

RELEASE_COUNT="$(jq 'length' <<< "$RELEASE_INFO")"

if [[ "$RELEASE_COUNT" -eq 1 ]]; then
    jq -e \
        --arg chart "kube-prometheus-stack-$VERSION" \
        --arg app "$APP_VERSION" '
        .[0].status == "deployed"
        and .[0].chart == $chart
        and .[0].app_version == $app
    ' <<< "$RELEASE_INFO" >/dev/null \
        || die "Existing release does not match approved configuration"

    LIVE_VALUES="$("${H[@]}" get values "$RELEASE" \
        --namespace "$NAMESPACE" -o json)"

    printf '%s' "$LIVE_VALUES" | python3 -c '
import json
import sys
import yaml

with open(sys.argv[1]) as f:
    expected = yaml.safe_load(f)

actual = json.load(sys.stdin)

if actual != expected:
    sys.exit("ERROR: Existing Helm values differ from approved values")

print("PASS: Existing Helm values match approved configuration")
' "$VALUES"

    ACTION="preserve"

elif [[ "$RELEASE_COUNT" -eq 0 ]]; then
    ACTION="install"
else
    die "Unexpected monitoring release inventory"
fi

echo "Monitoring release action: $ACTION"

if [[ "$MODE" == "--plan" ]]; then
    echo
    echo "PASS: Deployment plan completed"
    echo "No Kubernetes resources modified"
    exit 0
fi

echo
echo "===== APPLY OBSERVABILITY NAMESPACE ====="

"${K[@]}" apply -f "$MONITORING_DIR/namespace.yaml"

echo
echo "===== PROVISION GRAFANA CREDENTIALS ====="

"$ROOT_DIR/scripts/observability/create-grafana-secret.sh"

if [[ "$ACTION" == "install" ]]; then
    echo
    echo "===== INSTALL MONITORING STACK ====="

    "${H[@]}" install "$RELEASE" "$CHART" \
        --namespace "$NAMESPACE" \
        --values "$VALUES" \
        --wait \
        --wait-for-jobs \
        --timeout 10m
else
    echo "PASS: Existing monitoring Helm release preserved"
fi

echo
echo "===== WAIT FOR MONITORING CRDS ====="

"${K[@]}" wait --for=condition=Established \
    crd/servicemonitors.monitoring.coreos.com \
    crd/prometheusrules.monitoring.coreos.com \
    --timeout=120s

echo
echo "===== APPLY TASKFLOW MONITORING RESOURCES ====="

"${K[@]}" apply \
    -f "$MONITORING_DIR/taskflow-servicemonitor.yaml"

"${K[@]}" apply \
    -k "$ROOT_DIR/observability/dashboards"

"${K[@]}" apply \
    -f "$ROOT_DIR/observability/alerting/taskflow-prometheusrule.yaml"

echo
echo "PASS: Monitoring deployment completed"

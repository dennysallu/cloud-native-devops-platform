#!/usr/bin/env bash

set -euo pipefail
umask 077

NAMESPACE="observability"
SECRET_NAME="monitoring-grafana-admin"

K=(sudo /usr/local/bin/k3s kubectl \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

die() {
    echo "ERROR: $*" >&2
    exit 1
}

echo "===== GRAFANA CREDENTIAL PROVISIONING ====="

for command in sudo jq openssl; do
    command -v "$command" >/dev/null \
        || die "Required command not found: $command"
done

echo "Checking observability namespace..."

"${K[@]}" get namespace "$NAMESPACE" -o json \
    | jq -e '
        .status.phase == "Active"
        and
        .metadata.labels["app.kubernetes.io/part-of"]
            == "cloud-native-devops-platform"
    ' >/dev/null \
    || die "Expected observability namespace not available"

echo "Checking Kubernetes Secrets encryption..."

ENCRYPTION_STATUS="$(sudo /usr/local/bin/k3s secrets-encrypt status)"

grep -q 'Encryption Status: Enabled' \
    <<< "$ENCRYPTION_STATUS" \
    || die "Kubernetes Secrets encryption is not enabled"

EXISTING_SECRET="$("${K[@]}" -n "$NAMESPACE" get secret \
    "$SECRET_NAME" --ignore-not-found -o name)"

if [[ -n "$EXISTING_SECRET" ]]; then
    "${K[@]}" -n "$NAMESPACE" get secret "$SECRET_NAME" -o json \
        | jq -e '
            .type == "Opaque"
            and (.data | keys == ["admin-password", "admin-user"])
            and (.data["admin-user"] | @base64d | length > 0)
            and (.data["admin-password"] | @base64d | length > 0)
        ' >/dev/null \
        || die "Existing Grafana Secret is invalid"

    echo "PASS: Existing Grafana Secret preserved"
    exit 0
fi

EXISTING_RESOURCES="$("${K[@]}" -n "$NAMESPACE" \
    get deployments,statefulsets,pvc -o name)"

[[ -z "$EXISTING_RESOURCES" ]] \
    || die "Existing monitoring workloads or storage detected; recover the original Secret"

"${K[@]}" get pv -o json \
    | jq -e --arg namespace "$NAMESPACE" '
        [.items[]
        | select(.spec.claimRef.namespace == $namespace)]
        | length == 0
    ' >/dev/null \
    || die "Existing monitoring persistent volumes detected"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TMP_DIR"' EXIT

printf '%s' "admin" > "$TMP_DIR/admin-user"

openssl rand -hex 32 \
    | tr -d '\n' > "$TMP_DIR/admin-password"

"${K[@]}" -n "$NAMESPACE" create secret generic \
    "$SECRET_NAME" \
    --from-file=admin-user="$TMP_DIR/admin-user" \
    --from-file=admin-password="$TMP_DIR/admin-password"

echo "PASS: Grafana administrator Secret securely created"

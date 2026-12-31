#!/usr/bin/env bash

set +x
set -euo pipefail
umask 077

K=(sudo /usr/local/bin/k3s kubectl \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

NS="taskflow-helm"

ADMIN_SECRET="taskflow-postgres-admin"
APP_SECRET="taskflow-postgres-app"

ADMIN_KEY="password"
APP_KEY="password"

usage() {
    cat <<'HELP'
Usage: create-taskflow-secrets.sh [OPTIONS]

Provision independent PostgreSQL credentials for TaskFlow Helm.

Options:
  --namespace NAME       Target namespace (default: taskflow-helm)
  --admin-secret NAME    PostgreSQL administrator Secret name
  --app-secret NAME      Application database Secret name
  --admin-key KEY        Administrator password key
  --app-key KEY          Application password key
  -h, --help             Display this help message

The target namespace must already exist and enforce restricted Pod Security.
Fresh credentials are refused when existing database storage or
StatefulSets are detected.

Existing valid credentials are preserved.
Partial Secret configurations are rejected.
Credentials are never printed.
The original taskflow namespace is protected.
HELP
}

fail() {
    echo "ERROR: $*" >&2
    exit 1
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --namespace|--admin-secret|--app-secret|--admin-key|--app-key)
            [[ $# -ge 2 && -n "$2" && "$2" != -* ]] || {
                usage >&2
                exit 2
            }

            case "$1" in
                --namespace)    NS="$2" ;;
                --admin-secret) ADMIN_SECRET="$2" ;;
                --app-secret)   APP_SECRET="$2" ;;
                --admin-key)    ADMIN_KEY="$2" ;;
                --app-key)      APP_KEY="$2" ;;
            esac

            shift 2
            ;;

        -h|--help)
            usage
            exit 0
            ;;

        *)
            echo "ERROR: Unknown argument: $1" >&2
            usage >&2
            exit 2
            ;;
    esac
done

valid_namespace() {
    [[ ${#1} -le 63 &&
       "$1" =~ ^[a-z0-9]([-a-z0-9]*[a-z0-9])?$ ]]
}

valid_secret_name() {
    [[ ${#1} -le 253 &&
       "$1" =~ ^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$ ]]
}

valid_secret_key() {
    [[ ${#1} -le 253 &&
       "$1" =~ ^[a-zA-Z0-9._-]+$ ]]
}

valid_namespace "$NS" ||
    fail "Invalid namespace"

case "$NS" in
    taskflow|default|kube-system|kube-public|kube-node-lease)
        fail "Protected namespace: $NS"
        ;;
esac

valid_secret_name "$ADMIN_SECRET" ||
    fail "Invalid administrator Secret name"

valid_secret_name "$APP_SECRET" ||
    fail "Invalid application Secret name"

valid_secret_key "$ADMIN_KEY" ||
    fail "Invalid administrator password key"

valid_secret_key "$APP_KEY" ||
    fail "Invalid application password key"

[[ "$ADMIN_SECRET" != "$APP_SECRET" ]] ||
    fail "Administrator and application Secrets must be distinct"

command -v openssl >/dev/null
command -v jq >/dev/null

echo "===== TASKFLOW HELM SECRET PROVISIONING ====="
echo "Namespace: $NS"
echo "Administrator Secret: $ADMIN_SECRET"
echo "Application Secret: $APP_SECRET"

"${K[@]}" get namespace "$NS" -o json |
    jq -e '
        .status.phase == "Active" and
        (.metadata.labels |
            .["app.kubernetes.io/part-of"] == "taskflow" and
            .["pod-security.kubernetes.io/enforce"] == "restricted" and
            .["pod-security.kubernetes.io/enforce-version"] == "v1.37" and
            .["pod-security.kubernetes.io/audit"] == "restricted" and
            .["pod-security.kubernetes.io/audit-version"] == "v1.37" and
            .["pod-security.kubernetes.io/warn"] == "restricted" and
            .["pod-security.kubernetes.io/warn-version"] == "v1.37")
    ' > /dev/null ||
    fail "Target namespace does not meet TaskFlow security requirements"

echo "PASS: Restricted TaskFlow namespace verified"

ENCRYPTION="$(sudo /usr/local/bin/k3s secrets-encrypt status)"

grep -Fq "Encryption Status: Enabled" <<< "$ENCRYPTION" ||
    fail "Kubernetes Secrets encryption is not enabled"

echo "PASS: Kubernetes Secrets encryption enabled"

verify_secrets() {
    "${K[@]}" -n "$NS" \
        get secret "$ADMIN_SECRET" "$APP_SECRET" -o json |
        jq -e \
            --arg admin "$ADMIN_SECRET" \
            --arg app "$APP_SECRET" \
            --arg adminKey "$ADMIN_KEY" \
            --arg appKey "$APP_KEY" '
                def valid_secret($key):
                    .type == "Opaque" and
                    (.data | keys) == [$key] and
                    (.data[$key] |
                        @base64d |
                        test("^[a-f0-9]{64}$"));

                (.items | length) == 2 and

                ([.items[] |
                    select(.metadata.name == $admin)] |
                    length) == 1 and

                ([.items[] |
                    select(.metadata.name == $app)] |
                    length) == 1 and

                all(.items[];
                    if .metadata.name == $admin then
                        valid_secret($adminKey)
                    elif .metadata.name == $app then
                        valid_secret($appKey)
                    else
                        false
                    end
                ) and

                ([.items[] |
                    if .metadata.name == $admin then
                        .data[$adminKey]
                    else
                        .data[$appKey]
                    end] |
                    unique |
                    length) == 2
            ' > /dev/null ||
        fail "Existing Secret validation failed"

    echo "PASS: Two distinct database credentials verified"
}

ADMIN_EXISTS="$("${K[@]}" -n "$NS" \
    get secret "$ADMIN_SECRET" \
    --ignore-not-found -o name)"

APP_EXISTS="$("${K[@]}" -n "$NS" \
    get secret "$APP_SECRET" \
    --ignore-not-found -o name)"

if [[ -n "$ADMIN_EXISTS" && -n "$APP_EXISTS" ]]; then
    verify_secrets

    echo "PASS: Existing Secrets preserved without rotation"
    exit 0
fi

if [[ -n "$ADMIN_EXISTS" || -n "$APP_EXISTS" ]]; then
    fail "Partial Secret configuration detected; investigate before continuing"
fi

# Never generate replacement credentials for an existing database.
# Retained storage may still require the original passwords.

"${K[@]}" -n "$NS" get statefulsets,pvc -o json |
    jq -e '.items | length == 0' > /dev/null ||
    fail "Existing StatefulSet or PVC detected; recover original credentials"

"${K[@]}" get pv -o json |
    jq -e --arg ns "$NS" '
        [.items[] |
            select(.spec.claimRef.namespace == $ns)]
        | length == 0
    ' > /dev/null ||
    fail "Existing persistent volume claim reference detected; recover original credentials"

echo "PASS: No existing StatefulSets or database storage detected"

TMP_DIR="$(mktemp -d)"

trap 'rm -rf -- "$TMP_DIR"' EXIT

openssl rand -hex 32 |
    tr -d '\n' > "$TMP_DIR/admin-password"

openssl rand -hex 32 |
    tr -d '\n' > "$TMP_DIR/app-password"

test "$(wc -c < "$TMP_DIR/admin-password")" -eq 64
test "$(wc -c < "$TMP_DIR/app-password")" -eq 64

if cmp -s "$TMP_DIR/admin-password" "$TMP_DIR/app-password"; then
    fail "Generated passwords must be different"
fi

"${K[@]}" -n "$NS" create secret generic "$ADMIN_SECRET" \
    --from-file="$ADMIN_KEY=$TMP_DIR/admin-password"

"${K[@]}" -n "$NS" create secret generic "$APP_SECRET" \
    --from-file="$APP_KEY=$TMP_DIR/app-password"

verify_secrets

echo "PASS: Database Secrets securely provisioned"

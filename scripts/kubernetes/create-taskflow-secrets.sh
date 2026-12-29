#!/usr/bin/env bash

set +x
set -euo pipefail
umask 077

K=(sudo /usr/local/bin/k3s kubectl \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

NS="taskflow"

ADMIN_SECRET="taskflow-postgres-admin"
APP_SECRET="taskflow-postgres-app"

command -v openssl >/dev/null
command -v jq >/dev/null

"${K[@]}" get namespace "$NS" > /dev/null

verify_secrets() {
    "${K[@]}" -n "$NS" \
        get secret "$ADMIN_SECRET" "$APP_SECRET" -o json |
        jq -e '
            (.items | length) == 2 and
            all(.items[];
                .type == "Opaque" and
                (.data | keys) == ["password"] and
                (.data.password |
                    @base64d |
                    test("^[a-f0-9]{64}$"))
            ) and
            ([.items[].data.password] |
                unique |
                length) == 2
        ' > /dev/null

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
    echo "ERROR: Partial Secret configuration detected"
    echo "Investigate existing credentials before continuing"
    exit 1
fi

ENCRYPTION="$(sudo /usr/local/bin/k3s secrets-encrypt status)"

grep -Fq "Encryption Status: Enabled" <<< "$ENCRYPTION"

echo "PASS: Kubernetes Secrets encryption enabled"

TMP_DIR="$(mktemp -d)"

trap 'rm -rf -- "$TMP_DIR"' EXIT

openssl rand -hex 32 |
    tr -d '\n' > "$TMP_DIR/admin-password"

openssl rand -hex 32 |
    tr -d '\n' > "$TMP_DIR/app-password"

test "$(wc -c < "$TMP_DIR/admin-password")" -eq 64
test "$(wc -c < "$TMP_DIR/app-password")" -eq 64

if cmp -s "$TMP_DIR/admin-password" "$TMP_DIR/app-password"; then
    echo "ERROR: Generated passwords must be different"
    exit 1
fi

"${K[@]}" -n "$NS" create secret generic "$ADMIN_SECRET" \
    --from-file=password="$TMP_DIR/admin-password"

"${K[@]}" -n "$NS" create secret generic "$APP_SECRET" \
    --from-file=password="$TMP_DIR/app-password"

verify_secrets

echo "PASS: Database Secrets securely provisioned"

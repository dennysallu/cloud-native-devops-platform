#!/usr/bin/env bash

set +x
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

CHART="$ROOT_DIR/helm/taskflow"

NAMESPACE="taskflow-helm"
RELEASE="taskflow"
PROFILE="kodebox"
MODE="plan"
DEMO_SEED="false"

K=(sudo /usr/local/bin/k3s kubectl \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

H=(sudo /usr/local/bin/helm \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

usage() {
    cat <<'EOF'
Usage: deploy-taskflow.sh [OPTIONS]

Deploy TaskFlow using its staged Helm lifecycle.

Options:
  --plan                  Read-only deployment plan (default)
  --apply                 Execute a fresh deployment
  --profile PROFILE       kodebox or standard (default: kodebox)
  --namespace NAME        taskflow-helm or taskflow-helm-* namespace
  --demo-seed             Enable optional demonstration data
  -h, --help              Display this help message

Existing application releases are verified without modification.
Incomplete releases and retained database storage require
manual investigation.

No automatic upgrades, rollbacks, credential rotation,
or database deletion are performed.
EOF
}

fail() {
    echo "ERROR: $*" >&2
    exit 1
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --plan)
            MODE="plan"
            shift
            ;;
        --apply)
            MODE="apply"
            shift
            ;;
        --profile)
            [[ $# -ge 2 ]] || fail "Missing profile"
            PROFILE="$2"
            shift 2
            ;;
        --namespace)
            [[ $# -ge 2 ]] || fail "Missing namespace"
            NAMESPACE="$2"
            shift 2
            ;;
        --demo-seed)
            DEMO_SEED="true"
            shift
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        *)
            fail "Unknown option: $1"
            ;;
    esac
done

case "$PROFILE" in
    kodebox|standard) ;;
    *) fail "Unsupported profile: $PROFILE" ;;
esac

[[ "$NAMESPACE" =~ ^taskflow-helm(-[a-z0-9]([-a-z0-9]*[a-z0-9])?)?$ ]] \
    || fail "Namespace must be taskflow-helm or taskflow-helm-*"

[[ ${#NAMESPACE} -le 63 ]] \
    || fail "Namespace exceeds 63 characters"

VALUES=()

if [[ "$PROFILE" == "kodebox" ]]; then
    VALUES=(-f "$CHART/values-kodebox.yaml")
fi

echo "===== TASKFLOW HELM DEPLOYMENT ====="
echo "Mode: $MODE"
echo "Namespace: $NAMESPACE"
echo "Release: $RELEASE"
echo "Profile: $PROFILE"
echo "Demo seed for fresh installation: $DEMO_SEED"

echo
echo "===== VERIFY PREREQUISITES ====="

for COMMAND in jq helm sudo; do
    command -v "$COMMAND" >/dev/null \
        || fail "Required command unavailable: $COMMAND"
done

[[ -x /usr/local/bin/helm ]] \
    || fail "Helm is not installed"

[[ -x /usr/local/bin/k3s ]] \
    || fail "K3s is not installed"

"${K[@]}" get --raw=/readyz >/dev/null

bash "$SCRIPT_DIR/verify-database-assets.sh"

STAGES=(foundation bootstrap migration)

if [[ "$DEMO_SEED" == "true" ]]; then
    STAGES+=(seed)
fi

STAGES+=(application)

for STAGE in "${STAGES[@]}"; do
    /usr/local/bin/helm lint "$CHART" \
        "${VALUES[@]}" \
        --strict \
        --set "lifecycle.stage=$STAGE" \
        --set "initialization.demoSeed.enabled=$DEMO_SEED"
done

echo "PASS: Deployment prerequisites verified"

verify_namespace() {
    "${K[@]}" get namespace "$NAMESPACE" -o json |
        jq -e '
            .status.phase == "Active" and
            .metadata.labels["app.kubernetes.io/part-of"] == "taskflow" and
            .metadata.labels["pod-security.kubernetes.io/enforce"] == "restricted" and
            .metadata.labels["pod-security.kubernetes.io/audit"] == "restricted" and
            .metadata.labels["pod-security.kubernetes.io/warn"] == "restricted" and
            .metadata.labels["pod-security.kubernetes.io/enforce-version"] == "v1.37" and
            .metadata.labels["pod-security.kubernetes.io/audit-version"] == "v1.37" and
            .metadata.labels["pod-security.kubernetes.io/warn-version"] == "v1.37"
        ' >/dev/null
}

verify_workloads() {
    for COMPONENT in backend frontend; do
        "${K[@]}" -n "$NAMESPACE" rollout status \
            "deployment/taskflow-$COMPONENT" \
            --timeout=180s
    done

    "${K[@]}" -n "$NAMESPACE" rollout status \
        statefulset/taskflow-db --timeout=180s

    "${K[@]}" -n "$NAMESPACE" get pvc \
        postgres-data-taskflow-db-0 -o json |
        jq -e '.status.phase == "Bound"' >/dev/null

    echo "PASS: Application workloads and storage ready"
}

echo
echo "===== INSPECT DEPLOYMENT STATE ====="

NAMESPACE_EXISTS="$(
    "${K[@]}" get namespace "$NAMESPACE" \
        --ignore-not-found -o name
)"

if [[ -n "$NAMESPACE_EXISTS" ]]; then
    verify_namespace \
        || fail "Namespace security configuration is invalid"
fi

RELEASES="$(
    "${H[@]}" list \
        --namespace "$NAMESPACE" \
        --max 0 -o json
)"

if jq -e --arg release "$RELEASE" \
    'any(.[]; .name == $release)' \
    <<< "$RELEASES" >/dev/null; then

    jq -e --arg release "$RELEASE" '
        any(.[];
            .name == $release and
            .status == "deployed"
        )
    ' <<< "$RELEASES" >/dev/null \
        || fail "Existing release is not deployed"

    "${H[@]}" get values "$RELEASE" \
        --namespace "$NAMESPACE" --all -o json |
        jq -e '.lifecycle.stage == "application"' \
        >/dev/null \
        || fail "Existing release initialization is incomplete"

    echo "Existing application release detected."
    echo "Requested profile and seed options will not modify it."

    "${H[@]}" get values "$RELEASE" \
        --namespace "$NAMESPACE" --all -o json |
        jq '{
            lifecycle: .lifecycle.stage,
            backendReplicas: .backend.replicaCount,
            frontendReplicas: .frontend.replicaCount,
            demoSeedEnabled: .initialization.demoSeed.enabled
        }'

    bash "$SCRIPT_DIR/verify-taskflow.sh" \
        --namespace "$NAMESPACE"

    echo "PASS: Existing release preserved"
    exit 0
fi

jq -e 'length == 0' <<< "$RELEASES" >/dev/null \
    || fail "Unexpected Helm releases in target namespace"

"${K[@]}" get pv -o json |
    jq -e --arg ns "$NAMESPACE" '
        all(.items[];
            (.spec.claimRef.namespace // "") != $ns
        )
    ' >/dev/null \
    || fail "Existing persistent volume detected; manual recovery required"

if [[ -n "$NAMESPACE_EXISTS" ]]; then

    "${K[@]}" -n "$NAMESPACE" get \
        deployments,statefulsets,daemonsets,replicasets,pods,jobs,cronjobs,services,pvc,networkpolicies \
        -o json |
        jq -e '.items | length == 0' >/dev/null \
        || fail "Unexpected existing application resources"

    "${K[@]}" -n "$NAMESPACE" get configmaps -o json |
        jq -e '
            all(.items[];
                .metadata.name == "kube-root-ca.crt"
            )
        ' >/dev/null \
        || fail "Unexpected existing ConfigMaps"

    "${K[@]}" -n "$NAMESPACE" get secrets -o json |
        jq -e '
            all(.items[];
                .metadata.name == "taskflow-postgres-admin" or
                .metadata.name == "taskflow-postgres-app"
            ) and
            ((.items | length) == 0 or (.items | length) == 2)
        ' >/dev/null \
        || fail "Unexpected or incomplete Secret configuration"
fi

echo
echo "===== FRESH DEPLOYMENT PLAN ====="

printf 'Stage: %s\n' "${STAGES[@]}"

if [[ "$MODE" == "plan" ]]; then
    echo "PASS: Read-only deployment plan completed"
    exit 0
fi

echo
echo "===== PREPARE SECURE NAMESPACE ====="

if [[ -z "$NAMESPACE_EXISTS" ]]; then

    "${K[@]}" create -f - <<EOF
apiVersion: v1
kind: Namespace
metadata:
  name: $NAMESPACE
  labels:
    app.kubernetes.io/part-of: taskflow
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/audit: restricted
    pod-security.kubernetes.io/warn: restricted
    pod-security.kubernetes.io/enforce-version: "v1.37"
    pod-security.kubernetes.io/audit-version: "v1.37"
    pod-security.kubernetes.io/warn-version: "v1.37"
EOF

fi

verify_namespace \
    || fail "Namespace security validation failed"

echo
echo "===== PROVISION DATABASE SECRETS ====="

bash "$SCRIPT_DIR/create-taskflow-secrets.sh" \
    --namespace "$NAMESPACE"

wait_for_job() {
    local JOB="$1"

    if ! "${K[@]}" -n "$NAMESPACE" wait \
        --for=condition=complete \
        "job/$JOB" --timeout=210s; then

        echo "Database initialization failed." >&2
        echo "Job retained for investigation: $JOB" >&2

        "${K[@]}" -n "$NAMESPACE" get \
            "job/$JOB" || true

        fail "Initialization stopped; manual investigation required"
    fi

    "${K[@]}" -n "$NAMESPACE" logs "job/$JOB"

    echo "PASS: $JOB completed"
}

echo
echo "===== DEPLOY POSTGRESQL FOUNDATION ====="

"${H[@]}" install "$RELEASE" "$CHART" \
    --namespace "$NAMESPACE" \
    "${VALUES[@]}" \
    --set lifecycle.stage=foundation \
    --set "initialization.demoSeed.enabled=$DEMO_SEED" \
    --wait --timeout 5m

"${K[@]}" -n "$NAMESPACE" rollout status \
    statefulset/taskflow-db --timeout=180s

"${K[@]}" -n "$NAMESPACE" get pvc \
    postgres-data-taskflow-db-0 -o json |
    jq -e '.status.phase == "Bound"' >/dev/null

for STAGE in "${STAGES[@]}"; do

    [[ "$STAGE" != "foundation" ]] || continue

    echo
    echo "===== DEPLOY LIFECYCLE STAGE: $STAGE ====="

    "${H[@]}" upgrade "$RELEASE" "$CHART" \
        --namespace "$NAMESPACE" \
        --reset-values \
        "${VALUES[@]}" \
        --set "lifecycle.stage=$STAGE" \
        --set "initialization.demoSeed.enabled=$DEMO_SEED" \
        --wait --timeout 5m

    case "$STAGE" in
        bootstrap)
            wait_for_job taskflow-db-bootstrap
            ;;
        migration)
            wait_for_job taskflow-db-migration
            ;;
        seed)
            wait_for_job taskflow-db-seed
            ;;
        application)
            verify_workloads
            ;;
    esac
done

echo
echo "===== RUN COMPREHENSIVE APPLICATION VERIFICATION ====="

bash "$SCRIPT_DIR/verify-taskflow.sh" \
    --namespace "$NAMESPACE" --test

echo
echo "===== FINAL DEPLOYMENT STATUS ====="

"${H[@]}" list --namespace "$NAMESPACE"

"${K[@]}" -n "$NAMESPACE" get \
    deployments,statefulsets,pods,pvc

echo
echo "PASS: TaskFlow Helm deployment completed"

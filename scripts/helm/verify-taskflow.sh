#!/usr/bin/env bash

set +x
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

RELEASE_FILE="$ROOT_DIR/kubernetes/releases/taskflow-2.0.0.json"

NAMESPACE="taskflow-helm"
RELEASE="taskflow"
RUN_TEST="false"

K=(sudo /usr/local/bin/k3s kubectl \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

H=(sudo /usr/local/bin/helm \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

usage() {
    cat <<'EOF'
Usage: verify-taskflow.sh [OPTIONS]

Verify an existing TaskFlow Helm application deployment.

Options:
  --namespace NAME    taskflow-helm or taskflow-helm-* namespace
  --test              Run the Helm application connectivity test
  -h, --help          Display this help message

Default verification is read-only.
The --test option creates a temporary Helm test Pod.

Database credentials are never printed.
EOF
}

fail() {
    echo "ERROR: $*" >&2
    exit 1
}

while [[ $# -gt 0 ]]; do
    case "$1" in
        --namespace)
            [[ $# -ge 2 ]] || fail "Missing namespace"
            NAMESPACE="$2"
            shift 2
            ;;
        --test)
            RUN_TEST="true"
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

[[ "$NAMESPACE" =~ ^taskflow-helm(-[a-z0-9]([-a-z0-9]*[a-z0-9])?)?$ ]] \
    || fail "Invalid or protected namespace"

[[ ${#NAMESPACE} -le 63 ]] \
    || fail "Namespace exceeds 63 characters"

echo "===== TASKFLOW HELM VERIFICATION ====="

date -u

echo "Namespace: $NAMESPACE"
echo "Release: $RELEASE"
echo "Connectivity test: $RUN_TEST"

echo
echo "===== VERIFY PREREQUISITES ====="

command -v jq >/dev/null || fail "jq is required"

test -s "$RELEASE_FILE" \
    || fail "Approved release inventory unavailable"

"${K[@]}" get --raw=/readyz >/dev/null

echo "PASS: Kubernetes API available"

echo
echo "===== VERIFY NAMESPACE SECURITY ====="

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
    ' >/dev/null \
    || fail "Namespace security verification failed"

echo "PASS: Restricted namespace security verified"

echo
echo "===== VERIFY HELM RELEASE ====="

"${H[@]}" list -n "$NAMESPACE" -o json |
    jq -e --arg release "$RELEASE" '
        any(.[];
            .name == $release and
            .status == "deployed" and
            .app_version == "2.0.0"
        )
    ' >/dev/null \
    || fail "Expected application release is not deployed"

VALUES="$(
    "${H[@]}" get values "$RELEASE" \
        -n "$NAMESPACE" --all -o json
)"

jq -e '.lifecycle.stage == "application"' \
    <<< "$VALUES" >/dev/null \
    || fail "Application initialization is incomplete"

echo "PASS: Helm application release deployed"

echo
echo "===== VERIFY WORKLOADS AND APPROVED IMAGES ====="

verify_workload() {
    local RESOURCE="$1"
    local COMPONENT="$2"
    local REPLICAS
    local EXPECTED_IMAGE
    local WORKLOAD

    REPLICAS="$(
        jq -er --arg component "$COMPONENT" \
            '.[$component].replicaCount' <<< "$VALUES"
    )"

    EXPECTED_IMAGE="$(
        jq -er --arg component "$COMPONENT" \
            '.images[$component]' "$RELEASE_FILE"
    )"

    "${K[@]}" -n "$NAMESPACE" rollout status \
        "$RESOURCE" --timeout=180s

    WORKLOAD="$(
        "${K[@]}" -n "$NAMESPACE" get \
            "$RESOURCE" -o json
    )"

    jq -e \
        --argjson replicas "$REPLICAS" \
        --arg image "$EXPECTED_IMAGE" \
        --arg namespace "$NAMESPACE" \
        --arg component "$COMPONENT" '
        .spec.replicas == $replicas and
        .status.readyReplicas == $replicas and
        .status.observedGeneration == .metadata.generation and
        .metadata.annotations["meta.helm.sh/release-name"] == "taskflow" and
        .metadata.annotations["meta.helm.sh/release-namespace"] == $namespace and
        .metadata.labels["app.kubernetes.io/managed-by"] == "Helm" and
        .metadata.labels["app.kubernetes.io/component"] == $component and
        (
            .spec.template.spec |
            .automountServiceAccountToken == false and
            .securityContext.runAsNonRoot == true and
            .securityContext.seccompProfile.type == "RuntimeDefault" and
            (.containers | length == 1) and
            all(.containers[];
                .image == $image and
                .securityContext.allowPrivilegeEscalation == false and
                .securityContext.readOnlyRootFilesystem == true and
                (.securityContext.capabilities.drop | index("ALL")) != null
            )
        )
    ' <<< "$WORKLOAD" >/dev/null \
        || fail "Workload verification failed: $RESOURCE"

    echo "PASS: $COMPONENT readiness, image and security verified"
}

verify_workload deployment/taskflow-backend backend
verify_workload deployment/taskflow-frontend frontend
verify_workload statefulset/taskflow-db database

echo
echo "===== VERIFY PERSISTENT STORAGE ====="

STORAGE_CLASS="$(
    jq -er '.database.persistence.storageClassName' \
        <<< "$VALUES"
)"

"${K[@]}" -n "$NAMESPACE" get \
    pvc postgres-data-taskflow-db-0 -o json |
    jq -e --arg storageClass "$STORAGE_CLASS" '
        .status.phase == "Bound" and
        .spec.storageClassName == $storageClass and
        (.spec.volumeName | length) > 0 and
        (.spec.accessModes | index("ReadWriteOnce")) != null
    ' >/dev/null \
    || fail "Database persistent storage verification failed"

"${K[@]}" -n "$NAMESPACE" get \
    statefulset taskflow-db -o json |
    jq -e '
        .spec.persistentVolumeClaimRetentionPolicy.whenDeleted == "Retain" and
        .spec.persistentVolumeClaimRetentionPolicy.whenScaled == "Retain"
    ' >/dev/null \
    || fail "Database storage retention policy is invalid"

echo "PASS: Bound database PVC and retention policy verified"

echo
echo "===== VERIFY EXTERNAL DATABASE SECRETS ====="

ADMIN_SECRET="$(
    jq -er '.database.auth.admin.existingSecret' \
        <<< "$VALUES"
)"

ADMIN_KEY="$(
    jq -er '.database.auth.admin.passwordKey' \
        <<< "$VALUES"
)"

APP_SECRET="$(
    jq -er '.database.auth.application.existingSecret' \
        <<< "$VALUES"
)"

APP_KEY="$(
    jq -er '.database.auth.application.passwordKey' \
        <<< "$VALUES"
)"

[[ "$ADMIN_SECRET" != "$APP_SECRET" ]] \
    || fail "Database Secret names must be distinct"

verify_secret() {
    local NAME="$1"
    local KEY="$2"

    "${K[@]}" -n "$NAMESPACE" get secret "$NAME" -o json |
        jq -e --arg key "$KEY" '
            .type == "Opaque" and
            (.data[$key] | type) == "string" and
            (.data[$key] | @base64d | length) > 0 and
            .metadata.annotations["meta.helm.sh/release-name"] == null
        ' >/dev/null \
        || fail "Invalid external database Secret: $NAME"
}

verify_secret "$ADMIN_SECRET" "$ADMIN_KEY"
verify_secret "$APP_SECRET" "$APP_KEY"

ADMIN_PASSWORD="$(
    "${K[@]}" -n "$NAMESPACE" get secret "$ADMIN_SECRET" -o json |
        jq -er --arg key "$ADMIN_KEY" '.data[$key]'
)"

APP_PASSWORD="$(
    "${K[@]}" -n "$NAMESPACE" get secret "$APP_SECRET" -o json |
        jq -er --arg key "$APP_KEY" '.data[$key]'
)"

[[ "$ADMIN_PASSWORD" != "$APP_PASSWORD" ]] \
    || fail "Database credentials must be distinct"

unset ADMIN_PASSWORD APP_PASSWORD

echo "PASS: Independent external database credentials verified"

echo
echo "===== VERIFY APPLICATION SERVICES ====="

for SERVICE in \
    taskflow-backend \
    taskflow-frontend \
    taskflow-db \
    taskflow-db-headless; do

    "${K[@]}" -n "$NAMESPACE" get \
        "service/$SERVICE" -o name

done

echo "PASS: All four application Services present"

echo
echo "===== VERIFY NETWORK POLICIES ====="

POLICIES=(
    taskflow-default-deny
    taskflow-allow-dns
    taskflow-backend-traffic
    taskflow-database-ingress
    taskflow-database-jobs-egress
    taskflow-frontend-egress
)

TEST_ENABLED="$(
    jq -r '.tests.applicationConnectivity.enabled' \
        <<< "$VALUES"
)"

if [[ "$TEST_ENABLED" == "true" ]]; then
    POLICIES+=(
        taskflow-connectivity-test-egress
        taskflow-frontend-test-ingress
    )
fi

for POLICY in "${POLICIES[@]}"; do

    "${K[@]}" -n "$NAMESPACE" get \
        "networkpolicy/$POLICY" -o name

done

"${K[@]}" -n "$NAMESPACE" get \
    networkpolicy taskflow-default-deny -o json |
    jq -e '
        .spec.podSelector == {} and
        (.spec.policyTypes | sort) == ["Egress", "Ingress"] and
        ((.spec.ingress // []) | length) == 0 and
        ((.spec.egress // []) | length) == 0
    ' >/dev/null \
    || fail "Default-deny NetworkPolicy is invalid"

echo "PASS: Required NetworkPolicies and default-deny verified"

echo
echo "===== VERIFY INITIALIZATION RESOURCE CLEANUP ====="

"${K[@]}" -n "$NAMESPACE" get jobs -o json |
    jq -e '.items | length == 0' >/dev/null \
    || fail "Unexpected database initialization Jobs remain"

echo "PASS: No initialization Jobs remain"

echo
echo "===== APPLICATION CONNECTIVITY ====="

if [[ "$RUN_TEST" == "true" ]]; then

    [[ "$TEST_ENABLED" == "true" ]] \
        || fail "Helm connectivity test is disabled"

    "${H[@]}" test "$RELEASE" \
        -n "$NAMESPACE" \
        --logs --timeout 3m

    echo "PASS: Application connectivity verified"

else

    echo "SKIP: Connectivity test not requested"
    echo "Use --test to execute the Helm connectivity test"

fi

echo
echo "===== FINAL RESOURCE INVENTORY ====="

"${H[@]}" list -n "$NAMESPACE"

"${K[@]}" -n "$NAMESPACE" get \
    deployments,statefulsets,pods,pvc

echo
date -u

echo "PASS: TaskFlow Helm verification completed"

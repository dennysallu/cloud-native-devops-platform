#!/usr/bin/env bash

set +x
set -euo pipefail
umask 077

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"

cd "$ROOT"

K=(sudo /usr/local/bin/k3s kubectl \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

NS="taskflow"

LOCK="$ROOT/kubernetes/releases/taskflow-2.0.0.json"

REQUIRE_DEMO_SEED=0

usage() {

    cat <<'USAGE'
Usage: verify-taskflow.sh [--require-demo-seed]

Verify the deployed TaskFlow Kubernetes application.

Options:
  --require-demo-seed  Require successful demonstration seed initialization.
  --help               Display this help message.

The script does not persist changes to Kubernetes resources.
USAGE

}

case "${1:-}" in

    "")
        ;;

    --require-demo-seed)
        REQUIRE_DEMO_SEED=1
        shift
        ;;

    --help)
        usage
        exit 0
        ;;

    *)
        usage >&2
        exit 1
        ;;

esac

if [[ "$#" -ne 0 ]]; then

    usage >&2

    exit 1

fi

for TOOL in git jq curl sha256sum; do

    command -v "$TOOL" > /dev/null

done

TMP_DIR="$(mktemp -d)"

trap 'rm -rf -- "$TMP_DIR"' EXIT

fail() {

    echo "ERROR: $1" >&2

    exit 1

}

admin_psql() {

    # Expand database variables inside the PostgreSQL container.
    # shellcheck disable=SC2016
    "${K[@]}" -n "$NS" exec taskflow-db-0 -- sh -ec '
        export PGPASSWORD="$POSTGRES_PASSWORD"
        export PGCONNECT_TIMEOUT=5
        export PGOPTIONS="-c default_transaction_read_only=on"

        exec psql -X -w \
            -h 127.0.0.1 \
            -U "$POSTGRES_USER" \
            -d "$POSTGRES_DB" \
            -v ON_ERROR_STOP=1 \
            "$@"
    ' sh "$@"

}

verify_job() {

    local JOB="$1"

    "${K[@]}" -n "$NS" get job "$JOB" -o json |
        jq -e '

            any(
                .status.conditions[]?;
                .type == "Complete" and .status == "True"
            )

        ' > /dev/null ||
        fail "Initialization Job not complete: $JOB"

    echo "PASS: $JOB completed"

}

verify_workload() {

    local COMPONENT="$1"

    local WORKLOAD="$2"

    local REPLICAS="$3"

    local SERVICE="$4"

    local IMAGE

    local POD_UIDS

    local ENDPOINT_UIDS

    IMAGE="$(jq -er \
        --arg COMPONENT "$COMPONENT" \
        '.images[$COMPONENT]' "$LOCK")"

    "${K[@]}" -n "$NS" rollout status "$WORKLOAD" \
        --timeout=120s

    "${K[@]}" -n "$NS" get "$WORKLOAD" -o json |
        jq -e \
            --argjson REPLICAS "$REPLICAS" '

            .spec.replicas == $REPLICAS

            and

            .status.readyReplicas == $REPLICAS

        ' > /dev/null ||
        fail "Unexpected replica status: $WORKLOAD"

    "${K[@]}" -n "$NS" get pods \
        -l "app.kubernetes.io/name=taskflow,app.kubernetes.io/component=$COMPONENT" \
        -o json > "$TMP_DIR/$COMPONENT-pods.json"

    jq -e \
        --arg IMAGE "$IMAGE" \
        --argjson REPLICAS "$REPLICAS" '

        (.items | length) == $REPLICAS

        and

        all(
            .items[];

            .metadata.deletionTimestamp == null

            and

            .spec.containers[0].image == $IMAGE

            and

            any(
                .status.conditions[]?;
                .type == "Ready" and .status == "True"
            )
        )

    ' "$TMP_DIR/$COMPONENT-pods.json" > /dev/null ||
        fail "Unexpected Pod readiness or image: $COMPONENT"

    POD_UIDS="$(jq -c '

        [
            .items[].metadata.uid
        ] |
        sort

    ' "$TMP_DIR/$COMPONENT-pods.json")"

    ENDPOINT_UIDS="$("${K[@]}" -n "$NS" get endpointslices \
        -l "kubernetes.io/service-name=$SERVICE" \
        -o json |
        jq -c '

            [
                .items[].endpoints[] |
                select(.conditions.ready == true) |
                .targetRef.uid
            ] |
            unique |
            sort

        ')"

    [[ "$POD_UIDS" == "$ENDPOINT_UIDS" ]] ||
        fail "Service endpoints do not match ready Pods: $SERVICE"

    echo "PASS: $COMPONENT - $REPLICAS ready replicas"

    echo "PASS: $COMPONENT - approved immutable image"

    echo "PASS: $SERVICE - ready endpoint membership verified"

}

echo "===== TASKFLOW KUBERNETES APPLICATION VERIFICATION ====="

date -u

echo
echo "===== VERIFY APPROVED APPLICATION RELEASE ====="

REVISION="$(jq -er '.sourceRevision' "$LOCK")"

git diff --exit-code "$REVISION" HEAD -- app

[[ -z "$(git status --porcelain -- app)" ]] ||
    fail "Application source has local modifications"

echo "PASS: Approved application source verified"

echo
echo "===== VERIFY NAMESPACE SECURITY ====="

"${K[@]}" get namespace "$NS" -o json |
    jq -e '

        .metadata.labels as $labels |

        all(
            ["enforce", "audit", "warn"][];

            $labels["pod-security.kubernetes.io/" + .]
                == "restricted"

            and

            $labels["pod-security.kubernetes.io/" + . + "-version"]
                == "v1.37"
        )

    ' > /dev/null ||
    fail "Namespace security configuration mismatch"

echo "PASS: Restricted Pod Security configuration verified"

echo
echo "===== VERIFY REQUIRED CONFIGURATION RESOURCES ====="

"${K[@]}" -n "$NS" get configmap \
    taskflow-database-config \
    taskflow-backend-config \
    taskflow-db-bootstrap-files \
    taskflow-db-migration-files \
    taskflow-frontend-nginx \
    -o name

"${K[@]}" -n "$NS" get secret \
    taskflow-postgres-admin \
    taskflow-postgres-app \
    -o name

echo "PASS: Required configuration and Secret resources present"

echo
echo "===== VERIFY APPLICATION WORKLOADS AND SERVICE ENDPOINTS ====="

verify_workload \
    database \
    statefulset/taskflow-db \
    1 \
    taskflow-db

verify_workload \
    backend \
    deployment/taskflow-backend \
    2 \
    taskflow-backend

verify_workload \
    frontend \
    deployment/taskflow-frontend \
    2 \
    taskflow-frontend

echo
echo "===== VERIFY PERSISTENT DATABASE STORAGE ====="

PVC="postgres-data-taskflow-db-0"

"${K[@]}" -n "$NS" get pvc "$PVC" \
    -o json > "$TMP_DIR/pvc.json"

jq -e '

    .status.phase == "Bound"

    and

    .spec.storageClassName == "local-path"

    and

    .spec.resources.requests.storage == "2Gi"

    and

    .spec.accessModes == ["ReadWriteOnce"]

' "$TMP_DIR/pvc.json" > /dev/null ||
    fail "Database PVC configuration mismatch"

PVC_UID="$(jq -er '.metadata.uid' "$TMP_DIR/pvc.json")"

PV="$(jq -er '.spec.volumeName' "$TMP_DIR/pvc.json")"

"${K[@]}" get pv "$PV" -o json |
    jq -e \
        --arg UID "$PVC_UID" '

        .status.phase == "Bound"

        and

        .spec.claimRef.uid == $UID

    ' > /dev/null ||
    fail "Database PV binding mismatch"

echo "PASS: PostgreSQL persistent storage verified"

echo
echo "===== VERIFY DATABASE INITIALIZATION HISTORY ====="

verify_job taskflow-db-bootstrap

verify_job taskflow-db-migrate

MIGRATION_CHECKSUM="$(sha256sum \
    app/database/migrations/001_initial_schema.sql |
    awk '{print $1}')"

RECORDED_CHECKSUM="$(admin_psql -Atc "

    SELECT checksum
    FROM migration_meta.schema_migrations
    WHERE filename = '001_initial_schema.sql';

")"

[[ "$RECORDED_CHECKSUM" == "$MIGRATION_CHECKSUM" ]] ||
    fail "Migration history checksum mismatch"

echo "PASS: Migration history matches original SQL source"

SEED_JOB="$("${K[@]}" -n "$NS" get job \
    taskflow-db-seed \
    --ignore-not-found \
    -o name)"

if [[ -n "$SEED_JOB" ]]; then

    verify_job taskflow-db-seed

    "${K[@]}" -n "$NS" get configmap \
        taskflow-db-seed-files -o name

    SEED_CHECKSUM="$(sha256sum \
        app/database/seeds/001_demo_data.sql |
        awk '{print $1}')"

    RECORDED_CHECKSUM="$(admin_psql -Atc "

        SELECT checksum
        FROM migration_meta.seed_history
        WHERE filename = '001_demo_data.sql';

    ")"

    [[ "$RECORDED_CHECKSUM" == "$SEED_CHECKSUM" ]] ||
        fail "Seed history checksum mismatch"

    echo "PASS: Seed history matches original SQL source"

elif [[ "$REQUIRE_DEMO_SEED" -eq 1 ]]; then

    fail "Required demonstration seed Job is missing"

else

    echo "INFO: Optional demonstration seed Job not deployed"

fi

echo
echo "===== VERIFY NETWORK POLICY CONFIGURATION ====="

"${K[@]}" apply \
    --server-side \
    --dry-run=server \
    -f "$ROOT/kubernetes/base/network-policies.yaml" \
    -o json > "$TMP_DIR/expected-policies.json"

"${K[@]}" -n "$NS" get networkpolicies \
    -o json > "$TMP_DIR/live-policies.json"

for STATE in expected live; do

    jq -s '

        [
            .[] |

            (
                if .kind == "List"
                then .items[]
                else .
                end
            ) |

            {
                name: .metadata.name,
                spec: .spec
            }
        ] |

        sort_by(.name)

    ' "$TMP_DIR/$STATE-policies.json" \
        > "$TMP_DIR/$STATE-normalized.json"

done

diff -u \
    "$TMP_DIR/expected-normalized.json" \
    "$TMP_DIR/live-normalized.json"

[[ "$(jq 'length' \
    "$TMP_DIR/live-normalized.json")" -eq 6 ]] ||
    fail "Unexpected NetworkPolicy count"

echo "PASS: All six active NetworkPolicies match repository configuration"

echo
echo "===== VERIFY FRONTEND NGINX CONFIGURATION ====="

EXPECTED_NGINX_CHECKSUM="$("${K[@]}" create \
    --dry-run=client \
    -f "$ROOT/kubernetes/base/frontend-configmap.yaml" \
    -o json |
    jq -j '.data["default.conf"]' |
    sha256sum |
    awk '{print $1}')"

LIVE_NGINX_CHECKSUM="$("${K[@]}" -n "$NS" get \
    configmap taskflow-frontend-nginx \
    -o json |
    jq -j '.data["default.conf"]' |
    sha256sum |
    awk '{print $1}')"

DEPLOYMENT_CHECKSUM="$("${K[@]}" -n "$NS" get \
    deployment taskflow-frontend \
    -o json |
    jq -er '

        .spec.template.metadata.annotations[
            "checksum/nginx-config"
        ]

    ')"

[[ "$EXPECTED_NGINX_CHECKSUM" == "$LIVE_NGINX_CHECKSUM" ]] ||
    fail "Deployed Nginx ConfigMap differs from repository"

[[ "$LIVE_NGINX_CHECKSUM" == "$DEPLOYMENT_CHECKSUM" ]] ||
    fail "Frontend Deployment configuration checksum mismatch"

while IFS= read -r POD; do

    MOUNTED_CHECKSUM="$("${K[@]}" -n "$NS" exec "$POD" -- \
        sha256sum /etc/nginx/conf.d/default.conf |
        awk '{print $1}')"

    [[ "$MOUNTED_CHECKSUM" == "$LIVE_NGINX_CHECKSUM" ]] ||
        fail "Mounted Nginx configuration mismatch: $POD"

    echo "PASS: $POD mounted configuration verified"

done < <(
    jq -r '.items[].metadata.name' \
        "$TMP_DIR/frontend-pods.json"
)

echo
echo "===== VERIFY END-TO-END APPLICATION CONNECTIVITY ====="

FRONTEND_IP="$("${K[@]}" -n "$NS" get \
    service taskflow-frontend \
    -o jsonpath='{.spec.clusterIP}')"

for PATH_NAME in / /healthz /api/projects; do

    HTTP_CODE="$(curl --noproxy '*' \
        -fsS \
        --max-time 10 \
        -o /dev/null \
        -w '%{http_code}' \
        "http://${FRONTEND_IP}:8080${PATH_NAME}")"

    [[ "$HTTP_CODE" == "200" ]] ||
        fail "Unexpected HTTP status: $PATH_NAME"

    echo "$PATH_NAME: HTTP $HTTP_CODE"

done

curl --noproxy '*' \
    -fsS \
    --max-time 10 \
    "http://${FRONTEND_IP}:8080/api/projects" |
    jq -e '.data | type == "array"' > /dev/null

echo "PASS: Application API response verified"

echo
echo "===== COMPLETE KUBERNETES APPLICATION STATE ====="

"${K[@]}" -n "$NS" get \
    deployments,statefulsets,jobs,services,persistentvolumeclaims

echo
echo "===== FINAL TASKFLOW VERIFICATION RESULT ====="

echo "PASS: Approved release and immutable images verified"
echo "PASS: Restricted namespace configuration verified"
echo "PASS: All application workloads and Service endpoints healthy"
echo "PASS: Database initialization history verified"
echo "PASS: Persistent database storage verified"
echo "PASS: All six NetworkPolicies match repository configuration"
echo "PASS: Frontend Nginx configuration integrity verified"
echo "PASS: End-to-end application connectivity verified"
echo "PASS: TaskFlow Kubernetes deployment accepted"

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

VERIFY="$ROOT/scripts/kubernetes/verify-taskflow.sh"

PROVISION_SECRETS="$ROOT/scripts/kubernetes/create-taskflow-secrets.sh"

MODE="plan"
MODE_SELECTED=0
SEED_DEMO=0

usage() {
    cat <<'USAGE'
Usage: deploy-taskflow.sh [--plan | --apply] [--seed-demo]

Deploy TaskFlow 2.0 on the supported K3s cluster profile.

Options:
  --plan       Validate prerequisites and display the deployment plan.
               This is the default and does not persist changes.

  --apply      Deploy a fresh environment.
               Existing environments are verified without modification.

  --seed-demo  Include demonstration data in a fresh deployment.
               Require successful seed initialization on existing deployments.

  --help       Display this help message.

Incomplete environments are not automatically repaired.
Existing database storage and credentials are never deleted or rotated.
USAGE
}

fail() {
    echo "ERROR: $1" >&2
    exit 1
}

while [[ "$#" -gt 0 ]]; do

    case "$1" in

        --plan|--apply)
            [[ "$MODE_SELECTED" -eq 0 ]] ||
                fail "Specify only one deployment mode"

            MODE="${1#--}"
            MODE_SELECTED=1
            ;;

        --seed-demo)
            SEED_DEMO=1
            ;;

        --help)
            usage
            exit 0
            ;;

        *)
            usage >&2
            fail "Unknown argument: $1"
            ;;

    esac

    shift

done

for TOOL in git jq curl sha256sum openssl; do
    command -v "$TOOL" > /dev/null ||
        fail "Required utility unavailable: $TOOL"
done

test -x "$VERIFY"
test -s "$PROVISION_SECRETS"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TMP_DIR"' EXIT

MANIFESTS=(
    kubernetes/base/namespace.yaml
    kubernetes/base/configmaps.yaml
    kubernetes/base/network-policies.yaml
    kubernetes/base/database.yaml
    kubernetes/jobs/database-bootstrap-configmap.yaml
    kubernetes/jobs/database-bootstrap.yaml
    kubernetes/jobs/database-migration-configmap.yaml
    kubernetes/jobs/database-migration.yaml
    kubernetes/jobs/database-seed-configmap.yaml
    kubernetes/jobs/database-seed.yaml
    kubernetes/base/backend.yaml
    kubernetes/base/frontend-configmap.yaml
    kubernetes/base/frontend.yaml
)

verify_namespace() {

    "${K[@]}" get namespace "$NS" -o json |
        jq -e '

            .metadata.labels as $labels |

            $labels["app.kubernetes.io/part-of"] == "taskflow"

            and

            all(
                ["enforce", "audit", "warn"][];

                $labels["pod-security.kubernetes.io/" + .]
                    == "restricted"

                and

                $labels["pod-security.kubernetes.io/" + . + "-version"]
                    == "v1.37"
            )

        ' > /dev/null ||
        fail "Namespace security labels do not match the supported profile"

    echo "PASS: Restricted TaskFlow namespace verified"

}

verify_manifest_image() {

    local FILE="$1"
    local KIND="$2"
    local IMAGE="$3"

    jq -e \
        --arg KIND "$KIND" \
        --arg IMAGE "$IMAGE" '

        any(
            .[];

            .kind == $KIND

            and

            .spec.template.spec.containers[0].image == $IMAGE
        )

    ' "$TMP_DIR/$FILE.json" > /dev/null ||
        fail "Approved image mismatch: $FILE"

    echo "PASS: $FILE uses approved immutable image"

}

configmap_checksum() {

    local FILE="$1"
    local KEY="$2"

    jq -ej \
        --arg KEY "$KEY" \
        '.[0].data[$KEY]' \
        "$TMP_DIR/$FILE.json" |
        sha256sum |
        awk '{print $1}'

}

verify_source_file() {

    local CONFIGMAP="$1"
    local SOURCE="$2"

    local EXPECTED
    local ACTUAL

    EXPECTED="$(sha256sum "$SOURCE" | awk '{print $1}')"

    ACTUAL="$(configmap_checksum \
        "$CONFIGMAP" \
        "$(basename "$SOURCE")")"

    [[ "$EXPECTED" == "$ACTUAL" ]] ||
        fail "Initialization source mismatch: $SOURCE"

    echo "PASS: ConfigMap matches $SOURCE"

}

create_manifest() {

    local FILE="$1"

    echo "Validating: $FILE"

    "${K[@]}" create \
        --dry-run=server \
        -f "$ROOT/$FILE"

    echo "Creating: $FILE"

    "${K[@]}" create \
        -f "$ROOT/$FILE"

}

wait_for_job() {

    local JOB="$1"
    local STATE
    local DEADLINE=$((SECONDS + 210))

    while (( SECONDS < DEADLINE )); do

        STATE="$("${K[@]}" -n "$NS" get job "$JOB" -o json |
            jq -r '

                if any(
                    .status.conditions[]?;
                    .type == "Complete" and .status == "True"
                ) then
                    "Complete"

                elif any(
                    .status.conditions[]?;
                    .type == "Failed" and .status == "True"
                ) then
                    "Failed"

                else
                    "Running"
                end

            ')"

        echo "$JOB: $STATE"

        case "$STATE" in

            Complete)
                echo "PASS: $JOB completed"
                return 0
                ;;

            Failed)
                "${K[@]}" -n "$NS" get job "$JOB"

                "${K[@]}" -n "$NS" get pods \
                    -l "batch.kubernetes.io/job-name=$JOB"

                fail "$JOB failed; resources retained for investigation"
                ;;

        esac

        sleep 3

    done

    fail "$JOB completion timed out; resources retained for investigation"

}

run_verifier() {

    local -a ARGS=()

    if [[ "$SEED_DEMO" -eq 1 ]]; then
        ARGS+=(--require-demo-seed)
    fi

    "$VERIFY" "${ARGS[@]}"

}

echo "===== TASKFLOW KUBERNETES DEPLOYMENT AUTOMATION ====="

date -u

echo "Deployment mode: $MODE"

echo "Demonstration seed requested: $SEED_DEMO"

echo
echo "===== VERIFY APPROVED APPLICATION RELEASE ====="

REVISION="$(jq -er '.sourceRevision' "$LOCK")"

git diff --exit-code "$REVISION" HEAD -- app

[[ -z "$(git status --porcelain -- app)" ]] ||
    fail "Application source has local modifications"

DB_IMAGE="$(jq -er '.images.database' "$LOCK")"

BACKEND_IMAGE="$(jq -er '.images.backend' "$LOCK")"

FRONTEND_IMAGE="$(jq -er '.images.frontend' "$LOCK")"

[[ "$DB_IMAGE" =~ ^ghcr\.io/dennysallu/taskflow-postgres@sha256:[a-f0-9]{64}$ ]] ||
    fail "Invalid database image reference"

[[ "$BACKEND_IMAGE" =~ ^ghcr\.io/dennysallu/taskflow-backend@sha256:[a-f0-9]{64}$ ]] ||
    fail "Invalid backend image reference"

[[ "$FRONTEND_IMAGE" =~ ^ghcr\.io/dennysallu/taskflow-frontend@sha256:[a-f0-9]{64}$ ]] ||
    fail "Invalid frontend image reference"

echo "PASS: Approved application source and image references verified"

echo
echo "===== VERIFY SUPPORTED K3S CLUSTER PROFILE ====="

EXPECTED_VERSION="$(cat \
    "$ROOT/kubernetes/cluster/k3s/version.txt")"

"${K[@]}" get nodes -o json |
    jq -e \
        --arg VERSION "$EXPECTED_VERSION" '

        (.items | length) == 1

        and

        all(
            .items[];

            .status.nodeInfo.kubeletVersion == $VERSION

            and

            .status.nodeInfo.architecture == "amd64"

            and

            any(
                .status.conditions[]?;
                .type == "Ready" and .status == "True"
            )
        )

    ' > /dev/null ||
    fail "Unsupported or unhealthy Kubernetes cluster"

sudo cmp -s \
    "$ROOT/kubernetes/cluster/k3s/config.yaml" \
    /etc/rancher/k3s/config.yaml ||
    fail "Live K3s configuration differs from repository profile"

[[ "$("${K[@]}" get --raw='/readyz')" == "ok" ]] ||
    fail "Kubernetes API server is not ready"

ENCRYPTION_STATUS="$(sudo /usr/local/bin/k3s secrets-encrypt status)"

grep -Fq "Encryption Status: Enabled" <<< "$ENCRYPTION_STATUS" ||
    fail "Kubernetes Secrets encryption is not enabled"

echo "PASS: Supported K3s profile and API readiness verified"
echo "PASS: Kubernetes Secrets encryption enabled"

echo
echo "===== VERIFY CLUSTER DNS AND STORAGE PREREQUISITES ====="

"${K[@]}" -n kube-system get service kube-dns -o json |
    jq -e '

        .spec.clusterIP == "10.43.0.10"

        and

        .spec.selector["k8s-app"] == "kube-dns"

    ' > /dev/null ||
    fail "CoreDNS Service configuration does not match Nginx requirements"

"${K[@]}" -n kube-system get configmap coredns \
    -o jsonpath='{.data.Corefile}' |
    grep -Eq '^[[:space:]]*kubernetes[[:space:]]+cluster\.local([[:space:]]|$)' ||
    fail "Unsupported Kubernetes DNS domain"

"${K[@]}" -n kube-system rollout status \
    deployment/coredns \
    --timeout=60s

"${K[@]}" get storageclass local-path -o json |
    jq -e '

        .provisioner == "rancher.io/local-path"

        and

        .volumeBindingMode == "WaitForFirstConsumer"

        and

        .reclaimPolicy == "Delete"

    ' > /dev/null ||
    fail "Unsupported local-path StorageClass configuration"

echo "PASS: Required Kubernetes DNS and storage profile verified"

echo
echo "===== VALIDATE REPOSITORY MANIFESTS ====="

for FILE in "${MANIFESTS[@]}"; do

    test -s "$ROOT/$FILE"

    NAME="$(basename "$FILE" .yaml)"

    "${K[@]}" create \
        --dry-run=client \
        -f "$ROOT/$FILE" \
        -o json |
        jq -s '

            [
                .[] |

                if .kind == "List"
                then .items[]
                else .
                end
            ]

        ' > "$TMP_DIR/$NAME.json"

    jq -e \
        --arg NS "$NS" '

        length > 0

        and

        all(
            .[];

            if .kind == "Namespace"

            then .metadata.name == $NS

            else .metadata.namespace == $NS

            end
        )

    ' "$TMP_DIR/$NAME.json" > /dev/null ||
        fail "Unexpected manifest namespace: $FILE"

    echo "PASS: $FILE validated"

done

echo
echo "===== VERIFY MANIFEST IMAGE INTEGRITY ====="

verify_manifest_image \
    database StatefulSet "$DB_IMAGE"

verify_manifest_image \
    backend Deployment "$BACKEND_IMAGE"

verify_manifest_image \
    frontend Deployment "$FRONTEND_IMAGE"

verify_manifest_image \
    database-bootstrap Job "$DB_IMAGE"

verify_manifest_image \
    database-migration Job "$BACKEND_IMAGE"

verify_manifest_image \
    database-seed Job "$BACKEND_IMAGE"

for JOB in database-bootstrap database-migration database-seed; do

    jq -e \
        --arg IMAGE "$DB_IMAGE" '

        .[0].spec.template.spec.initContainers |

        length == 1

        and

        .[0].name == "wait-for-postgresql"

        and

        .[0].image == $IMAGE

    ' "$TMP_DIR/$JOB.json" > /dev/null ||
        fail "Database readiness configuration mismatch: $JOB"

    echo "PASS: $JOB uses approved readiness init container"

done

echo
echo "===== VERIFY ORIGINAL INITIALIZATION SOURCE INTEGRITY ====="

verify_source_file \
    database-bootstrap-configmap \
    app/database/bootstrap/bootstrap.sh

verify_source_file \
    database-bootstrap-configmap \
    app/database/bootstrap/001_application_role.sql

verify_source_file \
    database-migration-configmap \
    app/database/migrations/001_initial_schema.sql

verify_source_file \
    database-seed-configmap \
    app/database/seeds/001_demo_data.sql

echo
echo "===== VERIFY FRONTEND CONFIGURATION INTEGRITY ====="

NGINX_CHECKSUM="$(configmap_checksum \
    frontend-configmap default.conf)"

FRONTEND_CHECKSUM="$(jq -er '

    .[] |

    select(.kind == "Deployment") |

    .spec.template.metadata.annotations[
        "checksum/nginx-config"
    ]

' "$TMP_DIR/frontend.json")"

[[ "$NGINX_CHECKSUM" == "$FRONTEND_CHECKSUM" ]] ||
    fail "Frontend configuration checksum mismatch"

echo "PASS: Nginx ConfigMap and Deployment checksum match"

echo
echo "===== ASSESS CURRENT DEPLOYMENT STATE ====="

NAMESPACE_EXISTS="$("${K[@]}" get namespace "$NS" \
    --ignore-not-found \
    -o name)"

STATE="fresh"

RESOURCES=""
SECRETS=""

if [[ -n "$NAMESPACE_EXISTS" ]]; then

    verify_namespace

    RESOURCES="$("${K[@]}" -n "$NS" get \
        deployments,statefulsets,daemonsets,replicasets,jobs,cronjobs,pods,services,persistentvolumeclaims,networkpolicies,configmaps \
        -o name |
        awk 'NF && $0 != "configmap/kube-root-ca.crt"')"

    SECRETS="$("${K[@]}" -n "$NS" get secrets \
        -o name |
        sort)"

    if [[ -n "$RESOURCES" ]]; then

        REQUIRED_RESOURCES=(
            statefulset.apps/taskflow-db
            deployment.apps/taskflow-backend
            deployment.apps/taskflow-frontend
            persistentvolumeclaim/postgres-data-taskflow-db-0
            job.batch/taskflow-db-bootstrap
            job.batch/taskflow-db-migrate
            service/taskflow-db
            service/taskflow-backend
            service/taskflow-frontend
        )

        for RESOURCE in "${REQUIRED_RESOURCES[@]}"; do

            grep -Fxq "$RESOURCE" <<< "$RESOURCES" ||
                fail "Partial deployment detected; missing $RESOURCE"

        done

        STATE="existing"

    fi

fi

EXPECTED_SECRETS=$'secret/taskflow-postgres-admin\nsecret/taskflow-postgres-app'

if [[ "$STATE" == "fresh" ]]; then

    "${K[@]}" get pv -o json |
        jq -e \
            --arg NS "$NS" '

            all(
                .items[];

                (.spec.claimRef.namespace // "") != $NS
            )

        ' > /dev/null ||
        fail "Existing persistent storage claim detected; refusing fresh deployment"

    [[ -z "$SECRETS" || "$SECRETS" == "$EXPECTED_SECRETS" ]] ||
        fail "Partial or unexpected Secret configuration detected"

else

    for SECRET in \
        secret/taskflow-postgres-admin \
        secret/taskflow-postgres-app; do

        grep -Fxq "$SECRET" <<< "$SECRETS" ||
            fail "Existing deployment missing $SECRET; refusing credential regeneration"

    done

fi

echo "Detected deployment state: $STATE"

echo
echo "===== DEPLOYMENT EXECUTION PLAN ====="

if [[ "$STATE" == "existing" ]]; then

    echo "Existing TaskFlow deployment detected."
    echo "Action: Run application verification only."
    echo "No workloads, Jobs, Secrets or storage will be recreated."

else

    echo "Fresh TaskFlow deployment detected."
    echo "1. Create or verify restricted namespace"
    echo "2. Provision database credentials securely"
    echo "3. Create application ConfigMaps"
    echo "4. Establish NetworkPolicies"
    echo "5. Deploy PostgreSQL and wait for readiness"
    echo "6. Execute database bootstrap Job"
    echo "7. Execute database migration Job"

    if [[ "$SEED_DEMO" -eq 1 ]]; then
        echo "8. Execute optional demonstration seed Job"
    else
        echo "8. Skip optional demonstration seed Job"
    fi

    echo "9. Deploy backend and wait for rollout"
    echo "10. Deploy frontend and wait for rollout"
    echo "11. Execute complete application verifier"

fi

if [[ "$MODE" == "plan" ]]; then

    echo
    echo "===== DEPLOYMENT PLAN ACCEPTANCE ====="

    echo "PASS: Deployment prerequisites validated"
    echo "PASS: Deployment state assessed"
    echo "PASS: No Kubernetes resources modified"

    exit 0

fi

if [[ "$STATE" == "existing" ]]; then

    echo
    echo "===== VERIFY EXISTING DEPLOYMENT ====="

    run_verifier

    echo
    echo "===== EXISTING DEPLOYMENT ACCEPTANCE ====="

    echo "PASS: Existing application verified"
    echo "PASS: Existing credentials and storage preserved"
    echo "PASS: No resources recreated"

    exit 0

fi

echo
echo "===== EXECUTE ORDERED FRESH DEPLOYMENT ====="

if [[ -z "$NAMESPACE_EXISTS" ]]; then

    create_manifest kubernetes/base/namespace.yaml

fi

verify_namespace

echo
echo "===== PROVISION DATABASE CREDENTIALS ====="

bash "$PROVISION_SECRETS"

echo
echo "===== CREATE CONFIGURATION AND NETWORK SECURITY ====="

create_manifest kubernetes/base/configmaps.yaml

create_manifest kubernetes/base/network-policies.yaml

echo
echo "===== DEPLOY POSTGRESQL ====="

create_manifest kubernetes/base/database.yaml

"${K[@]}" -n "$NS" rollout status \
    statefulset/taskflow-db \
    --timeout=180s

"${K[@]}" -n "$NS" wait \
    --for=condition=Ready \
    pod/taskflow-db-0 \
    --timeout=120s

echo
echo "===== EXECUTE DATABASE BOOTSTRAP ====="

create_manifest \
    kubernetes/jobs/database-bootstrap-configmap.yaml

create_manifest \
    kubernetes/jobs/database-bootstrap.yaml

wait_for_job taskflow-db-bootstrap

echo
echo "===== EXECUTE DATABASE MIGRATION ====="

create_manifest \
    kubernetes/jobs/database-migration-configmap.yaml

create_manifest \
    kubernetes/jobs/database-migration.yaml

wait_for_job taskflow-db-migrate

if [[ "$SEED_DEMO" -eq 1 ]]; then

    echo
    echo "===== EXECUTE OPTIONAL DATABASE SEED ====="

    create_manifest \
        kubernetes/jobs/database-seed-configmap.yaml

    create_manifest \
        kubernetes/jobs/database-seed.yaml

    wait_for_job taskflow-db-seed

else

    echo "INFO: Optional demonstration seed not requested"

fi

echo
echo "===== DEPLOY BACKEND ====="

create_manifest kubernetes/base/backend.yaml

"${K[@]}" -n "$NS" rollout status \
    deployment/taskflow-backend \
    --timeout=180s

echo
echo "===== DEPLOY FRONTEND ====="

create_manifest kubernetes/base/frontend-configmap.yaml

create_manifest kubernetes/base/frontend.yaml

"${K[@]}" -n "$NS" rollout status \
    deployment/taskflow-frontend \
    --timeout=180s

echo
echo "===== EXECUTE FINAL APPLICATION ACCEPTANCE ====="

run_verifier

echo
echo "===== FRESH TASKFLOW DEPLOYMENT ACCEPTANCE ====="

echo "PASS: Ordered application deployment completed"
echo "PASS: Approved immutable images retained"
echo "PASS: Required initialization Jobs completed"
echo "PASS: Network security and persistent storage established"
echo "PASS: Final application verification successful"

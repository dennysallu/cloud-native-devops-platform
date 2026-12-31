#!/usr/bin/env bash

set -euo pipefail
umask 077

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

cd "$ROOT"

CHART="helm/taskflow"
VERSION="$(cat helm/tooling/version.txt)"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TMP_DIR"' EXIT

echo "===== TASKFLOW HELM CI VALIDATION ====="

date -u

echo
echo "===== VERIFY HELM VERSION ====="

test "$(helm version --template '{{.Version}}')" = "$VERSION"

helm version

echo "PASS: Approved Helm version verified"

echo
echo "===== VALIDATE AUTOMATION SCRIPT SYNTAX ====="

for SCRIPT in scripts/helm/*.sh scripts/ci/validate-helm.sh; do

    bash -n "$SCRIPT"

    echo "PASS: $SCRIPT"

done

echo
echo "===== VERIFY DATABASE SOURCE CONSISTENCY ====="

bash scripts/helm/verify-database-assets.sh

echo
echo "===== VALIDATE CHART PROFILES AND LIFECYCLE STAGES ====="

COUNT=0

for PROFILE in standard kodebox; do

    VALUES=()

    if [[ "$PROFILE" == "kodebox" ]]; then
        VALUES=(-f "$CHART/values-kodebox.yaml")
    fi

    for STAGE in foundation bootstrap migration seed application; do

        echo
        echo "Profile: $PROFILE | Stage: $STAGE"

        OPTIONS=(
            "${VALUES[@]}"
            --set "lifecycle.stage=$STAGE"
            --set initialization.demoSeed.enabled=true
        )

        helm lint "$CHART" \
            --strict \
            "${OPTIONS[@]}"

        OUTPUT="$TMP_DIR/${PROFILE}-${STAGE}.yaml"

        helm template taskflow "$CHART" \
            --namespace taskflow-helm \
            "${OPTIONS[@]}" \
            > "$OUTPUT"

        test -s "$OUTPUT"

        COUNT=$((COUNT + 1))

        echo "PASS: $PROFILE / $STAGE"

    done

done

test "$COUNT" -eq 10

echo
echo "===== VERIFY DEFAULT NON-SEEDED CONFIGURATION ====="

helm lint "$CHART" \
    --strict \
    --set lifecycle.stage=application

helm template taskflow "$CHART" \
    --namespace taskflow-helm \
    --set lifecycle.stage=application \
    > "$TMP_DIR/application-no-seed.yaml"

test -s "$TMP_DIR/application-no-seed.yaml"

echo "PASS: Default non-seeded configuration validated"

echo
echo "===== PACKAGE HELM CHART ====="

helm package "$CHART" \
    --destination "$TMP_DIR"

PACKAGES=("$TMP_DIR"/taskflow-*.tgz)

test "${#PACKAGES[@]}" -eq 1
test -s "${PACKAGES[0]}"

PACKAGE="${PACKAGES[0]}"

helm show chart "$PACKAGE"

sha256sum "$PACKAGE"

echo "PASS: Helm chart packaged successfully"

echo
echo "===== VERIFY PACKAGED CHART RENDERING ====="

helm template taskflow "$PACKAGE" \
    --namespace taskflow-helm \
    -f "$CHART/values-kodebox.yaml" \
    --set lifecycle.stage=application \
    --set initialization.demoSeed.enabled=true \
    > "$TMP_DIR/packaged-application.yaml"

cmp "$TMP_DIR/kodebox-application.yaml" \
    "$TMP_DIR/packaged-application.yaml"

echo "PASS: Packaged and source chart rendering identical"

echo
echo "===== FINAL ACCEPTANCE SUMMARY ====="

echo "PASS: Approved Helm version verified"
echo "PASS: Automation script syntax validated"
echo "PASS: Database source consistency verified"
echo "PASS: Profile and lifecycle validations: $COUNT/10"
echo "PASS: Default non-seeded configuration validated"
echo "PASS: Helm chart packaging verified"
echo "PASS: Packaged chart rendering verified"

date -u

echo
echo "PASS: TaskFlow Helm CI validation completed"

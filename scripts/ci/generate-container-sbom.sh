#!/usr/bin/env bash

set -euo pipefail

: "${COMPONENT:?Missing component}"
: "${IMAGE_ID:?Missing image ID}"
: "${GITHUB_SHA:?Missing source revision}"
: "${GITHUB_REPOSITORY:?Missing source repository}"
: "${SBOM_DIR:?Missing SBOM directory}"

umask 077

case "$COMPONENT" in
    frontend|backend|database) ;;
    *)
        echo "ERROR: Unsupported component"
        exit 1
        ;;
esac

IMAGE="taskflow-${COMPONENT}:${GITHUB_SHA}"

ACTUAL_ID="$(docker image inspect "$IMAGE" \
    --format '{{.Id}}')"

test "$ACTUAL_ID" = "$IMAGE_ID"

mkdir -p "$SBOM_DIR"

REPORT="$SBOM_DIR/taskflow-${COMPONENT}.cdx.json"

echo "===== GENERATE CONTAINER SBOM ====="
echo "Component: $COMPONENT"
echo "Image ID: $IMAGE_ID"
echo "Source revision: $GITHUB_SHA"

trivy image \
    --image-src docker \
    --format cyclonedx \
    --parallel 2 \
    --timeout 10m \
    --output "$REPORT" \
    "$IMAGE"

test -s "$REPORT"

echo "===== VALIDATE SBOM STRUCTURE AND IDENTITY ====="

jq -e \
    --arg id "$IMAGE_ID" \
    --arg revision "$GITHUB_SHA" \
    --arg source "https://github.com/${GITHUB_REPOSITORY}" '
    .bomFormat == "CycloneDX" and
    .specVersion == "1.7" and
    .metadata.component.type == "container" and
    (.components | type == "array" and length > 0) and
    (.metadata.component.properties |
        any(.name == "aquasecurity:trivy:ImageID"
            and .value == $id)) and
    (.metadata.component.properties |
        any(.name == "aquasecurity:trivy:Labels:org.opencontainers.image.revision"
            and .value == $revision)) and
    (.metadata.component.properties |
        any(.name == "aquasecurity:trivy:Labels:org.opencontainers.image.source"
            and .value == $source))
' "$REPORT" > /dev/null

test "$(docker image inspect "$IMAGE" \
    --format '{{.Id}}')" = "$IMAGE_ID"

echo "===== GENERATE SBOM CHECKSUM ====="

(
    cd "$SBOM_DIR"

    sha256sum "taskflow-${COMPONENT}.cdx.json" \
        > checksums.sha256

    sha256sum -c checksums.sha256
)

COUNT="$(jq '.components | length' "$REPORT")"

echo "Format: CycloneDX 1.7"
echo "Inventory components: $COUNT"
echo "PASS: SBOM generation and validation completed"

if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    {
        echo "## Software Bill of Materials - ${COMPONENT}"
        echo ""
        echo "| Property | Value |"
        echo "|---|---|"
        echo "| Format | CycloneDX 1.7 |"
        echo "| Inventory components | $COUNT |"
        echo "| Image ID | \`$IMAGE_ID\` |"
        echo "| Source revision | \`$GITHUB_SHA\` |"
        echo "| Structural and identity validation | PASS |"
        echo "| Checksum verification | PASS |"
    } >> "$GITHUB_STEP_SUMMARY"
fi

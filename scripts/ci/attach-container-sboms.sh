#!/usr/bin/env bash

set -euo pipefail

: "${GITHUB_SHA:?Missing source revision}"
: "${GITHUB_REPOSITORY:?Missing repository}"
: "${GITHUB_STEP_SUMMARY:?Missing step summary}"
: "${SBOM_ARTIFACT_DIR:?Missing SBOM artifact directory}"

OWNER="${GITHUB_REPOSITORY%%/*}"
OWNER="${OWNER,,}"

MEDIA_TYPE="application/vnd.cyclonedx+json"

COMPONENTS=(frontend backend database)

TMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TMP_DIR"' EXIT

{
    echo "## Registry-attached Software Bills of Materials"
    echo ""
    echo "| Component | Inventory | Attachment verification |"
    echo "|---|---:|---|"
} >> "$GITHUB_STEP_SUMMARY"

for COMPONENT in "${COMPONENTS[@]}"; do

    echo
    echo "===== ATTACH SBOM: ${COMPONENT} ====="

    DIR="${SBOM_ARTIFACT_DIR}/sbom-${COMPONENT}-${GITHUB_SHA}"
    FILE="taskflow-${COMPONENT}.cdx.json"
    REPORT="$DIR/$FILE"

    (
        cd "$DIR"
        sha256sum -c checksums.sha256
    )

    if [[ "$COMPONENT" == "database" ]]; then
        PACKAGE="taskflow-postgres"
    else
        PACKAGE="taskflow-${COMPONENT}"
    fi

    REMOTE="ghcr.io/${OWNER}/${PACKAGE}"
    TAG="${REMOTE}:sha-${GITHUB_SHA}"

    LOCAL_IMAGE="taskflow-${COMPONENT}:${GITHUB_SHA}"

    IMAGE_ID="$(docker image inspect "$LOCAL_IMAGE" \
        --format '{{.Id}}')"

    DIGEST_REF="$(docker image inspect "$TAG" \
        --format '{{range .RepoDigests}}{{println .}}{{end}}' |
        grep -F "${REMOTE}@" | head -n 1)"

    DIGEST="${DIGEST_REF##*@}"

    [[ "$DIGEST" =~ ^sha256:[a-f0-9]{64}$ ]]

    docker pull "$DIGEST_REF"

    test "$(docker image inspect "$DIGEST_REF" \
        --format '{{.Id}}')" = "$IMAGE_ID"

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

    echo "Subject image: $DIGEST_REF"
    echo "PASS: SBOM matches published image identity"

    ATTACH_RESULT="$TMP_DIR/${COMPONENT}-attach.json"

    (
        cd "$DIR"

        oras attach \
            --artifact-type "$MEDIA_TYPE" \
            --format json \
            "$DIGEST_REF" \
            "${FILE}:${MEDIA_TYPE}"
    ) > "$ATTACH_RESULT"

    ATTACH_DIGEST="$(jq -er '.digest' "$ATTACH_RESULT")"

    [[ "$ATTACH_DIGEST" =~ ^sha256:[a-f0-9]{64}$ ]]

    ATTACH_REF="${REMOTE}@${ATTACH_DIGEST}"

    echo "SBOM artifact: $ATTACH_REF"

    echo "===== VERIFY ATTACHMENT MANIFEST ====="

    oras manifest fetch "$ATTACH_REF" \
        > "$TMP_DIR/${COMPONENT}-manifest.json"

    jq -e \
        --arg digest "$DIGEST" \
        --arg type "$MEDIA_TYPE" '
        .subject.digest == $digest and
        .artifactType == $type
    ' "$TMP_DIR/${COMPONENT}-manifest.json" > /dev/null

    echo "===== DISCOVER ATTACHED SBOM ====="

    oras discover \
        --artifact-type "$MEDIA_TYPE" \
        --format json \
        "$DIGEST_REF" \
        > "$TMP_DIR/${COMPONENT}-discovery.json"

    jq -e --arg digest "$ATTACH_DIGEST" '
        any(.. | objects; .digest? == $digest)
    ' "$TMP_DIR/${COMPONENT}-discovery.json" > /dev/null

    echo "===== RETRIEVE AND VERIFY SBOM CONTENT ====="

    RETRIEVED="$TMP_DIR/retrieved-${COMPONENT}"

    mkdir -p "$RETRIEVED"

    oras pull "$ATTACH_REF" \
        --output "$RETRIEVED"

    cmp "$REPORT" "$RETRIEVED/$FILE"

    COUNT="$(jq '.components | length' "$REPORT")"

    echo "Inventory components: $COUNT"
    echo "PASS: Registry subject digest verified"
    echo "PASS: SBOM discovery verified"
    echo "PASS: Retrieved SBOM matches original report"

    printf '| %s | %s | PASS |\n' \
        "$COMPONENT" "$COUNT" >> "$GITHUB_STEP_SUMMARY"

done

echo
echo "PASS: All three SBOM attachments verified"

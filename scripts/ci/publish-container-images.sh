#!/usr/bin/env bash

set -euo pipefail

: "${GITHUB_SHA:?Missing source revision}"
: "${GITHUB_REPOSITORY:?Missing repository}"
: "${GITHUB_STEP_SUMMARY:?Missing step summary}"
: "${IMAGE_ARTIFACT_DIR:?Missing image artifact directory}"

REGISTRY="ghcr.io"
OWNER="${GITHUB_REPOSITORY%%/*}"
OWNER="${OWNER,,}"

COMPONENTS=(frontend backend database)

declare -A IMAGE_IDS
declare -A REMOTE_IMAGES

echo "===== LOAD AND VERIFY ALL APPROVED IMAGES ====="

for COMPONENT in "${COMPONENTS[@]}"; do
    DIR="${IMAGE_ARTIFACT_DIR}/approved-image-${COMPONENT}-${GITHUB_SHA}"

    (
        cd "$DIR"
        sha256sum -c checksums.sha256
    )

    EXPECTED_ID="$(cat "$DIR/image-id.txt")"

    [[ "$EXPECTED_ID" =~ ^sha256:[a-f0-9]{64}$ ]]

    docker image load --input "$DIR/image.tar"

    LOCAL_IMAGE="taskflow-${COMPONENT}:${GITHUB_SHA}"

    ACTUAL_ID="$(docker image inspect "$LOCAL_IMAGE" \
        --format '{{.Id}}')"

    PLATFORM="$(docker image inspect "$LOCAL_IMAGE" \
        --format '{{.Os}}/{{.Architecture}}')"

    REVISION="$(docker image inspect "$LOCAL_IMAGE" \
        --format '{{index .Config.Labels "org.opencontainers.image.revision"}}')"

    SOURCE="$(docker image inspect "$LOCAL_IMAGE" \
        --format '{{index .Config.Labels "org.opencontainers.image.source"}}')"

    test "$ACTUAL_ID" = "$EXPECTED_ID"
    test "$PLATFORM" = "linux/amd64"
    test "$REVISION" = "$GITHUB_SHA"
    test "$SOURCE" = "https://github.com/${GITHUB_REPOSITORY}"

    IMAGE_IDS["$COMPONENT"]="$ACTUAL_ID"

    if [[ "$COMPONENT" == "database" ]]; then
        PACKAGE="taskflow-postgres"
    else
        PACKAGE="taskflow-${COMPONENT}"
    fi

    REMOTE_IMAGES["$COMPONENT"]="${REGISTRY}/${OWNER}/${PACKAGE}"

    echo "PASS: ${COMPONENT} image identity verified"
done

echo "===== PUBLISH APPROVED IMAGES ====="

{
    echo "## Published container images"
    echo ""
    echo "Source revision: \`${GITHUB_SHA}\`"
    echo ""
    echo "| Component | Image digest |"
    echo "|---|---|"
} >> "$GITHUB_STEP_SUMMARY"

for COMPONENT in "${COMPONENTS[@]}"; do
    REMOTE="${REMOTE_IMAGES[$COMPONENT]}"
    TAG="${REMOTE}:sha-${GITHUB_SHA}"

    docker image tag "${IMAGE_IDS[$COMPONENT]}" "$TAG"

    docker image push "$TAG"

    DIGEST_REF="$(docker image inspect "$TAG" \
        --format '{{range .RepoDigests}}{{println .}}{{end}}' |
        grep -F "${REMOTE}@" | head -n 1)"

    DIGEST="${DIGEST_REF##*@}"

    [[ "$DIGEST" =~ ^sha256:[a-f0-9]{64}$ ]]

    docker pull "$DIGEST_REF"

    PUBLISHED_ID="$(docker image inspect "$DIGEST_REF" \
        --format '{{.Id}}')"

    test "$PUBLISHED_ID" = "${IMAGE_IDS[$COMPONENT]}"

    echo "PASS: Published image identity verified"
    echo "Tag: $TAG"
    echo "Digest: $DIGEST_REF"

    printf '| %s | `%s` |\n' \
        "$COMPONENT" "$DIGEST_REF" >> "$GITHUB_STEP_SUMMARY"
done

echo "PASS: All approved container images published"

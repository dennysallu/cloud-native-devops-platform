#!/usr/bin/env bash

set -euo pipefail

: "${GITHUB_SHA:?Missing source revision}"
: "${GITHUB_REPOSITORY:?Missing repository}"
: "${GITHUB_STEP_SUMMARY:?Missing step summary}"
: "${GITHUB_EVENT_NAME:?Missing event name}"
: "${GITHUB_REF:?Missing Git reference}"
: "${ACTIONS_ID_TOKEN_REQUEST_URL:?Missing OIDC request URL}"
: "${ACTIONS_ID_TOKEN_REQUEST_TOKEN:?Missing OIDC request token}"

test "$GITHUB_EVENT_NAME" = "push"
test "$GITHUB_REF" = "refs/heads/main"

OWNER="${GITHUB_REPOSITORY%%/*}"
OWNER="${OWNER,,}"

ISSUER="https://token.actions.githubusercontent.com"
IDENTITY="https://github.com/${GITHUB_REPOSITORY}/.github/workflows/ci.yaml@refs/heads/main"

COMPONENTS=(frontend backend database)

declare -A SIGNING_TARGETS

echo "===== VERIFY SIGNING TARGETS ====="

for COMPONENT in "${COMPONENTS[@]}"; do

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

    DIGEST="$(oras manifest fetch --descriptor "$TAG" |
        jq -er '.digest')"

    [[ "$DIGEST" =~ ^sha256:[a-f0-9]{64}$ ]]

    IMAGE="${REMOTE}@${DIGEST}"

    docker pull "$IMAGE"

    test "$(docker image inspect "$IMAGE" \
        --format '{{.Id}}')" = "$IMAGE_ID"

    test "$(docker image inspect "$IMAGE" \
        --format '{{index .Config.Labels "org.opencontainers.image.revision"}}')" \
        = "$GITHUB_SHA"

    test "$(docker image inspect "$IMAGE" \
        --format '{{index .Config.Labels "org.opencontainers.image.source"}}')" \
        = "https://github.com/${GITHUB_REPOSITORY}"

    SIGNING_TARGETS["$COMPONENT"]="$IMAGE"

    echo "PASS: ${COMPONENT} signing target verified"

done

{
    echo "## Keyless container image signing"
    echo ""
    echo "OIDC issuer: \`${ISSUER}\`"
    echo ""
    echo "Workflow identity: \`${IDENTITY}\`"
    echo ""
    echo "Source revision: \`${GITHUB_SHA}\`"
    echo ""
    echo "| Component | Signed image | Verification |"
    echo "|---|---|---|"
} >> "$GITHUB_STEP_SUMMARY"

for COMPONENT in "${COMPONENTS[@]}"; do

    IMAGE="${SIGNING_TARGETS[$COMPONENT]}"

    echo
    echo "===== KEYLESS SIGNING: ${COMPONENT} ====="
    echo "Image: $IMAGE"

    cosign sign --yes "$IMAGE"

    echo
    echo "===== VERIFY SIGNATURE: ${COMPONENT} ====="

    cosign verify \
        --certificate-identity "$IDENTITY" \
        --certificate-oidc-issuer "$ISSUER" \
        "$IMAGE"

    echo "PASS: Signature and trusted workflow identity verified"

    printf '| %s | `%s` | PASS |\n' \
        "$COMPONENT" "$IMAGE" >> "$GITHUB_STEP_SUMMARY"

done

echo
echo "PASS: All three container images signed and verified"

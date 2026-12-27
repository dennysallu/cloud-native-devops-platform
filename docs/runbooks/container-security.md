# Container Security Operational Runbook

## 1. Purpose

This runbook describes local security validation, CI troubleshooting,
registry verification and maintenance procedures for the
TaskFlow container delivery pipeline.

Execute commands from the repository root unless otherwise stated.

The procedures target the Linux amd64 lab environment.

## 2. Security Tool Installation

The repository provides version-pinned, checksum-verified
installation scripts.

~~~bash
mkdir -p "$HOME/.local/bin"

./scripts/ci/install-gitleaks.sh "$HOME/.local/bin"
./scripts/ci/install-trivy.sh "$HOME/.local/bin"
./scripts/ci/install-oras.sh "$HOME/.local/bin"
./scripts/ci/install-cosign.sh "$HOME/.local/bin"

export PATH="$HOME/.local/bin:$PATH"
~~~

Verify installation:

~~~bash
gitleaks version
trivy --version
oras version
cosign version
~~~

Review the installer versions and pinned checksums before
updating any security tool.

## 3. Repository Security Validation

Confirm the working branch and status:

~~~bash
git status -sb
git log -1 --oneline
~~~

Verify that local application credentials remain ignored:

~~~bash
git check-ignore app/.env
test -z "$(git ls-files app/.env)"
~~~

Do not display the contents of app/.env in public logs or
verification screenshots.

### Scan Git History

~~~bash
gitleaks git \
    --config .gitleaks.toml \
    --log-opts="--all" \
    --redact=100 \
    --exit-code 10 \
    --no-banner \
    .
~~~

### Scan Tracked Source

~~~bash
(
    set -euo pipefail

    SCAN_DIR="$(mktemp -d)"
    trap 'rm -rf -- "$SCAN_DIR"' EXIT

    git archive HEAD | tar -xf - -C "$SCAN_DIR"

    gitleaks dir \
        --config "$PWD/.gitleaks.toml" \
        --redact=100 \
        --exit-code 10 \
        --no-banner \
        "$SCAN_DIR"
)
~~~

### Scan Staged Changes

~~~bash
gitleaks git --staged --redact --exit-code 10 .
~~~

A detected secret requires investigation and remediation.
If a real credential is exposed, revoke or rotate it through
its issuing system. Removing it from the current file is not
sufficient when it remains in Git history.

Do not use ignore rules to bypass legitimate secret findings.

## 4. Dependency Vulnerability Auditing

~~~bash
(
    cd app/frontend
    npm audit --include=dev --audit-level=high
)

(
    cd app/backend
    npm audit --include=dev --audit-level=high
)
~~~

For production dependency inspection:

~~~bash
(
    cd app/frontend
    npm audit --omit=dev
)

(
    cd app/backend
    npm audit --omit=dev
)
~~~

Review affected dependencies, available patched versions and
lockfile changes. After remediation, rerun application tests,
production builds and image vulnerability scans.

Avoid blindly applying npm audit fix --force, since forced
upgrades can introduce incompatible dependency changes.

## 5. Validate the CI Security Implementation

~~~bash
actionlint .github/workflows/ci.yaml

for SCRIPT in scripts/ci/*.sh; do
    bash -n "$SCRIPT"
    shellcheck "$SCRIPT"
done

PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover \
    -s tests \
    -p test_container_security_gate.py \
    -v

git diff --check
~~~

The recorded policy test suite contains 19 tests.

Resolve any static validation failures before committing workflow
or automation changes.

## 6. Local Container Vulnerability Scanning

The following command scans the three images used by the
verified local deployment.

~~~bash
(
    set -euo pipefail
    umask 077

    REPORT_DIR="$HOME/taskflow-security-reports/manual-validation"
    mkdir -p "$REPORT_DIR"

    IMAGES=(
        "taskflow-frontend:2.0.0"
        "taskflow-backend:2.0.0"
        "taskflow-postgres:17-alpine"
    )

    for IMAGE in "${IMAGES[@]}"; do
        COMPONENT="${IMAGE%%:*}"

        IMAGE_ID="$(docker image inspect "$IMAGE" \
            --format '{{.Id}}')"

        REPORT="$REPORT_DIR/${COMPONENT}.json"

        trivy image \
            --image-src docker \
            --scanners vuln \
            --severity UNKNOWN,LOW,MEDIUM,HIGH,CRITICAL \
            --ignore-unfixed=false \
            --exit-code 0 \
            --parallel 2 \
            --timeout 10m \
            --format json \
            --output "$REPORT" \
            "$IMAGE_ID"

        python3 scripts/ci/container-security-gate.py \
            --report "$REPORT" \
            --expected-image-id "$IMAGE_ID"
    done
)
~~~

This command stops at a failed scan or security policy evaluation.
The report remains available for investigation.

The image tags are local deployment references. Verify that the
selected images correspond to the intended release before using
the results for acceptance.

Use a current vulnerability database for routine security
assessment. A fixed database snapshot is useful only for
controlled before-and-after comparisons.

## 7. Container Security Troubleshooting

| Symptom | Investigation |
| --- | --- |
| Gitleaks finding | Identify the affected rule and tracked history |
| npm audit failure | Review advisory and dependency tree |
| Trivy execution failure | Check network, scanner database and image availability |
| Container policy exit 1 | Inspect Critical and High findings |
| Container policy exit 2 | Check report structure and image identity |
| Image metadata mismatch | Verify the intended image and source revision |
| SBOM validation failure | Check inventory and OCI metadata |
| Registry publishing failure | Check job permissions, package access and artifact integrity |
| ORAS attachment failure | Check subject digest, credentials and artifact availability |
| Cosign verification failure | Check image digest, signature existence, identity and issuer |

Never bypass failed verification by disabling the security policy
or using broad certificate identity matching.

## 8. Hardened Docker Compose Operations

Validate Compose configuration without printing resolved secrets:

~~~bash
docker compose --env-file app/.env \
    -f app/compose.yaml config --quiet
~~~

Inspect service health, including one-shot initialization services:

~~~bash
docker compose -f app/compose.yaml ps -a
~~~

Check the Projects API:

~~~bash
curl -fsS -o /dev/null \
    -w 'Projects API: HTTP %{http_code}\n' \
    http://127.0.0.1:8080/api/projects
~~~

Inspect runtime security settings for the long-running services:

~~~bash
for SERVICE in taskflow-frontend taskflow-backend taskflow-db; do
    CONTAINER="$(docker compose -f app/compose.yaml ps -q "$SERVICE")"

    docker inspect "$CONTAINER" \
        --format 'Name={{.Name}} ReadOnly={{.HostConfig.ReadonlyRootfs}} Privileged={{.HostConfig.Privileged}} SecurityOpt={{json .HostConfig.SecurityOpt}} CapDrop={{json .HostConfig.CapDrop}} CapAdd={{json .HostConfig.CapAdd}}'
done
~~~

Check process identity and security status:

~~~bash
for SERVICE in taskflow-frontend taskflow-backend taskflow-db; do
    echo "===== $SERVICE ====="

    docker compose -f app/compose.yaml exec -T "$SERVICE" \
        sh -c 'id; grep -E "^(Uid|Gid|CapEff|NoNewPrivs|Seccomp):" /proc/1/status'
done
~~~

The configured PostgreSQL entrypoint starts with the privileges
needed for initialization before switching to the database user.
Inspect the actual running database process when investigating
privilege behavior rather than assuming docker exec identity
represents the existing server process.

### Deployment and Database Safety

Before modifying the running database or authentication:

1. Preserve a logical database backup and required role definitions.
2. Preserve existing configuration and credential files securely.
3. Verify backup integrity and record the current image references.
4. Test the intended changes using an isolated deployment.
5. Apply the changes during an appropriate maintenance window.
6. Verify application behavior and existing data.
7. Retain a coordinated rollback plan.

Do not run docker compose down -v against a deployment whose
database data must be preserved.

Fresh database initialization variables are not a replacement for
updating authentication configuration in an existing volume.

See the [Docker Compose Runbook](docker-compose.md) for
additional application operational procedures.

## 9. GitHub Actions Security Pipeline

Workflow definition:

[.github/workflows/ci.yaml](../../.github/workflows/ci.yaml)

Workflow executions:

https://github.com/dennysallu/cloud-native-devops-platform/actions

Review the workflow jobs in dependency order:

1. Secret Scanning (Gitleaks).
2. Frontend CI.
3. Backend CI.
4. Docker Build & Security Scan (frontend).
5. Docker Build & Security Scan (backend).
6. Docker Build & Security Scan (database).
7. Publish Approved Images to GHCR.

The final publishing job runs only on a main-branch push after
the required upstream jobs have succeeded.

Pull requests and manual dispatches are validation-only runs.

Download the Trivy and SBOM artifacts before their retention
periods expire if they are required for investigation.

A documentation-only push also matches the current workflow
trigger and can produce another image publication.

## 10. Independent Registry Signature Verification

The following example verifies the recorded signed Phase 4
release using its immutable registry digest references.

~~~bash
(
    set -euo pipefail

    TMP_DIR="$(mktemp -d)"
    trap 'rm -rf -- "$TMP_DIR"' EXIT

    export DOCKER_CONFIG="$TMP_DIR/docker"
    mkdir -p "$DOCKER_CONFIG"

    printf '{"auths":{}}\n' > "$DOCKER_CONFIG/config.json"

    unset DOCKER_AUTH_CONFIG REGISTRY_AUTH_FILE

    IDENTITY="https://github.com/dennysallu/cloud-native-devops-platform/.github/workflows/ci.yaml@refs/heads/main"
    ISSUER="https://token.actions.githubusercontent.com"

    IMAGES=(
        "ghcr.io/dennysallu/taskflow-frontend@sha256:f31cd369c50bf8eab7b380d6a8caa7cc56b4bad2612ba0797cbb2f80e1212e86"
        "ghcr.io/dennysallu/taskflow-backend@sha256:bbcaf1a01c23df99541369ed44b44cc113608ec1aa53402b796ecc72a62efb9b"
        "ghcr.io/dennysallu/taskflow-postgres@sha256:05b0fe3fdaafa1e0afa65a00dd4b8613ad64567dbec505fbb88b1f4f18779ecb"
    )

    for IMAGE in "${IMAGES[@]}"; do
        cosign verify \
            --certificate-identity "$IDENTITY" \
            --certificate-oidc-issuer "$ISSUER" \
            "$IMAGE" > "$TMP_DIR/verification.json"

        jq -e --arg digest "${IMAGE##*@}" '
            type == "array" and length > 0 and
            all(.[]; .critical.image["docker-manifest-digest"] == $digest)
        ' "$TMP_DIR/verification.json" > /dev/null

        echo "PASS: $IMAGE"
    done
)
~~~

Expected result: all three images are cryptographically verified
against the exact expected workflow identity and OIDC issuer.

For a new release, obtain the independently approved registry
digest references and expected source revision from its
successful publishing workflow.

Do not treat a mutable tag alone as an independently trusted
release reference.

## 11. Verify Published Image Metadata

Example using the recorded frontend release:

~~~bash
IMAGE="ghcr.io/dennysallu/taskflow-frontend@sha256:f31cd369c50bf8eab7b380d6a8caa7cc56b4bad2612ba0797cbb2f80e1212e86"

docker pull --platform linux/amd64 "$IMAGE"

docker image inspect "$IMAGE" \
    --format 'Platform={{.Os}}/{{.Architecture}} Revision={{index .Config.Labels "org.opencontainers.image.revision"}} Source={{index .Config.Labels "org.opencontainers.image.source"}}'
~~~

Expected source revision:

~~~text
101ca96b76256879a27fa8fe4529d460fad3983c
~~~

OCI metadata supplements signature verification by providing
release traceability.

The digest should first be obtained through a trusted release
selection process.

## 12. Retrieve and Validate a Registry-Attached SBOM

The following example retrieves the frontend SBOM attached to
the previously verified Phase 4.8 image.

~~~bash
(
    set -euo pipefail
    umask 077

    TMP_DIR="$(mktemp -d)"
    trap 'rm -rf -- "$TMP_DIR"' EXIT

    AUTH_CONFIG="$TMP_DIR/config.json"
    printf '{"auths":{}}\n' > "$AUTH_CONFIG"

    REMOTE="ghcr.io/dennysallu/taskflow-frontend"

    DIGEST="sha256:b6185ea2246699f3b69b15cd9d43eaf52f3e954680dfe1da6c3410ccfa93c32a"

    MEDIA_TYPE="application/vnd.cyclonedx+json"

    ATTACH_DIGEST="$(oras discover \
        --registry-config "$AUTH_CONFIG" \
        --artifact-type "$MEDIA_TYPE" \
        --format json \
        --depth 1 \
        "${REMOTE}@${DIGEST}" |
        jq -er --arg type "$MEDIA_TYPE" '
            [.. | objects |
                select(.artifactType? == $type) |
                .digest |
                select(type == "string")]
            | unique
            | if length == 1 then .[0]
              else error("Unexpected SBOM attachment count")
              end
        ')"

    ATTACH_REF="${REMOTE}@${ATTACH_DIGEST}"

    oras manifest fetch \
        --registry-config "$AUTH_CONFIG" \
        "$ATTACH_REF" > "$TMP_DIR/manifest.json"

    jq -e \
        --arg digest "$DIGEST" \
        --arg type "$MEDIA_TYPE" '
        .subject.digest == $digest and
        .artifactType == $type
    ' "$TMP_DIR/manifest.json" > /dev/null

    mkdir -p "$TMP_DIR/retrieved"

    oras pull \
        --registry-config "$AUTH_CONFIG" \
        --output "$TMP_DIR/retrieved" \
        "$ATTACH_REF"

    FILE="taskflow-frontend.cdx.json"

    LAYER_DIGEST="$(jq -er --arg file "$FILE" '
        [.layers[] |
            select(.annotations["org.opencontainers.image.title"] == $file) |
            .digest]
        | if length == 1 then .[0]
          else error("Unexpected SBOM layer count")
          end
    ' "$TMP_DIR/manifest.json")"

    printf '%s  %s\n' \
        "${LAYER_DIGEST#sha256:}" \
        "$TMP_DIR/retrieved/$FILE" |
        sha256sum -c -

    jq -e '
        .bomFormat == "CycloneDX" and
        .specVersion == "1.7" and
        (.components | type == "array" and length > 0)
    ' "$TMP_DIR/retrieved/$FILE" > /dev/null

    jq '{
        format: .bomFormat,
        specification: .specVersion,
        inventory_components: (.components | length)
    }' "$TMP_DIR/retrieved/$FILE"

    echo "PASS: SBOM subject, content and structure verified"
)
~~~

This historical image predates the Cosign implementation.
Successful SBOM retrieval does not imply that its image is signed.

For subsequent releases, discover the SBOM associated with the
independently verified signed image digest.

If multiple SBOM attachments exist, investigate their identities
instead of arbitrarily selecting one.

## 13. Controlled Security Validation Procedures

Controlled negative tests must be performed using an isolated
branch, disposable image or historical registry reference.

### Secret Detection

Use a synthetic, non-functional test value in an isolated
validation environment.

Confirm that secret scanning rejects the test input and that
dependent jobs do not execute.

Remove the test material and verify recovery. Never merge a
deliberately insecure validation change into main.

### Vulnerability Rejection

Use a disposable container image with a known blocking finding.

Confirm that Trivy generates a report and the policy exits
non-zero. Restore the hardened image definition and rerun
validation.

Do not deploy or publish deliberately vulnerable test images
to the active application environment.

### Signature Rejection

Use an existing signed image with an intentionally incorrect
expected certificate identity or issuer.

Verification must fail.

An independently identified historical unsigned image can also
be used to confirm unsigned image rejection.

Restore the exact trusted identity and issuer and confirm that
the intended signed image verifies successfully.

The historical Phase 4 experiments observed rejection exit
codes of 1 for incorrect trust parameters and 10 for an
unsigned image. Exact command exit codes can vary with versions
and failure conditions.

## 14. Security Maintenance

Regular maintenance responsibilities include:

- Refresh vulnerability data and rescan relevant images.
- Review newly reported advisories.
- Patch dependencies and operating system packages.
- Review custom PostgreSQL and gosu build requirements.
- Update pinned tool releases and verify their checksums.
- Review upstream action and base image references.
- Rerun automated policy and functional tests.
- Publish new approved images rather than altering release contents.
- Verify new image digests, SBOM attachments and signatures.
- Review registry package permissions and workflow permissions.
- Preserve relevant validation evidence.

Current security controls are implemented at build, publication
and independent verification time.

Deployment-time verification and Kubernetes admission
enforcement remain future implementation activities.

## 15. Related Documentation

- [Security Architecture](../architecture/security-architecture.md)
- [Implementation and Validation](../implementation/container-security.md)
- [Continuous Integration Runbook](continuous-integration.md)
- [GitHub Actions Workflow](../../.github/workflows/ci.yaml)
- [Phase 4 Verification Screenshots](../screenshots/04-container-security/)

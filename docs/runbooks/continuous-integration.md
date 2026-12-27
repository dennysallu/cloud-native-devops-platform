# Continuous Integration Operational Runbook

## 1. Purpose

This runbook provides operational procedures for
executing, monitoring, troubleshooting and maintaining
the TaskFlow continuous integration pipeline.

It covers local application validation and remote
workflow execution through GitHub Actions.

## 2. Prerequisites

Local development requirements:

- Git.
- Docker Engine.
- Docker Buildx.
- Bash.
- OpenSSL.
- Internet access for dependency and image downloads.
- Access to the project repository.

Node.js 22 and npm are required when running
application commands directly on the host.

Alternatively, the Node.js Docker image can be used
without installing Node.js on the host.

GitHub Actions operations require appropriate
repository access and workflow permissions.

## 3. Repository Preparation

Navigate to the project repository:

```bash
cd ~/projects/cloud-native-devops-platform
```

Check the current repository state:

```bash
git branch --show-current
git status
git --no-pager log -1 --oneline
```

For normal main branch maintenance, synchronize
the repository after confirming that the working
tree is clean:

```bash
git switch main
git pull --ff-only origin main
```

Do not discard existing local changes merely to
synchronize the repository.

## 4. Local Frontend Validation

The frontend validation process installs dependencies,
executes automated tests and generates a production build.

### 4.1 Container-Based Execution

From the repository root, execute:

```bash
docker run --rm \
  --user "$(id -u):$(id -g)" \
  --env HOME=/tmp \
  --volume "$PWD/app/frontend:/app" \
  --workdir /app \
  node:22-alpine \
  sh -c 'npm ci && npm test && npm run build'
```

This approach avoids requiring a host Node.js installation.

The frontend directory is mounted into the container,
allowing npm to create node_modules and Vite to
generate the dist directory.

The container runs using the current host user's
numeric user and group identifiers to avoid creating
root-owned application files.

### 4.2 Host-Based Execution

If Node.js 22 and npm are installed locally:

```bash
(
  cd app/frontend
  npm ci &&
  npm test &&
  npm run build
)
```

### 4.3 Expected Results

- Dependency installation completes successfully.
- All frontend tests pass.
- No unexpected test failures are reported.
- The production application build succeeds.
- The dist directory is generated.

The Phase 3 baseline contains 765 frontend tests
across 20 test files.

The expected test count may increase as application
features and regression tests are introduced.

## 5. Local Backend Validation

Backend validation uses a reusable integration
test script that provisions an isolated PostgreSQL
environment.

### 5.1 Install Backend Dependencies

From the repository root:

```bash
docker run --rm \
  --user "$(id -u):$(id -g)" \
  --env HOME=/tmp \
  --volume "$PWD/app/backend:/app" \
  --workdir /app \
  node:22-alpine \
  npm ci
```

Installing dependencies inside the same Alpine-based
Node.js environment used by the integration tests
reduces potential native dependency compatibility issues.

### 5.2 Verify Docker Availability

```bash
docker version
docker buildx version
```

Both the Docker client and server must be available.

### 5.3 Execute Backend Automated Tests

```bash
./scripts/ci/backend-integration.sh
```

The script automatically:

1. Generates temporary resource identifiers.
2. Generates independent database passwords.
3. Creates an internal Docker network.
4. Starts PostgreSQL.
5. Waits for database readiness.
6. Bootstraps the application database role.
7. Applies schema migrations.
8. Executes backend automated tests.
9. Attempts temporary resource cleanup.

The script does not require the development
application environment file.

Do not supply production or development database
credentials to the integration test environment.

### 5.4 Expected Results

The verified Phase 3 baseline reports:

| Metric | Expected Result |
| --- | --- |
| Total reported tests | 34 |
| Passed | 34 |
| Failed | 0 |
| Skipped | 0 |
| Script exit code | 0 |
| Temporary resource cleanup | Completed |

Check the script exit code immediately after execution:

```bash
echo $?
```

A non-zero exit code indicates unsuccessful execution.

The reported test count includes the PostgreSQL
integration parent test and its nested subtests.

## 6. Temporary Test Resource Verification

After backend test execution, check for remaining
temporary resources:

```bash
docker ps -a --filter name=taskflow-ci-db-

docker network ls --filter name=taskflow-ci-
```

When no other integration test execution is active,
both commands should report no matching resources.

The existing TaskFlow Docker Compose services and
persistent database volumes must remain unaffected.

Do not remove resources belonging to another
active integration test execution.

## 7. Workflow Static Validation

Validate the GitHub Actions workflow using actionlint:

```bash
docker run --rm \
  --volume "$PWD:/repo:ro" \
  --workdir /repo \
  rhysd/actionlint:latest \
  -color .github/workflows/ci.yaml
```

Validate the backend script syntax:

```bash
bash -n scripts/ci/backend-integration.sh
```

Verify executable permissions:

```bash
test -x scripts/ci/backend-integration.sh \
  && echo "PASS: Script is executable"
```

Check Git whitespace errors:

```bash
git diff --check
git diff --cached --check
```

Static validation detects configuration and syntax
problems but does not guarantee successful execution
on GitHub-hosted runners.

The actionlint image currently uses a mutable tag.

## 8. GitHub Actions Workflow Execution

The workflow is available at:

https://github.com/dennysallu/cloud-native-devops-platform/actions

The workflow name is Continuous Integration.

### 8.1 Automatic Execution

The workflow runs automatically for matching:

- Pushes to main.
- Pull requests targeting main.

The configured path filters are:

- app/**
- scripts/ci/**
- .github/workflows/ci.yaml

Changes outside these paths do not normally trigger
automatic CI execution.

### 8.2 Manual Execution

To execute the workflow manually:

1. Open the GitHub repository.
2. Select the Actions tab.
3. Select Continuous Integration.
4. Select Run workflow.
5. Choose the required branch or reference.
6. Select Run workflow to submit the execution.
7. Open the newly created workflow run.
8. Monitor all jobs until completion.

Verify the selected branch before submitting
manual execution.

Manual dispatch is useful when path filters prevent
automatic execution or when explicit validation is
required.

## 9. Workflow Monitoring

The complete pipeline contains four job executions.

| Job | Purpose |
| --- | --- |
| Frontend CI | Frontend testing and production build |
| Backend CI | Backend and PostgreSQL integration testing |
| Docker Build (frontend) | Frontend image build and inspection |
| Docker Build (backend) | Backend image build and inspection |

Frontend CI and Backend CI can execute in parallel.

The Docker build matrix starts only after both
application validation jobs succeed.

### 9.1 Successful Execution

Verify that:

- Frontend automated tests pass.
- Frontend production compilation succeeds.
- Backend automated tests pass.
- Temporary backend test resources are cleaned up.
- Both Docker image builds succeed.
- Image metadata is reported.
- All four job executions complete successfully.

### 9.2 Failed Execution

When a job fails:

1. Open the failed workflow run.
2. Select the failed job.
3. Expand the failed step.
4. Identify the first meaningful error.
5. Review relevant preceding log entries.
6. Determine whether the failure is related to code,
   dependencies, configuration or infrastructure.
7. Correct the underlying issue.
8. Validate the correction locally where practical.
9. Commit and push the correction.
10. Verify a new successful workflow execution.

Do not repeatedly rerun deterministic test failures
without correcting their underlying cause.

## 10. Docker Image Build Verification

CI images are built for the linux/amd64 platform.

For equivalent local build validation, execute:

```bash
REVISION="$(git rev-parse HEAD)"

docker buildx build \
  --platform linux/amd64 \
  --load \
  --tag "taskflow-frontend:${REVISION}" \
  --label "org.opencontainers.image.revision=${REVISION}" \
  --label "org.opencontainers.image.source=https://github.com/dennysallu/cloud-native-devops-platform" \
  --file app/frontend/Dockerfile \
  app/frontend

docker buildx build \
  --platform linux/amd64 \
  --load \
  --tag "taskflow-backend:${REVISION}" \
  --label "org.opencontainers.image.revision=${REVISION}" \
  --label "org.opencontainers.image.source=https://github.com/dennysallu/cloud-native-devops-platform" \
  --file app/backend/Dockerfile \
  app/backend
```

Use a clean working tree when associating local
images with a committed source revision.

Inspect the resulting images:

```bash
docker image inspect "taskflow-frontend:${REVISION}" \
  --format '{{.Id}} {{.Os}}/{{.Architecture}}'

docker image inspect "taskflow-backend:${REVISION}" \
  --format '{{.Id}} {{.Os}}/{{.Architecture}}'
```

Verify source revision labels:

```bash
docker image inspect "taskflow-frontend:${REVISION}" \
  --format '{{index .Config.Labels "org.opencontainers.image.revision"}}'

docker image inspect "taskflow-backend:${REVISION}" \
  --format '{{index .Config.Labels "org.opencontainers.image.revision"}}'
```

Local image builds do not replace GitHub Actions
execution evidence.

Image inspection does not verify runtime behaviour
or vulnerability status.

## 11. Troubleshooting

### 11.1 Dependency Installation Failure

Possible causes:

- Inconsistent package.json and package-lock.json.
- Network or npm registry availability issues.
- Unsupported Node.js versions.
- Native dependency compatibility issues.

Verify:

```bash
git status --short

docker run --rm node:22-alpine node --version

docker run --rm node:22-alpine npm --version
```

Use npm ci for normal CI dependency installation.

If dependency definitions require modification,
update and review the lockfile intentionally.

Do not delete the committed lockfile as a routine
troubleshooting measure.

### 11.2 Frontend Test Failure

Review the failing test name, assertion and stack trace.

Reproduce the failure locally using the frontend
validation procedure.

Correct the application or test implementation
according to the intended application behaviour.

Do not disable valid tests merely to obtain a
successful workflow result.

### 11.3 Backend Database Readiness Failure

Check Docker availability and identify the
temporary PostgreSQL container:

```bash
docker version

docker ps -a --filter name=taskflow-ci-db-
```

If the relevant container still exists, inspect
its status and logs.

The script normally removes temporary resources
when it exits, so the failed container may no
longer be available for inspection.

Review the workflow logs and reproduce the issue
in an isolated test environment when necessary.

### 11.4 Database Bootstrap or Migration Failure

Review the relevant bootstrap or migration output.

Check:

- Database readiness.
- Temporary database connectivity.
- Bootstrap configuration requirements.
- Migration file validity.
- Database permissions.
- Dependency installation.

Do not modify the existing development database
to resolve an isolated CI database failure.

### 11.5 Backend Integration Test Failure

Review the failing test and associated assertion.

Check whether the failure relates to:

- API response behaviour.
- Request validation.
- Database constraints.
- Database role permissions.
- Query filtering or pagination.
- Dependency compatibility.

If native dependency incompatibility is suspected,
install backend dependencies inside node:22-alpine
before repeating the local test.

### 11.6 Docker Build Failure

Review the failed Dockerfile instruction and
associated build output.

Verify:

- Correct Dockerfile path.
- Correct build context.
- Required application files.
- Dependency lockfile consistency.
- Base image availability.
- Available disk space.
- Target platform compatibility.

Useful diagnostic commands:

```bash
docker buildx version
docker system df
df -h
free -h
```

Do not perform unrestricted Docker pruning as a
routine response to a build failure.

### 11.7 Docker Build Jobs Skipped

Inspect the frontend and backend CI results.

If either application validation job failed,
skipping both downstream image builds is expected.

The dependency gate is functioning as designed.

Resolve the upstream failure and execute the
workflow against the corrected source revision.

### 11.8 Workflow Not Triggered

Check:

- Target branch.
- Workflow event type.
- Changed file paths.
- Workflow availability.
- GitHub Actions repository settings.

For a pull request branch, inspect the file
differences against main:

```bash
git fetch origin

git --no-pager diff --name-status origin/main...HEAD
```

An empty result indicates no net file differences
relative to the merge base.

A pull request can contain commits while having
no remaining file differences.

Use manual workflow dispatch when appropriate.

### 11.9 Workflow Cancellation

A newer workflow execution for the same concurrency
group can cancel an older in-progress execution.

Check whether a newer run exists for the same
GitHub reference before investigating cancellation
as an application failure.

## 12. Temporary Resource Cleanup

The backend integration script automatically attempts
to remove its temporary database container, associated
anonymous volume and internal network.

If cleanup is incomplete:

1. Confirm that no integration test is still using
   the affected resources.
2. Identify the exact temporary container and network.
3. Inspect the resources before removal.
4. Remove only resources belonging to the failed run.
5. Verify that the development application remains healthy.

Use the following command templates only after
replacing the example names with verified resource names:

```bash
docker container inspect taskflow-ci-db-EXAMPLE

docker network inspect taskflow-ci-EXAMPLE

docker rm -fv taskflow-ci-db-EXAMPLE

docker network rm taskflow-ci-EXAMPLE
```

Do not remove TaskFlow development containers or
persistent database volumes.

Avoid unrestricted cleanup commands such as:

```text
docker system prune --all --volumes
docker volume prune
docker compose down -v
```

These commands can remove resources or data that
are unrelated to the CI test execution.

## 13. Controlled CI Failure Validation

Intentional failure testing should be performed on
a dedicated temporary branch, not directly on main.

The Phase 3 validation procedure demonstrated:

1. Creation of a temporary validation branch.
2. Introduction of a deliberately failing frontend test.
3. Pull request-based workflow execution.
4. Detection of the intentional failure.
5. Successful independent backend validation.
6. Skipping of both downstream Docker builds.
7. Removal of the intentional failure.
8. Manual recovery workflow execution.
9. Successful completion of all four jobs.
10. Pull request closure without merging.
11. Safe removal of temporary validation branches.

The experiment validated frontend failure gating.

An independent backend failure experiment was not
performed.

Do not merge intentionally failing tests into main.

## 14. Security and Maintenance

Maintain the following controls:

- Keep workflow permissions restricted.
- Disable checkout credential persistence where unnecessary.
- Use independent temporary database credentials.
- Keep application secrets outside version control.
- Review dependency and lockfile changes.
- Review GitHub Actions release changes before upgrading.
- Preserve isolated integration test networking.
- Maintain reasonable job execution timeouts.

Do not enable shell tracing around commands containing
database passwords or other sensitive information.

Docker administrators can inspect container environment
variables. Temporary credentials do not provide isolation
from privileged access to the Docker host.

Review workflow logs and screenshots before sharing
them publicly.

Action versions currently use release tags rather
than immutable commit SHA references.

## 15. Operational Limitations

The current workflow provides continuous integration
and container image build validation.

It does not yet provide:

- Container registry publishing.
- Container vulnerability scanning.
- Image signing and verification.
- Automated deployment.
- Required pull request merge protection.
- Runtime smoke testing of CI-built images.
- Automated code coverage reporting.

CI-built images remain in temporary runner environments
and are not retained for subsequent deployment.

Resource cleanup is best effort when the Docker daemon
or runner infrastructure becomes unavailable.

## 16. Related Resources

- [Project README](../../README.md)
- [CI Architecture](../architecture/ci-architecture.md)
- [CI Implementation and Validation](../implementation/continuous-integration.md)
- [CI Workflow](../../.github/workflows/ci.yaml)
- [Backend Integration Script](../../scripts/ci/backend-integration.sh)
- [Docker Compose Runbook](docker-compose.md)
- [CI Verification Screenshots](../screenshots/03-continuous-integration/)
- [GitHub Actions](https://github.com/dennysallu/cloud-native-devops-platform/actions)

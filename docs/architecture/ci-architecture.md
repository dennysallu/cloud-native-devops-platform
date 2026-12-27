# Continuous Integration Architecture

## 1. Overview

The continuous integration pipeline provides automated
application validation and container image builds for
the TaskFlow 2.0 reference workload.

GitHub Actions orchestrates frontend testing, backend
testing, PostgreSQL integration testing and Docker
image builds.

The pipeline ensures that container image builds are
executed only after both application validation jobs
complete successfully.

## 2. Architecture Objectives

- Automate application validation.
- Detect application regressions before image builds.
- Provide consistent dependency installation.
- Isolate integration testing from development data.
- Enable parallel execution of independent CI jobs.
- Associate container images with source revisions.
- Prevent downstream image builds when tests fail.
- Provide visible execution results and diagnostic logs.

## 3. Pipeline Architecture

```mermaid
flowchart TD
    A["GitHub Repository"] --> B["Continuous Integration Workflow"]

    B --> C["Frontend CI"]
    B --> D["Backend CI"]

    C --> C1["Install Dependencies"]
    C1 --> C2["Run Automated Tests"]
    C2 --> C3["Production Frontend Build"]

    D --> D1["Install Dependencies"]
    D1 --> D2["Initialize Isolated PostgreSQL"]
    D2 --> D3["Bootstrap and Migrate Database"]
    D3 --> D4["Run Automated Backend Tests"]
    D4 --> D5["Clean Up Test Resources"]

    C3 --> E{"Both CI Jobs Successful?"}
    D5 --> E

    E -->|Yes| F["Docker Build Matrix"]
    E -->|No| G["Docker Builds Skipped"]

    F --> H["Frontend Docker Image"]
    F --> I["Backend Docker Image"]

    H --> J["Image Metadata Verification"]
    I --> K["Image Metadata Verification"]
```

The frontend and backend CI jobs execute independently
and can run in parallel.

The Docker build matrix depends on successful
completion of both jobs.

## 4. Workflow Configuration

| Component | Configuration |
| --- | --- |
| Workflow name | Continuous Integration |
| Workflow file | .github/workflows/ci.yaml |
| Execution platform | GitHub Actions |
| Runner | ubuntu-24.04 |
| Application runtime | Node.js 22 |
| Checkout action | actions/checkout@v7.0.1 |
| Node.js setup action | actions/setup-node@v7.2.0 |
| Job timeout | 15 minutes per job |
| Workflow permissions | contents: read |
| Container build tool | Docker Buildx |
| Target image platform | linux/amd64 |

Action versions represent the verified Phase 3
implementation and may change during future maintenance.

## 5. Workflow Triggers

The workflow supports three execution mechanisms.

| Trigger | Behaviour |
| --- | --- |
| Push | Runs for matching changes pushed to main |
| Pull request | Runs for matching changes in pull requests targeting main |
| Manual dispatch | Allows explicit workflow execution on a selected ref |

Automatic push and pull request triggers monitor:

- app/**
- scripts/ci/**
- .github/workflows/ci.yaml

Documentation-only changes outside these paths do not
normally trigger the CI workflow automatically.

Manual workflow execution is available when validation
is required independently of the configured path filters.

## 6. Frontend CI

The frontend CI job validates the React application
before container image creation.

Execution sequence:

1. Check out the repository.
2. Configure Node.js 22.
3. Restore the npm dependency download cache when available.
4. Install dependencies using npm ci.
5. Execute automated tests using npm test.
6. Generate the production application build.

The npm lockfile provides a consistent dependency
resolution baseline.

Frontend tests use Vitest and React Testing Library.

The verified frontend test suite contains 765 tests
across 20 test files.

The production build is executed only when the
preceding test step succeeds.

## 7. Backend CI

The backend CI job validates application configuration,
REST API behaviour and PostgreSQL-backed functionality.

Execution sequence:

1. Check out the repository.
2. Configure Node.js 22.
3. Install backend dependencies using npm ci.
4. Verify Docker availability.
5. Execute the backend integration test script.

The reusable test script is located at:

scripts/ci/backend-integration.sh

The same script can be executed locally and within
GitHub Actions.

The verified backend test execution reported 34 passing
tests, including unit tests and PostgreSQL integration
tests with nested subtests.

## 8. Integration Test Environment

```mermaid
flowchart TD
    A["Backend CI Runner"] --> B["Backend Integration Script"]

    B --> C["Create Temporary Internal Network"]
    B --> D["Generate Temporary Credentials"]

    C --> E["PostgreSQL 17 Test Container"]
    D --> E

    E --> F["Database Readiness Check"]
    F --> G["Application Role Bootstrap"]
    G --> H["Database Schema Migration"]
    H --> I["Node.js 22 Test Container"]

    I -->|Database Queries| E
    I --> J["Test Results"]

    J --> K["Exit Trap"]
    K --> L["Remove Test Container and Anonymous Volume"]
    K --> M["Remove Temporary Network"]
```

### Isolation Controls

- A random execution identifier is generated for each run.
- Temporary container and network names include the identifier.
- PostgreSQL runs on an internal Docker network.
- No database host port is published.
- Independent administrator and application passwords are generated.
- Database initialization uses the existing bootstrap and migration scripts.
- Application tests use the restricted database role.
- Source code and migration directories are mounted read-only
  where required.
- The existing development database and its persistent volume
  are not used by the integration tests.

The integration environment starts with a fresh database
schema without loading demonstration seed data.

### Resource Cleanup

The script registers an EXIT trap to attempt cleanup
following successful or unsuccessful execution.

The cleanup process removes the temporary PostgreSQL
container, its associated anonymous volume and the
temporary Docker network.

Detected resource removal failures are reported and
cause an otherwise successful execution to return
a non-zero exit code.

Cleanup cannot be guaranteed following forced process
termination, Docker daemon failure or infrastructure loss.

## 9. Docker Build Architecture

The Docker build job uses a matrix containing two
application components:

| Component | Build context | Dockerfile |
| --- | --- | --- |
| Frontend | app/frontend | app/frontend/Dockerfile |
| Backend | app/backend | app/backend/Dockerfile |

Each matrix entry executes on a separate GitHub-hosted
runner.

Docker Buildx builds images for the linux/amd64 platform
and loads them into the runner's local Docker image store.

The matrix disables fail-fast behaviour so that a failure
in one image build does not automatically cancel the
other matrix entry.

## 10. Image Identification and Traceability

Images are tagged using the GitHub workflow source SHA.

Image naming convention:

```text
taskflow-frontend:<GITHUB_SHA>
taskflow-backend:<GITHUB_SHA>
```

The source SHA corresponds to the revision selected by
the workflow event. For pull request workflows, this can
be a GitHub-generated merge commit.

The following OCI-compatible image labels are applied:

| Label | Purpose |
| --- | --- |
| org.opencontainers.image.revision | Identifies the workflow source revision |
| org.opencontainers.image.source | Identifies the source repository |

Each build job inspects the resulting image and reports:

- Image identifier.
- Operating system and architecture.
- Image size.
- Source revision label.
- Repository and image tag.

Commit-based tagging improves traceability but does not
make image tags inherently immutable.

Images are not published to a container registry or
retained as downloadable workflow artifacts in this phase.

## 11. Dependency Gating

The Docker build job declares dependencies on both
the frontend and backend CI jobs using the GitHub
Actions needs configuration.

```yaml
needs:
  - frontend
  - backend
```

| Frontend CI | Backend CI | Docker Build Stage |
| --- | --- | --- |
| Success | Success | Executes |
| Failure | Success | Skipped |
| Success | Failure | Skipped |
| Failure | Failure | Skipped |

This configuration prevents downstream image builds
when application validation fails.

The intentional failure validation specifically tested
the frontend failure scenario. Backend failure gating
follows the same declared dependency configuration but
was not independently exercised during that experiment.

Dependency gating does not independently enforce
pull request merge protection.

## 12. Concurrency Control

The workflow groups executions using the workflow name
and GitHub reference.

```yaml
concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
```

A newer execution within the same concurrency group
can cancel an older in-progress execution.

This reduces unnecessary runner usage and helps
prioritize validation of newer source revisions.

Executions associated with different references can
belong to separate concurrency groups.

## 13. Security Controls

The current CI architecture implements:

- Read-only repository content permissions.
- Disabled checkout credential persistence.
- Temporary integration test database credentials.
- Restricted application database permissions.
- Internal integration test networking.
- Read-only source mounts for backend test execution.
- Job execution timeouts.
- Test-based Docker build dependency gating.

The workflow does not require persistent application
database credentials or cloud account credentials.

## 14. Validation Evidence

| Workflow Run | Validation | Result |
| --- | --- | --- |
| 1 | Initial frontend and backend CI | Passed |
| 2 | Updated GitHub Actions versions | Passed |
| 3 | Complete CI and Docker build matrix | Passed |
| 4 | Intentional frontend test failure | Expected failure |
| 5 | Pipeline recovery after removing failure | Passed |

Workflow run 4 detected the intentional frontend
assertion failure while backend CI succeeded.

The downstream Docker build stage was skipped.

Workflow run 5 was manually dispatched against the
corrected validation branch and successfully completed
both CI jobs and both Docker image builds.

The temporary validation pull request was closed
without merging, and the validation branches were
removed after confirming that main remained unchanged.

See the [CI verification screenshots](../screenshots/03-continuous-integration/)
for execution evidence.

## 15. Current Limitations

The current implementation provides continuous
integration rather than a complete CI/CD platform.

The following capabilities are not yet implemented
as part of the CI architecture:

- Container registry publishing.
- Container vulnerability scanning.
- Software bill of materials generation.
- Container image signing and verification.
- Automated deployment to Kubernetes.
- GitOps reconciliation.
- Required pull request status checks.
- Multi-architecture image builds.
- Digest-pinned base images and commit-SHA-pinned actions.

Backend dependencies are currently installed on the
Ubuntu runner and consumed by Alpine-based test
containers. This has been verified with the existing
dependency set but may require adjustment if future
dependencies introduce incompatible native binaries.

These limitations will be addressed where appropriate
during subsequent implementation phases.

## 16. Related Resources

- [Project README](../../README.md)
- [TaskFlow Architecture](taskflow-architecture.md)
- [CI Workflow](../../.github/workflows/ci.yaml)
- [Backend Integration Script](../../scripts/ci/backend-integration.sh)
- [Docker Compose Runbook](../runbooks/docker-compose.md)

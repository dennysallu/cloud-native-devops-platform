# Cloud-Native DevOps Platform

A hands-on cloud-native DevSecOps and GitOps platform
engineering project focused on building a secure,
automated, observable and reliable application
delivery lifecycle.

## Project Status

**Status:** In Progress

**Latest Milestone:** Phase 3 - Continuous Integration

**Next Phase:** Phase 4 - Container Security and Supply Chain Security

The platform is being implemented incrementally,
starting with a reproducible local development
environment and progressing toward automated
application delivery on Kubernetes and AWS.

## Project Overview

This project demonstrates the design and implementation
of a cloud-native application delivery platform using
modern DevOps, DevSecOps and GitOps practices.

TaskFlow 2.0, a full-stack task and project management
application, serves as the reference workload.

The primary focus is the application delivery lifecycle,
including infrastructure automation, containerization,
continuous integration, security, orchestration,
observability and reliability.

## Implemented and Verified

### Development Environment

- Linux development environment provisioning.
- Operating system updates and essential utilities.
- Git and GitHub repository configuration.
- Repository-scoped SSH authentication.
- Docker Engine, Docker Compose and Docker Buildx.
- Environment baseline and verification documentation.

### Application and Containerization

- React frontend integrated with a Node.js REST API.
- PostgreSQL-backed task and project management.
- Server-side search, filtering, sorting and pagination.
- Database role bootstrap, schema migrations and seeding.
- Least-privilege database access.
- Input validation and parameterized SQL queries.
- Structured application logging.
- Health, readiness and version endpoints.
- Prometheus-compatible application metrics.
- Automated frontend regression testing.
- Multi-stage Docker image builds.
- Non-root backend container execution.
- Nginx same-origin API reverse proxying.
- Docker Compose service orchestration.
- Isolated database networking and persistent storage.
- Full-stack functional and persistence validation.
- Controlled database failure and recovery testing.
- Technical documentation and operational runbooks.

### Continuous Integration

- Automated frontend and backend validation using GitHub Actions.
- Frontend regression testing and production compilation.
- Backend configuration and REST API unit testing.
- Isolated PostgreSQL integration testing.
- Automated database bootstrap and schema migrations for CI.
- Temporary test resource provisioning and cleanup.
- Parallel frontend and backend CI jobs.
- Automated Docker image builds using a build matrix.
- Commit-SHA-based image tagging and OCI metadata labels.
- Test-based dependency gating for Docker image builds.
- Workflow concurrency control and path-based triggers.
- Controlled CI failure detection and recovery validation.
- CI architecture documentation and operational runbook.

## Application Preview

![TaskFlow 2.0 dashboard](docs/screenshots/02-application-containerization/13-taskflow-full-stack-dashboard.png)

TaskFlow 2.0 running through Docker Compose with
a React frontend, Node.js REST API and PostgreSQL
database.

[View all Phase 2 verification screenshots](docs/screenshots/02-application-containerization/)

## Current Application Architecture

~~~mermaid
flowchart LR
    U["Browser"]
    F["Nginx + React"]
    B["Node.js + Express"]
    D["PostgreSQL"]
    V[("Persistent Volume")]

    U -->|"HTTP / SSH Tunnel"| F
    F -->|"REST API"| B
    B -->|"SQL"| D
    D --- V
~~~

The application currently runs in Docker Compose
with separate frontend and internal database networks.

Only the frontend is published on the host,
using the loopback address 127.0.0.1:8080.

The backend and database are not directly exposed
through published host ports.

See the [Application Architecture](docs/architecture/taskflow-architecture.md)
for the detailed architecture and initialization workflow.

## Continuous Integration Pipeline

```mermaid
flowchart TD
    A["GitHub Repository"] --> B["GitHub Actions"]

    B --> C["Frontend CI"]
    B --> D["Backend CI"]

    C --> C1["765 Frontend Tests"]
    C1 --> C2["Production Build"]

    D --> D1["Isolated PostgreSQL"]
    D1 --> D2["34 Backend Tests"]

    C2 --> E{"Both CI Jobs Successful?"}
    D2 --> E

    E -->|Yes| F["Docker Build Matrix"]
    E -->|No| G["Docker Builds Skipped"]

    F --> H["Frontend Image"]
    F --> I["Backend Image"]

    H --> J["Image Metadata Verification"]
    I --> K["Image Metadata Verification"]
```

The pipeline executes frontend and backend validation
independently on GitHub-hosted runners.

Both validation jobs must succeed before the frontend
and backend Docker image builds can begin.

The verified Phase 3 baseline contains 765 frontend
tests and 34 reported backend tests, including nested
PostgreSQL integration subtests.

Images are tagged using the workflow source SHA and
inspected within the runner environment.

Container registry publishing and automated deployment
are not yet implemented.

[View CI workflow executions](https://github.com/dennysallu/cloud-native-devops-platform/actions)

[View Phase 3 verification screenshots](docs/screenshots/03-continuous-integration/)

## Technology Stack

| Category | Technologies | Status |
| --- | --- | --- |
| Frontend | React, Vite, Nginx | Implemented |
| Backend | Node.js, Express, Zod, Pino | Implemented |
| Database | PostgreSQL | Implemented |
| Version Control | Git, GitHub | Implemented |
| Containerization | Docker, Docker Compose | Implemented |
| Application Testing | Vitest, React Testing Library, Node.js test runner, Supertest | Implemented |
| Application Metrics | Prometheus-compatible metrics | Implemented |
| Container Registry | GitHub Container Registry, Amazon ECR | Planned |
| Infrastructure as Code | Terraform | Planned |
| Container Orchestration | Kubernetes, K3s, Amazon EKS | Planned |
| Application Packaging | Helm | Planned |
| Continuous Integration | GitHub Actions, Docker Buildx | Implemented |
| Continuous Delivery | GitHub Actions, Argo CD | Planned |
| GitOps | Argo CD | Planned |
| Progressive Delivery | Argo Rollouts | Planned |
| Security | Trivy, Gitleaks, Cosign, Kyverno | Planned |
| Monitoring | Prometheus, Grafana | Planned |
| Logging | Loki | Planned |
| Distributed Tracing | OpenTelemetry, Tempo | Planned |
| Performance Testing | k6 | Planned |
| Automation | Bash, Python | Incremental |
| Cloud Platform | AWS | Planned |

The technology stack may evolve based on implementation
requirements, resource availability and architectural
decisions.

## Application Validation

| Verification | Result |
| --- | --- |
| Database initialization | Passed |
| REST API functionality | Passed |
| Frontend automated regression tests | Passed |
| Production frontend build | Passed |
| Application health and readiness | Passed |
| Prometheus-compatible metrics | Passed |
| Docker Compose deployment | Passed |
| Full-stack browser functionality | Passed |
| Container recreation and data persistence | Passed |
| Database outage detection | Passed |
| Application reconnection after database restoration | Passed |

Database recovery testing demonstrated automatic
backend reconnection following manual database
restoration without restarting the backend container.

This does not represent automated database failover
or production high availability.

## Continuous Integration Validation

| Verification | Result |
| --- | --- |
| Frontend automated tests | 765/765 passed |
| Backend automated tests | 34/34 passed |
| PostgreSQL integration testing | Passed |
| Temporary test resource cleanup | Passed |
| Production frontend build | Passed |
| GitHub Actions workflow static validation | Passed |
| Automated frontend Docker image build | Passed |
| Automated backend Docker image build | Passed |
| Image metadata verification | Passed |
| Intentional frontend failure detection | Passed |
| Downstream Docker build dependency gating | Passed |
| Manual pipeline recovery validation | Passed |
| Temporary validation branch cleanup | Passed |

The controlled failure experiment demonstrated that
a failed frontend test prevents both downstream
Docker image builds.

After removing the intentional failure, a manually
dispatched workflow successfully completed all four
job executions.

The temporary validation pull request was closed
without merging, preserving the main branch.

Dependency gating does not independently enforce
pull request merge protection.

See the [CI Implementation and Validation](docs/implementation/continuous-integration.md)
document for detailed results and implementation history.

## Quick Start

Prerequisites:

- Docker Engine and Docker Compose.
- Git, curl, jq and OpenSSL.
- A configured local environment file.

Clone the repository:

~~~bash
git clone https://github.com/dennysallu/cloud-native-devops-platform.git

cd cloud-native-devops-platform
~~~

Create the local environment configuration:

~~~bash
if [ ! -e app/.env ]; then
  (
    umask 077
    cp app/.env.example app/.env
  )
fi

chmod 600 app/.env
~~~

Generate two independent database passwords:

~~~bash
openssl rand -hex 32
openssl rand -hex 32
~~~

Edit app/.env locally and configure POSTGRES_PASSWORD
and DB_PASSWORD using different generated values.

Do not overwrite credentials for an existing database
without a coordinated credential rotation procedure.

Validate, build and start the application:

~~~bash
docker compose --env-file app/.env \
  -f app/compose.yaml config --quiet

docker compose --env-file app/.env \
  -f app/compose.yaml build

docker compose --env-file app/.env \
  -f app/compose.yaml up -d --wait --wait-timeout 180
~~~

Access the application at http://127.0.0.1:8080
on the Docker host.

For remote development environments, use SSH local
port forwarding.

See the [Docker Compose Runbook](docs/runbooks/docker-compose.md)
for complete configuration, deployment, verification,
troubleshooting and cleanup procedures.

## Repository Structure

| Directory | Purpose |
| --- | --- |
| .github/workflows/ | CI/CD workflow definitions |
| app/frontend/ | React frontend and Nginx configuration |
| app/backend/ | Node.js backend and REST APIs |
| app/database/ | Database bootstrap, migrations and seeds |
| app/compose.yaml | Local application orchestration |
| infrastructure/ | Infrastructure as Code |
| kubernetes/ | Kubernetes resource manifests |
| helm/ | Helm charts |
| gitops/ | GitOps deployment configurations |
| observability/ | Monitoring, logging and tracing |
| security/ | Security policies and configurations |
| scripts/ | Automation and operational scripts |
| scripts/ci/ | Reusable CI and integration testing scripts |
| tests/ | Platform-level automated tests |
| docs/ | Technical documentation and evidence |

Platform directories are populated incrementally
during their respective implementation phases.

## Implementation Roadmap

- [x] Phase 1: Initial environment setup
- [x] Phase 2: Application preparation and containerization
- [x] Phase 3: Continuous integration
- [ ] Phase 4: Container security and supply chain security
- [ ] Phase 5: Kubernetes deployment
- [ ] Phase 6: Helm application packaging
- [ ] Phase 7: GitOps continuous delivery
- [ ] Phase 8: Observability
- [ ] Phase 9: Progressive delivery and scalability
- [ ] Phase 10: Reliability and recovery testing
- [ ] Phase 11: AWS infrastructure integration
- [ ] Phase 12: Final validation and documentation

## Development Environment

Initial implementation and testing are performed in
a Linux-based lab environment before progressing
to cloud infrastructure.

| Component | Configuration |
| --- | --- |
| Lab Environment | KodeBox |
| Hostname | devops-lab |
| Operating System | Ubuntu 24.04.5 LTS |
| Architecture | x86_64 |
| CPU | 2 logical CPUs |
| Memory | 3.8 GiB usable RAM |
| Root Filesystem | 29 GiB |
| Git | 2.43.0 |
| Docker Engine | 29.10.2 |
| Docker Compose | 5.8.1 |
| Docker Buildx | 0.39.1 |
| Repository Authentication | Repository-scoped SSH deploy key |

These values represent the verified Phase 1 baseline.
Configuration and software versions may change as
the project progresses.

See the [Environment Baseline](docs/environment/environment-baseline.md)
for detailed configuration and validation results.

## Security and Current Limitations

Implemented security controls include:

- Environment credentials excluded from Git.
- Restricted application database permissions.
- Parameterized database queries.
- Request validation and sanitized error responses.
- Non-root backend container execution.
- Production-only backend dependencies.
- Internal database networking.
- Loopback-only frontend access.
- Read-only GitHub Actions repository permissions.
- Disabled checkout credential persistence.
- Temporary integration test database credentials.
- Isolated CI database networking.
- Test-based Docker image build dependency gating.

The current application is intended for controlled
lab use and is not a publicly accessible production
service.

Application authentication, public HTTPS, database TLS,
automated backups, high availability and production
secret management are not yet implemented.

Dedicated container security scanning, software bill
of materials generation, image signing, registry
publishing and Kubernetes security controls are
planned for subsequent phases.

CI-built images are currently inspected on temporary
GitHub-hosted runners and are not retained for deployment.

Required pull request status checks, immutable action
and base image references, and runtime smoke testing
of CI-built images are not yet implemented.

## Documentation

### Phase 1 - Environment Setup

| Document | Description |
| --- | --- |
| [Linux Development Environment](docs/environment/linux-setup.md) | Linux provisioning and system configuration |
| [Git and GitHub Setup](docs/environment/git-github-setup.md) | Version control and repository authentication |
| [Docker Installation](docs/environment/docker-setup.md) | Docker installation and functional verification |
| [Environment Baseline](docs/environment/environment-baseline.md) | Consolidated development environment baseline |
| [Verification Screenshots](docs/screenshots/01-environment-setup/) | Environment setup evidence |

### Phase 2 - Application and Containerization

| Document | Description |
| --- | --- |
| [Application Architecture](docs/architecture/taskflow-architecture.md) | Components, request flow, networking and storage |
| [Architecture Decision Record](docs/decisions/001-reference-workload.md) | Reference workload selection and rationale |
| [Implementation and Validation](docs/application/taskflow-implementation.md) | Implementation history, testing and troubleshooting |
| [Docker Compose Runbook](docs/runbooks/docker-compose.md) | Deployment, operations, recovery and cleanup |
| [Frontend Documentation](app/frontend/README.md) | Frontend development and integration |
| [Verification Screenshots](docs/screenshots/02-application-containerization/) | Application, deployment and recovery evidence |

### Phase 3 - Continuous Integration

| Document | Description |
| --- | --- |
| [CI Architecture](docs/architecture/ci-architecture.md) | Pipeline design, job dependencies, test isolation and image builds |
| [CI Implementation and Validation](docs/implementation/continuous-integration.md) | Implementation history, automated testing, failure and recovery results |
| [CI Operational Runbook](docs/runbooks/continuous-integration.md) | Local validation, workflow operations, troubleshooting and maintenance |
| [CI Workflow](.github/workflows/ci.yaml) | GitHub Actions workflow configuration |
| [Backend Integration Script](scripts/ci/backend-integration.sh) | Isolated PostgreSQL test environment orchestration |
| [Verification Screenshots](docs/screenshots/03-continuous-integration/) | CI execution, Docker builds and failure recovery evidence |

## Author

**Denny Sallu**

Cloud and DevOps Engineering Portfolio Project

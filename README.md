# Cloud-Native DevOps Platform

A hands-on cloud-native DevSecOps and GitOps platform
engineering project focused on building a secure,
automated, observable and reliable application
delivery lifecycle.

## Project Status

**Status:** In Progress

**Latest Milestone:** Phase 8 - Observability

**Next Phase:** Phase 9 - Progressive Delivery and Scalability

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
- Workflow concurrency control and branch-based execution triggers.
- Controlled CI failure detection and recovery validation.
- CI architecture documentation and operational runbook.

### Container Security and Supply Chain Security

- Automated Git history and source secret scanning using Gitleaks.
- Frontend and backend npm dependency vulnerability auditing.
- Trivy scanning of frontend, backend and PostgreSQL images.
- Fail-closed Critical and High vulnerability security gates.
- Remediation of 164 detected baseline vulnerability findings.
- Hardened non-root container runtime configuration.
- Read-only root filesystems and restricted Linux capabilities.
- PostgreSQL SCRAM-SHA-256 authentication.
- Automated container security policy testing.
- Security-approved container image publication to GHCR.
- Commit-SHA tags, image identity checks and digest verification.
- Automated CycloneDX SBOM generation and validation.
- OCI registry SBOM attachment using ORAS.
- Cosign keyless image signing using GitHub Actions OIDC.
- Independent public image and signature verification.
- Controlled security rejection and recovery experiments.

### Kubernetes Deployment

- Repository-managed K3s installation and configuration.
- Restricted Kubernetes namespace security.
- Kubernetes Secrets encryption at rest.
- Approved digest-pinned container images.
- Hardened frontend and backend Deployments.
- PostgreSQL StatefulSet with persistent storage.
- Controlled database bootstrap, migration and seed Jobs.
- Internal ClusterIP Services and Kubernetes DNS.
- Six least-privilege NetworkPolicies.
- Validated network isolation and restricted egress.
- Resilient database Job startup readiness checks.
- Automatic frontend and backend Pod recovery.
- PostgreSQL Pod recovery and persistent data verification.
- Reusable Bash deployment and application verification.
- Non-destructive repeat-deployment execution.
- Kubernetes architecture documentation and operational runbook.

### Helm Application Packaging

- Secure version-pinned Helm installation with checksum
  and cryptographic signature verification.
- Reusable TaskFlow Helm chart with JSON Schema validation.
- Standard and resource-efficient deployment profiles.
- Explicit database bootstrap, migration and optional seed stages.
- External database Secret provisioning and preservation.
- Restricted workload security and default-deny network policies.
- Approved digest-pinned application container images.
- Persistent PostgreSQL storage retention.
- Automated Helm deployment and release verification.
- Non-destructive repeat-deployment execution.
- Application connectivity testing through Helm test hooks.
- Controlled release upgrades and configuration rollback.
- Database migration and seed idempotency validation.
- PostgreSQL Pod recreation and persistent data verification.
- Helm uninstall and reinstall with retained database storage.
- Automated Helm chart validation through GitHub Actions.
- Helm validation dependency gating for GHCR image publishing.
- Helm architecture documentation and operational runbook.

### GitOps Continuous Delivery

- Version-pinned Argo CD installation using the official Helm chart.
- Chart checksum and provenance signature verification.
- Resource-conscious Argo CD control-plane configuration.
- Secure dashboard access through port forwarding and SSH tunneling.
- Declarative Application and restricted AppProject configuration.
- Independent GitOps namespace, database credentials and storage.
- Reusable Helm-based Kubernetes manifest generation.
- Controlled database initialization and resource pruning.
- Automated Git-driven application synchronization.
- Automated self-healing and configuration drift correction.
- Git-driven configuration rollback with data preservation.
- Verified AppProject destination namespace enforcement.
- Repeatable application bootstrap automation.
- GitHub Actions Helm and GitOps configuration validation.
- Architecture, implementation and operational documentation.

### Observability

- Version-pinned, checksum-verified kube-prometheus-stack installation.
- Resource-optimized Prometheus, Grafana, Alertmanager and infrastructure exporters.
- Persistent Prometheus and Grafana storage with private administrative access.
- TaskFlow metrics discovery through a declarative ServiceMonitor.
- GitOps-managed, narrowly scoped monitoring ingress NetworkPolicy.
- Prometheus query validation with controlled application traffic.
- Grafana application dashboard provisioned as code.
- Three application alert rules and synthetic firing, delivery and resolution verification.
- Grafana memory-limit diagnosis and successful in-place Helm remediation.
- Single-node capacity recovery by parking duplicate application workloads without deleting storage.
- Repeatable deployment, credential preservation and operational verification automation.
- Architecture, implementation, runbook and troubleshooting documentation.

## Application Preview

![TaskFlow 2.0 dashboard](docs/screenshots/02-application-containerization/13-taskflow-full-stack-dashboard.png)

TaskFlow 2.0 running through Docker Compose with
a React frontend, Node.js REST API and PostgreSQL
database.

[View all Phase 2 verification screenshots](docs/screenshots/02-application-containerization/)

### Kubernetes Application Preview

![TaskFlow running on Kubernetes](docs/screenshots/05-kubernetes-deployment/16-kubernetes-taskflow-application-preview.png)

TaskFlow 2.0 operating through the Kubernetes
frontend, backend and PostgreSQL deployment.

## Application Architecture

### Docker Compose Deployment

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

The original Docker Compose deployment remains
operational with separate frontend and internal
database networks.

Only the frontend is published on the host,
using the loopback address 127.0.0.1:8080.

The backend and database are not directly exposed
through published host ports.

See the [Application Architecture](docs/architecture/taskflow-architecture.md)
for the detailed architecture and initialization workflow.

### Kubernetes Deployment

~~~mermaid
flowchart TD
    U["Controlled Local Access"]

    subgraph K["Single-node K3s Cluster"]
        subgraph N["TaskFlow Namespace"]
            F["Frontend ClusterIP Service"]
            FP["React + Nginx Deployment - 2 Replicas"]
            B["Backend ClusterIP Service"]
            BP["Node.js + Express Deployment - 2 Replicas"]
            D["PostgreSQL ClusterIP Service"]
            DP["PostgreSQL StatefulSet - 1 Replica"]
            V[("2 GiB Persistent Volume")]

            F --> FP
            FP --> B
            B --> BP
            BP --> D
            D --> DP
            DP --- V

            J["Bootstrap / Migration / Seed Jobs"]
            J --> D
        end
    end

    U --> F
~~~

The Kubernetes deployment uses the approved
TaskFlow 2.0 container image digests and
repository-managed manifests.

Application traffic is restricted through six
NetworkPolicies with default-deny isolation
and explicit permitted communication.

The frontend and backend use two replicas
each. PostgreSQL uses a single-replica
StatefulSet with persistent storage.

All application Services remain internal.
Controlled local access is used instead of
public ingress.

The original Docker Compose deployment
remains independently operational.

[View the Kubernetes Architecture](docs/architecture/kubernetes-architecture.md)

### Helm Application Packaging

~~~mermaid
flowchart TD
    C["TaskFlow Helm Chart"]
    V["Standard or KodeBox Values"]
    S["External Database Secrets"]

    C --> L["Validated Lifecycle Configuration"]
    V --> L

    L --> F["Foundation"]
    F --> B["Database Role Bootstrap"]
    B --> M["Schema Migration"]
    M --> D{"Demo Seed Enabled?"}

    D -->|Yes| SE["Seed Job"]
    D -->|No| A["Application Deployment"]
    SE --> A

    S --> F
    S --> B
    S --> M

    A --> T["Helm Connectivity Test"]
    F --> P[("Retained PostgreSQL PVC")]
~~~

The Helm chart packages TaskFlow using an explicit
database initialization lifecycle.

The Helm release operates in the dedicated
taskflow-helm namespace without adopting or
replacing the original Kubernetes deployment.

| Component | Standard | KodeBox |
| --- | ---: | ---: |
| Frontend replicas | 2 | 1 |
| Backend replicas | 2 | 1 |
| PostgreSQL replicas | 1 | 1 |
| PostgreSQL storage | 2 GiB | 2 GiB |

The lightweight KodeBox profile is the default
for the repository-managed deployment automation.

Database credentials are provisioned independently
of Helm release ownership.

[View the Helm Architecture](docs/architecture/helm-architecture.md)

### GitOps Continuous Delivery

~~~mermaid
flowchart TD
    A["GitHub Repository - main"] --> B["Argo CD Application Controller"]
    A --> C["GitHub Actions CI"]
    C --> D["Helm and GitOps Validation"]
    C --> E["Container Security and Publishing"]

    B --> F["Argo CD Repository Server"]
    F --> G["TaskFlow Helm Chart"]
    F --> H["KodeBox Environment Values"]

    G --> I["Rendered Kubernetes Manifests"]
    H --> I

    I --> B
    J["Restricted AppProject"] --> B

    B --> K["TaskFlow GitOps Namespace"]
    K --> L["Frontend Deployment"]
    K --> M["Backend Deployment"]
    K --> N["PostgreSQL StatefulSet"]

    L --> M
    M --> N
    N --> O["Persistent Volume Claim"]
    P["Externally Provisioned Secrets"] --> M
    P --> N
~~~

Argo CD continuously reconciles the TaskFlow application
against the desired configuration stored in Git.

The GitOps deployment uses the existing TaskFlow Helm
chart with a dedicated environment values file.

The application runs in an independent namespace with
separate database credentials and persistent storage.

Automated synchronization and self-healing are enabled.
Automated pruning remains disabled to require explicit
review of resource deletion operations.

GitHub Actions validates the GitOps configuration,
while Argo CD independently manages application delivery.

[View the GitOps architecture](docs/architecture/gitops-architecture.md)

### Observability

~~~mermaid
flowchart LR
    Git["GitHub repository"] --> Argo["Argo CD"]
    Git --> Automation["Monitoring deployment automation"]
    Argo --> TaskFlow["TaskFlow GitOps backend"]
    Automation --> Operator["Prometheus Operator"]
    Operator --> Prometheus["Prometheus"]
    Infrastructure["Kubernetes / node metrics"] --> Prometheus
    Prometheus -->|"Scrape /metrics"| TaskFlow
    Grafana["Grafana"] -->|"PromQL"| Prometheus
    Prometheus -->|"Alerts"| Alertmanager["Alertmanager"]
~~~

The application is managed by Argo CD, including its monitoring ingress
policy. The monitoring stack and custom monitoring resources are operated
through repository-managed automation.

[View the observability architecture](docs/architecture/observability-architecture.md)

## Continuous Integration Pipeline

~~~mermaid
flowchart TD
    A["GitHub Repository"] --> B["Gitleaks Secret Scanning"]

    B --> C["Frontend Audit, Tests and Build"]
    B --> D["Backend Audit and Integration Tests"]
    B --> HV["Helm Installation, Chart and GitOps Validation"]

    C --> E["Docker Build Matrix"]
    D --> E

    E --> F["Frontend Image"]
    E --> G["Backend Image"]
    E --> H["PostgreSQL Image"]

    F --> I["Trivy Vulnerability Scanning"]
    G --> I
    H --> I

    I --> J{"Security Policy Passed?"}

    J -->|No| K["Reject Image"]
    J -->|Yes| L["Generate and Validate CycloneDX SBOM"]

    L --> M{"Push to Main and All Gates Passed?"}
    HV --> M

    M -->|Yes| N["Publish Approved Images to GHCR"]
    M -->|No| O["Validation Only or Publishing Skipped"]

    N --> P["Attach SBOMs Using ORAS"]
    P --> Q["Cosign Keyless Signing"]
    Q --> R["Verify Published Image Signatures"]
~~~

Gitleaks executes before application validation begins.
Both application CI jobs must succeed before the
three-component container build matrix executes.

Critical and High container vulnerabilities prevent
the affected image from passing its security gate.

Only a successful main-branch push can publish the
previously scanned and approved images.

The Helm and GitOps validation job runs after secret
scanning and independently of the application CI jobs.

Successful Helm and GitOps configuration validation
is required alongside Docker build and security
validation before image publication.

Pull requests and manually dispatched workflows
perform validation without publishing images.

Container images are verified by digest, associated
with CycloneDX SBOMs and signed using Cosign with
GitHub Actions OIDC.

Repository-managed Kubernetes and Helm deployment
automation have been implemented separately from
the CI pipeline.

The Helm and GitOps CI job verifies Helm installation
integrity, chart configuration, database assets,
template rendering, chart packaging, declarative
GitOps configuration and rendered resource inventory
without requiring Kubernetes credentials.

Argo CD provides automated Git-driven continuous
delivery independently of the CI pipeline.

CI does not directly deploy application workloads.
Successful CI completion is not yet an enforced
prerequisite for Argo CD synchronization.

[View CI workflow executions](https://github.com/dennysallu/cloud-native-devops-platform/actions)

[View the security architecture](docs/architecture/security-architecture.md)

[View Phase 3 verification screenshots](docs/screenshots/03-continuous-integration/)

[View Phase 4 verification screenshots](docs/screenshots/04-container-security/)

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
| Container Registry | GitHub Container Registry | Implemented |
| Cloud Container Registry | Amazon ECR | Planned |
| Infrastructure as Code | Terraform | Planned |
| Container Orchestration | Kubernetes, K3s | Implemented |
| Managed Cloud Kubernetes | Amazon EKS | Planned |
| Application Packaging | Helm | Implemented |
| Continuous Integration | GitHub Actions, Docker Buildx | Implemented |
| Continuous Delivery | Argo CD | Implemented |
| GitOps | Argo CD | Implemented |
| Progressive Delivery | Argo Rollouts | Planned |
| Secret Scanning | Gitleaks | Implemented |
| Dependency Security | npm audit | Implemented |
| Container Security | Trivy, Python security policy | Implemented |
| Software Bill of Materials | CycloneDX, Trivy, ORAS | Implemented |
| Container Image Signing | Cosign, Sigstore, GitHub Actions OIDC | Implemented |
| Kubernetes Policy Enforcement | Kyverno | Planned |
| Monitoring and Alerting | kube-prometheus-stack, Prometheus, Grafana, Alertmanager, kube-state-metrics, Node Exporter | Implemented |
| Logging | Loki | Planned |
| Distributed Tracing | OpenTelemetry, Tempo | Planned |
| Performance Testing | k6 | Planned |
| Automation | Bash, Python | Implemented and expanding |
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

The following results represent the verified Phase 3 CI baseline.
Phase 4 extends this pipeline with additional security controls.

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

## Container Security and Supply Chain Validation

### Vulnerability Remediation

| Container | Baseline Findings | Hardened Findings |
| --- | ---: | ---: |
| Frontend | 19 | 0 |
| Backend | 66 | 0 |
| PostgreSQL | 79 | 0 |
| Total | 164 | 0 |

All 164 baseline findings were absent from the
final detected runtime inventories during the
December 27, 2026 validation.

These results represent a point-in-time comparison
using the same local Trivy vulnerability database
snapshot, not a permanent security guarantee.

![Container vulnerability remediation and acceptance](docs/screenshots/04-container-security/17-final-container-vulnerability-remediation-and-acceptance.png)

### Security Acceptance

| Verification | Result |
| --- | --- |
| Secret scanning and controlled rejection | Passed |
| npm dependency vulnerability auditing | Passed |
| Hardened runtime and application validation | Passed |
| Automated security policy tests | 19/19 passed |
| Actual vulnerability report evaluation | 6/6 passed |
| Controlled vulnerable image rejection and recovery | Passed |
| GHCR image publishing and identity verification | 3/3 passed |
| Independent anonymous image retrieval | 3/3 passed |
| CycloneDX SBOM generation and validation | 3/3 passed |
| Registry-attached SBOM retrieval and integrity | 3/3 passed |
| Cosign keyless signature verification | 3/3 passed |
| Incorrect workflow identity rejection | Passed |
| Incorrect OIDC issuer rejection | Passed |
| Unsigned image rejection | Passed |

![Security-integrated container publishing and signing pipeline](docs/screenshots/04-container-security/35-github-actions-cosign-keyless-signing-pipeline.png)

### Published Container Images

| Component | Public GHCR repository |
| --- | --- |
| Frontend | [taskflow-frontend](https://github.com/dennysallu/cloud-native-devops-platform/pkgs/container/taskflow-frontend) |
| Backend | [taskflow-backend](https://github.com/dennysallu/cloud-native-devops-platform/pkgs/container/taskflow-backend) |
| PostgreSQL | [taskflow-postgres](https://github.com/dennysallu/cloud-native-devops-platform/pkgs/container/taskflow-postgres) |

Published runtime images target linux/amd64 and use
full commit-SHA tags with digest-based verification.

The verified CycloneDX inventories contain 73 frontend,
121 backend and 51 PostgreSQL component entries.

Independent public retrieval and signature verification
were validated without registry credentials.

See the [Container Security Implementation](docs/implementation/container-security.md)
for detailed results, release references, controlled
failure experiments and all 42 verification screenshots.

## Kubernetes Deployment Validation

| Verification | Result |
| --- | --- |
| K3s cluster installation and readiness | Passed |
| Restricted namespace security | Passed |
| Immutable application image verification | Passed |
| PostgreSQL StatefulSet readiness | 1/1 |
| Backend Deployment readiness | 2/2 |
| Frontend Deployment readiness | 2/2 |
| Database initialization Jobs | 3/3 Complete |
| Active NetworkPolicies | 6/6 verified |
| Permitted application connections | 2/2 passed |
| Unauthorized network connections blocked | 10/10 passed |
| Database Job startup resilience | 3/3 passed |
| Original persistent storage preservation | Passed |
| Database records and history preservation | Passed |
| Deployment automation repeat execution | 2/2 passed |
| Existing Docker Compose application availability | Passed |

![Kubernetes NetworkPolicy enforcement verification](docs/screenshots/05-kubernetes-deployment/20-kubernetes-network-policy-enforcement-verification.png)

### Controlled Workload Recovery Results

| Recovery Scenario | Observed Recovery | Successful API Probes | Failed API Probes |
| --- | ---: | ---: | ---: |
| Backend Pod replacement | 8 seconds | 3 | 0 |
| Frontend Pod replacement | 9 seconds | 4 | 0 |
| PostgreSQL Pod replacement | 9 seconds | 2 | 2 |

The backend and frontend recovery experiments
preserved application availability across all
sampled API requests.

The single-replica PostgreSQL recovery test
resulted in a temporary application interruption.
The original persistent storage and verified
database records were preserved.

These results are laboratory observations,
not production availability guarantees.

[View PostgreSQL persistence and recovery evidence](docs/screenshots/05-kubernetes-deployment/24-postgresql-persistence-and-pod-recovery.png)

![Kubernetes deployment automation repeat-execution verification](docs/screenshots/05-kubernetes-deployment/25-kubernetes-deployment-automation-verification.png)

[View all 25 Phase 5 verification screenshots](docs/screenshots/05-kubernetes-deployment/)

See the [Kubernetes Implementation and Validation](docs/implementation/kubernetes-deployment.md)
document for implementation history, controlled
experiments, troubleshooting and detailed results.

## Helm Application Packaging Validation

| Verification | Result |
| --- | --- |
| Version-pinned Helm installation | Passed |
| Archive checksum and signature verification | Passed |
| Chart schema and template validation | Passed |
| Database source consistency | 4/4 passed |
| Profile and lifecycle validation | 10/10 passed |
| Kubernetes server-side dry-run submissions | 69 accepted |
| Restricted Pod Security admission rejection | Passed |
| Database initialization stages | Passed |
| PostgreSQL StatefulSet readiness | 1/1 |
| KodeBox frontend and backend readiness | 1/1 each |
| Helm connectivity test | Passed |
| Frontend, health and Projects API endpoints | HTTP 200 |
| Controlled upgrade to standard profile | Passed |
| Configuration rollback | Passed |
| Database migration and seed idempotency | Passed |
| PostgreSQL Pod recreation and persistence | Passed |
| Uninstall and persistent storage retention | Passed |
| Reinstall and database data preservation | Passed |
| Automated fresh deployment with demo data | Passed |
| Non-destructive repeat deployment | Passed |
| Original application preservation | Passed |
| GitHub Actions Helm validation | Passed |

![Automated Helm deployment](docs/screenshots/06-helm-packaging/28-helm-automated-fresh-deployment.png)

### Helm Release Lifecycle

The controlled upgrade increased frontend and
backend replicas from one to two.

Rollback restored the earlier lightweight
application configuration.

Database records, migration history and seed
history were preserved during the tested
persistence experiments.

The uninstall and reinstall experiment reused
the original PostgreSQL PVC and external Secrets.

This demonstrates storage retention and reuse,
not independently validated backup restoration.

Helm rollback does not reverse database migrations.

[View persistent storage verification](docs/screenshots/06-helm-packaging/26-helm-reinstall-and-database-data-preservation.png)

### Helm Continuous Integration

The Helm validation job was successfully verified
in GitHub Actions workflow run 44, corresponding
to implementation commit 6c3e3ed.

| Verification | Result |
| --- | --- |
| Overall CI workflow | Success |
| Total workflow duration | 3 minutes 44 seconds |
| Helm validation job duration | 7 seconds |
| Automation script syntax | 6/6 passed |
| Database source consistency | 4/4 passed |
| Profile and lifecycle validation | 10/10 passed |
| Chart packaging | Passed |
| Packaged and source rendering | Identical |
| GHCR image publishing | Passed |

![Helm-integrated GitHub Actions workflow](docs/screenshots/06-helm-packaging/31-helm-github-actions-workflow-success.png)

[View all 33 Phase 6 verification screenshots](docs/screenshots/06-helm-packaging/)

See the [Helm Implementation and Validation](docs/implementation/helm-packaging.md)
document for detailed results, implementation history
and operational limitations.

## GitOps Continuous Delivery Validation

The GitOps implementation was validated against the
existing K3s laboratory cluster.

| Validation activity | Result |
| --- | --- |
| Version-pinned Argo CD installation | Passed |
| Chart checksum and provenance verification | Passed |
| Argo CD control-plane readiness | Passed |
| Authenticated dashboard access | Passed |
| Declarative Application onboarding | Passed |
| Controlled database initialization | Passed |
| Application workload readiness | Passed |
| End-to-end application connectivity | Passed |
| Application functional validation | Passed |
| Automated Git-driven synchronization | Passed |
| Automated frontend scaling | Passed |
| Self-healing and drift correction | Passed |
| Git-driven configuration rollback | Passed |
| Persistent storage and data preservation | Passed |
| AppProject destination restriction | Passed |
| Non-destructive bootstrap repeat execution | Passed |
| GitHub Actions GitOps validation | Passed |

### Argo CD Application Deployment

![Argo CD application deployment](docs/screenshots/07-gitops-continuous-delivery/09-gitops-complete-application-deployment.png)

### Automated Continuous Delivery

![Git-driven frontend scaling](docs/screenshots/07-gitops-continuous-delivery/14-gitops-automated-synchronization-and-frontend-scaling.png)

### Automated Self-Healing

![Argo CD self-healing and drift correction](docs/screenshots/07-gitops-continuous-delivery/15-gitops-automated-self-healing-and-drift-correction.png)

### Git-Driven Rollback

![GitOps rollback and data preservation](docs/screenshots/07-gitops-continuous-delivery/16-gitops-automated-rollback-and-data-preservation.png)

### GitOps Continuous Integration

![GitHub Actions GitOps validation](docs/screenshots/07-gitops-continuous-delivery/19-gitops-github-actions-ci-validation.png)

[View all 19 Phase 7 verification screenshots](docs/screenshots/07-gitops-continuous-delivery/)

[View the GitOps implementation documentation](docs/implementation/gitops-continuous-delivery.md)

## Observability Validation

Phase 8 was validated on the existing single-node K3s lab using
kube-prometheus-stack 97.3.1 (Prometheus Operator v0.96.0).
The active reference workload is the Argo CD-managed TaskFlow application.

| Validation activity | Observed result |
| --- | --- |
| Monitoring chart integrity and Helm lint | Passed |
| Grafana resource-limit remediation | 3/3 containers ready; zero restarts in replacement pod at verification |
| Prometheus scrape targets | 14/14 UP; 0 DOWN |
| TaskFlow metric discovery | Custom application metrics available |
| Controlled API traffic | 300/300 successful requests; 0 failures |
| API p95 backend latency | 23.83 ms (histogram estimate) |
| Additional dashboard verification traffic | 180/180 successful requests |
| Application alert evaluation | 3/3 rules healthy and inactive |
| Synthetic alert delivery and resolution | Verified in Prometheus and Alertmanager |
| Deployment repeatability | Helm revision, Grafana Secret and PVC identities preserved |
| Automated functional verification | Passed |

These are controlled lab observations rather than production throughput
or availability guarantees. Alertmanager received and resolved the
synthetic test alert; external notifications were not configured.

### TaskFlow Application Observability

![TaskFlow application observability dashboard](docs/screenshots/08-observability/14-grafana-taskflow-application-observability-dashboard.png)

The dashboard displays API request rate, p95 backend latency, 5xx errors,
in-flight requests and scrape availability using Prometheus metrics.

### Resource Optimization and Operational Recovery

The initial Grafana memory limits caused recurring sidecar failures.
The monitoring profile was corrected and Helm revision 3 deployed
successfully. A later control-plane readiness failure was investigated
and redundant historical application workloads were parked.

| Diagnostic metric | Before | After |
| --- | ---: | ---: |
| One-minute host load average | 13.48 | 1.17 |
| Available host memory | 536 MiB | 841 MiB |
| Active TaskFlow containers/pods across deployments | 14 | 3 |

The comparison reflects point-in-time lab measurements. Application
database PVCs remained Bound, and the active GitOps application returned
a Synced and Healthy status during post-optimization verification.

![Post-optimization control-plane recovery](docs/screenshots/08-observability/20-kodebox-control-plane-recovery-verification.png)

### Automated Monitoring Verification

![Observability functional verification](docs/screenshots/08-observability/22-observability-functional-verification-automation.png)

- [View all 23 Phase 8 verification screenshots](docs/screenshots/08-observability/)
- [View the observability implementation](docs/implementation/observability-implementation.md)
- [View the Grafana incident report](docs/troubleshooting/grafana-memory-limit-and-rollout.md)
- [View the KodeBox resource saturation incident report](docs/troubleshooting/kodebox-control-plane-resource-saturation.md)

## Quick Start

The GitOps TaskFlow deployment is the active lab reference instance.
The earlier Compose, standalone Kubernetes and Helm deployments are
retained for learning and recovery exercises but parked to conserve
resources. Do not launch all deployment modes simultaneously on the
constrained KodeBox host.

### Docker Compose

Prerequisites:

- Docker Engine and Docker Compose.
- A Linux amd64 environment matching the verified build platform.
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

The current Compose configuration builds custom hardened
frontend, backend and PostgreSQL images from source.

Do not remove the database volume when recreating an
existing deployment. Existing database authentication
configuration requires coordinated migration rather than
relying only on fresh initialization settings.

See the [Container Security Runbook](docs/runbooks/container-security.md)
for security validation and independent registry verification.

See the [Docker Compose Runbook](docs/runbooks/docker-compose.md)
for complete configuration, deployment, verification,
troubleshooting and cleanup procedures.

### Kubernetes

The Kubernetes deployment targets the supported
single-node K3s laboratory environment.

Review the [Kubernetes Deployment Runbook](docs/runbooks/kubernetes-deployment.md)
before preparing or modifying a cluster.

The supported K3s configuration and installation
scripts are maintained in the repository.

Verify an existing supported cluster:

~~~bash
bash scripts/kubernetes/verify-k3s.sh
~~~

Review the deployment plan:

~~~bash
./scripts/kubernetes/deploy-taskflow.sh --plan
~~~

Explicitly request deployment with optional
demonstration data:

~~~bash
./scripts/kubernetes/deploy-taskflow.sh --apply --seed-demo
~~~

Verify the application:

~~~bash
./scripts/kubernetes/verify-taskflow.sh --require-demo-seed
~~~

Existing complete deployments are verified
without recreating workloads, rotating
credentials or deleting persistent storage.

The seed option verifies previous demonstration
seed execution on an existing deployment.

The deployment automation rejects incomplete
environments rather than repairing them
automatically.

A complete fresh-cluster deployment using the
combined automation script remains untested.

Use the controlled application access procedures
documented in the Kubernetes deployment runbook.

### Helm

The Helm deployment targets the supported K3s
laboratory environment.

Review the [Helm Operational Runbook](docs/runbooks/helm-packaging.md)
before deploying or modifying a release.

Install or verify the approved Helm executable:

~~~bash
./scripts/helm/install-helm.sh
~~~

Validate the chart:

~~~bash
./scripts/ci/validate-helm.sh
~~~

Review the deployment plan:

~~~bash
./scripts/helm/deploy-taskflow.sh \\
  --plan \\
  --namespace taskflow-helm \\
  --profile kodebox \\
  --demo-seed
~~~

Explicitly request deployment:

~~~bash
./scripts/helm/deploy-taskflow.sh \\
  --apply \\
  --namespace taskflow-helm \\
  --profile kodebox \\
  --demo-seed
~~~

Verify the application and connectivity:

~~~bash
./scripts/helm/verify-taskflow.sh \\
  --namespace taskflow-helm \\
  --test
~~~

Omit --demo-seed when demonstration data is not
required for a fresh deployment.

The deployment script orchestrates PostgreSQL
foundation, database role bootstrap, schema
migration, optional seeding and application
deployment.

Existing complete releases are verified without
automatically replacing workloads, rotating
credentials or modifying persistent storage.

Fresh automated deployment with demonstration
data has been verified in an isolated namespace.

The Helm deployment does not replace the original
raw Kubernetes or Docker Compose deployments.

See the [TaskFlow Helm Chart README](helm/taskflow/README.md)
for configuration options and chart-specific guidance.

### GitOps

The GitOps deployment requires a running K3s cluster,
the approved Helm installation and a configured
Argo CD control plane.

Refer to the [GitOps operational runbook](docs/runbooks/gitops-continuous-delivery.md)
for installation, administrative access, fresh
application onboarding and database initialization.

Validate the repository-managed GitOps configuration:

~~~bash
./scripts/ci/validate-gitops.sh
~~~

Preview application bootstrap operations:

~~~bash
./scripts/gitops/bootstrap-taskflow.sh --plan
~~~

For an existing healthy deployment, inspect the
application status using authenticated Kubernetes access:

~~~bash
K=(sudo /usr/local/bin/k3s kubectl --kubeconfig /etc/rancher/k3s/k3s.yaml)

"${K[@]}" -n argocd get application taskflow-gitops

"${K[@]}" -n taskflow-gitops get deployments,statefulsets,pods,pvc
~~~

The current desired configuration represents an
initialized application-stage deployment.

Fresh onboarding requires controlled foundation,
bootstrap, migration and optional seed stages before
application deployment and automated synchronization.

Do not revert the shared main branch to an earlier
initialization stage while an existing application
is managed by Argo CD.

### Observability

On the KodeBox host, with the existing K3s cluster and TaskFlow GitOps
application ready:

~~~bash
./scripts/observability/deploy-monitoring.sh --plan
./scripts/observability/deploy-monitoring.sh --apply
./scripts/observability/verify-monitoring.sh
~~~

The deployment automation checks the pinned chart and approved values,
preserves matching existing release state and protects Grafana credentials.
Monitoring access remains private.

See the [Observability Operations Runbook](docs/runbooks/observability-operations.md)
for prerequisites, access, troubleshooting and safe lifecycle management.

## Repository Structure

| Directory | Purpose |
| --- | --- |
| .github/workflows/ | Continuous integration workflow definitions |
| app/frontend/ | React frontend and Nginx configuration |
| app/backend/ | Node.js backend and REST APIs |
| app/database/ | Hardened PostgreSQL image, bootstrap, migrations and seeds |
| app/compose.yaml | Local application orchestration |
| infrastructure/ | Infrastructure as Code |
| kubernetes/ | K3s configuration, approved release lock and Kubernetes manifests |
| helm/ | TaskFlow Helm chart and approved tooling references |
| gitops/ | Argo CD installation, AppProject, Application and environment configurations |
| observability/ | Monitoring stack configuration, ServiceMonitor, dashboards and alert rules |
| security/ | Security policies and configurations |
| scripts/ | Automation and operational scripts |
| scripts/ci/ | CI, security, SBOM, publishing, signing, Helm and GitOps validation |
| scripts/kubernetes/ | K3s provisioning, credential management, deployment and verification |
| scripts/helm/ | Secure Helm installation, credential provisioning, deployment and verification |
| scripts/gitops/ | Declarative application bootstrap automation |
| scripts/observability/ | Grafana credential provisioning, monitoring deployment and verification |
| tests/ | Platform-level automated tests |
| docs/ | Technical documentation and evidence |

Platform directories are populated incrementally
during their respective implementation phases.

## Implementation Roadmap

- [x] Phase 1: Initial environment setup
- [x] Phase 2: Application preparation and containerization
- [x] Phase 3: Continuous integration
- [x] Phase 4: Container security and supply chain security
- [x] Phase 5: Kubernetes deployment
- [x] Phase 6: Helm application packaging
- [x] Phase 7: GitOps continuous delivery
- [x] Phase 8: Observability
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

The current implementation includes:

- Git history and source secret scanning.
- Environment credentials excluded from Git.
- Dependency and container vulnerability scanning.
- Fail-closed Critical and High vulnerability security gates.
- Restricted application database permissions and SCRAM authentication.
- Non-root application runtime execution.
- Read-only root filesystems and capability restrictions.
- Isolated Docker Compose database networking and loopback-only frontend access.
- Restricted Kubernetes namespace Pod Security enforcement.
- Kubernetes Secrets encryption at rest.
- Restricted administrative Kubernetes configuration.
- Digest-pinned Kubernetes workload images.
- Separate Kubernetes administrative and application database Secrets.
- Default-deny Kubernetes NetworkPolicy isolation.
- Explicit permitted workload communication and DNS resolution.
- Validated same-namespace and cross-namespace network isolation.
- Internal Kubernetes Services without public exposure.
- Least-privilege workflow permissions.
- Checksum-verified security tool installation.
- Image identity verification and GHCR publishing.
- CycloneDX SBOM generation and OCI artifact attachment.
- Keyless Cosign signing and trusted workflow identity verification.
- Version-pinned Helm installation with checksum and signature verification.
- Helm values schema and resource configuration validation.
- External database Secret provisioning safeguards.
- Helm persistent storage retention and controlled release lifecycle.
- Automated Helm chart validation and image publishing dependency gating.
- Version-pinned Argo CD chart installation and provenance verification.
- Loopback-only administrative access through SSH tunneling.
- Initial Argo CD administrator password rotation.
- Restricted GitOps AppProject source, destination and resource permissions.
- Independent GitOps application namespace and database credentials.
- Automated GitOps self-healing and configuration drift correction.
- Explicit approval of resource pruning operations.
- Static GitOps configuration validation through GitHub Actions.
- Monitoring chart version and checksum locks.
- Grafana credentials managed outside Git with Secrets encryption at rest.
- ClusterIP-only monitoring services and private operator access.
- Scoped Prometheus ingress policy for the GitOps backend.

The platform remains a controlled lab implementation.

The recorded zero-vulnerability result is specific
to the scanned images and vulnerability database
snapshot. New vulnerabilities may be reported later.

Some action and base image references remain mutable.
Comprehensive immutable reference pinning, scheduled
registry rescanning and release attestations are
not yet implemented.

Registry publication, SBOM attachment and signing are
sequential operations. A failed subsequent step may
leave a partially published release.

The Kubernetes deployment uses approved immutable
image digests from a repository-managed release lock.

The project does not yet enforce image signatures at
deployment or Kubernetes admission time.

Application authentication, public HTTPS, database TLS,
production secret management, automated backups and
high availability remain future work.

The current Kubernetes environment uses a single
node, one PostgreSQL replica and node-local storage.
It does not provide database failover or node-failure
tolerance.

Deployment automation has been validated through
two non-destructive repeat executions against the
existing Kubernetes environment.

A complete fresh-cluster deployment using the raw
Kubernetes automation remains untested.

Fresh Helm deployment automation with demonstration
data has been verified against the existing K3s cluster.

Controlled standalone Helm upgrades and configuration
rollback have been verified.

Automated synchronization and continuous drift
reconciliation are implemented for the separate
Argo CD-managed GitOps deployment.

Helm rollback does not reverse database schema
migrations.

The tested Helm uninstall and reinstall procedure
preserved and reused the existing PostgreSQL PVC
and external Secrets.

A precautionary logical backup was created and
its archive inventory verified, but full database
restoration has not been independently tested.

PVC retention does not protect against explicit
PVC or namespace deletion.

Fresh non-seeded Helm deployment has been planned
and rendered but not independently deployed.

Helm CI validation does not perform live Kubernetes
deployment or publish charts to an OCI registry.

Comprehensive Helm-specific negative network tests,
CRUD regression and load testing remain outside
the verified Phase 6 scope.

The GitOps deployment uses automated synchronization
and self-healing with automated pruning disabled.

Argo CD tracks the main branch directly and may
reconcile changes before GitHub Actions completes.

Required pull request status checks and branch
protection are not yet configured.

The Argo CD AppProject restricts application sources,
destinations and permitted resource types, but does
not provide a complete multi-tenant security boundary.

Argo CD retains chart-provided control-plane RBAC.
Production SSO, custom administrative RBAC and
publicly trusted TLS are not yet implemented.

Argo CD control-plane images use version tags rather
than immutable image digests.

Independent confirmation of the Argo CD chart
signing-key fingerprint remains recommended.

Repeat execution of GitOps bootstrap automation
has been verified against the existing deployment.
Fresh-environment bootstrap execution has not been
independently tested.

Git-driven configuration rollback preserves application
data but does not automatically reverse database
migrations or restore database contents.

GitOps-specific database backup and restoration
testing remains future work.

Centralized metrics, dashboards and application alert evaluation
are implemented. Prometheus-to-Alertmanager synthetic alert delivery
and resolution are verified. The default null receiver does not provide
external notifications. Centralized logs and distributed tracing remain
future work.

The monitoring namespace uses privileged Pod Security enforcement
with restricted audit and warning profiles to accommodate monitoring
workload requirements. The TaskFlow namespace retains restricted
enforcement and default-deny network isolation. The Node Exporter
requires host access; Grafana uses a volume-permissions initializer.

Monitoring uses single replicas and local-path PVCs. Node failure can
affect application and monitoring availability together. Fresh-cluster
execution of the combined observability automation, monitoring storage
restoration and external alert routes have not been independently
validated. Monitoring infrastructure is managed via operational scripts,
not by a separate Argo CD Application.

The KodeBox lab runs the GitOps reference workload and observability
stack; older application deployments are parked to fit available
capacity. Retained PVC bindings do not constitute a tested backup.
A later AWS/EKS migration will require capacity, storage, access and
security reassessment.

See the [Security Architecture](docs/architecture/security-architecture.md)
for container and supply chain security controls.

See the [Kubernetes Architecture](docs/architecture/kubernetes-architecture.md)
for Kubernetes workload security, network isolation,
persistent storage and architectural boundaries.

See the [GitOps Architecture](docs/architecture/gitops-architecture.md)
for continuous delivery, synchronization, security
boundaries and current GitOps limitations.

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

### Phase 4 - Container Security and Supply Chain Security

| Document | Description |
| --- | --- |
| [Security Architecture](docs/architecture/security-architecture.md) | Security layers, runtime controls, registry publishing and trust boundaries |
| [Container Security Implementation](docs/implementation/container-security.md) | Implementation history, remediation results, controlled failure tests and supply chain validation |
| [Container Security Runbook](docs/runbooks/container-security.md) | Operational security validation, troubleshooting, registry and signature verification |
| [Container Security Policy](scripts/ci/container-security-gate.py) | Fail-closed vulnerability policy evaluator |
| [Security Policy Tests](tests/test_container_security_gate.py) | Automated evaluator validation |
| [Verification Screenshots](docs/screenshots/04-container-security/) | Complete Phase 4 verification evidence |

### Phase 5 - Kubernetes Deployment

| Document | Description |
| --- | --- |
| [Kubernetes Architecture](docs/architecture/kubernetes-architecture.md) | Cluster design, application workloads, network security, storage and deployment automation |
| [Kubernetes Implementation and Validation](docs/implementation/kubernetes-deployment.md) | Implementation milestones, enforcement tests, troubleshooting, recovery and automation results |
| [Kubernetes Deployment Runbook](docs/runbooks/kubernetes-deployment.md) | Deployment, verification, troubleshooting and recovery procedures |
| [Approved Application Release](kubernetes/releases/taskflow-2.0.0.json) | Approved source revision and immutable container image references |
| [K3s Cluster Configuration](kubernetes/cluster/k3s/) | Repository-managed cluster configuration and version |
| [Kubernetes Manifests](kubernetes/) | Declarative application and network security resources |
| [Kubernetes Automation Scripts](scripts/kubernetes/) | Cluster provisioning, Secret management, deployment and application verification |
| [Verification Screenshots](docs/screenshots/05-kubernetes-deployment/) | Kubernetes deployment, security, resilience and automation evidence |

### Phase 6 - Helm Application Packaging

| Document | Description |
| --- | --- |
| [Helm Architecture](docs/architecture/helm-architecture.md) | Chart design, lifecycle strategy and architectural decisions |
| [Helm Implementation and Validation](docs/implementation/helm-packaging.md) | Implementation history, security, lifecycle experiments and CI results |
| [Helm Operational Runbook](docs/runbooks/helm-packaging.md) | Installation, deployment, verification, upgrades and troubleshooting |
| [TaskFlow Helm Chart](helm/taskflow/) | Chart metadata, templates, values and configuration schema |
| [Helm Chart README](helm/taskflow/README.md) | Chart configuration and quick-start instructions |
| [Helm Automation Scripts](scripts/helm/) | Secure installation, credential management, deployment and verification |
| [Helm CI Validation Script](scripts/ci/validate-helm.sh) | Reusable chart and automation validation |
| [Verification Screenshots](docs/screenshots/06-helm-packaging/) | Helm deployment, lifecycle, persistence and CI evidence |

Earlier phase documentation preserves historical
implementation milestones.

Refer to the Phase 4 documentation for container
and supply chain security implementation.

Refer to the Phase 5 documentation for the
independent raw Kubernetes deployment architecture,
workload security and operational procedures.

Refer to the Phase 6 documentation for Helm chart
packaging, release lifecycle management, deployment
automation and CI validation.

### Phase 7 - GitOps Continuous Delivery

- [GitOps architecture](docs/architecture/gitops-architecture.md)
- [GitOps implementation](docs/implementation/gitops-continuous-delivery.md)
- [GitOps operational runbook](docs/runbooks/gitops-continuous-delivery.md)
- [GitOps configuration](gitops/)
- [GitOps bootstrap automation](scripts/gitops/bootstrap-taskflow.sh)
- [GitOps CI validation](scripts/ci/validate-gitops.sh)
- [Phase 7 verification screenshots](docs/screenshots/07-gitops-continuous-delivery/)

### Phase 8 - Observability

- [Observability architecture](docs/architecture/observability-architecture.md)
- [Observability implementation and validation](docs/implementation/observability-implementation.md)
- [Observability operational runbook](docs/runbooks/observability-operations.md)
- [Grafana memory-limit and Helm rollout incident](docs/troubleshooting/grafana-memory-limit-and-rollout.md)
- [KodeBox control-plane resource saturation incident](docs/troubleshooting/kodebox-control-plane-resource-saturation.md)
- [Monitoring configuration](observability/)
- [Monitoring automation](scripts/observability/)
- [Phase 8 verification screenshots](docs/screenshots/08-observability/)

## Author

**Denny Sallu**

Cloud and DevOps Engineering Portfolio Project

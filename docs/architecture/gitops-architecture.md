# GitOps Continuous Delivery Architecture

## 1. Overview

Phase 7 extends the Cloud-Native DevOps Platform with
declarative continuous delivery using Argo CD.

Git acts as the source of truth for the TaskFlow application
configuration, while Argo CD reconciles the desired state
with the actual state of the Kubernetes cluster.

The implementation demonstrates:

- Declarative application onboarding.
- Helm-based manifest generation.
- Controlled database initialization.
- Automated application synchronization.
- Configuration drift detection and self-healing.
- Git-driven rollback.
- Restricted application deployment boundaries.
- Repeatable application bootstrap automation.
- GitOps configuration validation in continuous integration.

## 2. Architecture Objectives

The architecture is designed to:

- Separate application delivery from container image creation.
- Maintain version-controlled deployment configuration.
- Reduce manual Kubernetes configuration changes.
- Detect and correct unauthorized configuration drift.
- Preserve database credentials and persistent storage.
- Restrict application deployment to an approved namespace.
- Provide reproducible and auditable deployment operations.
- Operate within the resource constraints of KodeBox.

## 3. Technology Stack

| Component | Technology |
|---|---|
| Source control | Git and GitHub |
| Continuous integration | GitHub Actions |
| Container registry | GitHub Container Registry |
| Kubernetes distribution | K3s |
| Application packaging | Helm |
| GitOps controller | Argo CD v3.6.7 |
| Argo CD Helm chart | argo-cd 10.21.2 |
| Reference application | TaskFlow 2.0.0 |
| Database | PostgreSQL |
| Persistent storage | K3s local-path provisioner |
| Automation | Bash and Python |
| Configuration validation | Helm, PyYAML and jq |

## 4. High-Level Architecture

```mermaid
flowchart TD
    DEV[Developer] --> GIT[GitHub Repository]
    GIT --> CI[GitHub Actions CI]

    CI --> TEST[Application Tests]
    CI --> SECURITY[Container Security Validation]
    CI --> VALIDATE[Helm and GitOps Validation]

    TEST --> PUBLISH[Approved Image Publishing]
    SECURITY --> PUBLISH
    VALIDATE --> PUBLISH

    PUBLISH --> GHCR[GitHub Container Registry]

    GIT --> ARGO[Argo CD]
    ARGO --> HELM[Helm Manifest Generation]
    HELM --> API[Kubernetes API]

    subgraph K3S[K3s Cluster]
        API --> FRONTEND[TaskFlow Frontend]
        API --> BACKEND[TaskFlow Backend]
        API --> DB[PostgreSQL StatefulSet]

        FRONTEND --> BACKEND
        BACKEND --> DB
        DB --> PVC[Persistent Volume Claim]
    end

    GHCR -. Image Pull .-> FRONTEND
    GHCR -. Image Pull .-> BACKEND
    GHCR -. Image Pull .-> DB
```

GitHub Actions validates and publishes approved container
images. Argo CD independently monitors the Git repository
and reconciles Kubernetes resources.

The TaskFlow Helm chart references approved immutable image
digests. Publishing a new container image does not
automatically promote that image into the running application.

## 5. Argo CD Control Plane

Argo CD is installed in the dedicated argocd namespace
using the official Argo Helm chart.

| Component | Responsibility |
|---|---|
| Application controller | Desired-state comparison and reconciliation |
| Repository server | Git retrieval and Helm manifest generation |
| API server | Dashboard, API and application operations |
| Redis | Control-plane caching |
| ApplicationSet controller | Retained with zero replicas |

Dex, notifications, commit server and Redis HA are disabled
because they are not required for the current laboratory.

The deployment uses a resource-conscious, non-HA profile.

Installation configuration is maintained under
[gitops/argocd](../../gitops/argocd/).

The approved chart version, application version, archive
checksum and signing-key fingerprint are recorded in Git.

Chart checksum and provenance signature verification were
performed before installation using the published Argo Helm
signing key. Independent confirmation of the signing-key
fingerprint was not established.

## 6. Namespace Isolation

```mermaid
flowchart TB
    subgraph CLUSTER[K3s Cluster]
        subgraph ARGO[argocd namespace]
            CONTROLLER[Application Controller]
            PROJECT[Restricted AppProject]
            APP[TaskFlow Application]
        end

        subgraph GITOPS[taskflow-gitops namespace]
            FRONTEND[Frontend Deployment]
            BACKEND[Backend Deployment]
            DATABASE[PostgreSQL StatefulSet]
            STORAGE[Independent PVC]
            SECRETS[Independent Database Secrets]

            FRONTEND --> BACKEND
            BACKEND --> DATABASE
            DATABASE --> STORAGE
            SECRETS --> DATABASE
            SECRETS --> BACKEND
        end

        RAW[taskflow namespace]
        HELM[taskflow-helm namespace]

        PROJECT --> APP
        APP --> CONTROLLER
        CONTROLLER --> FRONTEND
        CONTROLLER --> BACKEND
        CONTROLLER --> DATABASE
    end
```

| Namespace | Responsibility |
|---|---|
| argocd | GitOps control plane |
| taskflow | Original Kubernetes deployment |
| taskflow-helm | Independent Helm-managed deployment |
| taskflow-gitops | Argo CD-managed deployment |

The GitOps application does not adopt or manage the existing
Kubernetes or Helm-managed TaskFlow deployments.

Each deployment maintains independent application resources,
database credentials and persistent storage.

## 7. Declarative Repository Structure

```text
gitops/
├── applications/
│   └── taskflow-gitops.yaml
├── argocd/
│   ├── app-version.txt
│   ├── chart-version.txt
│   ├── sha256.txt
│   ├── signing-key-fingerprint.txt
│   └── values-kodebox.yaml
├── environments/
│   └── kodebox/
│       ├── namespace.yaml
│       └── taskflow-values.yaml
└── projects/
    └── taskflow.yaml

scripts/
├── ci/
│   └── validate-gitops.sh
└── gitops/
    └── bootstrap-taskflow.sh
```

| Configuration | Responsibility |
|---|---|
| Argo CD values | Control-plane installation |
| AppProject | Application security boundaries |
| Application | Git source and synchronization policy |
| Environment values | TaskFlow desired state |
| Namespace manifest | Namespace identity and Pod Security |
| Bootstrap script | Repeatable application onboarding |
| CI validation script | Declarative configuration validation |

## 8. Application Source and Destination

The declarative Application is defined in
[taskflow-gitops.yaml](../../gitops/applications/taskflow-gitops.yaml).

| Property | Configuration |
|---|---|
| Application | taskflow-gitops |
| AppProject | taskflow |
| Git repository | dennysallu/cloud-native-devops-platform |
| Target revision | main |
| Chart path | helm/taskflow |
| Helm release name | taskflow-gitops |
| Destination cluster | https://kubernetes.default.svc |
| Destination namespace | taskflow-gitops |
| Revision history limit | 5 |

Environment-specific Helm values are maintained in
[taskflow-values.yaml](../../gitops/environments/kodebox/taskflow-values.yaml).

Argo CD uses Helm to generate Kubernetes manifests.
It does not manage the application through the traditional
Helm release lifecycle.

GitOps-managed application resources are reconciled by
Argo CD rather than through direct Helm upgrades.

## 9. Controlled Database Initialization

TaskFlow requires database initialization before the
frontend and backend application workloads are deployed.

The existing Helm chart provides five lifecycle stages.

| Stage | Responsibility |
|---|---|
| foundation | PostgreSQL, persistent storage and supporting resources |
| bootstrap | Database application role and permissions |
| migration | Database schema initialization |
| seed | Optional demonstration data |
| application | Frontend and backend deployment |

```mermaid
flowchart TD
    FOUNDATION[Foundation] --> BOOTSTRAP[Database Bootstrap]
    BOOTSTRAP --> MIGRATION[Schema Migration]
    MIGRATION --> SEED{Demo Seed Enabled}
    SEED -->|Yes| DATA[Demo Data Initialization]
    SEED -->|No| APP[Application Deployment]
    DATA --> APP
    APP --> VERIFY[Functional Verification]
    VERIFY --> AUTO[Enable Automated Synchronization]
```

During initial onboarding, lifecycle transitions are
controlled through Git commits and manual synchronization.

Each database initialization Job must complete successfully
before progressing to the next lifecycle stage.

Completed initialization resources are removed through
controlled pruning.

Automated synchronization is enabled only after successful
application deployment and functional verification.

This approach avoids uncontrolled database initialization
and prevents application deployment before the required
database schema is available.

## 10. Automated Synchronization

The Application tracks the main branch of the Git repository.

The final synchronization policy is:

```yaml
syncPolicy:
  automated:
    enabled: true
    prune: false
    selfHeal: true
    allowEmpty: false
  syncOptions:
    - CreateNamespace=false
    - FailOnSharedResource=true
    - PruneLast=true
```

| Control | Purpose |
|---|---|
| Automated synchronization | Reconcile committed desired-state changes |
| Self-healing | Correct live configuration drift |
| Disabled automatic pruning | Require explicit approval for resource removal |
| Disabled allowEmpty | Prevent automated pruning of all managed resources when the desired resource set is empty |
| CreateNamespace=false | Require explicit namespace provisioning |
| FailOnSharedResource=true | Reject resources tracked by another Application |
| PruneLast=true | Perform requested pruning in the final synchronization wave |

Git remains the authoritative source for managed application
configuration.

Automatic synchronization is independent of container image
publishing. Image promotion requires an explicit update to
the approved image references.

## 11. Continuous Delivery and Self-Healing

```mermaid
flowchart TD
    CHANGE[Git Configuration Change] --> REPO[GitHub Repository]
    REPO --> DETECT[Argo CD Detects Change]
    DETECT --> RENDER[Render Helm Manifests]
    RENDER --> COMPARE[Compare Desired and Live State]
    COMPARE --> SYNC[Automated Synchronization]
    SYNC --> CLUSTER[Kubernetes Workloads]
    CLUSTER --> HEALTH[Application Health Assessment]

    DRIFT[Manual Configuration Drift] --> COMPARE
```

Continuous delivery was verified by changing the frontend
replica count from one to two through a Git commit.

Argo CD detected the desired-state change and automatically
reconciled the frontend Deployment.

Self-healing was verified by introducing controlled live
configuration drift and observing automatic reconciliation
back to the Git-managed desired state.

These tests demonstrate both Git-driven delivery and
continuous configuration reconciliation.

Verification evidence:

- [Automated synchronization](../screenshots/07-gitops-continuous-delivery/14-gitops-automated-synchronization-and-frontend-scaling.png)
- [Self-healing and drift correction](../screenshots/07-gitops-continuous-delivery/15-gitops-automated-self-healing-and-drift-correction.png)

## 12. Git-Driven Rollback

Rollback is performed by reverting the relevant Git commit
rather than manually modifying Kubernetes workloads.

The frontend scaling change was reverted through Git,
restoring the resource-efficient single-replica configuration.

Argo CD automatically reconciled the reverted desired state.

The rollback verification demonstrated:

- Restoration of the intended frontend replica count.
- Healthy application workloads.
- Preservation of persistent database storage.
- Preservation of application data.

Git-driven rollback maintains an auditable configuration
history and keeps the repository aligned with the cluster.

Application configuration rollback does not automatically
reverse database migrations or restore database contents.

Database recovery requires a separate, explicitly planned
backup and restoration procedure.

Verification evidence:

- [Git-driven rollback and data preservation](../screenshots/07-gitops-continuous-delivery/16-gitops-automated-rollback-and-data-preservation.png)

## 13. Security Architecture

The GitOps implementation uses layered security controls.

### 13.1 AppProject Restrictions

The restricted AppProject permits only the approved
Git repository and taskflow-gitops destination namespace.

Cluster-scoped resource management is prohibited.

The permitted namespaced resource types are:

- ConfigMap.
- Service.
- Deployment.
- StatefulSet.
- Job.
- NetworkPolicy.

Database Secrets and namespace provisioning remain
outside the Application-managed resource inventory.

An unauthorized destination test confirmed that the
AppProject rejects deployment to the default namespace.

The temporary test Application was removed after validation.

### 13.2 Workload Security

The GitOps namespace enforces restricted Pod Security.

The existing TaskFlow Helm chart provides:

- Non-root container execution.
- Restricted container security contexts.
- Read-only root filesystems.
- Immutable container image references.
- Default-deny NetworkPolicy.
- Explicit application and database traffic permissions.
- Independent database credentials and persistent storage.

Database credentials are provisioned outside Git.
Kubernetes Secrets encryption at rest is enabled.

### 13.3 Argo CD Access Security

The Argo CD API server uses an internal ClusterIP Service.

Dashboard access is established through Kubernetes
port forwarding and an SSH tunnel.

The initial administrative password was changed,
and the initial administrative Secret was removed.

Annotation-based resource tracking is configured.

No public Argo CD ingress is configured.

### 13.4 Resource Deletion Protection

Automated pruning remains disabled.

Resource removal requires an explicitly requested
synchronization with pruning enabled.

Database PVC retention is configured independently
of the Application synchronization policy.

PVC retention does not replace database backups.

Verification evidence:

- [AppProject security boundary enforcement](../screenshots/07-gitops-continuous-delivery/17-gitops-appproject-security-boundary-enforcement.png)

## 14. Bootstrap Automation

Application onboarding is automated through
[scripts/gitops/bootstrap-taskflow.sh](../../scripts/gitops/bootstrap-taskflow.sh).

The script provides two execution modes:

| Mode | Responsibility |
|---|---|
| --plan | Review configuration and prerequisites |
| --apply | Apply declarative onboarding configuration |

The automation performs:

- Declarative configuration validation.
- Helm configuration validation.
- Kubernetes and Argo CD readiness checks.
- Local and remote Git revision consistency checks.
- Restricted namespace provisioning.
- Database Secret provisioning or preservation.
- AppProject and Application configuration.

Fresh onboarding requires the foundation lifecycle
stage and disabled automated synchronization.

Database lifecycle transitions remain manually controlled.

Repeatable execution was verified against the existing
deployment without replacing database Secrets,
persistent storage or application workloads.

Verification evidence:

- [Repeatable bootstrap automation](../screenshots/07-gitops-continuous-delivery/18-gitops-repeatable-bootstrap-automation.png)

## 15. Continuous Integration Integration

GitOps validation is integrated into the existing
GitHub Actions continuous integration workflow.

The Helm validation job now includes GitOps configuration
and automation validation.

The validation script is maintained at
[scripts/ci/validate-gitops.sh](../../scripts/ci/validate-gitops.sh).

Validation covers:

- Bootstrap automation syntax.
- Application and AppProject configuration.
- Approved repository and destination restrictions.
- Namespace Pod Security configuration.
- Automated synchronization safety controls.
- Helm linting and manifest generation.
- Rendered resource inventory and security boundaries.
- Duplicate resources and unexpected Helm hooks.

The final GitOps application configuration renders
16 Kubernetes resources.

The CI workflow performs static configuration validation.
It does not require access to the KodeBox cluster.

Argo CD independently performs continuous delivery.

Verification evidence:

- [GitHub Actions GitOps validation](../screenshots/07-gitops-continuous-delivery/19-gitops-github-actions-ci-validation.png)

## 16. Architectural Decisions

| Decision | Rationale |
|---|---|
| Non-HA Argo CD | Operate within single-node laboratory constraints |
| Independent GitOps namespace | Preserve existing deployment environments |
| Reuse existing Helm chart | Avoid duplicate application manifests |
| Controlled database initialization | Enforce initialization ordering |
| Automated synchronization | Reduce manual deployment operations |
| Self-healing | Reconcile live configuration drift |
| Disabled automatic pruning | Reduce accidental resource deletion risk |
| Git-driven rollback | Preserve auditable configuration history |
| External database Secrets | Prevent credentials from entering Git |
| Restricted AppProject | Limit application deployment boundaries |
| Immutable image digests | Ensure explicit application image promotion |
| ClusterIP and SSH tunnel | Avoid public control-plane exposure |
| CI configuration validation | Detect configuration errors before promotion |

## 17. Current Limitations and Future Improvements

The current implementation is a functional GitOps
laboratory rather than a production HA platform.

Current limitations include:

- Single-node Kubernetes cluster.
- Non-HA Argo CD control plane.
- Node-local persistent storage.
- Self-signed Argo CD TLS certificate.
- Built-in administrative authentication.
- Default chart-provided Argo CD controller permissions.
- Manual database lifecycle transitions.
- Manual promotion of approved container image digests.
- No enforced pre-merge CI gate demonstrated.
- Fresh bootstrap automation not independently exercised.
- No GitOps-specific database restoration test.
- No centralized observability or alerting integration yet.

AppProject restrictions provide application-level
deployment boundaries but do not replace Kubernetes RBAC.

CI validation and Argo CD reconciliation operate
independently. CI success is not currently an enforced
prerequisite for Argo CD to reconcile changes on main.

Future improvements include centralized observability,
policy enforcement, progressive delivery, recovery
automation and managed cloud Kubernetes infrastructure.

These improvements are addressed through subsequent
implementation phases.

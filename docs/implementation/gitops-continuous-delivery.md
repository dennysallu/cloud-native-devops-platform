# GitOps Continuous Delivery Implementation

## 1. Overview

Phase 7 implements declarative continuous delivery
using Argo CD on the existing K3s cluster.

The implementation extends the existing TaskFlow Helm
chart with Git-managed application configuration,
automated synchronization, self-healing and rollback.

The original Docker Compose, Kubernetes and Helm
deployments remain independent of the GitOps deployment.

Architecture reference:

- [GitOps architecture](../architecture/gitops-architecture.md)

## 2. Implementation Objectives

- Install a version-pinned Argo CD control plane.
- Establish secure administrative access.
- Define declarative application deployment configuration.
- Restrict application deployment boundaries.
- Perform controlled database initialization.
- Deploy and verify the complete TaskFlow application.
- Enable automated synchronization and self-healing.
- Demonstrate Git-driven rollback and data preservation.
- Automate repeatable application onboarding.
- Integrate GitOps validation into GitHub Actions.

## 3. Implementation Environment

| Component | Configuration |
|---|---|
| Environment | KodeKloud KodeBox |
| Hostname | devops-lab |
| Operating system | Ubuntu 24.04.5 LTS |
| CPU | 2 vCPU |
| Memory | 3.8 GiB |
| Kubernetes | K3s v1.37.4+k3s1 |
| Cluster topology | Single node |
| Helm | v4.3.3 |
| Argo CD | v3.6.7 |
| Argo CD chart | 10.21.2 |
| TaskFlow application | 2.0.0 |
| TaskFlow chart | 0.1.0 |
| Storage class | local-path |
| Git branch | main |

The implementation uses a resource-conscious deployment
profile suitable for the available laboratory capacity.

## 4. Implementation Summary

| Implementation activity | Result |
|---|---|
| Version-pinned Argo CD installation | Passed |
| Control-plane readiness | Passed |
| Administrative access configuration | Passed |
| Declarative Application onboarding | Passed |
| Database foundation synchronization | Passed |
| Database role initialization | Passed |
| Database schema migration | Passed |
| Demonstration data initialization | Passed |
| Complete application deployment | Passed |
| Application functional verification | Passed |
| Automated Git-driven synchronization | Passed |
| Configuration drift correction | Passed |
| Git-driven rollback | Passed |
| Persistent storage and data preservation | Passed |
| AppProject destination restriction test | Passed |
| Repeatable bootstrap execution | Passed |
| Local GitOps CI validation | Passed |
| GitHub Actions integration | Implemented |

The implementation evidence is maintained under
[Phase 7 verification screenshots](../screenshots/07-gitops-continuous-delivery/).

## 5. Argo CD Installation

Argo CD was installed using the official Argo Helm chart.

The installation configuration is maintained under
[gitops/argocd](../../gitops/argocd/).

### 5.1 Version and Supply Chain Verification

| Component | Approved version |
|---|---|
| Argo CD Helm chart | 10.21.2 |
| Argo CD application | v3.6.7 |

The chart archive was downloaded with its provenance file.

The following verification controls were implemented:

- Explicit chart version selection.
- SHA256 archive checksum verification.
- Signing-key fingerprint verification.
- Helm chart provenance signature verification.
- Strict Helm linting.
- Rendered manifest inspection.

The approved versions, checksum and signing-key
fingerprint are maintained in version-controlled files.

The signing key was obtained from the official Argo Helm
repository. Independent fingerprint confirmation was
not established.

### 5.2 Resource-Conscious Configuration

The installation uses a non-HA configuration suitable
for the single-node KodeBox environment.

| Component | Configuration |
|---|---|
| Application controller | One replica |
| Repository server | One replica |
| API server | One replica |
| Redis | One replica |
| ApplicationSet controller | Zero replicas |
| Dex | Disabled |
| Notifications | Disabled |
| Commit server | Disabled |
| Redis HA | Disabled |
| API server Service | ClusterIP |
| Public ingress | Disabled |

CPU and memory requests and limits are explicitly
configured for the active control-plane components.

Configuration reference:

- [Argo CD KodeBox values](../../gitops/argocd/values-kodebox.yaml)

### 5.3 Installation Verification

The Helm installation completed successfully.

All four active Argo CD control-plane Pods reached
the Running and Ready state.

The required Application, AppProject and ApplicationSet
custom resource definitions were available.

The Argo CD health endpoint responded successfully.

The existing TaskFlow deployments remained operational
following the Argo CD installation.

Verification evidence:

- [Installation and workload readiness](../screenshots/07-gitops-continuous-delivery/01-argocd-version-pinned-installation-and-workload-readiness.png)
- [Runtime verification and node health](../screenshots/07-gitops-continuous-delivery/02-argocd-runtime-verification-and-node-health.png)

## 6. Administrative Access Configuration

The Argo CD dashboard was accessed through Kubernetes
port forwarding combined with an SSH tunnel.

The dashboard was not exposed through a public
LoadBalancer, NodePort or ingress.

The following administrative controls were implemented:

- Loopback-only Kubernetes port forwarding.
- SSH local port forwarding from the MacBook.
- Initial administrator authentication.
- Administrative password change.
- Successful authentication using the new password.
- Removal of the initial administrative Secret.

The dashboard uses a self-signed TLS certificate.
The SSH tunnel provides encrypted remote transport,
but the browser does not independently establish trust
in the Argo CD TLS certificate.

Administrative credentials are excluded from Git
and public verification screenshots.

Verification evidence:

- [Authenticated Argo CD dashboard](../screenshots/07-gitops-continuous-delivery/03-argocd-authenticated-dashboard.png)

## 7. Namespace and Database Secret Provisioning

A dedicated taskflow-gitops namespace was provisioned.

The namespace configuration includes restricted
Pod Security enforcement, auditing and warnings.

Independent PostgreSQL administrator and application
credentials were provisioned using the existing
Helm Secret automation.

The automation verifies namespace security requirements
and Kubernetes Secrets encryption before provisioning.

Existing valid credentials are preserved without rotation.

Database credentials are not stored in the Git repository.

The GitOps deployment uses independent persistent storage
and does not reuse the database volumes belonging to
the original Kubernetes or Helm deployments.

Configuration references:

- [Namespace manifest](../../gitops/environments/kodebox/namespace.yaml)
- [Database Secret automation](../../scripts/helm/create-taskflow-secrets.sh)

## 8. Declarative Application Onboarding

The TaskFlow application was onboarded using a
declarative AppProject and Application.

### 8.1 AppProject Configuration

The AppProject restricts:

- Approved Git repository.
- Destination Kubernetes cluster.
- Destination namespace.
- Permitted namespaced resource types.
- Cluster-scoped resource management.

Orphaned resource warnings are enabled.

### 8.2 Application Configuration

| Property | Configuration |
|---|---|
| Application name | taskflow-gitops |
| AppProject | taskflow |
| Target revision | main |
| Source chart | helm/taskflow |
| Helm release name | taskflow-gitops |
| Destination namespace | taskflow-gitops |
| Resource tracking | Annotation-based |
| Initial synchronization | Manual |
| Initial lifecycle stage | foundation |

The existing TaskFlow Helm chart is reused without
duplicating the application manifests.

Environment-specific configuration is maintained
in a dedicated GitOps values file.

Configuration references:

- [AppProject](../../gitops/projects/taskflow.yaml)
- [Application](../../gitops/applications/taskflow-gitops.yaml)
- [Environment values](../../gitops/environments/kodebox/taskflow-values.yaml)

Verification evidence:

- [Declarative application onboarding](../screenshots/07-gitops-continuous-delivery/04-argocd-declarative-application-onboarding.png)

## 9. Database Foundation Deployment

The initial Application configuration used the
foundation lifecycle stage with manual synchronization.

Argo CD deployed the PostgreSQL StatefulSet, Services,
ConfigMaps, NetworkPolicies and persistent storage.

The following conditions were verified:

- Successful Application synchronization.
- PostgreSQL StatefulSet readiness.
- Persistent Volume Claim binding.
- Database workload health.
- Independent namespace and storage allocation.

The database uses a 2 GiB ReadWriteOnce volume
provisioned through the local-path storage class.

Verification evidence:

- [Foundation synchronization](../screenshots/07-gitops-continuous-delivery/05-argocd-foundation-synchronization-success.png)

## 10. Controlled Database Initialization

Database initialization was performed through sequential
Git-managed lifecycle transitions.

### 10.1 Database Bootstrap

The lifecycle stage was changed to bootstrap.

Argo CD synchronized the database bootstrap Job,
which configured the application database role
and required permissions.

Job completion and execution logs were verified
before progressing to schema migration.

Verification evidence:

- [Database bootstrap verification](../screenshots/07-gitops-continuous-delivery/06-gitops-database-bootstrap-verification.png)

### 10.2 Database Schema Migration

The lifecycle stage was changed to migration.

The migration Job initialized the required
TaskFlow database schema.

Completed resources from the previous lifecycle stage
were removed through explicitly requested pruning.

Migration Job completion was verified before
progressing to demonstration data initialization.

Verification evidence:

- [Database migration and controlled pruning](../screenshots/07-gitops-continuous-delivery/07-gitops-database-migration-and-controlled-pruning.png)

### 10.3 Demonstration Data Initialization

The lifecycle stage was changed to seed.

The database seed Job initialized demonstration
data for application functional verification.

Successful Job completion was verified.

Verification evidence:

- [Database seed verification](../screenshots/07-gitops-continuous-delivery/08-gitops-database-seed-verification.png)

### 10.4 Lifecycle Transition History

| Commit | Lifecycle stage |
|---|---|
| 72d1870 | foundation |
| b9de92a | bootstrap |
| dbfea6f | migration |
| 9e14dac | seed |
| 84a818d | application |

Each lifecycle transition is recorded in Git,
providing an auditable database initialization history.

## 11. Complete Application Deployment

Following successful database initialization,
the lifecycle stage was changed to application.

Argo CD synchronized the complete TaskFlow application.

The resource-conscious configuration uses:

| Workload | Desired replicas |
|---|---|
| Frontend Deployment | 1 |
| Backend Deployment | 1 |
| PostgreSQL StatefulSet | 1 |

The final application resource inventory contains:

| Resource type | Count |
|---|---|
| ConfigMap | 3 |
| Deployment | 2 |
| NetworkPolicy | 6 |
| Service | 4 |
| StatefulSet | 1 |
| Total | 16 |

Helm application connectivity test hooks are disabled
for the Argo CD-managed environment.

Application images use immutable digest references.

All application workloads reached the Ready state,
and the database PVC remained Bound.

Verification evidence:

- [Complete application deployment](../screenshots/07-gitops-continuous-delivery/09-gitops-complete-application-deployment.png)
- [Workload readiness and storage verification](../screenshots/07-gitops-continuous-delivery/10-gitops-workload-readiness-and-storage-verification.png)

## 12. End-to-End Application Verification

Application verification was performed after the
complete GitOps deployment reached a healthy state.

The verification covered:

- Argo CD synchronization and application health.
- Frontend and backend workload readiness.
- PostgreSQL workload readiness.
- Application Service connectivity.
- Frontend-to-backend communication.
- Backend-to-database communication.
- Application API responses.
- Availability of initialized demonstration data.
- Browser-based application functionality.

The application was successfully accessed and
functionally verified through the frontend interface.

The original Kubernetes and Helm-managed deployments
remained independent of the GitOps application.

Verification evidence:

- [End-to-end application verification](../screenshots/07-gitops-continuous-delivery/11-gitops-end-to-end-application-verification.png)
- [Application functional validation](../screenshots/07-gitops-continuous-delivery/12-gitops-application-functional-validation.png)

## 13. Automated Continuous Delivery

### 13.1 Automated Synchronization Configuration

After successful application verification, automated
synchronization and self-healing were enabled.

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

Automatic pruning remains disabled to reduce the
risk of unintended resource deletion.

Configuration commit: 44bb941.

Verification evidence:

- [Automated synchronization configuration](../screenshots/07-gitops-continuous-delivery/13-argocd-automated-sync-and-self-healing-configuration.png)

### 13.2 Git-Driven Continuous Delivery

The frontend replica count was increased from one
to two through a committed configuration change.

Argo CD detected the Git revision and automatically
synchronized the updated desired state.

The frontend Deployment reached the requested
replica count without manual synchronization.

Configuration commit: 7ba5499.

Verification evidence:

- [Automated synchronization and scaling](../screenshots/07-gitops-continuous-delivery/14-gitops-automated-synchronization-and-frontend-scaling.png)

### 13.3 Automated Self-Healing

Controlled configuration drift was introduced
directly into the frontend Deployment.

Argo CD detected the difference between the live
configuration and the Git-managed desired state.

Self-healing automatically restored the intended
configuration without requiring a new Git commit.

Verification evidence:

- [Self-healing and drift correction](../screenshots/07-gitops-continuous-delivery/15-gitops-automated-self-healing-and-drift-correction.png)

### 13.4 Git-Driven Rollback

The frontend scaling commit was reverted to restore
the resource-efficient single-replica configuration.

Argo CD automatically synchronized the reverted
configuration.

The following conditions were verified:

- Application synchronization status: Synced.
- Application health status: Healthy.
- Synchronization operation: Succeeded.
- Frontend replica count restored to one.
- Backend and database workloads remained healthy.
- Original GitOps persistent volume preserved.
- Existing application data remained available.

Rollback commit: e78e66f.

This test demonstrates configuration rollback.
Container image rollback and database restoration
were not exercised during this activity.

Verification evidence:

- [Git-driven rollback and data preservation](../screenshots/07-gitops-continuous-delivery/16-gitops-automated-rollback-and-data-preservation.png)

## 14. Security Boundary Verification

The final GitOps security configuration was reviewed.

| Security control | Result |
|---|---|
| Approved source repository | Configured |
| Restricted destination namespace | Configured |
| Cluster-scoped resource restrictions | Configured |
| Namespaced resource allowlist | Configured |
| Restricted Pod Security | Configured |
| Default-deny NetworkPolicy | Configured |
| External database Secret provisioning | Configured |
| Secrets encryption at rest | Enabled |
| Automated pruning | Disabled |
| Public Argo CD exposure | Not configured |

A temporary Application was created using the
restricted AppProject and an unauthorized destination.

Argo CD rejected the default namespace destination
with an InvalidSpecError condition.

The temporary Application was removed after testing.

The legitimate TaskFlow Application remained
Synced and Healthy.

This test verifies destination namespace enforcement.
It does not constitute exhaustive security testing
of every AppProject restriction.

Verification evidence:

- [AppProject security boundary enforcement](../screenshots/07-gitops-continuous-delivery/17-gitops-appproject-security-boundary-enforcement.png)

## 15. Repeatable Bootstrap Automation

The application bootstrap script was implemented at
[scripts/gitops/bootstrap-taskflow.sh](../../scripts/gitops/bootstrap-taskflow.sh).

The script defaults to a read-only planning mode.
Configuration changes require explicit --apply execution.

The automation validates prerequisites and applies
the namespace, database Secrets, AppProject and
Application configuration.

Repeat execution was tested against the existing
healthy GitOps deployment.

Resource identity checks confirmed preservation of:

- PostgreSQL administrator Secret.
- PostgreSQL application Secret.
- PostgreSQL Persistent Volume Claim.
- PostgreSQL StatefulSet.
- Frontend Deployment.
- Backend Deployment.

The Application remained Synced and Healthy.

The script does not automatically synchronize,
prune or delete application resources.

Fresh-environment bootstrap execution was not
independently tested.

Verification evidence:

- [Repeatable bootstrap automation](../screenshots/07-gitops-continuous-delivery/18-gitops-repeatable-bootstrap-automation.png)

## 16. GitHub Actions Integration

GitOps configuration validation was integrated
into the existing continuous integration workflow.

The validation script is maintained at
[scripts/ci/validate-gitops.sh](../../scripts/ci/validate-gitops.sh).

The existing Helm validation job was extended
and renamed Helm & GitOps Validation.

The validation includes:

- Bash automation syntax validation.
- Declarative YAML configuration validation.
- AppProject and Application boundary checks.
- Synchronization policy validation.
- Restricted namespace configuration checks.
- Strict Helm linting and manifest rendering.
- Expected resource inventory validation.
- Duplicate resource and Helm hook detection.

Container image publishing depends on successful
container build and Helm and GitOps validation jobs.

Implementation commit: 13a6d95.

GitHub Actions workflow run 57 completed successfully,
including the Helm & GitOps Validation job.

The CI workflow does not require Kubernetes credentials
or direct access to the KodeBox cluster.

Argo CD independently reconciles the main branch.
CI success is not an enforced Argo CD deployment gate.

Verification evidence:

- [GitHub Actions GitOps validation](../screenshots/07-gitops-continuous-delivery/19-gitops-github-actions-ci-validation.png)

## 17. Final Implementation State

| Component | Final state |
|---|---|
| Argo CD Helm release | Deployed |
| Argo CD control-plane workloads | Ready |
| TaskFlow Application synchronization | Synced |
| TaskFlow Application health | Healthy |
| Automated synchronization | Enabled |
| Automated self-healing | Enabled |
| Automated pruning | Disabled |
| Application lifecycle stage | application |
| Frontend Deployment | 1/1 Ready |
| Backend Deployment | 1/1 Ready |
| PostgreSQL StatefulSet | 1/1 Ready |
| Database PVC | Bound |
| Database credentials | Preserved |
| Application data | Preserved |
| Bootstrap automation | Implemented and repeat-tested |
| GitOps CI validation | Passed |
| Existing deployment environments | Preserved |

The final configuration retains a resource-conscious
deployment profile appropriate for the single-node
KodeBox environment.

## 18. Verification Evidence

Phase 7 implementation and verification activities
are documented through 19 screenshots.

The evidence covers:

- Argo CD installation and administrative access.
- Declarative application onboarding.
- Database initialization and controlled pruning.
- Application deployment and functional verification.
- Automated synchronization and frontend scaling.
- Automated self-healing and drift correction.
- Git-driven rollback and data preservation.
- AppProject destination restriction enforcement.
- Repeatable bootstrap automation.
- GitHub Actions configuration validation.

All verification screenshots are maintained in the
[Phase 7 evidence directory](../screenshots/07-gitops-continuous-delivery/).

## 19. Implementation Conclusion

Phase 7 successfully establishes declarative GitOps
continuous delivery for the TaskFlow application.

The implementation demonstrates:

- Version-controlled infrastructure configuration.
- Declarative application deployment using Argo CD.
- Reusable Helm-based manifest generation.
- Controlled database lifecycle management.
- Automated continuous delivery and reconciliation.
- Configuration drift detection and self-healing.
- Auditable Git-driven configuration rollback.
- Persistent storage and application data preservation.
- Application-level deployment restrictions.
- Repeatable application onboarding automation.
- Continuous integration of GitOps configuration validation.

The implementation is validated within a single-node
laboratory environment.

Production high availability, centralized observability,
enforced deployment approval gates and comprehensive
disaster recovery remain outside the current phase.

The next implementation phase introduces centralized
observability and application monitoring.

Related documentation:

- [GitOps architecture](../architecture/gitops-architecture.md)
- [GitOps operational runbook](../runbooks/gitops-continuous-delivery.md)
- [Helm application packaging](helm-packaging.md)
- [Kubernetes deployment](kubernetes-deployment.md)
- [Project README](../../README.md)

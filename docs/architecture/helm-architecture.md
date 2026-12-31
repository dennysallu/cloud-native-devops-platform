# TaskFlow Helm Architecture

## 1. Overview

This document defines the proposed Helm packaging architecture for
TaskFlow within the Cloud-Native DevOps Platform project.

The Helm implementation builds upon the existing verified Kubernetes
deployment rather than replacing its application architecture.

The objective is to deliver a reusable, secure, reproducible and
operationally manageable Helm application chart while preserving the
existing application release and security controls.

## 2. Architecture Status

| Item | Status |
| --- | --- |
| Application version | 2.0.0 |
| Proposed chart version | 0.1.0 |
| Approved Helm version | v4.3.3 |
| Architecture assessment | Completed |
| Chart implementation | Pending |
| Chart validation | Pending |
| Helm release deployment | Pending |
| Lifecycle acceptance | Pending |

This document records design decisions and implementation requirements.
It does not establish that the proposed Helm chart has already been
implemented or validated.

## 3. Design Objectives

- Preserve the approved TaskFlow application release.
- Reuse immutable, digest-pinned container images.
- Preserve existing Kubernetes security controls.
- Support environment-specific deployment configuration.
- Ensure deterministic database initialization.
- Protect persistent database storage.
- Keep database credentials outside Helm values and source control.
- Support controlled installation, upgrade, rollback and uninstall.
- Preserve the existing Kubernetes and Docker Compose deployments.
- Provide reproducible validation and operational documentation.

## 4. Deployment Architecture

The KodeBox environment will contain three independent TaskFlow
deployments during Helm validation.

```mermaid
flowchart TB
    subgraph HOST["KodeBox - devops-lab"]
        subgraph COMPOSE["Existing Docker Compose"]
            CF["Frontend"]
            CB["Backend"]
            CD["PostgreSQL"]
            CV["Docker volume"]
            CF --> CB --> CD --> CV
        end

        subgraph K3S["K3s Kubernetes Cluster"]
            subgraph BASE["taskflow namespace"]
                KF["Frontend - 2 replicas"]
                KB["Backend - 2 replicas"]
                KD["PostgreSQL - 1 replica"]
                KV["Existing 2Gi PVC"]
                KF --> KB --> KD --> KV
            end

            subgraph HELM["taskflow-helm namespace"]
                HF["Frontend - configurable replicas"]
                HB["Backend - configurable replicas"]
                HD["PostgreSQL - 1 replica"]
                HV["Independent 2Gi PVC"]
                HF --> HB --> HD --> HV
            end
        end
    end
```

The existing Kubernetes deployment remains the verified reference
implementation throughout Helm development.

The Helm release must not adopt, replace or modify resources belonging
to the existing taskflow namespace.

The existing Docker Compose application remains independently accessible
through its existing localhost port mapping.

## 5. Chart Identity and Organization

| Property | Proposed configuration |
| --- | --- |
| Chart name | taskflow |
| Chart API version | v2 |
| Chart type | application |
| Chart version | 0.1.0 |
| Application version | 2.0.0 |
| Chart directory | helm/taskflow/ |
| Validation release name | taskflow |
| Validation namespace | taskflow-helm |
| Default values | values.yaml |
| KodeBox values override | values-kodebox.yaml |
| Values validation | values.schema.json |

The chart will be purpose-built for the existing application architecture.

Resource names and selectors will be release-aware. Namespace references
will be derived from the Helm release namespace where appropriate.

The initial chart will not introduce unnecessary external chart
dependencies.

The chart structure will separate metadata, configuration values,
template helpers, application resources, database initialization files
and release tests.

## 6. Application Release Integrity

The approved application release is defined in:

`kubernetes/releases/taskflow-2.0.0.json`

The Helm implementation must preserve the approved frontend, backend
and PostgreSQL image references.

Container images must use immutable SHA-256 digest references.

The existing image verification and provenance requirements remain
applicable. Digest pinning alone does not establish image authenticity.

The initial Helm implementation is not expected to require application
source changes or container image rebuilds.

Chart versioning and application versioning will remain independent.

## 7. Configuration Architecture

The chart configuration model will support:

- Approved immutable container image references.
- Backend and frontend replica counts.
- Container resource requests and limits.
- Supported application configuration settings.
- Existing Secret names and key references.
- Database storage class and initial capacity.
- Database initialization lifecycle controls.
- Optional demonstration seed data.
- Cluster DNS configuration.
- Supported network policy configuration.

The following application constraints will remain fixed or explicitly
validated:

- Database name: taskflow.
- Application database role: taskflow.
- Administrative database role: postgres.
- PostgreSQL replica count: one.
- Required workload security controls.
- Supported database initialization file structure.

The values schema must reject unsupported or invalid configuration.

Configuration changes that require workload recreation or rollout must
be handled explicitly. Relevant mounted configuration changes should
trigger controlled workload rollouts.

## 8. Database Initialization Architecture

The existing database initialization implementation provides:

- Transactional bootstrap operations.
- Application role configuration and least-privilege enforcement.
- Ordered database migrations.
- Migration and seed history tracking.
- SHA-256 checksum verification.
- PostgreSQL advisory locking.
- Repeatable initialization behavior.

Advisory locks prevent conflicting protected operations from running
concurrently but do not establish the required execution order.

The proposed Helm deployment workflow will explicitly sequence database
initialization before enabling application workloads.

```mermaid
flowchart TD
    A["Provision restricted namespace"] --> B["Provision external Secrets"]
    B --> C["Install Helm database foundation"]
    C --> D["Wait for PostgreSQL readiness"]
    D --> E["Execute database bootstrap"]
    E --> F["Execute database migrations"]
    F --> G{"Demo seed enabled?"}
    G -->|Yes| H["Execute database seed"]
    G -->|No| I["Enable application workloads"]
    H --> I
    I --> J["Wait for application readiness"]
    J --> K["Run release acceptance tests"]
```

The deployment automation must stop when any required initialization
stage fails.

The chart and deployment automation must define how completed Jobs are
retained, recreated or replaced during subsequent operations.

Completed Job specifications must not be patched in ways that violate
Kubernetes immutability requirements.

Database initialization must not depend on Helm hook ordering alone.

A pre-install hook must not assume that the release database or its
configuration resources already exist.

A post-install hook must not introduce a dependency cycle between
application readiness and database initialization.

The precise Job ownership and execution mechanism will be finalized
during chart implementation and validated before deployment.

## 9. Application Readiness and Dependency Management

The current backend readiness endpoint checks database connectivity.

A successful database connection does not establish that the required
application schema has been initialized.

The initial deployment workflow must therefore prevent application
availability until required bootstrap and migration operations succeed.

Backend and frontend workloads will preserve their existing health
probe configurations unless a documented change is required.

Release acceptance must include functional API checks in addition to
Kubernetes workload readiness.

## 10. Security Architecture

The Helm implementation must preserve the existing security baseline.

| Security control | Requirement |
| --- | --- |
| Pod Security Admission | Restricted |
| Container execution | Non-root |
| Privilege escalation | Disabled |
| Linux capabilities | Drop all |
| Seccomp | RuntimeDefault |
| Root filesystem | Read-only where required by baseline |
| Service account tokens | Disabled where unnecessary |
| Container images | Approved digest-pinned references |
| Database authentication | SCRAM-SHA-256 |
| Database application role | Least privilege |
| Network isolation | Preserve six baseline policy functions |
| Service exposure | ClusterIP by default |

Namespace security configuration will be provisioned before installing
the Helm release.

The chart must preserve required security contexts, writable volume
mounts and application-specific runtime permissions.

NetworkPolicy selectors must be consistent with release-aware workload
labels and service dependencies.

Security-sensitive configuration must not be exposed as unrestricted
values that can silently weaken the baseline.

## 11. Secret Management

Database credentials will be provisioned independently of the Helm chart.

The Helm release will reference existing Kubernetes Secrets rather than
embedding actual database credentials in chart templates or values.

The Helm validation namespace must receive independent credentials.

Credentials belonging to the existing taskflow namespace must not be
copied or reused for the Helm validation release.

Actual credential values must not be committed to source control,
included in screenshots, passed as Helm values or printed in logs.

Secret provisioning must preserve existing valid credentials unless an
explicit credential rotation procedure is requested.

Database bootstrap can reapply the application role password from the
supplied Secret. This behavior must be considered during retries and
credential maintenance.

Kubernetes Secret access must remain restricted through appropriate
authorization. External provisioning does not eliminate the need to
protect Secrets within the cluster.

## 12. Persistent Storage Architecture

| Property | KodeBox configuration |
| --- | --- |
| Storage class | local-path |
| Provisioner | rancher.io/local-path |
| Initial capacity | 2Gi |
| Access mode | ReadWriteOnce |
| Binding mode | WaitForFirstConsumer |
| PV reclaim policy | Delete |
| Volume expansion | Not supported |

PostgreSQL will use a StatefulSet with a persistent volume claim
template.

The Helm validation release must use storage independent of the
existing TaskFlow deployments.

StatefulSet PVC retention will be configured to preserve database
storage during supported workload deletion and scaling operations.

The release lifecycle must validate the expected PVC behavior during
uninstall and subsequent reinstallation.

Deleting a retained PVC or its namespace can result in deletion of the
underlying persistent volume.

PVC retention is not a database backup or disaster recovery mechanism.

The single-node local-path storage architecture does not provide
database high availability or protection against node failure.

## 13. Environment-Specific Deployment Profiles

The standard profile preserves the existing application replica and
resource configuration.

The KodeBox profile reduces backend and frontend replica counts for
initial isolated Helm validation.

| Resource | Standard profile | KodeBox profile |
| --- | --- | --- |
| PostgreSQL replicas | 1 | 1 |
| Backend replicas | 2 | 1 |
| Frontend replicas | 2 | 1 |
| Application Pods | 5 | 3 |
| CPU requests | 400m | 250m |
| CPU limits | 2000m | 1250m |
| Memory requests | 512Mi | 320Mi |
| Memory limits | 1280Mi | 896Mi |
| Database PVC | 2Gi | 2Gi |

The KodeBox profile will be selected through a dedicated values override.

These estimates exclude temporary database Jobs, rollout surge Pods,
Kubernetes system workloads and host-level processes.

The lightweight profile is a precautionary design choice and does not
establish the maximum supported environment capacity.

## 14. Environment Assessment

The capacity assessment completed on December 31, 2026 recorded:

| Parameter | Observed value |
| --- | --- |
| Kubernetes version | v1.37.4+k3s1 |
| Node count | 1 |
| CPU capacity | 2 vCPUs |
| Host memory | 3.8 GiB |
| Available host memory | 2.5 GiB |
| Available disk space | 18G |
| Swap | Disabled |
| Node CPU utilization | 267m (13%) |
| Node memory utilization | 1023Mi (26%) |
| Existing Kubernetes CPU requests | 600m |
| Existing Kubernetes memory requests | 652Mi |
| Existing Kubernetes CPU limits | 2000m |
| Existing Kubernetes memory limits | 1450Mi |
| Node pressure conditions | None reported |
| Proposed Helm namespace | Unused |

The lightweight profile would increase steady-state Kubernetes
requests to approximately 850m CPU and 972Mi memory.

These figures are point-in-time observations and scheduling estimates,
not a guarantee of future runtime capacity.

Resource availability and existing application health must be
revalidated before deployment and lifecycle testing.

## 15. Cluster Portability

Cluster-specific settings must not be unnecessarily embedded in
application templates.

The current K3s environment uses:

- Cluster DNS service IP: 10.43.0.10.
- Cluster DNS domain: cluster.local.
- Storage class: local-path.
- CoreDNS service selector: k8s-app=kube-dns.

The Helm configuration model must account for supported differences in
DNS resolver configuration, cluster domains, DNS policy selectors and
storage classes.

Application service addresses must resolve within the intended
release namespace.

Portability to other Kubernetes environments, including managed
Kubernetes services, is a design objective rather than an established
validation result.

## 16. Release Lifecycle Architecture

### Installation

Provision namespace security and external Secrets before installing the
database foundation.

Complete required database initialization before enabling application
workloads.

### Upgrade

Validate the proposed values and rendered manifests before upgrading.

Check resource availability and database compatibility.

Preserve existing persistent storage and valid database credentials.

Do not assume that a successful Helm upgrade establishes successful
database migration or application functionality.

### Rollback

Helm rollback restores a previous release configuration.

It does not automatically reverse committed database migrations or
restore previous database contents.

The existing migration implementation rejects previously applied
migrations that are absent from the supplied migration directory.

Rollback must therefore be limited to database-compatible release
revisions unless a separate database recovery procedure is available.

For the initial lifecycle demonstration, rollback testing will use
compatible workload configuration changes rather than schema downgrades.

### Uninstall and Reinstallation

Release removal must preserve database storage according to the
documented retention requirements.

Externally provisioned Secrets and namespace resources have independent
lifecycles and must not be assumed to disappear during Helm uninstall.

Reinstallation against retained storage must verify database history,
credential compatibility and application functionality.

Destructive storage cleanup requires a separate explicit operation.

## 17. Architecture Decision Records

| ID | Decision | Rationale |
| --- | --- | --- |
| HELM-ADR-001 | Purpose-built application chart | Preserve the existing architecture without unnecessary boilerplate |
| HELM-ADR-002 | Independent validation namespace | Avoid ownership conflicts and unintended changes to existing workloads |
| HELM-ADR-003 | Digest-pinned images | Preserve approved application release integrity |
| HELM-ADR-004 | External database Secrets | Keep credential values outside Helm release configuration |
| HELM-ADR-005 | Explicit initialization sequencing | Preserve database dependencies and avoid hook readiness deadlocks |
| HELM-ADR-006 | Persistent storage retention | Protect database data during supported release lifecycle operations |
| HELM-ADR-007 | Environment-specific values profiles | Support resource-constrained validation without changing standard defaults |
| HELM-ADR-008 | Preserve workload security baseline | Avoid security regressions during packaging |
| HELM-ADR-009 | Configurable cluster dependencies | Reduce unnecessary environment-specific coupling |
| HELM-ADR-010 | Database-compatible rollback | Avoid treating Helm rollback as database recovery |
| HELM-ADR-011 | Preserve initialization source integrity | Maintain consistent database behavior and migration checksums |
| HELM-ADR-012 | Automated acceptance testing | Establish reproducible evidence of release correctness |

These decisions define the proposed implementation direction.

Implementation details may be refined when validation identifies a
technical constraint. Material changes must be documented.

## 18. Alternatives Considered

| Alternative | Reason not selected initially |
| --- | --- |
| Adopt existing Kubernetes resources into Helm | Introduces ownership and application disruption risks |
| Deploy into the existing namespace | Increases resource collision and isolation risks |
| Use mutable image tags | Weakens release reproducibility |
| Store credentials in Helm values | Exposes credentials through release configuration |
| Execute all database Jobs concurrently | Does not guarantee required initialization order |
| Use hooks without explicit dependency management | Can introduce readiness and lifecycle deadlocks |
| Deploy standard replicas immediately | Adds unnecessary initial resource pressure |
| Introduce automatic schema rollback | Not supported by the existing database implementation |
| Replace existing database scripts | Risks changing verified database behavior and checksums |

## 19. Validation and Acceptance Requirements

The completed Helm implementation must establish evidence for:

- Chart metadata and values schema validation.
- Helm lint and deterministic manifest rendering.
- Kubernetes API validation and server-side dry runs.
- Approved immutable image references.
- Workload security and NetworkPolicy preservation.
- Independent namespace, credentials and persistent storage.
- Successful database initialization sequencing.
- Application readiness and functional API connectivity.
- Helm release tests.
- Controlled upgrade and compatible rollback.
- Repeatable database initialization.
- Persistent data across supported workload recreation.
- Expected PVC retention during uninstall.
- Successful reinstallation using retained storage.
- Continued health of the existing TaskFlow deployments.
- Reproducible deployment and verification automation.

Acceptance must distinguish between static validation, runtime testing
and operational limitations.

## 20. Known Limitations

- The Helm chart has not yet been implemented or deployed.
- The validation environment is a single-node Kubernetes cluster.
- Namespace isolation does not provide physical infrastructure isolation.
- The host has limited CPU and memory resources and no swap.
- CPU limit overcommit can introduce contention under load.
- Local-path storage does not provide high availability or disaster recovery.
- The current storage class does not support volume expansion.
- Database TLS is not enabled in the existing lab configuration.
- Backend readiness does not independently verify schema completeness.
- Helm rollback does not reverse database migrations.
- Automatic credential rotation is not implemented.
- The staged release lifecycle requires implementation and testing.
- Portability to other Kubernetes platforms has not yet been validated.
- The reusable Helm installer fresh-installation branch has not been
  independently tested on a clean host.

## 21. Related Documentation

- [Kubernetes architecture](kubernetes-architecture.md)
- [Kubernetes implementation](../implementation/kubernetes-deployment.md)
- [Kubernetes operational runbook](../runbooks/kubernetes-deployment.md)
- [Helm implementation](../implementation/helm-packaging.md)
- [Helm operational runbook](../runbooks/helm-packaging.md)
- [Approved TaskFlow release](../../kubernetes/releases/taskflow-2.0.0.json)

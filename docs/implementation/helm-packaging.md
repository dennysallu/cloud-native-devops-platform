# Helm Application Packaging - Implementation and Validation

## 1. Overview

Phase 6 introduces Helm-based application packaging into
the Cloud-Native DevOps Platform.

The objective is to establish a reproducible, configurable
and version-controlled application packaging model for
TaskFlow, building on the Kubernetes deployment completed
during Phase 5.

The existing Kubernetes manifests remain an independently
verified deployment baseline. The Helm implementation has
been deployed and validated in a separate namespace without
adopting or replacing the original Kubernetes resources.

## 2. Implementation Status

| Milestone | Status |
|---|---|
| Helm environment baseline assessment | Completed |
| Secure version-pinned Helm installation | Completed |
| Repository-managed installation automation | Completed |
| Runtime and idempotency verification | Completed |
| TaskFlow Helm chart architecture | Completed |
| Chart scaffold and configuration validation | Completed |
| Kubernetes resource template implementation | Completed |
| Security and database initialization | Completed |
| Kubernetes server-side validation | Completed |
| Helm deployment and functional testing | Completed |
| Upgrade, rollback and persistence testing | Completed |
| Deployment automation and CI integration | Completed |
| Phase 6 documentation and final acceptance | Completed |

## 3. Initial Environment Baseline

The Helm installation was performed in the existing
Linux amd64 KodeBox laboratory environment.

The environment already contained:

- A single-node K3s Kubernetes cluster.
- A verified TaskFlow Kubernetes deployment.
- A separate TaskFlow Docker Compose deployment.
- Approved immutable application container images.
- Restricted Kubernetes namespace security.
- Persistent PostgreSQL storage.
- Six active TaskFlow NetworkPolicies.
- An existing system-managed gateway-api-crd Helm release.

No TaskFlow Helm release existed before installation.

## 4. Approved Helm Release

| Attribute | Approved value |
|---|---|
| Helm version | v4.3.3 |
| Operating system | Linux |
| Architecture | amd64 |
| Installation path | /usr/local/bin/helm |
| Binary ownership | root:root |
| Binary permissions | 0755 |
| Release archive | helm-v4.3.3-linux-amd64.tar.gz |

### Release Integrity References

Approved archive SHA-256:

    6cdf79e68da335e67f615c89c9ff090ff4733dbfef5ee8fd5f93ffbdd7460656

Approved release signing-key fingerprint:

    BF888333D96A1C18E2682AAED79D67C9EC016739

Observed installed binary SHA-256:

    aa3a2a5e06dce2711845f61255956373a7360ab3ce4f961e164d15d4e5485d5a

The release archive checksum and installed binary checksum
represent different artifacts and are not interchangeable.

The repository-managed installer verifies the archive
against its pinned checksum and compares the extracted
binary directly with the installed binary.

## 5. Secure Installation Design

The installation procedure implements the following controls:

- Explicit Helm release version pinning.
- HTTPS-only release and signature downloads.
- Pinned SHA-256 archive integrity verification.
- Pinned release signing-key fingerprint verification.
- Cryptographic release signature verification.
- Isolated temporary GPG keyring.
- Extraction only after successful release verification.
- Root-owned system-wide binary installation.
- Explicit executable permission verification.
- Temporary installation artifact cleanup.

The GPG signature was successfully verified against the
approved signing-key fingerprint.

The isolated GPG keyring reported that the signing key
was not certified through an established web of trust.
This warning is distinct from a cryptographic signature
verification failure.

Trust in the approved fingerprint depends on its
independent validation through a trusted release source.

## 6. Repository-Managed Installation Automation

The installation implementation is maintained in:

| Repository path | Purpose |
|---|---|
| helm/tooling/version.txt | Approved Helm release version |
| helm/tooling/sha256-linux-amd64.txt | Approved release archive checksum |
| helm/tooling/signing-key-fingerprint.txt | Approved signing-key fingerprint |
| [scripts/helm/install-helm.sh](../../scripts/helm/install-helm.sh) | Secure reusable installation automation |

The installer reads the approved release references
directly from the repository.

It validates the operating system, architecture,
reference formats and required commands before
downloading the release.

The installer rejects unexpected executable locations,
symbolic links at the installation path and existing
binaries that differ from the verified release.

An existing matching installation is preserved instead
of being unnecessarily replaced.

Implementation commit:

    b7a7bbd feat: automate secure version-pinned Helm installation

## 7. Runtime and Idempotency Validation

The repository-managed installer was executed twice
against the existing approved Helm installation on
31 December 2026.

Both executions completed successfully.

| Acceptance check | Result |
|---|---|
| Approved release download | Passed |
| SHA-256 archive verification | Passed |
| Signing-key fingerprint verification | Passed |
| Cryptographic release signature verification | Passed |
| Existing binary comparison | Passed |
| First execution preserved installed binary | Passed |
| Second execution preserved installed binary | Passed |
| Binary checksum unchanged | Passed |
| Binary inode and filesystem metadata unchanged | Passed |
| Binary ownership and permissions unchanged | Passed |
| Helm-to-Kubernetes connectivity | Passed |
| Existing Helm release inventory unchanged | Passed |
| No TaskFlow Helm release created | Passed |
| Kubernetes application verification | Passed |
| Docker Compose Projects API verification | Passed |
| Repository baseline unchanged during testing | Passed |

The repeated execution tests demonstrate idempotency
for the existing-installation path.

## 8. Application Preservation During Installation

The existing Kubernetes deployment remained healthy
following both installer executions.

| Component | Verified result |
|---|---|
| PostgreSQL StatefulSet | 1/1 ready |
| Backend Deployment | 2/2 ready |
| Frontend Deployment | 2/2 ready |
| PostgreSQL persistent storage | Verified |
| Database bootstrap Job | Complete |
| Database migration Job | Complete |
| Database seed Job | Complete |
| NetworkPolicies | All six matched repository configuration |
| Frontend endpoint | HTTP 200 |
| Health endpoint | HTTP 200 |
| Projects API | HTTP 200 |
| Docker Compose Projects API | HTTP 200 |

The existing gateway-api-crd release in the kube-system
namespace remained deployed at revision 1.

No TaskFlow Helm release was created during this
installation milestone.

## 9. Initial Installation Evidence

Screenshots for this milestone are maintained under:

    docs/screenshots/06-helm-packaging/

| Evidence file | Description |
|---|---|
| [01-helm-version-pinned-installation-and-verification.png](../screenshots/06-helm-packaging/01-helm-version-pinned-installation-and-verification.png) | Secure Helm installation and initial acceptance |
| [02-helm-installation-automation-and-idempotency-verification.png](../screenshots/06-helm-packaging/02-helm-installation-automation-and-idempotency-verification.png) | Repeated installer execution and preservation checks |

Screenshot evidence commit:

    b4127fe docs: add Helm installation verification screenshots

## 10. Helm Chart Architecture

| Attribute | Configuration |
|---|---|
| Chart name | taskflow |
| Chart version | 0.1.0 |
| Application version | 2.0.0 |
| Chart API version | v2 |
| Chart type | application |
| Chart directory | helm/taskflow/ |
| Release name | taskflow |
| Deployment namespace | taskflow-helm |
| Standard profile | values.yaml |
| Lightweight profile | values-kodebox.yaml |
| Kubernetes platform | Single-node K3s |
| Kubernetes version | v1.37.4+k3s1 |

The chart packages the existing TaskFlow frontend,
backend and PostgreSQL components using approved
digest-pinned container images.

The Helm deployment operates independently of the
original Kubernetes deployment in the taskflow
namespace and the Docker Compose deployment.

See the [Helm Architecture](../architecture/helm-architecture.md)
for detailed design decisions and lifecycle strategy.

### Configuration Profiles

| Component | Standard | KodeBox |
|---|---:|---:|
| Frontend replicas | 2 | 1 |
| Backend replicas | 2 | 1 |
| PostgreSQL replicas | 1 | 1 |
| PostgreSQL storage | 2 GiB | 2 GiB |

The KodeBox profile reduces application replica counts
to accommodate the laboratory resource constraints.

Neither profile provides database high availability.

## 11. Chart Implementation

The chart includes:

- Chart metadata and configurable values.
- JSON Schema-based configuration validation.
- Reusable naming and labeling helpers.
- Resource request and limit consistency checks.
- External database Secret references.
- PostgreSQL StatefulSet and persistent volume claims.
- Frontend and backend Deployments.
- Internal ClusterIP and headless Services.
- Application and database ConfigMaps.
- Database bootstrap, migration and optional seed Jobs.
- Default-deny NetworkPolicies.
- Restricted application connectivity test hook.
- Configuration checksum annotations.
- Lifecycle-specific operational notes.

The chart validates configuration before rendering
workload resources.

Database assets are copied from the application source
and checked for exact content consistency.

The database asset validator verifies the expected
inventory, file contents and bootstrap shell syntax.

Future database migrations require corresponding
updates to the chart assets and validation inventory.

### Lifecycle Stages

| Stage | Purpose |
|---|---|
| foundation | Provision database, configuration, Services and network policies |
| bootstrap | Initialize the least-privilege application database role |
| migration | Apply version-controlled database schema migrations |
| seed | Optionally populate demonstration data |
| application | Deploy frontend and backend workloads |

Database initialization is explicitly orchestrated
rather than relying on pre-install or post-install
hooks that could introduce readiness dependencies.

The deployment automation waits for PostgreSQL and
each initialization Job before advancing.

Completed initialization Jobs are removed when
advancing to subsequent lifecycle stages.

## 12. Security Implementation

The Helm deployment implements the following controls:

- Dedicated namespace with restricted Pod Security
  enforcement, audit and warning labels pinned to v1.37.
- Separate administrative and application database Secrets.
- Kubernetes Secrets encryption at rest.
- Independently generated database credentials.
- External Secret provisioning outside Helm release ownership.
- Credential preservation during repeat execution.
- Rejection of incomplete Secret pairs.
- Fresh credential provisioning safeguards for retained storage.
- Immutable container image references.
- Non-root workload execution.
- RuntimeDefault seccomp profiles.
- Read-only root filesystems.
- Disabled privilege escalation.
- Dropped Linux capabilities.
- Disabled automatic service account token mounting.
- Default-deny network isolation.
- Explicit application, database and DNS communication.
- Restricted connectivity test network access.

The chart does not generate or embed database
credential values in rendered Secret manifests.

The application database role was verified to have
the required application permissions without
administrative database privileges.

A controlled CREATE TABLE operation using the
application role was rejected as expected.

Database TLS is not configured in the laboratory
environment. SCRAM-SHA-256 authentication and
network isolation are used instead.

## 13. Chart and Server-Side Validation

| Verification | Result |
|---|---|
| Values schema and configuration validation | Passed |
| Template naming and labeling helpers | Passed |
| Resource request and limit validation | Passed |
| Database source asset consistency | 4/4 passed |
| Standard profile lifecycle rendering | 5/5 passed |
| KodeBox profile lifecycle rendering | 5/5 passed |
| Missing and empty required database assets rejected | Passed |
| Default non-seeded application configuration | Passed |
| Chart packaging | Passed |
| Packaged chart rendering consistency | Passed |
| Kubernetes server-side dry-run submissions | 69 accepted |
| Privileged Pod admission rejection | Passed |

Server-side validation was performed in the
restricted taskflow-helm namespace.

Dry-run validation did not persist application
workloads in that namespace.

The privileged Pod rejection confirmed that
restricted Pod Security admission was enforced.

## 14. Helm Deployment and Functional Verification

The initial Helm release was deployed using five
controlled lifecycle stages on 31 December 2026.

| Revision | Stage | Result |
|---|---|---|
| 1 | Foundation | PostgreSQL ready and PVC bound |
| 2 | Bootstrap | Application database role verified |
| 3 | Migration | Initial schema migration applied |
| 4 | Seed | Demonstration data applied |
| 5 | Application | Frontend and backend ready |

### Application Acceptance

| Verification | Result |
|---|---|
| PostgreSQL StatefulSet | 1/1 ready |
| Backend Deployment | 1/1 ready |
| Frontend Deployment | 1/1 ready |
| Persistent volume claim | Bound, 2 GiB |
| Internal Services | 4 verified |
| NetworkPolicies | 8 verified |
| Initialization Jobs | Removed after completion |
| Helm connectivity test | Passed |
| Frontend endpoint | HTTP 200 |
| Health endpoint | HTTP 200 |
| Projects API | HTTP 200 |
| Demonstration project retrieval | Passed |
| Original Kubernetes deployment | Preserved |
| Original Docker Compose application | Preserved |

The connectivity test exercises the frontend,
health endpoint and Projects API through the
application network path.

The test uses the approved backend image and
does not require database credentials.

The functional verification is read-only and
does not represent comprehensive CRUD or load testing.

## 15. Release Lifecycle and Persistence Validation

Controlled lifecycle experiments were performed
against the independently deployed Helm release.

| Experiment | Verified result |
|---|---|
| Upgrade to standard profile | Frontend and backend scaled to 2 replicas |
| Rollback to KodeBox profile | Frontend and backend restored to 1 replica |
| Repeated database migration | Existing migration skipped |
| Repeated database seed | Existing seed skipped |
| PostgreSQL Pod recreation | Database records preserved |
| Helm uninstall | PVC and external Secrets retained |
| Helm reinstall | Existing database storage reused |
| Post-reinstall connectivity test | Passed |

The controlled upgrade produced release revision 6.

Rollback to the earlier application configuration
produced revision 7.

Database migration and seed re-execution were
performed separately from the active application
release using temporary rendered initialization Jobs.

The verified database snapshot contained:

- One demonstration project.
- Three demonstration tasks.
- One applied schema migration.
- One applied seed record.

The database snapshot remained unchanged during
the repeat initialization and persistence experiments.

The PostgreSQL PVC and its associated persistent
volume were preserved across Pod recreation,
Helm uninstall and reinstall.

### Backup and Recovery Boundaries

A precautionary PostgreSQL custom-format logical
backup was created before uninstall testing.

The backup archive inventory and checksum were
verified. The backup was stored outside Git
with restricted filesystem permissions.

The backup was not restore-tested and does not
constitute an independently validated disaster
recovery solution.

The reinstall experiment reused existing database
storage and credentials. It was not a backup
restoration experiment.

Helm rollback restores release configuration.
It does not reverse database schema migrations.

The uninstall experiment removed the previous
Helm release history. Reinstallation created
a new release beginning at revision 1.

## 16. Deployment Automation

| Script | Purpose |
|---|---|
| [install-helm.sh](../../scripts/helm/install-helm.sh) | Verified version-pinned Helm installation |
| [create-taskflow-secrets.sh](../../scripts/helm/create-taskflow-secrets.sh) | Protected database credential provisioning |
| [verify-database-assets.sh](../../scripts/helm/verify-database-assets.sh) | Database source consistency validation |
| [deploy-taskflow.sh](../../scripts/helm/deploy-taskflow.sh) | Staged Helm deployment orchestration |
| [verify-taskflow.sh](../../scripts/helm/verify-taskflow.sh) | Application release and workload verification |
| [validate-helm.sh](../../scripts/ci/validate-helm.sh) | Reusable Helm CI validation |

Deployment automation defaults to plan mode.
Explicit apply mode is required to create resources.

A fresh deployment performs namespace preparation,
credential provisioning, foundation installation,
database bootstrap, migration, optional seeding,
application deployment and final connectivity testing.

An existing complete application release is
verified without automatic upgrades, credential
rotation or persistent storage replacement.

Incomplete releases and unexpected retained
resources require operator investigation rather
than automatic destructive recovery.

### Automation Acceptance

| Verification | Result |
|---|---|
| Fresh deployment planning | Passed |
| Existing release verification | Passed |
| Automated fresh deployment with demo seed | Passed |
| Automated deployment lifecycle stages | 5/5 completed |
| Final application connectivity test | Passed |
| Repeat deployment execution | Passed |
| Release, Secret and Pod identity preservation | Passed |
| Persistent storage preservation | Passed |
| Scoped temporary environment cleanup | Passed |
| Existing application preservation | Passed |

Fresh deployment automation was tested in the
temporary taskflow-helm-automation namespace.

The temporary deployment completed successfully
and was removed through an explicitly scoped
cleanup procedure.

The original Helm, Kubernetes and Docker Compose
deployments remained operational.

Fresh automated deployment without demonstration
data was planned and rendered, but was not
independently deployed during this experiment.

## 17. Continuous Integration

Helm validation is integrated into the existing
[GitHub Actions workflow](../../.github/workflows/ci.yaml).

The Helm Chart Validation job executes after
Gitleaks secret scanning and independently of
frontend and backend CI.

The job installs the approved Helm release into
a runner-owned temporary directory using the
same checksum and signature verification controls.

The custom installation path was successfully
tested in KodeBox and on GitHub-hosted runners.

### CI Acceptance

| Attribute | Verified result |
|---|---|
| Workflow | Continuous Integration |
| Workflow run | 44 |
| Implementation commit | 6c3e3ed |
| Overall workflow result | Success |
| Total workflow duration | 3 minutes 44 seconds |
| Helm validation job duration | 7 seconds |
| Approved Helm version | v4.3.3 |
| Automation script syntax | 6/6 passed |
| Database asset validation | 4/4 passed |
| Profile and lifecycle validation | 10/10 passed |
| Default non-seeded configuration | Passed |
| Chart packaging | Passed |
| Packaged chart rendering comparison | Identical |
| GHCR image publishing | Passed |

Container image publication now requires successful
Docker build and security validation together with
successful Helm chart validation.

Existing workflow triggers remain unchanged.

The Helm CI job does not require cluster credentials,
deploy application workloads or publish Helm charts
to an OCI registry.

The deployment continues to use its explicitly
approved immutable image references.

## 18. Final Verified Environment

Following lifecycle testing and automation cleanup,
the laboratory retained the following deployments:

| Environment | Configuration |
|---|---|
| Docker Compose | Existing independent deployment |
| Raw Kubernetes | taskflow namespace |
| Helm application | taskflow-helm namespace |
| Helm release | taskflow, revision 1 |
| Helm lifecycle stage | application |
| Helm configuration profile | KodeBox |
| Demonstration data | Enabled and verified |
| Helm PostgreSQL storage | Existing retained 2 GiB PVC |
| Temporary automation namespace | Removed |
| System Helm release | gateway-api-crd preserved |

The original Kubernetes deployment retains its
two frontend replicas, two backend replicas and
single PostgreSQL replica.

The Helm deployment retains one replica of each
application component.

These results represent the observed laboratory
state following Phase 6 technical validation.

## 19. Implementation History

| Commit | Milestone |
|---|---|
| b7a7bbd | Secure version-pinned Helm installation |
| 1c2e310 | Helm architecture and lifecycle strategy |
| e1f4095 | Validated Helm chart scaffold |
| 2244a4c | Helm resource templates |
| 4a4adf7 | Secure database initialization |
| 9c956e2 | Database credential provisioning safeguards |
| 6c3e3ed | Deployment, verification and CI automation |
| c0a11cb | Automation and CI validation evidence |

## 20. Verification Evidence

All 33 Phase 6 verification screenshots are
maintained in the repository.

| Screenshot range | Evidence |
|---|---|
| 01-02 | Secure Helm installation and idempotency |
| 03-08 | Chart scaffold and configuration validation |
| 09-10 | Resource templates and security validation |
| 11 | Kubernetes server-side validation |
| 12-20 | Database initialization and application deployment |
| 21-26 | Upgrade, rollback and persistent storage |
| 27-30 | Deployment and verification automation |
| 31-33 | GitHub Actions integration and validation |

### Selected Evidence

- [Helm application deployment](../screenshots/06-helm-packaging/17-helm-application-deployment-and-workload-readiness.png)
- [Application connectivity test](../screenshots/06-helm-packaging/18-helm-application-connectivity-test.png)
- [Controlled upgrade](../screenshots/06-helm-packaging/21-helm-controlled-upgrade-and-replica-scaling.png)
- [Helm rollback](../screenshots/06-helm-packaging/22-helm-rollback-and-workload-restoration.png)
- [Database persistence](../screenshots/06-helm-packaging/24-helm-database-persistence-and-pod-recreation.png)
- [Uninstall storage retention](../screenshots/06-helm-packaging/25-helm-uninstall-and-persistent-storage-retention.png)
- [Reinstall data preservation](../screenshots/06-helm-packaging/26-helm-reinstall-and-database-data-preservation.png)
- [Automated fresh deployment](../screenshots/06-helm-packaging/28-helm-automated-fresh-deployment.png)
- [Successful CI workflow](../screenshots/06-helm-packaging/31-helm-github-actions-workflow-success.png)
- [CI chart validation](../screenshots/06-helm-packaging/33-helm-github-actions-chart-validation.png)

[View all Phase 6 screenshots](../screenshots/06-helm-packaging/)

## 21. Current Limitations

The implementation is a controlled engineering
laboratory, not a production availability guarantee.

- The Helm installer supports Linux amd64.
- Fresh custom-directory installation is verified;
  fresh system-wide installation through the reusable
  installer on a clean host remains untested.
- Installer trust depends on independently validated
  release references and signing-key identity.
- The Kubernetes cluster uses a single node.
- PostgreSQL uses one replica and node-local storage.
- Database failover and node-failure tolerance are absent.
- PVC retention does not protect against explicit PVC
  or namespace deletion.
- Local-path storage does not provide independent
  disaster recovery.
- The precautionary backup has not been restore-tested.
- Helm rollback does not reverse database migrations.
- Database TLS and production secret management
  remain future work.
- Helm-specific negative NetworkPolicy connectivity
  tests were not comprehensively repeated.
- Comprehensive CRUD, load and availability testing
  were outside this Helm validation scope.
- Fresh automated deployment without demo seed
  has not been independently deployed.
- Automated release upgrades and credential rotation
  are not implemented by the deployment script.
- CI validates chart rendering and packaging but
  does not perform live Kubernetes deployment.
- Helm OCI chart publication and GitOps reconciliation
  remain future work.
- Kubernetes admission-time image signature
  enforcement remains unimplemented.

## 22. Operational Documentation

See the [Helm Packaging Runbook](../runbooks/helm-packaging.md)
for installation, deployment, verification,
troubleshooting and operational boundaries.

See the [Helm Architecture](../architecture/helm-architecture.md)
for chart design and architectural decisions.

See the [Kubernetes Implementation and Validation](kubernetes-deployment.md)
for the independently maintained Kubernetes baseline.

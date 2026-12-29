# Kubernetes Deployment - Implementation and Validation

## 1. Overview

Phase 5 extends the existing TaskFlow application
and secured container delivery pipeline into
a declarative Kubernetes deployment.

The implementation was completed and validated
on the single-node K3s laboratory environment
using the approved TaskFlow 2.0 application release.

The existing Docker Compose application was
preserved throughout the Kubernetes implementation.

## 2. Implementation Milestones

| Activity | Implementation Commit |
| --- | --- |
| Reproducible K3s cluster provisioning | 0fc63ed |
| Secure workload foundation and approved release | 9b87288 |
| Hardened PostgreSQL StatefulSet | 7d604f7 |
| Bootstrap, migration and seed Jobs | 83d492a |
| Hardened backend Deployment | 9bc3883 |
| Hardened frontend Deployment | a291987 |
| Network isolation and resilient database startup | 65e505f |
| Deployment and acceptance automation | 38ccf2c |

Each milestone was validated before proceeding
to the next implementation activity.

## 3. Kubernetes Cluster Foundation

The K3s installation was managed through a
repository-defined version and configuration.

The validated environment consists of:

- Ubuntu 24.04.5 LTS on Linux amd64.
- Two logical CPUs and 3.8 GiB usable memory.
- Single-node K3s v1.37.4+k3s1 cluster.
- containerd container runtime.
- Flannel VXLAN networking.
- CoreDNS Service discovery.
- Local-path persistent storage provisioning.
- Enabled Kubernetes Secrets encryption.

Repository-managed installation and verification
scripts support repeatable cluster preparation.

The Kubernetes administrative configuration
is restricted to root access.

## 4. Secure Application Foundation

The taskflow namespace was configured with
Restricted Pod Security enforcement.

Separate administrative and application database
credentials were provisioned without storing
Secret values in the Git repository.

The approved application release is recorded in:

    kubernetes/releases/taskflow-2.0.0.json

The frontend, backend and PostgreSQL manifests
reference the approved immutable image digests.

The original application source was verified
against the approved source revision.

## 5. PostgreSQL Deployment

PostgreSQL was deployed as a single-replica
StatefulSet using hardened container settings.

A dedicated 2 GiB ReadWriteOnce PVC provides
persistent database storage through the
local-path StorageClass.

PostgreSQL uses SCRAM authentication and
separate application and administrative roles.

Both normal and headless database Services
were created.

The database is not directly published through
a host port or external Service.

## 6. Database Initialization

Three Kubernetes Jobs implement database
initialization in a controlled sequence:

| Job | Purpose | Verified Result |
| --- | --- | --- |
| taskflow-db-bootstrap | Application role and privilege configuration | Complete |
| taskflow-db-migrate | Database schema migration | Complete |
| taskflow-db-seed | Demonstration data initialization | Complete |

The bootstrap verification confirmed restricted
application role attributes and rejected
unauthorized table creation.

Migration and seed history were successfully
recorded and verified against the corresponding
SQL source files.

The validated demonstration database contains:

| Object | Records |
| --- | ---: |
| Projects | 1 |
| Tasks | 3 |
| Migration history | 1 |
| Seed history | 1 |

## 7. Backend and Frontend Deployment

The backend was deployed using two replicas
of the approved Node.js application image.

The frontend was deployed using two replicas
of the approved React and Nginx image.

The Kubernetes-specific Nginx configuration
was supplied through a ConfigMap.

Application verification confirmed:

- Approved immutable container images.
- Healthy frontend and backend replicas.
- Correct Kubernetes Service endpoint membership.
- Functional Nginx API reverse proxying.
- Frontend-to-backend-to-database connectivity.
- HTTP 200 responses from the application.
- Continued availability of the Docker Compose application.

## 8. NetworkPolicy Implementation

The initial network assessment identified
unrestricted application Pod communication
before NetworkPolicies were deployed.

Six declarative NetworkPolicies introduced
default-deny isolation and explicit permitted
workload communication.

The policies preserve required DNS resolution,
frontend-to-backend traffic, backend-to-database
traffic and approved initialization Job access.

Network enforcement was tested using controlled
temporary validation Pods in the application
namespace and a separate restricted namespace.

## 9. NetworkPolicy Enforcement Validation

Network isolation was validated through positive
and negative connectivity tests.

| Source | Destination | Port | Expected | Result |
| --- | --- | ---: | --- | --- |
| Frontend identity | Backend Service | 3000 | Allow | Passed |
| Backend | PostgreSQL Service | 5432 | Allow | Passed |
| Frontend identity | PostgreSQL Pod | 5432 | Deny | Passed |
| Backend | Frontend Pod | 8080 | Deny | Passed |
| Unapproved same-namespace Pod | Frontend | 8080 | Deny | Passed |
| Unapproved same-namespace Pod | Backend | 3000 | Deny | Passed |
| Unapproved same-namespace Pod | PostgreSQL | 5432 | Deny | Passed |
| External namespace Pod | Frontend | 8080 | Deny | Passed |
| External namespace with matching labels | Backend | 3000 | Deny | Passed |
| External namespace Pod | PostgreSQL | 5432 | Deny | Passed |
| Frontend identity | Unapproved endpoint | 18080 | Deny | Passed |
| Backend | Unapproved endpoint | 18080 | Deny | Passed |

Both permitted application connections succeeded.

All ten tested unauthorized connections were
blocked.

A separate positive control verified that
the temporary egress validation endpoint
was accessible from an approved test source.

Approved DNS resolution was also verified.

Temporary validation Pods and the validation
namespace were removed after testing.

The original application workloads and
initialization Jobs remained operational.

## 10. Database Job Startup Resilience

### Observed failure

A temporary bootstrap validation Job initially
failed after the NetworkPolicies were deployed.

The diagnostic workload successfully resolved
the PostgreSQL Service through CoreDNS, but
the initial database connection was refused.

The NetworkPolicy selectors and destination
ports were reviewed and found to match the
intended workload identities.

A subsequent diagnostic Job established an
authenticated PostgreSQL connection on its
second attempt.

The observations were consistent with a
temporary NetworkPolicy convergence delay.
The exact controller timing was not independently
traced.

### Remediation

The three database Job manifests were updated
with a wait-for-postgresql init container.

The readiness mechanism:

- Uses the approved immutable PostgreSQL image.
- Checks availability with pg_isready.
- Requires no database password.
- Allows at most 12 connection attempts.
- Uses a three-second connection timeout.
- Waits five seconds between unsuccessful attempts.
- Preserves the original initialization commands.
- Retains bounded Job execution deadlines.

No application source changes or NetworkPolicy
relaxations were required.

### Live validation results

| Validation Job | Initial Attempt | Successful Attempt | Final Status |
| --- | --- | ---: | --- |
| Bootstrap | No response | 2 of 12 | Complete |
| Migration | No response | 2 of 12 | Complete |
| Seed | No response | 2 of 12 | Complete |

Administrative and restricted application
database authentication succeeded.

The existing migration and seed operations
were safely skipped by their history checks.

No new migration or seed files were applied.

The original database records and history
remained unchanged.

All temporary diagnostic and validation Jobs
were removed after evidence collection.

## 11. Backend Pod Self-Healing

A controlled deletion of one backend Pod
verified Deployment controller reconciliation.

| Verification | Result |
| --- | --- |
| Automatic replacement Pod creation | Passed |
| Surviving backend Pod preserved | Passed |
| Approved immutable image retained | Passed |
| Two ready backend endpoints restored | Passed |
| Observed recovery time | 8 seconds |
| Successful sampled API requests | 3 |
| Failed sampled API requests | 0 |
| Database Pod and storage preservation | Passed |

All sampled requests succeeded during the
controlled backend Pod recovery experiment.

## 12. Frontend Pod Self-Healing

A controlled deletion of one frontend Pod
verified automatic workload replacement.

| Verification | Result |
| --- | --- |
| Automatic replacement Pod creation | Passed |
| Surviving frontend Pod preserved | Passed |
| Approved immutable image retained | Passed |
| Replacement Nginx configuration valid | Passed |
| Two ready frontend endpoints restored | Passed |
| Observed recovery time | 9 seconds |
| Successful sampled API requests | 4 |
| Failed sampled API requests | 0 |

The existing backend Pods, database Pod and
persistent storage remained unchanged.

The application root, health endpoint and
Projects API returned HTTP 200 after recovery.

## 13. PostgreSQL Persistence and Recovery

Before controlled database Pod deletion,
a logical PostgreSQL safety backup was created
outside the Git repository.

The backup file checksum, restricted permissions
and archive readability were verified.

No backup restoration was performed.

The PostgreSQL Pod was gracefully deleted
without deleting its StatefulSet, PVC or PV.

| Verification | Result |
| --- | --- |
| Automatic StatefulSet Pod recreation | Passed |
| Stable database Pod name retained | Passed |
| Original PVC identity preserved | Passed |
| Original PV identity preserved | Passed |
| Database contents and history preserved | Passed |
| Observed database recovery time | 9 seconds |
| Observed application recovery time | 9 seconds |
| Successful sampled API requests | 2 |
| Failed sampled API requests | 2 |

The two failed requests returned HTTP 500
during the temporary PostgreSQL interruption.

Application functionality recovered without
recreating the frontend or backend Pods.

The database content snapshot checksum was
identical before and after recovery:

    9fedb0f37bd0d7b4df7bd657f232f9c0902103aa1e689106172ec9f54bd90e36

The verified snapshot includes application
projects, tasks, migration history and seed
history.

These results establish persistent data
preservation during controlled Pod replacement,
not recovery from storage or node failure.

## 14. Kubernetes Deployment Automation

Reusable deployment and verification scripts
were implemented to consolidate the previously
validated Kubernetes deployment procedures.

| Script | Responsibility |
| --- | --- |
| install-k3s.sh | Repository-defined cluster installation |
| verify-k3s.sh | Cluster baseline verification |
| create-taskflow-secrets.sh | Secure database credential provisioning |
| deploy-taskflow.sh | Ordered deployment and existing-state detection |
| verify-taskflow.sh | Application acceptance verification |

The deployment script supports:

- Read-only deployment planning.
- Explicit fresh deployment execution.
- Optional demonstration data initialization.
- Approved application release verification.
- Manifest and configuration integrity validation.
- Ordered database initialization.
- Existing deployment detection.
- Rejection of incomplete deployment states.

The verification script checks workload
readiness, approved images, Service endpoints,
persistent storage, initialization history,
NetworkPolicies, Nginx configuration and
end-to-end application connectivity.

Both automation scripts passed Bash syntax
validation and ShellCheck static analysis.

The deployment workflow defaults to plan mode.

A complete fresh-cluster deployment using the
combined automation script has not yet been
executed end to end.

## 15. Repeat-Execution Safety Validation

Deployment automation was executed twice
against the existing TaskFlow environment.

Both executions detected the existing
deployment and entered verification-only mode.

| Resource or State | Run 1 | Run 2 |
| --- | --- | --- |
| Namespace configuration | Unchanged | Unchanged |
| Application Pod identities | Unchanged | Unchanged |
| Workload configuration | Unchanged | Unchanged |
| Database initialization Jobs | Unchanged | Unchanged |
| Application configuration | Unchanged | Unchanged |
| Database Secrets | Unchanged | Unchanged |
| Persistent storage | Unchanged | Unchanged |
| Database records and history | Unchanged | Unchanged |

Database credential integrity was verified
without displaying Secret values.

The final application database checksum
matched the original recorded snapshot.

Neither deployment execution recreated
application workloads or rotated credentials.

This establishes non-destructive repeat
execution for the validated existing environment.

It does not establish automated configuration
drift reconciliation or upgrade support.

## 16. Final Kubernetes Acceptance Results

| Verification | Result |
| --- | --- |
| K3s cluster readiness | Passed |
| Restricted namespace configuration | Passed |
| Kubernetes Secrets encryption | Passed |
| Approved immutable image verification | Passed |
| PostgreSQL StatefulSet readiness | 1/1 |
| Backend Deployment readiness | 2/2 |
| Frontend Deployment readiness | 2/2 |
| Database initialization Jobs | 3/3 Complete |
| Persistent storage verification | Passed |
| NetworkPolicy configuration | 6/6 verified |
| Permitted application network connections | 2/2 passed |
| Unauthorized connection rejection | 10/10 passed |
| Database Job startup validation | 3/3 Complete |
| Backend Pod self-healing | Passed |
| Frontend Pod self-healing | Passed |
| PostgreSQL Pod recovery | Passed |
| Database content and history preservation | Passed |
| Deployment repeat execution | 2/2 passed |
| Bash syntax validation | Passed |
| ShellCheck static analysis | Passed |
| Staged secret scanning | No leaks detected |
| Existing Docker Compose application | HTTP 200 |
| Temporary validation resource cleanup | Passed |

The final Kubernetes acceptance verification
confirmed a healthy three-tier application
with its original persistent database storage.

The existing Docker Compose application
remained independently accessible.

The approved application source was unchanged
throughout the Kubernetes implementation.

## 17. Current Implementation Limitations

Phase 5 establishes a working Kubernetes
application baseline in a single-node lab.

The following remain incomplete or untested:

- Multi-node workload availability.
- PostgreSQL replication and automatic failover.
- Redundant persistent storage.
- Public application ingress and HTTPS.
- Database TLS.
- External production secret management.
- Admission-time image signature enforcement.
- Automated application release upgrades.
- Complete configuration drift reconciliation.
- Full fresh-cluster deployment automation testing.
- Automated backup and full database restoration.
- Recovery from Kubernetes node or storage failure.

The observed recovery times are specific
to the controlled laboratory tests.

Successful sampled requests during stateless
Pod recovery do not establish a formal
availability SLA.

Subsequent project phases will extend the
platform through Helm, GitOps, observability,
progressive delivery, advanced reliability
testing and AWS infrastructure integration.

## 18. Verification Evidence

The following 25 screenshots preserve the technical
verification evidence collected during Phase 5.

| Screenshot | Verification evidence |
| --- | --- |
| 01 | [Kubernetes environment baseline](../screenshots/05-kubernetes-deployment/01-kubernetes-environment-baseline.png) |
| 02 | [K3s version pinned installation](../screenshots/05-kubernetes-deployment/02-k3s-version-pinned-installation.png) |
| 03 | [K3s cluster readiness and security verification](../screenshots/05-kubernetes-deployment/03-k3s-cluster-readiness-and-security-verification.png) |
| 04 | [Kubernetes networking dns and persistence validation](../screenshots/05-kubernetes-deployment/04-kubernetes-networking-dns-and-persistence-validation.png) |
| 05 | [Reproducible k3s cluster automation verification](../screenshots/05-kubernetes-deployment/05-reproducible-k3s-cluster-automation-verification.png) |
| 06 | [Taskflow namespace configmaps and secret provisioning](../screenshots/05-kubernetes-deployment/06-taskflow-namespace-configmaps-and-secret-provisioning.png) |
| 07 | [Trusted container image verification and digest pinning](../screenshots/05-kubernetes-deployment/07-trusted-container-image-verification-and-digest-pinning.png) |
| 08 | [Kubernetes postgresql statefulset and persistent storage](../screenshots/05-kubernetes-deployment/08-kubernetes-postgresql-statefulset-and-persistent-storage.png) |
| 09 | [Kubernetes postgresql pod recreation and data persistence](../screenshots/05-kubernetes-deployment/09-kubernetes-postgresql-pod-recreation-and-data-persistence.png) |
| 10 | [Kubernetes database bootstrap job and role verification](../screenshots/05-kubernetes-deployment/10-kubernetes-database-bootstrap-job-and-role-verification.png) |
| 11 | [Kubernetes database migration job and schema verification](../screenshots/05-kubernetes-deployment/11-kubernetes-database-migration-job-and-schema-verification.png) |
| 12 | [Kubernetes database seed job and data verification](../screenshots/05-kubernetes-deployment/12-kubernetes-database-seed-job-and-data-verification.png) |
| 13 | [Kubernetes database initialization idempotency verification](../screenshots/05-kubernetes-deployment/13-kubernetes-database-initialization-idempotency-verification.png) |
| 14 | [Kubernetes backend deployment and api verification](../screenshots/05-kubernetes-deployment/14-kubernetes-backend-deployment-and-api-verification.png) |
| 15 | [Kubernetes frontend deployment and proxy verification](../screenshots/05-kubernetes-deployment/15-kubernetes-frontend-deployment-and-proxy-verification.png) |
| 16 | [Kubernetes taskflow application preview](../screenshots/05-kubernetes-deployment/16-kubernetes-taskflow-application-preview.png) |
| 17 | [Kubernetes taskflow browser create update verification](../screenshots/05-kubernetes-deployment/17-kubernetes-taskflow-browser-create-update-verification.png) |
| 18 | [Kubernetes taskflow database persistence verification](../screenshots/05-kubernetes-deployment/18-kubernetes-taskflow-database-persistence-verification.png) |
| 19 | [Kubernetes taskflow crud and cleanup verification](../screenshots/05-kubernetes-deployment/19-kubernetes-taskflow-crud-and-cleanup-verification.png) |
| 20 | [Kubernetes network policy enforcement verification](../screenshots/05-kubernetes-deployment/20-kubernetes-network-policy-enforcement-verification.png) |
| 21 | [Database job network policy verification](../screenshots/05-kubernetes-deployment/21-database-job-network-policy-verification.png) |
| 22 | [Backend pod self healing verification](../screenshots/05-kubernetes-deployment/22-backend-pod-self-healing-verification.png) |
| 23 | [Frontend pod self healing verification](../screenshots/05-kubernetes-deployment/23-frontend-pod-self-healing-verification.png) |
| 24 | [Postgresql persistence and pod recovery](../screenshots/05-kubernetes-deployment/24-postgresql-persistence-and-pod-recovery.png) |
| 25 | [Kubernetes deployment automation verification](../screenshots/05-kubernetes-deployment/25-kubernetes-deployment-automation-verification.png) |

[View the complete screenshot directory](../screenshots/05-kubernetes-deployment/)

## 19. Related Documentation and Resources

- [Kubernetes Architecture](../architecture/kubernetes-architecture.md)
- [Kubernetes Deployment Runbook](../runbooks/kubernetes-deployment.md)
- [TaskFlow Application Architecture](../architecture/taskflow-architecture.md)
- [Container Security Implementation](container-security.md)
- [Kubernetes Resource Manifests](../../kubernetes/)
- [Kubernetes Automation Scripts](../../scripts/kubernetes/)
- [Approved Application Release](../../kubernetes/releases/taskflow-2.0.0.json)

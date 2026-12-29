# TaskFlow Kubernetes Architecture

## 1. Overview

TaskFlow 2.0 is deployed on a repository-managed,
single-node K3s laboratory cluster using declarative
Kubernetes manifests and immutable container images.

The deployment extends the existing application,
continuous integration and container supply chain
security implementations without modifying the
approved application source.

The original Docker Compose deployment remains
independently operational.

## 2. Architecture Objectives

- Reproducible Kubernetes cluster configuration.
- Declarative application workload management.
- Separation of frontend, backend and database tiers.
- Immutable, digest-pinned container images.
- Restricted workload execution and network access.
- Persistent database storage.
- Controlled database initialization.
- Automatic workload recovery.
- Repeatable deployment and acceptance verification.
- Preparation for Helm packaging and GitOps delivery.

## 3. Kubernetes Deployment Architecture

~~~mermaid
flowchart TD
    U["Browser / Administrative Client"]
    A["Controlled Local Access"]

    subgraph K["Single-node K3s Cluster"]
        subgraph N["TaskFlow Namespace"]
            FS["Frontend ClusterIP Service :8080"]
            F1["Frontend Pod 1"]
            F2["Frontend Pod 2"]

            BS["Backend ClusterIP Service :3000"]
            B1["Backend Pod 1"]
            B2["Backend Pod 2"]

            DS["PostgreSQL ClusterIP Service :5432"]
            D["PostgreSQL StatefulSet Pod"]
            V[("2 GiB Persistent Volume")]

            FS --> F1
            FS --> F2
            F1 --> BS
            F2 --> BS
            BS --> B1
            BS --> B2
            B1 --> DS
            B2 --> DS
            DS --> D
            D --- V
        end
    end

    U --> A
    A --> FS
~~~

Application requests enter through controlled local
access to the frontend Service. Nginx forwards API
requests to the backend Service, and the backend
communicates with PostgreSQL.

No application Service is publicly exposed.

Public ingress, load balancing and HTTPS termination
are outside the current implementation scope.

## 4. Cluster Architecture

| Component | Configuration |
| --- | --- |
| Distribution | K3s |
| Verified version | v1.37.4+k3s1 |
| Cluster topology | Single node |
| Node architecture | Linux amd64 |
| Container runtime | containerd |
| Pod networking | Flannel VXLAN |
| Pod CIDR | 10.42.0.0/16 |
| Service CIDR | 10.43.0.0/16 |
| Cluster DNS | CoreDNS |
| DNS domain | cluster.local |
| DNS Service IP | 10.43.0.10 |
| Storage provisioner | local-path |
| Application namespace | taskflow |

The cluster configuration and version reference
are maintained under kubernetes/cluster/k3s/.

Cluster installation and baseline verification
are supported by repository-managed Bash scripts.

## 5. Application Workload Architecture

| Component | Kubernetes Resource | Replicas |
| --- | --- | ---: |
| Frontend | Deployment/taskflow-frontend | 2 |
| Backend | Deployment/taskflow-backend | 2 |
| Database | StatefulSet/taskflow-db | 1 |

The frontend runs the approved React and Nginx
container image. Nginx serves the application
and proxies API requests to the backend Service.

The backend runs the approved Node.js and Express
container image and connects to PostgreSQL using
a restricted application database role.

The database runs the approved PostgreSQL image
using a StatefulSet to provide stable workload
identity and persistent storage attachment.

Frontend and backend Deployments maintain their
configured replica counts through Kubernetes
controller reconciliation.

## 6. Service Discovery and Internal Networking

| Service | Type | Port |
| --- | --- | ---: |
| taskflow-frontend | ClusterIP | 8080 |
| taskflow-backend | ClusterIP | 3000 |
| taskflow-db | ClusterIP | 5432 |
| taskflow-db-headless | Headless | 5432 |

Kubernetes Services provide stable internal
application endpoints independently of Pod
replacement and changing Pod IP addresses.

Nginx resolves the backend using:

    taskflow-backend.taskflow.svc.cluster.local

The backend and database initialization Jobs
connect to PostgreSQL using the taskflow-db
Service name.

The headless database Service supports the
stable network identity of the StatefulSet.

Kubernetes EndpointSlices are verified against
the expected ready application Pods.

## 7. Approved Release and Image Management

The repository release lock is maintained at:

    kubernetes/releases/taskflow-2.0.0.json

The release lock records the approved application
source revision and immutable image references
for the frontend, backend and PostgreSQL.

Kubernetes workload manifests use digest-pinned
images published through the Phase 4 container
security and supply chain pipeline.

Deployment automation verifies image references
and application source integrity before deployment.

Image signature verification at Kubernetes
admission time is not yet enforced.

## 8. Configuration and Credential Management

Non-sensitive configuration is stored in
repository-managed Kubernetes ConfigMaps.

| ConfigMap | Purpose |
| --- | --- |
| taskflow-database-config | PostgreSQL configuration |
| taskflow-backend-config | Backend runtime configuration |
| taskflow-frontend-nginx | Nginx configuration |
| taskflow-db-bootstrap-files | Bootstrap scripts and SQL |
| taskflow-db-migration-files | Database migration SQL |
| taskflow-db-seed-files | Optional demonstration seed SQL |

Database passwords are held in two separate
Kubernetes Secrets:

- taskflow-postgres-admin
- taskflow-postgres-app

Credentials are generated outside the Git
repository and preserved during repeat execution.

The deployment workflow verifies the integrity
of initialization ConfigMaps against the original
application source files.

The frontend Deployment uses a configuration
checksum annotation to track its Nginx configuration.

## 9. Database Initialization Architecture

~~~mermaid
flowchart TD
    A["PostgreSQL StatefulSet Ready"]
    B["Database Bootstrap Job"]
    C["Database Migration Job"]
    D{"Demonstration Seed Requested?"}
    E["Database Seed Job"]
    F["Backend Deployment"]
    G["Frontend Deployment"]
    H["Application Acceptance Verification"]

    A --> B --> C --> D
    D -->|Yes| E --> F
    D -->|No| F
    F --> G --> H
~~~

The initialization sequence separates database
role configuration, schema migration and
optional demonstration data seeding.

Each initialization Job includes a bounded
PostgreSQL readiness init container.

Migration and seed history prevent already
applied SQL files from being executed again
during validated repeat operations.

Previously completed initialization Jobs are
preserved as historical execution evidence.

## 10. Persistent Storage Architecture

| Property | Configuration |
| --- | --- |
| StorageClass | local-path |
| Requested capacity | 2 GiB |
| Access mode | ReadWriteOnce |
| Volume claim template | postgres-data |
| PersistentVolumeClaim | postgres-data-taskflow-db-0 |
| StatefulSet PVC retention | Retain on deletion and scale-down |
| PersistentVolume reclaim policy | Delete |

PostgreSQL stores its data on persistent storage
rather than the container writable filesystem.

During controlled database Pod replacement,
the StatefulSet retained its stable Pod name
and reattached the original persistent storage.

The PVC and PV identities remained unchanged.
Application records and initialization history
were verified before and after recovery.

The local-path StorageClass uses node-local
storage and does not provide multi-node
storage redundancy.

Deleting the PVC may delete the underlying
PersistentVolume and stored database contents.
PVC retention is not a substitute for backups.

## 11. Workload Security Architecture

The taskflow namespace enforces the Restricted
Pod Security Standard with audit and warning
configuration pinned to the supported version.

The workload manifests implement security
controls including:

- Non-root container execution.
- RuntimeDefault seccomp profiles.
- Restricted Linux capabilities.
- Disabled privilege escalation.
- Read-only root filesystems.
- Explicit writable volume mounts where required.
- Separation of administrative and application credentials.
- Immutable container image references.

K3s Secrets encryption at rest is enabled.

Administrative Kubernetes access uses a
restricted root-owned kubeconfig.

These controls extend the container security
and software supply chain implementation
completed during Phase 4.

Database connections currently use SCRAM
authentication without database TLS.

## 12. Network Security Architecture

Six Kubernetes NetworkPolicies implement
default-deny isolation and explicit permitted
application communication.

| NetworkPolicy | Purpose |
| --- | --- |
| taskflow-default-deny | Default ingress and egress isolation |
| taskflow-allow-dns | Approved CoreDNS resolution |
| taskflow-frontend-egress | Frontend access to backend |
| taskflow-backend-traffic | Backend ingress and database egress |
| taskflow-database-ingress | Approved PostgreSQL clients |
| taskflow-database-jobs-egress | Initialization Job access to PostgreSQL |

~~~mermaid
flowchart TD
    F["Frontend Pods"]
    B["Backend Pods"]
    D["PostgreSQL Pod"]
    J["Database Initialization Jobs"]
    DNS["CoreDNS"]
    X["Unapproved Pods / Namespaces"]

    F -->|"TCP 3000"| B
    B -->|"TCP 5432"| D
    J -->|"TCP 5432"| D

    F -->|"TCP / UDP 53"| DNS
    B -->|"TCP / UDP 53"| DNS
    J -->|"TCP / UDP 53"| DNS

    F -.->|"Blocked"| D
    B -.->|"Blocked"| F
    X -.->|"Blocked"| F
    X -.->|"Blocked"| B
    X -.->|"Blocked"| D
~~~

Application workload permissions are selected
using stable workload identity labels.

Pod selectors without namespace selectors
restrict approved peer identities to the
TaskFlow namespace.

Enforcement was validated using permitted
connections, unauthorized same-namespace
connections, cross-namespace access and
restricted egress tests.

Node-originated administrative access is
distinct from ordinary Pod-to-Pod traffic.
NetworkPolicies are not a replacement for
host firewall controls or public ingress security.

## 13. Workload Recovery and Reliability

Kubernetes controllers maintain the desired
application workload replica counts.

Controlled recovery experiments verified:

| Scenario | Observed Recovery | Successful API Probes | Failed API Probes |
| --- | ---: | ---: | ---: |
| Backend Pod deletion | 8 seconds | 3 | 0 |
| Frontend Pod deletion | 9 seconds | 4 | 0 |
| PostgreSQL Pod deletion | 9 seconds | 2 | 2 |

The frontend and backend recovery tests
preserved the surviving application replicas.

PostgreSQL recovery preserved the original
PVC, PV, application records and initialization
history.

The temporary API failures during PostgreSQL
recovery reflect the single-replica database
architecture.

These measurements represent observed results
from controlled laboratory tests, not guaranteed
recovery times or production availability SLAs.

## 14. Deployment Automation Architecture

The deployment and verification workflows
are maintained in:

- scripts/kubernetes/deploy-taskflow.sh
- scripts/kubernetes/verify-taskflow.sh
- scripts/kubernetes/create-taskflow-secrets.sh

~~~mermaid
flowchart TD
    A["Deployment Automation"]
    B["Validate Release and Cluster Prerequisites"]
    C{"Deployment State"}

    A --> B --> C

    C -->|Fresh| D["Ordered Resource Provisioning"]
    C -->|Existing| E["Read-only Application Verification"]
    C -->|Incomplete or Invalid| F["Stop for Investigation"]

    D --> G["Application Acceptance Verification"]
    E --> G
~~~

The deployment workflow defaults to plan mode.

Existing complete deployments are verified
without recreating resources or rotating
database credentials.

Two repeat executions were validated against
the existing environment without changes to
application Pods, Jobs, configuration, Secrets,
persistent storage or database records.

Incomplete deployments are not repaired
automatically.

## 15. Architectural Boundaries

The current implementation is a controlled
single-node Kubernetes laboratory environment.

The following remain outside its verified scope:

- Multi-node Kubernetes high availability.
- PostgreSQL replication and automated failover.
- Redundant or distributed persistent storage.
- Public ingress and HTTPS termination.
- PostgreSQL transport encryption.
- External production secret management.
- Admission-time image signature enforcement.
- Automated application upgrades.
- Continuous GitOps reconciliation.
- Automated backup and disaster recovery.
- Complete fresh-cluster deployment automation testing.
- Full database restoration testing.

Verified safety backups were created and
retained outside the Git repository.

Pod recovery testing does not establish
node-failure tolerance or disaster recovery.

Subsequent implementation phases will address
packaging, GitOps, observability, scalability,
reliability and cloud infrastructure.

## 16. Related Documentation

- [TaskFlow Application Architecture](taskflow-architecture.md)
- [Continuous Integration Architecture](ci-architecture.md)
- [Container Security and Supply Chain Architecture](security-architecture.md)
- [Kubernetes Deployment Runbook](../runbooks/kubernetes-deployment.md)
- [Approved TaskFlow Release](../../kubernetes/releases/taskflow-2.0.0.json)
- [Kubernetes Manifests](../../kubernetes/)
- [Kubernetes Automation Scripts](../../scripts/kubernetes/)

# TaskFlow Helm Chart

A configurable Helm chart for deploying the TaskFlow
full-stack application on Kubernetes.

## Chart Information

| Attribute | Value |
|---|---|
| Chart name | taskflow |
| Chart version | 0.1.0 |
| Application version | 2.0.0 |
| Chart API version | v2 |
| Chart type | application |
| Verified Helm version | v4.3.3 |
| Verified Kubernetes platform | K3s v1.37.4+k3s1 |
| Default release name | taskflow |
| Default deployment namespace | taskflow-helm |

## Features

- React frontend with Nginx reverse proxy.
- Node.js and Express backend.
- PostgreSQL StatefulSet with persistent storage.
- Approved digest-pinned container images.
- Standard and lightweight deployment profiles.
- JSON Schema-based configuration validation.
- Explicit database initialization lifecycle.
- External database Secret references.
- Restricted workload security configuration.
- Default-deny NetworkPolicies.
- Application health and readiness probes.
- Helm application connectivity test.
- Persistent storage retention.
- Automated deployment and verification.
- GitHub Actions chart validation.

## Prerequisites

- Supported Linux amd64 environment.
- Healthy K3s Kubernetes cluster.
- Approved Helm installation.
- Administrative access to the protected kubeconfig.
- Kubernetes Secrets encryption enabled.
- Available CPU, memory and persistent storage.
- Access to approved container image repositories.

Execute the following repository commands from
the project root.

## Configuration Profiles

| Component | Standard | KodeBox |
|---|---:|---:|
| Frontend replicas | 2 | 1 |
| Backend replicas | 2 | 1 |
| PostgreSQL replicas | 1 | 1 |
| PostgreSQL storage | 2 GiB | 2 GiB |

The standard configuration is defined in values.yaml.

The values-kodebox.yaml override reduces application
replica counts for resource-constrained environments.

The deployment automation defaults to the KodeBox
profile.

## Configuration Reference

| Parameter | Default |
|---|---|
| lifecycle.stage | foundation |
| images.frontend.reference | Approved immutable image reference |
| images.backend.reference | Approved immutable image reference |
| images.database.reference | Approved immutable image reference |
| database.replicaCount | 1 |
| database.service.port | 5432 |
| database.persistence.storageClassName | local-path |
| database.persistence.size | 2Gi |
| database.auth.admin.existingSecret | taskflow-postgres-admin |
| database.auth.admin.passwordKey | password |
| database.auth.application.existingSecret | taskflow-postgres-app |
| database.auth.application.passwordKey | password |
| backend.replicaCount | 2 |
| backend.service.port | 3000 |
| backend.config.logLevel | info |
| backend.config.shutdownTimeoutMs | 10000 |
| backend.config.dbPoolMax | 10 |
| frontend.replicaCount | 2 |
| frontend.service.port | 8080 |
| initialization.demoSeed.enabled | false |
| cluster.dns.resolverIP | 10.43.0.10 |
| cluster.dns.domain | cluster.local |
| networkPolicy.dns.namespace | kube-system |
| tests.applicationConnectivity.enabled | true |

See [values.yaml](values.yaml) for the complete
configuration, including resource requests and limits.

See [values.schema.json](values.schema.json) for
supported values and configuration constraints.

The DNS defaults correspond to the verified K3s
environment and must be reviewed for other clusters.

## Deployment Lifecycle

The chart supports five explicit lifecycle stages:

| Stage | Operation |
|---|---|
| foundation | Deploy PostgreSQL and supporting resources |
| bootstrap | Configure the restricted application database role |
| migration | Apply database schema migrations |
| seed | Optionally initialize demonstration data |
| application | Deploy frontend and backend workloads |

Database initialization must complete successfully
before deploying the application workloads.

A direct application-stage installation is not
sufficient for a fresh, uninitialized database.

The repository-managed deployment script orchestrates
the lifecycle in the required order.

## Quick Start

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
./scripts/helm/deploy-taskflow.sh \
  --plan \
  --namespace taskflow-helm \
  --profile kodebox \
  --demo-seed
~~~

Deploy the application:

~~~bash
./scripts/helm/deploy-taskflow.sh \
  --apply \
  --namespace taskflow-helm \
  --profile kodebox \
  --demo-seed
~~~

Omit --demo-seed when demonstration data is not
required.

The fresh automated deployment with demonstration
data has been verified in the laboratory.

Existing complete releases are verified rather
than automatically upgraded or recreated.

## Application Verification

Read-only verification:

~~~bash
./scripts/helm/verify-taskflow.sh \
  --namespace taskflow-helm
~~~

Verification with the Helm connectivity test:

~~~bash
./scripts/helm/verify-taskflow.sh \
  --namespace taskflow-helm \
  --test
~~~

The connectivity test verifies HTTP access to:

- /
- /healthz
- /api/projects

## Application Access

The application uses internal Kubernetes Services
without public ingress.

For controlled local access:

~~~bash
sudo /usr/local/bin/k3s kubectl \
  --kubeconfig /etc/rancher/k3s/k3s.yaml \
  port-forward \
  --address 127.0.0.1 \
  -n taskflow-helm \
  service/taskflow-frontend 18080:8080
~~~

Access the application at:

http://127.0.0.1:18080

For remote environments, use an authorized SSH
local port-forwarding tunnel.

## Security and Credentials

Database credentials are managed outside Helm
release ownership.

The chart references separate administrative and
application database Secrets.

Do not embed credential values in Helm values,
commit Secrets to Git or expose them in logs.

The deployment uses restricted Pod Security,
non-root containers, read-only root filesystems,
capability restrictions and network isolation.

## Storage and Release Lifecycle

PostgreSQL uses a retained 2 GiB PVC with the
local-path storage class.

Controlled upgrades, configuration rollback,
PostgreSQL Pod recreation, uninstall and reinstall
have been verified.

Helm rollback does not reverse database migrations.

PVC retention does not protect against explicit
PVC or namespace deletion.

Review the operational runbook before performing
upgrades, rollback or destructive operations.

## Continuous Integration

The GitHub Actions Helm validation job verifies:

- Approved Helm release installation.
- Automation script syntax.
- Database source asset consistency.
- Both profiles across all five lifecycle stages.
- Default non-seeded configuration.
- Chart packaging and rendering consistency.

Successful Helm validation is required before
container image publication.

CI does not deploy Kubernetes resources or
publish Helm chart packages.

## Current Limitations

- Single-node Kubernetes laboratory environment.
- Single-replica PostgreSQL without automated failover.
- Node-local persistent storage.
- Database TLS not configured.
- Backup restoration not independently validated.
- Fresh non-seeded automated deployment not independently tested.
- No automatic database schema rollback.
- No automated credential rotation.
- No GitOps reconciliation or Helm OCI publication.
- No admission-time image signature enforcement.

## Related Documentation

- [Helm Architecture](../../docs/architecture/helm-architecture.md)
- [Implementation and Validation](../../docs/implementation/helm-packaging.md)
- [Operational Runbook](../../docs/runbooks/helm-packaging.md)
- [Approved Application Release](../../kubernetes/releases/taskflow-2.0.0.json)
- [Verification Screenshots](../../docs/screenshots/06-helm-packaging/)
- [Main Project README](../../README.md)

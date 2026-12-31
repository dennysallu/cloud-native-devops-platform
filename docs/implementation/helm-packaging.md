# Helm Application Packaging - Implementation and Validation

## 1. Overview

Phase 6 introduces Helm-based application packaging into
the Cloud-Native DevOps Platform.

The objective is to establish a reproducible, configurable
and version-controlled application packaging model for
TaskFlow, building on the Kubernetes deployment completed
during Phase 5.

The existing Kubernetes manifests remain the verified
deployment baseline until the Helm implementation has
been independently validated.

## 2. Implementation Status

| Milestone | Status |
|---|---|
| Helm environment baseline assessment | Completed |
| Secure version-pinned Helm installation | Completed |
| Repository-managed installation automation | Completed |
| Runtime and idempotency verification | Completed |
| TaskFlow Helm chart design | Pending |
| Helm template and configuration development | Pending |
| Chart validation and release testing | Pending |
| Helm release lifecycle verification | Pending |
| Phase 6 final acceptance | Pending |

## 3. Environment Baseline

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

## 8. Existing Application Preservation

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

## 9. Verification Evidence

Screenshots for this milestone are maintained under:

    docs/screenshots/06-helm-packaging/

| Evidence file | Description |
|---|---|
| [01-helm-version-pinned-installation-and-verification.png](../screenshots/06-helm-packaging/01-helm-version-pinned-installation-and-verification.png) | Secure Helm installation and initial acceptance |
| [02-helm-installation-automation-and-idempotency-verification.png](../screenshots/06-helm-packaging/02-helm-installation-automation-and-idempotency-verification.png) | Repeated installer execution and preservation checks |

Screenshot evidence commit:

    b4127fe docs: add Helm installation verification screenshots

## 10. Current Limitations

- The approved installer currently supports Linux amd64.
- The reusable installer's fresh-installation branch has
  not yet been independently tested on a clean host.
- The initial manual installation and repeated execution
  against the existing installation have been verified.
- The installer does not automatically upgrade or
  replace an unexpected Helm binary.
- Release downloads require access to the configured
  external artifact and public-key sources.
- TaskFlow Helm charts and release lifecycle automation
  have not yet been implemented.
- GitOps-based application delivery remains a future phase.

## 11. Operational Documentation

See the [Helm Packaging Runbook](../runbooks/helm-packaging.md)
for installation, verification and troubleshooting procedures.

See the [Kubernetes Implementation and Validation](kubernetes-deployment.md)
for the existing application deployment baseline.

# Container Security and Supply Chain Architecture

## 1. Overview

Phase 4 extends the TaskFlow application delivery platform with
DevSecOps controls covering source code, dependencies, container
images, runtime configuration, registry publishing, software
inventory and cryptographic image verification.

The objective is to prevent known policy violations from progressing
through the CI pipeline and to establish traceability between
source revisions, scanned images, published image digests and
software bills of materials.

The current implementation is a controlled learning and engineering
environment, not a certified production security platform.

## 2. Security Architecture

~~~mermaid
flowchart TD
    A["GitHub Repository"] --> B["Gitleaks Secret Scanning"]
    B --> C["Frontend Dependency Audit and Tests"]
    B --> D["Backend Dependency Audit and Tests"]

    C --> E["Docker Build Matrix"]
    D --> E

    E --> F["Frontend Image"]
    E --> G["Backend Image"]
    E --> H["PostgreSQL Image"]

    F --> I["Trivy Vulnerability Scanning"]
    G --> I
    H --> I

    I --> J["Vulnerability Report Artifacts"]
    I --> K{"Security Policy Passed?"}

    K -->|No| L["Reject Image"]
    K -->|Yes| M["Generate and Validate SBOM"]

    M --> O{"Main Branch Push?"}

    O -->|No| P["Validation Only"]
    O -->|Yes| N["Export Approved Images"]
    N --> Q["GHCR Publishing"]

    Q --> R["Verify Published Image Identity"]
    R --> S["Attach SBOM Using ORAS"]
    S --> T["Cosign Keyless Signing"]
    T --> U["Verify Signature and Trusted Identity"]
~~~

All three container build matrix jobs must complete successfully
before the registry publishing job can execute.

Image export and registry publishing are restricted to pushes
to the main branch. Pull requests and manually dispatched workflows
perform validation without publishing images.

## 3. Layered Security Controls

| Layer | Control | Technology |
| --- | --- | --- |
| Repository | Git history and current source secret scanning | Gitleaks |
| Dependencies | High and Critical vulnerability gating | npm audit |
| Build | Test-based dependency gating and image identity checks | GitHub Actions, Docker Buildx |
| Container images | Operating system and application dependency scanning | Trivy |
| Policy | Fail-closed vulnerability evaluation | Python |
| Runtime | Read-only filesystems, restricted privileges and network isolation | Docker Compose |
| Distribution | Digest-addressable container images | GHCR |
| Inventory | CycloneDX software bills of materials | Trivy |
| Artifact association | OCI artifact attachment and retrieval | ORAS |
| Authenticity | Keyless image signatures and certificate identity verification | Cosign, Sigstore |

## 4. Source and Dependency Security

Gitleaks scans Git history available to the checkout and the
current tracked source tree before application CI jobs execute.

The repository configuration extends the default Gitleaks rules.
Ignored local files, including application credentials, are excluded
from the tracked source archive.

Detected secrets return a non-zero exit status. Scan output is
redacted and secret-containing reports are not published as
workflow artifacts.

Frontend and backend npm audits include development dependencies.
High and Critical findings block the relevant CI job.

Auditing dependencies complements but does not replace image
scanning, since build dependencies and final runtime dependencies
have different scopes.

## 5. Hardened Runtime Architecture

~~~mermaid
flowchart LR
    U["Local Browser or SSH Tunnel"]
    F["Nginx Frontend<br/>UID 101"]
    B["Node.js API<br/>UID 1000"]
    D["PostgreSQL<br/>UID 70"]
    V[("Persistent Database Volume")]

    U -->|"127.0.0.1:8080"| F
    F -->|"Frontend Network"| B
    B -->|"Internal Database Network"| D
    D --- V
~~~

### Frontend

- Multi-stage build with Node.js and Nginx.
- Only compiled frontend assets are copied to the runtime.
- Nginx runs directly as UID and GID 101.
- The application listens on unprivileged port 8080.
- Temporary Nginx files are stored under a bounded tmpfs.
- The host port is bound to the loopback interface.

### Backend

- Multi-stage build with a reduced Alpine runtime.
- Only production application dependencies and the required Node.js
  runtime binary are included.
- npm, npx and other package-management tooling are excluded from
  the final runtime.
- The application executes as UID and GID 1000.
- No backend port is published directly to the host.

### PostgreSQL

- A dedicated hardened PostgreSQL image is built from the upstream
  PostgreSQL 17 Alpine image.
- Vulnerable operating system packages are upgraded.
- The gosu privilege-switching utility is rebuilt using updated
  Go and module dependencies.
- Database processes execute as the PostgreSQL user, UID 70.
- Startup capabilities are restricted to the functionality required
  by the verified initialization process.
- Database files are stored in a persistent volume.
- Local and host database authentication use SCRAM-SHA-256 in the
  verified configuration.

### Runtime Enforcement

All six Compose services use read-only root filesystems,
capability restrictions and no-new-privileges.

The three persistent application services are accompanied by
database bootstrap, migration and seed initialization services.

Writable locations are restricted to required database storage
and explicitly configured temporary filesystems.

The PostgreSQL process starts through the upstream initialization
mechanism and drops privileges. Its startup capability requirements
differ from those of the frontend and backend services.

SCRAM authentication protects password authentication but does
not provide database transport encryption.

## 6. Container Vulnerability Policy

The policy blocks all detected Critical and High vulnerabilities,
including findings without an available fix.

| Severity | Policy |
| --- | --- |
| Critical | Block |
| High | Block |
| Medium | Report |
| Low | Report |
| Unknown | Report |

Trivy generates a JSON report for the exact built image.
The report is uploaded before evaluation so that detected
violations remain available for investigation.

The Python policy evaluator validates report structure, expected
image identity and vulnerability severity before deciding whether
the image is acceptable.

| Exit code | Meaning |
| --- | --- |
| 0 | Policy accepted |
| 1 | Blocking vulnerabilities detected |
| 2 | Invalid report or policy evaluation error |

Explicit Bash execution with pipeline failure propagation prevents
the use of tee from masking a non-zero security policy exit status.

A scanner execution failure or invalid policy input is not treated
as a successful scan.

## 7. Registry Distribution and Image Identity

The publishing job receives previously scanned and approved images
through workflow artifacts instead of rebuilding them.

Each exported image archive contains:

- Container image archive.
- Expected local image identifier.
- SHA-256 checksum manifest.

The publishing job validates the archive, image identity,
linux/amd64 platform and OCI source metadata before publishing.

Images are published to GitHub Container Registry using full
source-commit SHA tags.

| Component | Container repository |
| --- | --- |
| Frontend | ghcr.io/dennysallu/taskflow-frontend |
| Backend | ghcr.io/dennysallu/taskflow-backend |
| Database | ghcr.io/dennysallu/taskflow-postgres |

The published images are pulled by registry digest and checked
against their approved local image identities.

A source SHA tag is useful for traceability but remains a mutable
registry reference. The registry digest is the content-addressed
reference used for verification.

Local image identifiers and registry manifest digests have
different roles and must not be assumed to be universally identical.

## 8. Software Bill of Materials

Trivy generates CycloneDX 1.7 JSON inventories for each approved
container image.

SBOM validation checks the expected image identifier, inventory
structure, source revision and source repository metadata.

The inventory is uploaded as a workflow artifact and subsequently
attached to the corresponding registry image digest using ORAS.

The attachment uses the following media type:

~~~text
application/vnd.cyclonedx+json
~~~

The attachment verification process checks the subject image
digest, artifact discovery, content integrity and retrieved SBOM.

SBOMs contain the detected runtime software inventory. A runtime
SBOM does not necessarily include every build-time dependency,
and the current implementation does not constitute full
CycloneDX schema validation or a signed SBOM attestation.

## 9. Keyless Image Signing

~~~mermaid
flowchart LR
    W["Trusted GitHub Actions Workflow"]
    O["GitHub OIDC"]
    F["Sigstore Fulcio"]
    R["Sigstore Transparency Log"]
    G["GHCR Image Digest"]
    C["Independent Cosign Verifier"]

    W --> O
    O --> F
    F --> W
    W -->|"Sign Image Digest"| G
    W --> R
    G --> C
    R --> C
    F --> C
~~~

Cosign uses GitHub Actions OpenID Connect authentication to
obtain a short-lived signing certificate.

No persistent private signing key is maintained in the repository.

Verification requires the exact trusted workflow identity:

~~~text
https://github.com/dennysallu/cloud-native-devops-platform/.github/workflows/ci.yaml@refs/heads/main
~~~

Trusted OIDC issuer:

~~~text
https://token.actions.githubusercontent.com
~~~

Signatures are verified against the published manifest digest,
the expected certificate identity and issuer, trusted certificate
authorities and the transparency-log verification material.

The identity restriction distinguishes the intended main-branch
workflow from an arbitrary valid Sigstore identity.

## 10. Permissions and Trust Boundaries

The workflow defaults to read-only repository content permissions.
Checkout credential persistence is disabled.

Only the main-branch publishing job receives:

- contents: read
- packages: write
- id-token: write

The registry authentication token is passed through the login
command using standard input.

Independent public registry retrieval and signature verification
do not require registry credentials.

Workflow identity verification does not replace GitHub branch
protection, authorization controls or independent release approval.

## 11. Artifact Retention

| Artifact | Retention |
| --- | --- |
| Trivy vulnerability reports | 30 days |
| CycloneDX SBOM files and checksums | 30 days |
| Approved container image archives | 1 day |
| Published container images | Registry retention |
| Registry-attached SBOMs | Registry retention |
| Container signatures | Registry retention |
| Repository verification screenshots | Git history |

## 12. Security Boundaries and Remaining Work

The implemented controls provide defense in depth but do not
guarantee the absence of vulnerabilities or compromise.

Current limitations include:

- Vulnerability results depend on scanner coverage, database
  freshness and the exact scanned image.
- The vulnerability gate validates reported targets but cannot
  independently guarantee complete scanner inventory coverage.
- Installer checksums are pinned; release-signature verification
  and comprehensive action SHA pinning are not yet implemented.
- Some container base references remain mutable.
- Registry publishing, SBOM attachment and signing are sequential,
  not an atomic release transaction.
- A failed attachment or signing step can leave an incomplete or
  unsigned published image.
- Image signatures are implemented, but Kubernetes admission
  enforcement and deployment-time verification are not.
- SBOMs are attached as OCI artifacts, not signed attestations.
- Application authentication, public HTTPS, database TLS and
  production secret management remain future work.
- Scheduled registry rescanning and automated vulnerability
  remediation are not yet implemented.
- Required pull request status checks and branch protection
  remain to be configured.

## 13. Related Documentation

- [Container Security Implementation](../implementation/container-security.md)
- [Container Security Runbook](../runbooks/container-security.md)
- [Application Architecture](taskflow-architecture.md)
- [Phase 3 CI Architecture](ci-architecture.md)
- [Current CI Workflow](../../.github/workflows/ci.yaml)
- [Phase 4 Verification Evidence](../screenshots/04-container-security/)

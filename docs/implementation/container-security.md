# Container Security and Supply Chain Implementation

## 1. Phase Overview

**Phase:** 4 - Container Security and Supply Chain Security

**Implementation and primary validation date:** December 27, 2026

**Reference workload:** TaskFlow 2.0

**Validation environment:** Ubuntu-based KodeBox development lab,
GitHub-hosted Actions runners and GitHub Container Registry.

Phase 4 establishes a security-integrated container delivery
pipeline, including preventative controls, vulnerability
remediation, runtime hardening, software inventory and image
signature verification.

The results in this document describe verified implementation
snapshots. Vulnerabilities and software versions may change after
the recorded validation date.

## 2. Implemented Toolchain

| Technology | Verified version or format | Purpose |
| --- | --- | --- |
| Gitleaks | 8.30.1 | Secret detection |
| npm audit | Project npm toolchain | Dependency vulnerability scanning |
| Trivy | 0.77.0 | Image vulnerability scanning and SBOM generation |
| CycloneDX | 1.7 | SBOM format |
| ORAS | 1.5.0 | OCI SBOM attachment and retrieval |
| Cosign | 3.1.7 | Keyless container signing and verification |
| actionlint | 1.7.12 | GitHub Actions static validation |
| Python | Python 3 | Container security policy evaluation |
| Bash | Bash | Fail-closed operational automation |

External security tool installers use pinned versions and
SHA-256 checksum verification before installation.

## 3. Phase 4.1 - Secret Scanning Foundation

Repository-level Gitleaks configuration was introduced with the
default detection rule set retained.

Validation covered historical commits and current tracked source
files. Application environment credentials remained excluded
from Git.

An isolated repository experiment confirmed that deleting a
synthetic secret from the current source does not remove the
historical finding.

No real credentials were intentionally committed.

Implementation commit: c6c5642.

## 4. Phase 4.2 - Automated Secret Security Gate

Gitleaks was integrated as the prerequisite GitHub Actions job
for frontend and backend CI.

The job performs:

1. Full-history checkout.
2. Checksum-verified Gitleaks installation.
3. Git history scanning.
4. Tracked source archive scanning.
5. Fail-closed result evaluation.

A temporary validation branch and pull request demonstrated
detection of a synthetic secret pattern.

The secret scan failed with exit code 10, and the dependent
frontend, backend and Docker build jobs were skipped.

After removing the controlled test change, the recovery
workflow succeeded. The validation branch was not merged.

Implementation commit: f8c6671.

## 5. Phase 4.3 - Dependency Vulnerability Scanning

Frontend and backend npm dependency audits were integrated into
their respective CI jobs before dependency installation.

~~~bash
npm audit --include=dev --audit-level=high
~~~

Local full and production dependency audits reported zero known
vulnerabilities at the recorded validation point.

High and Critical findings are blocking. Lower severities remain
reportable, and execution errors fail the audit step.

Implementation commit: e1a7252.

## 6. Phase 4.4 - Container Vulnerability Baseline and Remediation

Trivy identified vulnerabilities across all three original
runtime images.

### Baseline Results

| Image | Critical | High | Medium | Low | Unknown | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Frontend | 0 | 9 | 7 | 3 | 0 | 19 |
| Backend | 1 | 39 | 22 | 4 | 0 | 66 |
| PostgreSQL | 1 | 32 | 38 | 7 | 1 | 79 |
| Total | 2 | 80 | 67 | 14 | 1 | 164 |

These counts represent vulnerability findings across image
packages and scanner targets, not necessarily unique CVE IDs.

The baseline and final remediation comparison used the same
local vulnerability database snapshot.

### Frontend Remediation

- Upgraded affected BusyBox-related packages and zlib.
- Introduced a non-root Nginx runtime.
- Changed the listening port to 8080.
- Moved runtime PID and temporary file locations to tmpfs.
- Bypassed writable upstream initialization scripts.
- Preserved the frontend health endpoint and backend API proxy.

### Backend Remediation

The original Node.js runtime included vulnerability findings in
operating system packages and bundled npm tooling.

The hardened multi-stage image uses an Alpine runtime containing
the required Node.js binary, production dependencies and
runtime libraries.

Unnecessary npm, npx and associated tooling are excluded,
reducing runtime attack surface.

Targeted operating system updates were also applied.

Approximate measured image disk usage decreased from 265 MB to
224 MB, a reduction of approximately 15.5%.

This is a comparison of the measured image size values, not
registry transfer sizes.

### PostgreSQL Remediation

PostgreSQL findings originated from Alpine packages and the gosu
Go-based privilege-switching executable.

Simply replacing gosu with a different packaged executable was
not accepted as sufficient remediation when the original Go
scanner target was no longer detected.

The final approach retained a detectable Go software inventory
while rebuilding gosu using:

- Upstream gosu version 1.20.
- Go 1.27.5.
- golang.org/x/sys v0.44.0.
- github.com/moby/sys/user v0.4.1.

The selected upstream source commit and relevant base images
were pinned. Go module integrity and build execution were checked.
The rebuilt executable was copied into the PostgreSQL runtime
without including the Go compiler.

Affected operating system packages were upgraded separately.

Replacing a binary in a derived image does not necessarily
remove the original bytes from inherited image layers.

### Final Local Vulnerability Results

| Image | Baseline findings | Hardened findings | Result |
| --- | ---: | ---: | --- |
| Frontend | 19 | 0 | Passed |
| Backend | 66 | 0 | Passed |
| PostgreSQL | 79 | 0 | Passed |
| Total | 164 | 0 | Passed |

All 164 baseline findings were absent from the final detected
runtime inventories at the recorded scan point.

No vulnerability ignore rules or ignore-unfixed settings were
used to suppress those results.

The result is a point-in-time comparison, not a permanent
guarantee that the images are vulnerability-free.

## 7. Runtime Hardening and Deployment Validation

The Compose configuration was extended with:

- Read-only root filesystems for all six services.
- No-new-privileges.
- Capability dropping and restricted PostgreSQL startup capabilities.
- Non-root application runtime execution.
- Explicitly configured temporary filesystems.
- Internal database networking.
- Loopback-only frontend exposure.
- Read-only initialization script mounts.
- SCRAM-SHA-256 database authentication.

The three persistent runtime identities were verified:

| Service | Runtime UID | Effective capabilities |
| --- | ---: | --- |
| Frontend | 101 | None |
| Backend | 1000 | None |
| PostgreSQL | 70 | None |

PostgreSQL retains restricted startup capability requirements
for initialization and privilege switching.

### Data Protection During Hardening

Before modifying the existing database deployment,
a logical database backup, role configuration, authentication
configuration and deployment configuration were preserved locally.

Backup files were protected with restricted permissions and
verified using checksums and archive inspection.

The existing database volume was retained during deployment.

Existing trust-based PostgreSQL authentication rules were
replaced with SCRAM-SHA-256 rules through a controlled
configuration change.

Fresh initialization settings alone do not modify authentication
rules in an existing database volume.

Validation included successful authentication using the correct
password and rejection of an incorrect password.

### Functional Acceptance

- All three long-running application services were healthy.
- Bootstrap, migration and seed services completed successfully.
- Existing application data was preserved.
- Read-only filesystem behavior was verified.
- Full-stack API functionality remained available.
- Isolated CRUD and persistence tests succeeded.
- Migration and seed idempotency were verified.

The deployment involved controlled service recreation and does
not represent a zero-downtime release.

The local backup was inspected but a full disaster recovery
restore drill was not performed.

Implementation commit: 2626584.

## 8. Phase 4.5 - Container Security CI Gate

The GitHub Actions Docker build stage was expanded to include
frontend, backend and PostgreSQL images.

For each image, the workflow:

1. Runs the security policy automated tests.
2. Builds the linux/amd64 image.
3. Verifies the image ID, platform and source revision.
4. Installs checksum-verified Trivy.
5. Scans the exact built image.
6. Uploads the vulnerability report.
7. Enforces the Critical and High vulnerability policy.
8. Publishes the security evaluation summary.

### Automated Policy Validation

| Verification | Result |
| --- | --- |
| Python security policy tests | 19/19 passed |
| Actual baseline reports rejected | 3/3 passed |
| Actual hardened reports accepted | 3/3 passed |
| Invalid report handling | Passed |
| Expected image identity validation | Passed |
| Non-zero exit code propagation through tee | Passed |

### Controlled Container Failure Experiment

A temporary validation branch used the previously vulnerable
frontend base image while omitting the relevant package upgrades.

The locally scanned test image reported:

- Critical: 0.
- High: 9.
- Medium: 7.
- Low: 3.
- Total: 19.

The policy rejected the image with exit code 1.

The corresponding GitHub Actions experiment demonstrated that
the frontend security gate failed while the other matrix
components could complete independently.

After restoring the hardened Dockerfile, the recovery workflow
succeeded.

The temporary branch was not merged into main. Temporary test
resources were removed, and the existing application remained
available.

Implementation commit: b0990e1.

Artifact upload action upgrade: 4e913da.

## 9. Phase 4.6 - GHCR Container Publishing

A dedicated publishing job was introduced with dependencies on
all three successful container build and security scan jobs.

Approved images are exported into checksum-verified archives
and transferred to the publishing runner.

The existing approved images are loaded and published without
a second image build.

The following public repositories were established:

- ghcr.io/dennysallu/taskflow-frontend
- ghcr.io/dennysallu/taskflow-backend
- ghcr.io/dennysallu/taskflow-postgres

Each published image uses a sha-prefixed full source revision
tag and can be retrieved using its registry digest.

Published image identity was verified through a digest-based pull
and comparison against the approved image.

Independent anonymous pulls from KodeBox confirmed public
availability, linux/amd64 platform and source revision metadata.

The existing local Docker Compose deployment was not replaced
by the registry verification procedure.

Implementation commit: a1306f7.

## 10. Phase 4.7 - Automated Container SBOM Generation

CycloneDX 1.7 inventories were generated locally and subsequently
integrated into the CI workflow.

### Verified Software Inventory

| Component | Inventory entries |
| --- | ---: |
| Frontend | 73 |
| Backend | 121 |
| PostgreSQL | 51 |
| Total | 245 |

The frontend inventory primarily contains Alpine packages.

The backend inventory contains 19 Alpine package entries,
101 npm package entries and an operating system entry.

The PostgreSQL inventory contains Alpine packages, Go components
and other inventory metadata.

The rebuilt gosu executable remains detectable as a Go scanner
target. Its module version was not populated in the observed
SBOM, while runtime executable verification reported gosu 1.20.

SBOM counts are inventory entries, not unique dependencies across
the entire platform.

The workflow validates SBOM structure and image identity, generates
checksums and uploads the resulting files as 30-day artifacts.

SBOM generation serves software inventory purposes. Vulnerability
reports are maintained separately.

Implementation commit: 5bb67c9.

## 11. Phase 4.8 - Registry-Attached SBOMs

ORAS was integrated into the publishing job to attach the
validated CycloneDX reports to their corresponding GHCR image
digests.

Verification included:

- SBOM artifact checksum validation.
- Correlation with the approved container image.
- OCI artifact attachment.
- Image subject digest validation.
- Artifact discovery.
- Remote retrieval and content comparison.
- Independent anonymous retrieval from KodeBox.

All three SBOM attachments were publicly retrievable.
Their image subjects, content integrity and source revision
metadata were verified.

Implementation commit: bfd7e0c.

## 12. Phase 4.9 - Cosign Keyless Container Signing

Cosign was integrated into the publishing stage after image
publication and SBOM attachment.

The publishing job receives GitHub OIDC token permission and
uses keyless Sigstore signing.

The exact workflow identity and OIDC issuer are enforced during
signature verification.

All three images from the verified signing implementation
revision were independently verified by digest.

Verified source revision:

~~~text
101ca96b76256879a27fa8fe4529d460fad3983c
~~~

| Component | Registry manifest digest |
| --- | --- |
| Frontend | sha256:f31cd369c50bf8eab7b380d6a8caa7cc56b4bad2612ba0797cbb2f80e1212e86 |
| Backend | sha256:bbcaf1a01c23df99541369ed44b44cc113608ec1aa53402b796ecc72a62efb9b |
| PostgreSQL | sha256:05b0fe3fdaafa1e0afa65a00dd4b8613ad64567dbec505fbb88b1f4f18779ecb |

Independent verification succeeded without registry credentials.

Cosign verified signature claims, trusted certificate authority
material, the expected identity, OIDC issuer and transparency-log
verification material.

Implementation commit: 101ca96.

## 13. Phase 4.10 - Controlled Signature Validation

Negative verification experiments established that the signature
verification policy rejects unacceptable trust configurations.

| Experiment | Observed exit code | Expected outcome | Result |
| --- | ---: | --- | --- |
| Incorrect workflow identity | 1 | Reject | Passed |
| Incorrect OIDC issuer | 1 | Reject | Passed |
| Previously published unsigned image | 10 | Reject | Passed |
| Correct identity and issuer | 0 | Accept | Passed |

The final positive verification accepted all three signed images.

These experiments demonstrate verification-time rejection.
They do not demonstrate Kubernetes admission enforcement,
which is outside the current phase.

The local application remained healthy and the Projects API
returned HTTP 200.

## 14. Implementation History

| Commit | Change |
| --- | --- |
| c6c5642 | Repository-level Gitleaks configuration |
| f8c6671 | Automated Gitleaks scanning and security gating |
| e1a7252 | npm dependency vulnerability scanning |
| 2626584 | Container images and Compose runtime hardening |
| b0990e1 | Trivy scanning and container security gates |
| 4e913da | Artifact upload action upgrade |
| a1306f7 | Approved image publishing to GHCR |
| 5bb67c9 | Automated CycloneDX SBOM generation |
| bfd7e0c | Registry SBOM attachment using ORAS |
| 101ca96 | Cosign keyless image signing and verification |
| eb3da87 | Phase 4 verification screenshot evidence |

## 15. Final Acceptance Summary

| Acceptance criterion | Result |
| --- | --- |
| Git history and tracked source secret scanning | Verified |
| Secret detection and downstream job gating | Verified |
| Frontend and backend dependency auditing | Verified |
| Baseline container vulnerability identification | Verified |
| Remediation of 164 detected baseline findings | Verified |
| Hardened container runtime configuration | Verified |
| Application data and functionality preservation | Verified |
| Automated container security policy tests | 19/19 passed |
| Actual report policy validation | 6/6 passed |
| Controlled vulnerability rejection and recovery | Verified |
| Approved image publishing to GHCR | 3/3 verified |
| Independent anonymous image retrieval | 3/3 verified |
| CycloneDX SBOM generation and validation | 3/3 verified |
| Registry SBOM attachment and retrieval | 3/3 verified |
| Keyless image signing and verification | 3/3 verified |
| Incorrect trust identity rejection | Verified |
| Incorrect OIDC issuer rejection | Verified |
| Unsigned image rejection | Verified |
| Existing application availability | Verified |

## 16. Verification Evidence

### Vulnerability Remediation

![Final container vulnerability remediation](../screenshots/04-container-security/17-final-container-vulnerability-remediation-and-acceptance.png)

### Security Policy Rejection

![Controlled container security rejection](../screenshots/04-container-security/22-github-actions-container-security-policy-rejection.png)

### Registry Publication

![GHCR publication and digest verification](../screenshots/04-container-security/26-ghcr-published-container-images-and-digest-verification.png)

### Keyless Signing

![Cosign keyless signing workflow](../screenshots/04-container-security/35-github-actions-cosign-keyless-signing-pipeline.png)

### Independent Verification

![Independent signature verification](../screenshots/04-container-security/37-ghcr-independent-keyless-signature-verification.png)

### Complete Evidence Index

The repository contains 42 screenshots covering the entire
Phase 4 implementation, validation and recovery process.

| Evidence | Verification |
| --- | --- |
| 01 | [Gitleaks git history scan](../screenshots/04-container-security/01-gitleaks-git-history-scan.png) |
| 02 | [Github actions security integrated ci pipeline](../screenshots/04-container-security/02-github-actions-security-integrated-ci-pipeline.png) |
| 03 | [Github actions gitleaks scan verification](../screenshots/04-container-security/03-github-actions-gitleaks-scan-verification.png) |
| 04 | [Gitleaks controlled detection and recovery](../screenshots/04-container-security/04-gitleaks-controlled-detection-and-recovery.png) |
| 05 | [Github actions secret scan failure and gating](../screenshots/04-container-security/05-github-actions-secret-scan-failure-and-gating.png) |
| 06 | [Github actions gitleaks controlled detection](../screenshots/04-container-security/06-github-actions-gitleaks-controlled-detection.png) |
| 07 | [Github actions secret scan recovery verification](../screenshots/04-container-security/07-github-actions-secret-scan-recovery-verification.png) |
| 08 | [Npm dependency vulnerability audit](../screenshots/04-container-security/08-npm-dependency-vulnerability-audit.png) |
| 09 | [Github actions frontend dependency audit](../screenshots/04-container-security/09-github-actions-frontend-dependency-audit.png) |
| 10 | [Github actions backend dependency audit](../screenshots/04-container-security/10-github-actions-backend-dependency-audit.png) |
| 11 | [Trivy container vulnerability baseline](../screenshots/04-container-security/11-trivy-container-vulnerability-baseline.png) |
| 12 | [Frontend vulnerability remediation and runtime hardening](../screenshots/04-container-security/12-frontend-vulnerability-remediation-and-runtime-hardening.png) |
| 13 | [Backend vulnerability remediation and runtime hardening](../screenshots/04-container-security/13-backend-vulnerability-remediation-and-runtime-hardening.png) |
| 14 | [Postgresql vulnerability remediation and functional validation](../screenshots/04-container-security/14-postgresql-vulnerability-remediation-and-functional-validation.png) |
| 15 | [Hardened compose security and functional validation](../screenshots/04-container-security/15-hardened-compose-security-and-functional-validation.png) |
| 16 | [Final hardened deployment verification](../screenshots/04-container-security/16-final-hardened-deployment-verification.png) |
| 17 | [Final container vulnerability remediation and acceptance](../screenshots/04-container-security/17-final-container-vulnerability-remediation-and-acceptance.png) |
| 18 | [Container security policy and local validation](../screenshots/04-container-security/18-container-security-policy-and-local-validation.png) |
| 19 | [Github actions container security pipeline](../screenshots/04-container-security/19-github-actions-container-security-pipeline.png) |
| 20a | [Github actions frontend backend security results](../screenshots/04-container-security/20a-github-actions-frontend-backend-security-results.png) |
| 20b | [Github actions database security results and artifacts](../screenshots/04-container-security/20b-github-actions-database-security-results-and-artifacts.png) |
| 21 | [Github actions container security gate failure](../screenshots/04-container-security/21-github-actions-container-security-gate-failure.png) |
| 22 | [Github actions container security policy rejection](../screenshots/04-container-security/22-github-actions-container-security-policy-rejection.png) |
| 23 | [Github actions container security gate recovery](../screenshots/04-container-security/23-github-actions-container-security-gate-recovery.png) |
| 24 | [Github actions final container security ci verification](../screenshots/04-container-security/24-github-actions-final-container-security-ci-verification.png) |
| 25 | [Github actions ghcr publishing pipeline](../screenshots/04-container-security/25-github-actions-ghcr-publishing-pipeline.png) |
| 26 | [Ghcr published container images and digest verification](../screenshots/04-container-security/26-ghcr-published-container-images-and-digest-verification.png) |
| 27 | [Ghcr public container packages](../screenshots/04-container-security/27-ghcr-public-container-packages.png) |
| 28 | [Ghcr anonymous image pull and final verification](../screenshots/04-container-security/28-ghcr-anonymous-image-pull-and-final-verification.png) |
| 29 | [Local cyclonedx sbom generation and validation](../screenshots/04-container-security/29-local-cyclonedx-sbom-generation-and-validation.png) |
| 30 | [Github actions automated sbom pipeline](../screenshots/04-container-security/30-github-actions-automated-sbom-pipeline.png) |
| 31a | [Github actions frontend sbom validation](../screenshots/04-container-security/31a-github-actions-frontend-sbom-validation.png) |
| 31b | [Github actions backend sbom validation](../screenshots/04-container-security/31b-github-actions-backend-sbom-validation.png) |
| 31c | [Github actions database sbom validation](../screenshots/04-container-security/31c-github-actions-database-sbom-validation.png) |
| 31d | [Github actions sbom and security artifacts](../screenshots/04-container-security/31d-github-actions-sbom-and-security-artifacts.png) |
| 32 | [Github actions oras sbom attachment pipeline](../screenshots/04-container-security/32-github-actions-oras-sbom-attachment-pipeline.png) |
| 33 | [Ghcr sbom attachment and integrity verification](../screenshots/04-container-security/33-ghcr-sbom-attachment-and-integrity-verification.png) |
| 34 | [Ghcr anonymous sbom retrieval and final verification](../screenshots/04-container-security/34-ghcr-anonymous-sbom-retrieval-and-final-verification.png) |
| 35 | [Github actions cosign keyless signing pipeline](../screenshots/04-container-security/35-github-actions-cosign-keyless-signing-pipeline.png) |
| 36 | [Github actions cosign image signing and verification](../screenshots/04-container-security/36-github-actions-cosign-image-signing-and-verification.png) |
| 37 | [Ghcr independent keyless signature verification](../screenshots/04-container-security/37-ghcr-independent-keyless-signature-verification.png) |
| 38 | [Cosign controlled security failure and recovery](../screenshots/04-container-security/38-cosign-controlled-security-failure-and-recovery.png) |

## 17. Remaining Security Work

Phase 4 completes the container security and software supply chain
foundation for the current lab.

Future phases will introduce:

- Kubernetes security contexts and network policies.
- Digest-pinned workload deployment.
- Admission-time image signature enforcement.
- Kubernetes secret management.
- Infrastructure and Kubernetes configuration scanning.
- Deployment authorization and GitOps controls.
- Production-grade monitoring, recovery and operational security.

Refer to the [Security Architecture](../architecture/security-architecture.md)
for trust boundaries and the [Security Runbook](../runbooks/container-security.md)
for operational procedures.

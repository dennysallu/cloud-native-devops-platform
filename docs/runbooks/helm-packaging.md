# Helm Application Packaging - Operational Runbook

## 1. Purpose

This runbook documents the supported Helm installation,
verification and troubleshooting procedures for the
Cloud-Native DevOps Platform.

The current scope is Helm tooling installation.
TaskFlow chart deployment and release lifecycle
procedures will be added after chart implementation.

## 2. Prerequisites

- Linux amd64 operating system.
- Local clone of the project repository.
- Network access to approved release download sources.
- Bash and the required installation utilities.
- Administrative privileges for a new system-wide
  Helm installation.
- Access to the existing K3s cluster for cluster
  connectivity verification.

The installation script validates its required commands
before performing release verification.

## 3. Approved Release Configuration

Run all repository commands from the project root.

Inspect the approved release references:

```bash
cat helm/tooling/version.txt
cat helm/tooling/sha256-linux-amd64.txt
cat helm/tooling/signing-key-fingerprint.txt
```

These files define the approved Helm version, archive
checksum and signing-key fingerprint.

Do not replace these references with unverified values.

## 4. Install or Verify Helm

Execute the repository-managed installer:

```bash
./scripts/helm/install-helm.sh
```

The installer performs release integrity and signature
verification before extracting the executable.

If the approved binary is already installed, it compares
the installed binary with the verified release binary
and preserves the existing installation.

If Helm is absent, the installer installs the verified
binary into /usr/local/bin/helm.

An unexpected existing binary causes the installer
to stop rather than overwrite it.

## 5. Verify Installed Helm

```bash
command -v helm
helm version
helm version --template '{{.Version}}'
stat -c '%A %U:%G %a %n' /usr/local/bin/helm
sha256sum /usr/local/bin/helm
```

Expected installation attributes:

| Attribute | Expected value |
|---|---|
| Version | v4.3.3 |
| Executable path | /usr/local/bin/helm |
| Ownership | root:root |
| Permissions | 755 |

The installed binary checksum is not the same as the
release archive checksum.

## 6. Verify Kubernetes Connectivity

The existing K3s administrative kubeconfig is maintained
at /etc/rancher/k3s/k3s.yaml.

List existing Helm releases:

```bash
sudo /usr/local/bin/helm \
    --kubeconfig /etc/rancher/k3s/k3s.yaml \
    list --all-namespaces
```

During the initial Helm installation milestone, the
expected existing system release was gateway-api-crd
in the kube-system namespace.

Inspect the TaskFlow namespace:

```bash
sudo /usr/local/bin/helm \
    --kubeconfig /etc/rancher/k3s/k3s.yaml \
    list --namespace taskflow
```

Before TaskFlow Helm chart deployment, no TaskFlow
Helm release is expected.

Do not modify kubeconfig permissions or expose its
contents to make administrative access more convenient.

## 7. Verify Existing Applications

Run the existing Kubernetes acceptance script:

```bash
./scripts/kubernetes/verify-taskflow.sh --require-demo-seed
```

Verify the separate Docker Compose Projects API:

```bash
curl --noproxy '*' \
    -fsS \
    --max-time 10 \
    -o /dev/null \
    -w 'HTTP %{http_code}\n' \
    http://127.0.0.1:8080/api/projects
```

Expected result:

    HTTP 200

The Helm installation procedure does not require
redeploying either existing application.

## 8. Idempotency Verification

Record the installed binary checksum and metadata:

```bash
sha256sum /usr/local/bin/helm

stat -c '%d:%i:%s:%y:%z:%u:%g:%a' \
    /usr/local/bin/helm
```

Execute the installer twice:

```bash
./scripts/helm/install-helm.sh
./scripts/helm/install-helm.sh
```

Repeat the binary checksum and metadata checks.

The existing approved binary should remain unchanged.

Verify Kubernetes Helm release inventory and both
application deployments after repeated execution.

## 9. Troubleshooting

| Issue | Recommended action |
|---|---|
| Required command missing | Install the missing prerequisite and retry |
| Release download failure | Verify DNS, HTTPS connectivity and source availability |
| Archive checksum mismatch | Stop and investigate the release artifact and pinned checksum |
| Signing-key fingerprint mismatch | Stop and independently verify the approved signing-key identity |
| Cryptographic signature failure | Reject the release artifact and investigate |
| GPG trust warning with valid pinned signature | Confirm the approved fingerprint originates from a trusted source |
| Unexpected Helm executable path | Inspect the existing installation and PATH configuration |
| Existing binary mismatch | Investigate the installed binary without automatically replacing it |
| Ownership or permission mismatch | Review the binary provenance and installation configuration |
| Kubernetes connectivity failure | Verify K3s health, kubeconfig access and API connectivity |

Never bypass checksum or signature verification to
resolve an installation failure.

## 10. Version Maintenance

Helm version changes require a controlled update.

1. Review the proposed release and compatibility.
2. Obtain the release checksum from a trusted source.
3. Independently validate the release signing-key identity.
4. Verify the release signature.
5. Update the repository-managed release references.
6. Review the existing installation and plan the upgrade.
7. Test the installation in an isolated environment.
8. Verify cluster connectivity and application health.
9. Record the validation evidence and commit the changes.

The current installer deliberately rejects an existing
binary that differs from the approved release.

Changing the pinned version alone is not an automatic
upgrade procedure.

## 11. Security and Operational Boundaries

- Do not commit Kubernetes credentials or kubeconfig files.
- Do not commit temporary GPG keyrings or downloaded binaries.
- Do not expose Kubernetes Secret values in screenshots.
- Do not uninstall existing system Helm releases.
- Do not replace existing TaskFlow Kubernetes resources
  as part of Helm tooling installation.
- Do not disable release verification controls.

## 12. Validation Status

The existing-installation and idempotency paths were
successfully tested on 31 December 2026.

The fresh-installation branch of the reusable installer
still requires independent clean-host validation.

See the [Helm Implementation and Validation](../implementation/helm-packaging.md)
for the implementation record and acceptance results.

# GitOps Continuous Delivery Runbook

## 1. Purpose

This runbook provides operational procedures for
the Argo CD-managed TaskFlow application.

It covers control-plane administration, application
onboarding, database initialization, continuous delivery,
health verification, troubleshooting and rollback.

Related documentation:

- [GitOps architecture](../architecture/gitops-architecture.md)
- [GitOps implementation](../implementation/gitops-continuous-delivery.md)
- [Helm operational runbook](helm-packaging.md)
- [Kubernetes operational runbook](kubernetes-deployment.md)

## 2. Operational Environment

| Component | Configuration |
|---|---|
| Environment | KodeKloud KodeBox |
| Hostname | devops-lab |
| Kubernetes | K3s |
| Argo CD namespace | argocd |
| Argo CD Helm release | argocd |
| Application | taskflow-gitops |
| AppProject | taskflow |
| Application namespace | taskflow-gitops |
| Git branch | main |
| Chart path | helm/taskflow |
| Storage class | local-path |
| Automated synchronization | Enabled |
| Automated self-healing | Enabled |
| Automated pruning | Disabled |

## 3. Operational Prerequisites

The following prerequisites must be available:

- Running K3s cluster.
- Authorized administrative access to the KodeBox host.
- Version-pinned Helm installation.
- Git repository access.
- Bash and required command-line utilities.
- Python 3 with PyYAML for GitOps validation.
- Sufficient CPU, memory and persistent storage capacity.

Navigate to the project repository:

```bash
cd ~/projects/cloud-native-devops-platform
```

Configure authenticated Kubernetes and Helm commands:

```bash
K=(sudo /usr/local/bin/k3s kubectl --kubeconfig /etc/rancher/k3s/k3s.yaml)

H=(sudo /usr/local/bin/helm --kubeconfig /etc/rancher/k3s/k3s.yaml)
```

These Bash arrays must be initialized in each new
administrative shell before using the runbook commands.

Verify basic cluster connectivity:

```bash
"${K[@]}" get nodes
"${K[@]}" get namespaces
"${H[@]}" list --all-namespaces
```

The protected K3s kubeconfig must not be copied into
the repository or assigned unrestricted permissions.

## 4. Operational Safety Rules

- Use Git as the source of truth for application configuration.
- Do not directly upgrade the GitOps application using Helm.
- Review configuration changes before pushing to main.
- Do not enable automatic pruning without reviewing deletion risks.
- Do not delete database Secrets or persistent storage.
- Do not commit credentials, kubeconfig files or database backups.
- Do not expose the Argo CD API server publicly.
- Preserve the existing Kubernetes and Helm deployment namespaces.
- Verify database initialization before deploying application workloads.
- Use Git reverts for approved application configuration rollback.

Changes pushed to main may be reconciled automatically
by Argo CD independently of GitHub Actions completion.

Database restoration and schema rollback require separate
recovery procedures.

## 5. Argo CD Installation Procedure

Argo CD installation configuration is maintained under
[gitops/argocd](../../gitops/argocd/).

The approved chart version, application version,
archive checksum and signing-key fingerprint must
be reviewed before installation.

### 5.1 Download the Approved Chart

```bash
VERSION="$(cat gitops/argocd/chart-version.txt)"

CACHE="$HOME/.cache/devops-platform/argocd/$VERSION"

mkdir -p "$CACHE"

helm pull argo-cd \
    --repo https://argoproj.github.io/argo-helm \
    --version "$VERSION" \
    --prov \
    --destination "$CACHE"

CHART="$CACHE/argo-cd-$VERSION.tgz"
```

### 5.2 Verify Chart Integrity

```bash
EXPECTED_SHA="$(awk 'NR == 1 {print $1}' gitops/argocd/sha256.txt)"

printf '%s  %s\n' "$EXPECTED_SHA" "$CHART" | sha256sum -c -
```

The chart provenance signature must also be verified
using the approved signing key and a dedicated GPG keyring.

Obtain the published signing key from:

https://argoproj.github.io/argo-helm/pgp_keys.asc

Compare the signing-key fingerprint with the recorded
fingerprint before importing the key.

Use Helm provenance verification with the approved keyring:

```bash
helm verify "$CHART" --keyring "$KEYRING"
```

KEYRING must reference the prepared trusted GPG keyring.

Do not proceed if checksum or signature verification fails.

Independent confirmation of the published signing-key
fingerprint is recommended before production use.

### 5.3 Install Argo CD

For a fresh installation only:

```bash
"${H[@]}" install argocd "$CHART" \
    --namespace argocd \
    --create-namespace \
    --values gitops/argocd/values-kodebox.yaml \
    --wait \
    --wait-for-jobs \
    --timeout 10m
```

Do not repeat the installation against an existing release.

Control-plane upgrades require a separate reviewed
version and configuration change.

### 5.4 Verify Control-Plane Readiness

```bash
"${H[@]}" status argocd -n argocd

"${K[@]}" -n argocd get pods

"${K[@]}" -n argocd get services

"${K[@]}" get crd applications.argoproj.io \
    appprojects.argoproj.io \
    applicationsets.argoproj.io
```

Expected results:

- Helm release status is deployed.
- Four active control-plane Pods are Ready.
- Argo CD Services use ClusterIP.
- Required Argo CD CRDs are available.

## 6. Administrative Dashboard Access

### 6.1 Establish Kubernetes Port Forwarding

On the KodeBox host:

```bash
"${K[@]}" -n argocd port-forward \
    service/argocd-server 8443:443 \
    --address 127.0.0.1
```

Keep the port-forwarding session running.

### 6.2 Establish SSH Local Port Forwarding

On the local workstation, replace KODEBOX_IP with
the current authorized KodeBox host address.

```bash
ssh -N -o ExitOnForwardFailure=yes \
    -L 127.0.0.1:8443:127.0.0.1:8443 \
    kk_user@KODEBOX_IP
```

Open the dashboard at:

https://localhost:8443

The laboratory uses a self-signed TLS certificate.

Verify the expected endpoint and certificate before
accepting the browser certificate warning.

### 6.3 Initial Administrator Authentication

For a fresh installation only, retrieve the initial
administrator password in a private terminal:

```bash
"${K[@]}" -n argocd get secret \
    argocd-initial-admin-secret \
    -o jsonpath='{.data.password}' | base64 -d

echo
```

Authenticate using the admin account.

Change the initial password through the dashboard
and verify authentication with the new password.

Only after successful password rotation and verification,
remove the initial administrative Secret:

```bash
"${K[@]}" -n argocd delete secret \
    argocd-initial-admin-secret
```

Never capture passwords in screenshots or commit them
to the repository.

Terminate both forwarding sessions when administrative
access is no longer required.

## 7. Declarative Application Onboarding

Application onboarding uses the existing bootstrap script:

[scripts/gitops/bootstrap-taskflow.sh](../../scripts/gitops/bootstrap-taskflow.sh).

### 7.1 Review the Desired Configuration

```bash
git status --short

gitops_dir=gitops/environments/kodebox

cat "$gitops_dir/taskflow-values.yaml"

cat gitops/applications/taskflow-gitops.yaml
```

For fresh onboarding, the desired lifecycle stage must
be foundation and automated synchronization must be disabled.

The local configuration must match the remote Git revision.

Do not apply the final application-stage configuration
to a fresh database without completing initialization.

### 7.2 Preview Bootstrap Operations

```bash
./scripts/gitops/bootstrap-taskflow.sh --plan
```

Review the prerequisites and planned operations.

Planning mode does not modify Kubernetes resources.

### 7.3 Apply Bootstrap Configuration

```bash
./scripts/gitops/bootstrap-taskflow.sh --apply
```

The script provisions or validates the namespace,
database Secrets, AppProject and Application.

Existing valid database credentials are preserved.

The script does not initiate application synchronization
or resource pruning.

### 7.4 Verify Application Registration

```bash
"${K[@]}" -n argocd get appproject taskflow

"${K[@]}" -n argocd get application taskflow-gitops

"${K[@]}" get namespace taskflow-gitops

"${K[@]}" -n taskflow-gitops get secrets
```

Inspect Secret names only. Do not display Secret values.

Fresh onboarding must proceed through the controlled
database initialization procedure before enabling
automated synchronization.

Repeat execution against the existing healthy deployment
has been verified. Fresh-environment bootstrap execution
has not been independently tested.

## 8. Controlled Database Initialization

This procedure applies to fresh application onboarding.

Use an isolated or otherwise controlled GitOps environment
for fresh initialization. Do not change the shared main
branch to an initialization stage while an existing
application tracks that configuration.

Do not repeat database initialization against the existing
healthy application without an approved operational reason.

Automated synchronization must remain disabled throughout
the initial database lifecycle transitions.

### 8.1 Foundation Stage

Set lifecycle.stage to foundation in:

gitops/environments/kodebox/taskflow-values.yaml

Review, commit and push the configuration.

Refresh the Application in Argo CD and manually
synchronize the desired resources.

Verify database readiness:

```bash
"${K[@]}" -n taskflow-gitops rollout status \
    statefulset/taskflow-gitops-db --timeout=300s

"${K[@]}" -n taskflow-gitops get pvc
```

Proceed only when PostgreSQL is Ready and the PVC is Bound.

### 8.2 Database Bootstrap Stage

Change lifecycle.stage to bootstrap.

Review, commit and push the configuration.

Refresh and manually synchronize the Application.

Verify bootstrap Job completion:

```bash
"${K[@]}" -n taskflow-gitops wait \
    --for=condition=complete \
    job/taskflow-gitops-db-bootstrap \
    --timeout=300s

"${K[@]}" -n taskflow-gitops logs \
    job/taskflow-gitops-db-bootstrap
```

Do not proceed if the Job fails.

### 8.3 Database Migration Stage

Change lifecycle.stage to migration.

Review, commit and push the configuration.

Inspect the Argo CD synchronization diff.

Explicitly approve pruning of obsolete initialization
resources only after reviewing the deletion inventory.

Verify migration Job completion:

```bash
"${K[@]}" -n taskflow-gitops wait \
    --for=condition=complete \
    job/taskflow-gitops-db-migration \
    --timeout=300s

"${K[@]}" -n taskflow-gitops logs \
    job/taskflow-gitops-db-migration
```

### 8.4 Optional Demonstration Data

For laboratory demonstration data, enable
initialization.demoSeed.enabled and set lifecycle.stage
to seed.

Review, commit, push and manually synchronize.

Review obsolete resources before approving pruning.

```bash
"${K[@]}" -n taskflow-gitops wait \
    --for=condition=complete \
    job/taskflow-gitops-db-seed \
    --timeout=300s

"${K[@]}" -n taskflow-gitops logs \
    job/taskflow-gitops-db-seed
```

Skip demonstration data initialization when it is
not required.

### 8.5 Application Stage

After successful database initialization, change
lifecycle.stage to application.

Review, commit and push the configuration.

Manually synchronize the Application and approve
pruning of completed initialization resources.

Verify frontend, backend and database readiness.

Never approve deletion of database Secrets, persistent
storage or required application resources as part of
initialization cleanup.

Enable automated synchronization only after successful
application health and functional verification.

## 9. Routine Application Health Verification

### 9.1 Argo CD Application Status

```bash
"${K[@]}" -n argocd get application taskflow-gitops

"${K[@]}" -n argocd get application taskflow-gitops \
    -o jsonpath='{.status.sync.status}{"\n"}{.status.health.status}{"\n"}{.status.sync.revision}{"\n"}'
```

Expected steady-state status:

- Synchronization: Synced.
- Health: Healthy.
- Revision: Intended Git commit.

### 9.2 Kubernetes Workload Status

```bash
"${K[@]}" -n taskflow-gitops get \
    deployments,statefulsets,pods,services,pvc

"${K[@]}" -n taskflow-gitops get networkpolicies
```

Expected steady-state configuration:

- Frontend Deployment: 1/1 Ready.
- Backend Deployment: 1/1 Ready.
- PostgreSQL StatefulSet: 1/1 Ready.
- Database PVC: Bound.
- Six NetworkPolicies.
- No unexpected failed or restarting workloads.

### 9.3 Application Connectivity

Start a temporary loopback-only port-forwarding session:

```bash
"${K[@]}" -n taskflow-gitops port-forward \
    service/taskflow-gitops-frontend 18080:8080 \
    --address 127.0.0.1
```

From a separate KodeBox terminal:

```bash
curl -fsS http://127.0.0.1:18080/healthz

curl -fsS http://127.0.0.1:18080/api/projects | jq .
```

Verify successful responses and expected application data.

Terminate the port-forwarding session after verification.

## 10. Git-Driven Continuous Delivery

Application configuration changes must be performed
through the Git repository.

### 10.1 Prepare and Validate Changes

```bash
git status --short

git pull --ff-only origin main
```

Begin from a clean working tree.

Modify the intended environment configuration in:

gitops/environments/kodebox/taskflow-values.yaml

Review and validate the changes:

```bash
git diff -- gitops/

./scripts/ci/validate-gitops.sh

git diff --check
```

The validation script checks the current approved
configuration and resource inventory.

Intentional changes to validated architectural
invariants may require corresponding reviewed
validation script updates.

### 10.2 Publish the Approved Change

```bash
git add gitops/environments/kodebox/taskflow-values.yaml

git commit -m "feat(gitops): update TaskFlow configuration"

git push origin main
```

Argo CD detects the new Git revision and reconciles
the updated desired state.

Verify the Application revision, synchronization status,
workload readiness and application functionality.

GitHub Actions validation must also be reviewed.

Argo CD may synchronize before CI completes because
CI success is not an enforced deployment gate.

## 11. Self-Healing and Configuration Drift

Automated self-healing is enabled for the
TaskFlow GitOps Application.

Unexpected manual changes to managed resource
configuration may be reverted automatically.

When configuration drift is detected:

1. Review the Argo CD Application diff.
2. Identify the affected resources.
3. Confirm the intended configuration in Git.
4. Allow Argo CD to reconcile the desired state.
5. Verify synchronization and workload health.

Do not repeatedly modify managed workloads directly.

Permanent configuration changes must be committed to Git.

Controlled self-healing testing was completed during
Phase 7 and does not need to be repeated during
routine operational verification.

## 12. Git-Driven Rollback

Use Git revert to reverse an approved application
configuration change while preserving Git history.

### 12.1 Identify the Configuration Change

```bash
git status --short

git log --oneline -10

git log --oneline -- gitops/
```

Identify the commit responsible for the unwanted change.

Review its contents before proceeding.

### 12.2 Revert the Approved Commit

Begin with a clean working tree synchronized with main.

Replace COMMIT_SHA with the reviewed commit identifier.

```bash
git pull --ff-only origin main

git revert --no-edit COMMIT_SHA

git show --stat HEAD

./scripts/ci/validate-gitops.sh
```

If validation fails, investigate and correct the
configuration before publishing the revert.

Publish only the reviewed and validated rollback:

```bash
git push origin main
```

Argo CD automatically reconciles the reverted
configuration when automated synchronization is enabled.

### 12.3 Verify Rollback

Verify the following:

- Application synchronized to the intended Git revision.
- Application health is Healthy.
- Workloads match the reverted desired configuration.
- Database PVC remains Bound.
- Application functionality and data remain available.
- GitHub Actions validation completes successfully.

The verified Phase 7 rollback reverted a frontend
scaling change while preserving persistent storage
and application data.

Do not use git reset --hard or force-push as the
standard rollback procedure.

Git revert does not automatically reverse database
migrations or restore database contents.

## 13. Troubleshooting Procedures

### 13.1 Application OutOfSync or Degraded

Inspect Application status and conditions:

```bash
"${K[@]}" -n argocd describe application taskflow-gitops
```

Review the desired-state diff and synchronization
operation details in the Argo CD dashboard.

Check application-controller logs:

```bash
"${K[@]}" -n argocd logs \
    statefulset/argocd-application-controller \
    --tail=100
```

Determine whether the issue involves Git configuration,
manifest generation, synchronization or workload health.

Correct declarative configuration through Git.

### 13.2 Repository or Manifest Generation Failure

```bash
"${K[@]}" -n argocd logs \
    deployment/argocd-repo-server --tail=100

./scripts/ci/validate-gitops.sh
```

Verify repository accessibility, source revision,
chart path, environment values and Helm rendering.

Do not bypass validation or broaden AppProject
permissions merely to resolve a synchronization error.

### 13.3 Workload Readiness Failure

```bash
"${K[@]}" -n taskflow-gitops get pods -o wide

"${K[@]}" -n taskflow-gitops get events \
    --sort-by=.metadata.creationTimestamp

"${K[@]}" -n taskflow-gitops logs \
    deployment/taskflow-gitops-backend --tail=100

"${K[@]}" -n taskflow-gitops logs \
    deployment/taskflow-gitops-frontend --tail=100
```

Inspect the affected Pod using kubectl describe.

Review container image availability, resource capacity,
probe failures, configuration and network connectivity.

### 13.4 Database Connectivity or Initialization Failure

```bash
"${K[@]}" -n taskflow-gitops get statefulsets,pvc,jobs

"${K[@]}" -n taskflow-gitops logs \
    statefulset/taskflow-gitops-db --tail=100

"${K[@]}" -n taskflow-gitops get networkpolicies

"${K[@]}" -n taskflow-gitops get secrets
```

Review database readiness, storage binding, Secret
references, NetworkPolicies and initialization Job logs.

Do not display database credential values.

Do not delete database storage or regenerate credentials
as a routine troubleshooting action.

Stop lifecycle progression when initialization fails.

### 13.5 AppProject Restriction Failure

```bash
"${K[@]}" -n argocd describe appproject taskflow

"${K[@]}" -n argocd describe application taskflow-gitops
```

Verify the approved repository, destination namespace
and permitted resource types.

Correct invalid Application configuration through Git.

Do not replace the restricted AppProject with an
unrestricted project to bypass security controls.

### 13.6 Resource Capacity Issues

```bash
free -h

df -h /

"${K[@]}" describe nodes

"${K[@]}" get pods --all-namespaces
```

Review node resource requests, limits, scheduling
conditions and available host capacity.

The current KodeBox environment has limited CPU and RAM.

Avoid unnecessary replicas and optional control-plane
components without reviewing resource requirements.

Centralized metrics and alerting are introduced in
the subsequent observability phase.

## 14. Persistent Storage and Data Protection

The GitOps database uses an independent 2 GiB PVC
with the local-path storage class.

The StatefulSet retains its PVC during normal
StatefulSet deletion and scaling operations.

Operational precautions:

- Never delete the database PVC as routine maintenance.
- Preserve the existing database credential pair.
- Review all pruning and resource deletion operations.
- Maintain protected database backups outside Git.
- Validate recovery procedures before destructive changes.
- Do not treat node-local storage as disaster recovery.

The Phase 7 rollback verified data and storage preservation.

A GitOps-specific database backup and restoration test
has not yet been performed.

Database recovery requires a separately validated procedure.

## 15. Routine Operational Maintenance

| Activity | Recommended frequency |
|---|---|
| Application synchronization and health review | After changes and during active use |
| Workload and storage verification | After deployments or incidents |
| GitHub Actions result review | After repository changes |
| Argo CD security and version review | Periodically |
| Resource capacity review | Before scaling or adding components |
| Backup and recovery review | Before destructive operations |
| Administrative credential review | According to security policy |

Use the bootstrap script in planning mode when reviewing
application onboarding prerequisites.

```bash
./scripts/gitops/bootstrap-taskflow.sh --plan
```

Repeat application bootstrap only when operationally
required and after reviewing the planned changes.

Argo CD upgrades require reviewed version locks,
checksum and provenance verification, compatibility
assessment and an appropriate recovery plan.

## 16. Operational Completion Criteria

Following an approved operational change, confirm:

- Argo CD control-plane workloads are healthy.
- TaskFlow Application is Synced and Healthy.
- Desired Git revision is deployed.
- Application workloads are Ready.
- Persistent storage remains available.
- Application functionality is verified.
- GitHub Actions validation is successful.
- No credentials are exposed.
- Existing deployment environments remain unaffected.

Record significant changes and verification results
in the appropriate project documentation.

References:

- [GitOps architecture](../architecture/gitops-architecture.md)
- [GitOps implementation](../implementation/gitops-continuous-delivery.md)
- [GitOps verification evidence](../screenshots/07-gitops-continuous-delivery/)
- [Project README](../../README.md)

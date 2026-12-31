# Helm Application Packaging - Operational Runbook

## 1. Purpose

This runbook documents the supported operational
procedures for deploying and maintaining TaskFlow
using Helm in the Cloud-Native DevOps Platform.

The Helm deployment operates independently of the
original Kubernetes and Docker Compose deployments.

## 2. Supported Environment

| Component | Configuration |
|---|---|
| Operating system | Linux amd64 |
| Kubernetes | K3s v1.37.4+k3s1 |
| Helm | v4.3.3 |
| Chart | taskflow 0.1.0 |
| Application | TaskFlow 2.0.0 |
| Release name | taskflow |
| Default namespace | taskflow-helm |
| Default automation profile | KodeBox |
| Storage class | local-path |
| PostgreSQL storage | 2 GiB |

Prerequisites:

- Local clone of the project repository.
- Supported and healthy K3s cluster.
- Administrative access to the K3s kubeconfig.
- Bash, curl, jq, OpenSSL and installation utilities.
- Network access to approved release and image sources.
- Sufficient CPU, memory and persistent storage.
- Kubernetes Secrets encryption enabled.

Run repository commands from the project root.

## 3. Install or Verify Helm

Inspect the approved release references:

~~~bash
cat helm/tooling/version.txt
cat helm/tooling/sha256-linux-amd64.txt
cat helm/tooling/signing-key-fingerprint.txt
~~~

Install or verify the system-wide Helm executable:

~~~bash
./scripts/helm/install-helm.sh
~~~

Verify the installation:

~~~bash
command -v helm
helm version
stat -c '%A %U:%G %a %n' /usr/local/bin/helm
~~~

Expected version: v4.3.3.

Expected system-wide binary ownership and permissions:
root:root and 0755.

The installer verifies the pinned archive checksum,
signing-key fingerprint and cryptographic signature.

An existing matching executable is preserved.
An unexpected executable is rejected rather than
automatically replaced.

### Custom Installation Directory

For isolated environments and CI runners:

~~~bash
INSTALL_DIR="$(mktemp -d)"

./scripts/helm/install-helm.sh "$INSTALL_DIR"

"$INSTALL_DIR/helm" version
~~~

The custom installation path does not require
system-wide binary replacement.

Remove the temporary directory when it is no longer
required.

## 4. Kubernetes Administrative Access

Use the protected K3s administrative kubeconfig.

Define these Bash command arrays before executing
the cluster commands in this runbook:

~~~bash
K=(sudo /usr/local/bin/k3s kubectl \
  --kubeconfig /etc/rancher/k3s/k3s.yaml)

H=(sudo /usr/local/bin/helm \
  --kubeconfig /etc/rancher/k3s/k3s.yaml)
~~~

Verify cluster connectivity:

~~~bash
"${K[@]}" get nodes
"${K[@]}" get --raw='/readyz'
"${H[@]}" list --all-namespaces
~~~

Do not copy administrative credentials into Git,
change kubeconfig permissions or expose its contents.

## 5. Configuration Profiles

| Component | Standard | KodeBox |
|---|---:|---:|
| Frontend replicas | 2 | 1 |
| Backend replicas | 2 | 1 |
| PostgreSQL replicas | 1 | 1 |
| PostgreSQL storage | 2 GiB | 2 GiB |

The standard profile uses helm/taskflow/values.yaml.

The lightweight profile additionally uses
helm/taskflow/values-kodebox.yaml.

Use the KodeBox profile for resource-constrained
laboratory environments.

Demonstration data is disabled by default.

Review values.schema.json before modifying chart
configuration.

## 6. Local Chart Validation

Execute the same validation script used by CI:

~~~bash
./scripts/ci/validate-helm.sh
~~~

The validation covers:

- Approved Helm version.
- Automation script syntax.
- Database source asset consistency.
- Both configuration profiles.
- All five lifecycle stages.
- Default non-seeded configuration.
- Chart packaging.
- Packaged chart rendering consistency.

This validation does not deploy Kubernetes resources.

To inspect the application-stage manifests:

~~~bash
helm template taskflow helm/taskflow \
  --namespace taskflow-helm \
  -f helm/taskflow/values-kodebox.yaml \
  --set lifecycle.stage=application
~~~

## 7. Automated Deployment

The deployment script is the recommended entry point
for a fresh Helm application deployment.

Review its supported options:

~~~bash
./scripts/helm/deploy-taskflow.sh --help
~~~

### Deployment Planning

~~~bash
./scripts/helm/deploy-taskflow.sh \
  --plan \
  --namespace taskflow-helm \
  --profile kodebox \
  --demo-seed
~~~

Plan mode is non-destructive and does not create
application resources.

### Fresh Deployment

Explicitly request deployment:

~~~bash
./scripts/helm/deploy-taskflow.sh \
  --apply \
  --namespace taskflow-helm \
  --profile kodebox \
  --demo-seed
~~~

Omit --demo-seed when demonstration data is not
required.

Use --profile standard when sufficient cluster
resources are available.

The automation performs:

1. Environment and chart validation.
2. Restricted namespace preparation.
3. External database Secret provisioning.
4. PostgreSQL foundation deployment.
5. Database role bootstrap.
6. Schema migration.
7. Optional demonstration data seeding.
8. Frontend and backend deployment.
9. Application verification and Helm connectivity test.

Fresh automated deployment with demonstration data
has been independently verified.

Fresh deployment without demonstration data has
been validated through planning and chart rendering,
but has not been independently deployed.

## 8. Database Credential Management

Database credentials are provisioned outside Helm
release ownership.

The default external Secrets are:

| Secret | Purpose |
|---|---|
| taskflow-postgres-admin | Database administration and initialization |
| taskflow-postgres-app | Restricted application database access |

Both default Secrets use the password data key.

The credential provisioning script requires an
appropriately labeled and restricted namespace.

~~~bash
./scripts/helm/create-taskflow-secrets.sh \
  --namespace taskflow-helm
~~~

The script generates independent credentials for a
fresh environment and preserves an existing valid pair.

It rejects incomplete Secret pairs and prevents
fresh credential generation when retained database
storage or StatefulSets are detected.

Do not delete or regenerate credentials for an
existing database without a coordinated rotation
procedure.

Never print Secret data, include credentials in Helm
values or commit database credentials to Git.

## 9. Deployment Lifecycle

| Stage | Expected operation |
|---|---|
| foundation | PostgreSQL and persistent storage become ready |
| bootstrap | Restricted application database role is configured |
| migration | Database schema migrations complete |
| seed | Optional demonstration data is initialized |
| application | Frontend and backend workloads become ready |

Each database initialization stage must complete
successfully before advancing.

The automation captures initialization Job logs
before proceeding to the next stage.

Completed initialization Jobs are removed from
the final application-stage release.

Do not bypass initialization stages for a fresh
database.

The application stage alone is suitable only when
the database has already been correctly initialized.

## 10. Application Verification

Perform read-only release verification:

~~~bash
./scripts/helm/verify-taskflow.sh \
  --namespace taskflow-helm
~~~

Include the application connectivity test:

~~~bash
./scripts/helm/verify-taskflow.sh \
  --namespace taskflow-helm \
  --test
~~~

The verifier checks release status, workload
readiness, approved image references, runtime
security, database credentials, persistent storage,
Services and required NetworkPolicies.

The optional connectivity test creates a temporary
Helm test Pod.

Expected connectivity results:

| Endpoint | Expected result |
|---|---|
| / | HTTP 200 |
| /healthz | HTTP 200 |
| /api/projects | HTTP 200 |

A successful test Pod is removed automatically.

Failed test Pods may remain for troubleshooting.

### Manual Resource Inspection

~~~bash
"${H[@]}" status taskflow -n taskflow-helm

"${K[@]}" get deployments,statefulsets,pods \
  -n taskflow-helm

"${K[@]}" get services,pvc,networkpolicies \
  -n taskflow-helm
~~~

## 11. Controlled Application Access

The Helm deployment uses internal Kubernetes
Services without public ingress.

Start a temporary local port-forward:

~~~bash
"${K[@]}" port-forward \
  --address 127.0.0.1 \
  -n taskflow-helm \
  service/taskflow-frontend 18080:8080
~~~

From another terminal on the Kubernetes host:

~~~bash
curl --noproxy '*' -fsS \
  http://127.0.0.1:18080/healthz

curl --noproxy '*' -fsS \
  http://127.0.0.1:18080/api/projects | jq .
~~~

For remote access, use an authorized SSH tunnel
to the loopback port.

Stop the port-forward with Ctrl+C after verification.

The original Docker Compose application continues
to use its separate loopback port 8080.

## 12. Repeat Deployment Behavior

Repeating the deployment command against a complete
application release performs verification rather
than recreating resources.

~~~bash
./scripts/helm/deploy-taskflow.sh \
  --apply \
  --namespace taskflow-helm \
  --profile kodebox \
  --demo-seed
~~~

Existing complete releases are not automatically
upgraded or rescaled by this command.

Requested profile and seed options do not modify
an existing complete release.

The automation rejects incomplete releases and
unexpected retained resources rather than attempting
automatic destructive recovery.

## 13. Controlled Release Upgrade

The following example applies to the verified,
initialized and seeded laboratory release.

Before upgrading:

- Confirm the current release and configuration.
- Review the proposed chart and values changes.
- Confirm sufficient cluster resources.
- Verify persistent storage and database health.
- Record the current release revision.
- Prepare an appropriate backup when required.

Inspect the current release:

~~~bash
"${H[@]}" history taskflow -n taskflow-helm

"${H[@]}" get values taskflow -n taskflow-helm
~~~

Validate the proposed configuration:

~~~bash
helm lint helm/taskflow --strict \
  --set lifecycle.stage=application \
  --set initialization.demoSeed.enabled=true
~~~

Upgrade the seeded KodeBox release to the standard
two-replica application profile:

~~~bash
"${H[@]}" upgrade taskflow helm/taskflow \
  -n taskflow-helm \
  --reset-values \
  --set lifecycle.stage=application \
  --set initialization.demoSeed.enabled=true \
  --wait \
  --timeout 5m
~~~

Verify the updated release:

~~~bash
./scripts/helm/verify-taskflow.sh \
  --namespace taskflow-helm \
  --test
~~~

This example assumes the repository defaults match
the existing storage, image and Secret configuration.

Preserve any required custom values when upgrading
a customized release.

Do not use this application-only upgrade procedure
for changes requiring new database migrations.

## 14. Release Rollback

Inspect available revisions:

~~~bash
"${H[@]}" history taskflow -n taskflow-helm
~~~

Select a previously verified application-stage
revision that is compatible with the current database.

Replace the placeholder with the selected revision:

~~~bash
"${H[@]}" rollback taskflow <REVISION> \
  -n taskflow-helm \
  --wait \
  --timeout 5m
~~~

Verify the restored release:

~~~bash
./scripts/helm/verify-taskflow.sh \
  --namespace taskflow-helm \
  --test
~~~

Helm rollback restores release configuration and
creates a new release revision.

It does not reverse database schema migrations,
restore database records or rotate credentials.

Do not blindly roll back to an intermediate
database initialization stage.

## 15. Persistent Storage and Backup

PostgreSQL uses a single-replica StatefulSet
with a 2 GiB local-path PVC.

The StatefulSet is configured to retain PVCs
during deletion and scaling.

Inspect persistent storage:

~~~bash
"${K[@]}" get pvc -n taskflow-helm

"${K[@]}" get statefulset taskflow-db \
  -n taskflow-helm \
  -o jsonpath='{.spec.persistentVolumeClaimRetentionPolicy}'
echo
~~~

A protected PostgreSQL custom-format logical backup
was created and its archive inventory verified
before the controlled uninstall experiment.

A complete restore procedure has not been validated.

Before destructive operations, obtain a suitable
database backup and independently verify its
recoverability.

Store backup artifacts outside the Git repository
with restricted filesystem permissions.

Local-path storage is node-local and does not
provide node-failure tolerance or disaster recovery.

## 16. Uninstall and Reinstall Boundaries

Uninstall is a destructive application operation.
It is not part of normal deployment verification.

The controlled laboratory uninstall retained the
PostgreSQL PVC and independently managed Secrets.

Inspect the exact target release before removal:

~~~bash
"${H[@]}" status taskflow -n taskflow-helm

"${K[@]}" get pvc -n taskflow-helm
~~~

Only after explicit operator approval, a verified
backup and confirmation of the intended target:

~~~bash
"${H[@]}" uninstall taskflow \
  -n taskflow-helm \
  --wait \
  --timeout 5m
~~~

Do not delete the namespace or PVC when preserving
the database is required.

The verified reinstall experiment reused the same
initialized database PVC and external credentials.

Reinstallation used the application lifecycle stage
with the same storage, Secret and image configuration.

The fresh-deployment automation deliberately rejects
unexpected retained storage. Retained-database
reinstallation therefore requires a reviewed
manual recovery procedure.

Uninstall without retained history removes previous
Helm revisions. Reinstallation begins at revision 1.

Explicit PVC or namespace deletion may permanently
remove database storage under the local-path
reclaim policy.

## 17. Troubleshooting

| Symptom | Recommended action |
|---|---|
| Helm checksum or signature mismatch | Stop and investigate artifact provenance |
| GPG trust warning | Independently confirm the pinned signing-key identity |
| Chart schema validation failure | Correct unsupported values |
| Database asset mismatch | Reconcile application source and chart assets |
| Kubernetes API unavailable | Verify K3s health and protected kubeconfig access |
| Pod Security admission rejection | Correct the workload security configuration |
| Secret pair incomplete | Investigate existing credentials; do not regenerate blindly |
| Retained storage detected | Review database ownership and recovery requirements |
| PVC pending | Inspect storage class, events and node capacity |
| ImagePullBackOff | Check approved image references and registry connectivity |
| Database Job failed | Inspect Job logs before advancing |
| Application readiness failure | Inspect workload logs, database health and network policies |
| Helm connectivity test failed | Inspect the retained test Pod and application logs |
| Release pending or failed | Inspect release history and resources before recovery |
| Insufficient resources | Review node capacity and select an appropriate profile |

Useful diagnostic commands:

~~~bash
"${K[@]}" get pods -n taskflow-helm -o wide

"${K[@]}" get events -n taskflow-helm \
  --sort-by=.metadata.creationTimestamp

"${K[@]}" logs deployment/taskflow-backend \
  -n taskflow-helm --tail=100

"${K[@]}" logs deployment/taskflow-frontend \
  -n taskflow-helm --tail=100

"${K[@]}" logs statefulset/taskflow-db \
  -n taskflow-helm --tail=100

"${K[@]}" get jobs -n taskflow-helm

"${H[@]}" history taskflow -n taskflow-helm
~~~

Inspect initialization Job logs using the actual
Job name returned by Kubernetes.

Review diagnostic output for sensitive information
before sharing logs or screenshots.

Do not disable security controls to bypass failures.

## 18. Continuous Integration

Helm validation runs through GitHub Actions after
Gitleaks secret scanning.

The CI job uses the approved Helm installer and
the reusable chart validation script.

Successful Helm validation is required alongside
Docker build and security validation before
container image publication.

Local reproduction:

~~~bash
./scripts/ci/validate-helm.sh
~~~

CI validates configuration, rendering, source
consistency and packaging without accessing the
Kubernetes cluster.

The current workflow does not deploy Helm releases
or publish Helm chart packages.

Main-branch pushes, including documentation changes,
can trigger the existing container publishing pipeline.

## 19. Version and Configuration Maintenance

For Helm tooling updates:

1. Review release compatibility.
2. Obtain the checksum from a trusted source.
3. Independently validate the signing-key identity.
4. Verify the cryptographic release signature.
5. Update the repository-managed release references.
6. Test installation in an isolated environment.
7. Validate chart compatibility and application health.

The installer does not automatically replace an
existing executable with a different version.

For chart updates:

1. Review the proposed values and template changes.
2. Maintain schema and helper consistency.
3. Synchronize database assets when required.
4. Update chart metadata and version appropriately.
5. Execute local CI validation.
6. Review the rendered resource changes.
7. Validate the release in an isolated environment.
8. Document and commit the verified changes.

Database migrations require separate compatibility
and recovery planning.

## 20. Existing Environment Preservation

The original raw Kubernetes deployment remains
independent in the taskflow namespace.

Verify the original Kubernetes application:

~~~bash
./scripts/kubernetes/verify-taskflow.sh \
  --require-demo-seed
~~~

Verify the separate Docker Compose application:

~~~bash
curl --noproxy '*' \
  -fsS \
  --max-time 10 \
  -o /dev/null \
  -w 'HTTP %{http_code}\n' \
  http://127.0.0.1:8080/api/projects
~~~

Inspect all Helm releases:

~~~bash
"${H[@]}" list --all-namespaces
~~~

Do not modify the original taskflow namespace or
the system-managed gateway-api-crd release during
Helm application maintenance.

## 21. Security and Operational Boundaries

- Preserve the protected administrative kubeconfig.
- Never commit database credentials or backup archives.
- Preserve external Secrets and persistent storage.
- Use approved digest-pinned container images.
- Maintain restricted Pod Security enforcement.
- Preserve default-deny network isolation.
- Do not bypass checksum or signature verification.
- Do not perform automatic destructive recovery.
- Review database compatibility before rollback.
- Do not treat PVC retention as a backup solution.

The current implementation is a single-node
laboratory environment.

Database high availability, production secret
management, database TLS, automated backups,
independent disaster recovery and GitOps
reconciliation remain outside the verified scope.

## 22. Related Documentation

- [Helm Architecture](../architecture/helm-architecture.md)
- [Helm Implementation and Validation](../implementation/helm-packaging.md)
- [Kubernetes Deployment Runbook](kubernetes-deployment.md)
- [Container Security Runbook](container-security.md)
- [Helm Verification Evidence](../screenshots/06-helm-packaging/)

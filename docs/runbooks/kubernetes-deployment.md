# TaskFlow Kubernetes Deployment Runbook

## 1. Purpose

This runbook describes the deployment, verification, troubleshooting
and recovery procedures for TaskFlow 2.0 on the supported K3s
laboratory environment.

## 2. Architecture

| Component | Configuration |
|---|---|
| Frontend | React and Nginx Deployment, two replicas |
| Backend | Node.js and Express Deployment, two replicas |
| Database | PostgreSQL StatefulSet, one replica |
| Storage | 2 GiB local-path PersistentVolumeClaim |
| Services | Internal ClusterIP Services |
| Initialization | Bootstrap, migration and optional seed Jobs |
| Network security | Six NetworkPolicies with default-deny isolation |
| Namespace security | Restricted Pod Security Standard |
| Credentials | Separate administrative and application Secrets |
| Container images | Approved immutable digest references |

Application traffic follows the frontend, backend and PostgreSQL
Service path. Backend and database Services are not publicly exposed.

## 3. Supported environment

- Ubuntu Linux laboratory VM with an amd64 K3s node.
- K3s version defined in kubernetes/cluster/k3s/version.txt.
- Pod CIDR: 10.42.0.0/16.
- Service CIDR: 10.43.0.0/16.
- CoreDNS Service IP: 10.43.0.10.
- Cluster DNS domain: cluster.local.
- StorageClass: local-path.
- Application namespace: taskflow.
- K3s Secrets encryption enabled.
- Bash, Git, jq, curl, sha256sum, OpenSSL and administrative sudo access.

Use a full Git repository checkout containing the approved application
source revision.

## 4. Cluster preparation

Review scripts/kubernetes/install-k3s.sh before installing K3s on
a dedicated fresh laboratory VM.

Verify the supported cluster baseline:

    bash scripts/kubernetes/verify-k3s.sh

Do not reinstall the cluster over an existing application environment.

## 5. Deployment commands

Run all commands from the repository root.

Review the default read-only deployment plan:

    ./scripts/kubernetes/deploy-taskflow.sh --plan

Review a plan including demonstration data:

    ./scripts/kubernetes/deploy-taskflow.sh --plan --seed-demo

Deploy a fresh application without demonstration data:

    ./scripts/kubernetes/deploy-taskflow.sh --apply

Deploy a fresh application with demonstration data:

    ./scripts/kubernetes/deploy-taskflow.sh --apply --seed-demo

## 6. Deployment sequence

The fresh deployment path performs these operations in order:

1. Create or verify the restricted namespace.
2. Provision database credentials securely.
3. Create application ConfigMaps.
4. Establish NetworkPolicies.
5. Deploy PostgreSQL and wait for readiness.
6. Execute the database bootstrap Job.
7. Execute the database migration Job.
8. Execute the optional demonstration seed Job.
9. Deploy the backend and wait for rollout.
10. Deploy the frontend and wait for rollout.
11. Run the independent application verifier.

Each database initialization Job must complete before the next
dependent operation starts.

Resource creation uses explicit manifest paths and server-side
dry-run validation. Do not apply the entire Jobs directory as an
unordered resource set.

## 7. Database credential management

Database credentials are provisioned through:

    scripts/kubernetes/create-taskflow-secrets.sh

The application uses two separate Kubernetes Secrets:

- taskflow-postgres-admin
- taskflow-postgres-app

The provisioning script preserves existing credentials without
automatic rotation and rejects partial Secret configurations.

The deployment script checks for existing database resources and
persistent storage before entering the fresh deployment path.

Never regenerate credentials to resolve an existing authentication
failure without investigating the PostgreSQL role configuration.

Do not commit Secret values, decoded Secrets, local environment files
or database backups to Git.

K3s Secrets encryption at rest is separate from database transport
security. Database connections currently use DB_SSL=false in the
laboratory environment.

## 8. Existing deployment and repeat execution

For an existing deployment containing demonstration data:

    ./scripts/kubernetes/deploy-taskflow.sh --apply --seed-demo

The script detects the existing resource footprint and invokes
application verification rather than recreating resources.

It does not automatically:

- Recreate application workloads.
- Rerun completed database initialization Jobs.
- Rotate existing database credentials.
- Replace persistent storage.
- Repair partial deployments or perform upgrades.

On an existing deployment, the seed option requires successful
previous seed initialization. It does not automatically insert
demonstration data into an existing unseeded database.

Historical completed Jobs may have immutable Pod templates that differ
from newer repository manifests. Preserve these Jobs as initialization
evidence unless an approved operational procedure requires replacement.

## 9. Application acceptance verification

Execute the independent application verifier:

    ./scripts/kubernetes/verify-taskflow.sh

Require successful demonstration seed initialization:

    ./scripts/kubernetes/verify-taskflow.sh --require-demo-seed

The verifier checks:

- Approved application source and immutable container images.
- Restricted namespace security labels.
- Required configuration and Secret resources.
- Desired replicas, Pod readiness and Service endpoint membership.
- PostgreSQL persistent storage binding.
- Migration and optional seed history checksums.
- NetworkPolicies against repository configuration.
- Nginx configuration integrity.
- End-to-end application and API connectivity.

The NetworkPolicy comparison uses server-side dry-run validation.
The verifier does not persist Kubernetes resource changes.

Application verification does not require demonstration record counts
to remain fixed after deployment.

## 10. Controlled application access

The application uses internal ClusterIP Services.

Establish temporary loopback-only access on the K3s host:

    sudo /usr/local/bin/k3s kubectl \
        --kubeconfig /etc/rancher/k3s/k3s.yaml \
        -n taskflow port-forward \
        --address 127.0.0.1 \
        service/taskflow-frontend \
        8081:8080

From a separate terminal on the host:

    curl -fsS http://127.0.0.1:8081/healthz
    curl -fsS http://127.0.0.1:8081/api/projects

For access from an authorized remote workstation, establish an SSH
tunnel, replacing VM_PUBLIC_IP with the authorized VM address:

    ssh -N \
        -L 127.0.0.1:18081:127.0.0.1:8081 \
        kk_user@VM_PUBLIC_IP

Open http://127.0.0.1:18081 on the workstation.

Stop the SSH tunnel and Kubernetes port-forward sessions after
verification.

This procedure does not require public exposure of any application
Service. A Service port-forward selects a Pod and is not a
high-availability access mechanism.

## 11. Operational troubleshooting

Define the administrative command in the current shell:

    K=(sudo /usr/local/bin/k3s kubectl \
        --kubeconfig /etc/rancher/k3s/k3s.yaml)

    NS="taskflow"

Review application resources:

    "${K[@]}" -n "$NS" get deployments,statefulsets,pods
    "${K[@]}" -n "$NS" get services,endpointslices
    "${K[@]}" -n "$NS" get jobs,persistentvolumeclaims
    "${K[@]}" -n "$NS" get networkpolicies

Review recent events:

    "${K[@]}" -n "$NS" get events \
        --sort-by=.metadata.creationTimestamp

Inspect migration execution:

    "${K[@]}" -n "$NS" logs \
        job/taskflow-db-migrate -c migrate

Inspect readiness logs for a newly created initialization Job:

    "${K[@]}" -n "$NS" logs \
        job/taskflow-db-migrate -c wait-for-postgresql

Historical completed Jobs may not contain the readiness init
container. Inspect logs locally and redact sensitive information
before sharing.

## 12. Database startup resilience

NetworkPolicy enforcement testing identified temporary database
connectivity failures in newly created initialization Pods.

The results were consistent with temporary NetworkPolicy convergence,
although the exact controller timing was not independently traced.

The current Job manifests include a wait-for-postgresql init
container using the approved PostgreSQL image.

The readiness mechanism:

- Checks database availability using pg_isready.
- Requires no database password.
- Performs at most 12 connection attempts.
- Uses a three-second connection timeout.
- Waits five seconds between unsuccessful attempts.
- Fails safely when its retry limit is reached.

All three startup validation Jobs recovered on their second attempt
without weakening the NetworkPolicies.

The original initialization commands remain responsible for database
authentication and SQL execution.

## 13. Persistent storage and backup precautions

The PostgreSQL StatefulSet retains its PVC when deleted or scaled
down. The local-path StorageClass has a Delete reclaim policy.

Do not delete the database PVC, PV or namespace during routine
troubleshooting.

Before a planned database disruption, create a backup and record the
original data and storage identities.

Example logical backup procedure:

    umask 077
    BACKUP_DIR="$(mktemp -d "$HOME/taskflow-backup.XXXXXX")"

    "${K[@]}" -n "$NS" exec taskflow-db-0 -- sh -ec '
        export PGPASSWORD="$POSTGRES_PASSWORD"
        export PGCONNECT_TIMEOUT=5

        exec pg_dump \
            --no-password \
            --host=127.0.0.1 \
            --username="$POSTGRES_USER" \
            --dbname="$POSTGRES_DB" \
            --format=custom
    ' > "$BACKUP_DIR/taskflow.dump"

    chmod 600 "$BACKUP_DIR/taskflow.dump"
    test -s "$BACKUP_DIR/taskflow.dump"

    (
        cd "$BACKUP_DIR"
        sha256sum taskflow.dump > SHA256SUMS
        sha256sum -c SHA256SUMS
    )

Inspect the archive without restoring it:

    "${K[@]}" -n "$NS" exec -i taskflow-db-0 -- \
        pg_restore --list < "$BACKUP_DIR/taskflow.dump"

    "${K[@]}" -n "$NS" exec -i taskflow-db-0 -- \
        pg_restore --file=/dev/null < "$BACKUP_DIR/taskflow.dump"

A logical database dump does not include all PostgreSQL global role
definitions. Archive readability is not a complete restore test.

Keep backups outside Git. Production recovery requires off-host
backups, appropriate retention and tested restoration procedures.

## 14. Validated workload recovery results

Controlled Pod replacement tests completed on 29 December 2026 UTC:

| Workload | Observed recovery | Successful probes | Failed probes |
|---|---:|---:|---:|
| Backend | 8 seconds | 3 | 0 |
| Frontend | 9 seconds | 4 | 0 |
| PostgreSQL | 9 seconds | 2 | 2 |

The backend and frontend tests preserved their surviving replicas.

PostgreSQL retained its StatefulSet Pod name, acquired a new Pod UID
and reused the original PVC and PV.

Application records and initialization history were preserved, as
verified by matching database checksums.

Temporary API failures were observed during the database replacement.
All application endpoints recovered successfully.

These are individual laboratory recovery observations, not guaranteed
recovery objectives or production availability measurements.

## 15. Validated deployment automation results

Both automation scripts passed Bash syntax and ShellCheck validation.

The existing deployment path was executed twice:

    ./scripts/kubernetes/deploy-taskflow.sh --apply --seed-demo

Both executions completed successfully without recreating resources.

State comparisons verified preservation of namespace configuration,
Pod identities, restart counts, workloads, Jobs, ConfigMaps,
NetworkPolicies, Secrets, persistent storage and database records.

The independent Docker Compose environment remained accessible.

The fresh-cluster deployment path is implemented and its manifests
have been validated, but it has not yet been executed end to end
on a separate clean cluster.

## 16. Failure handling and cleanup

If deployment fails, preserve the existing resources and inspect the
reported failure.

Investigate workload status, configuration dependencies, credentials,
database connectivity and persistent storage before attempting repair.

Do not automatically delete failed Jobs, database credentials, PVCs,
PVs or the namespace.

Remove temporary port-forward sessions and diagnostic resources only
after confirming that the original application remains healthy.

Permanent decommissioning requires a separate approved procedure,
appropriate backups and explicit data retention decisions.

## 17. Known limitations

- Single-node K3s cluster with node-local storage.
- Single PostgreSQL replica without database high availability.
- Temporary application interruption is possible during database recovery.
- Cluster-specific DNS, storage and networking configuration.
- Controlled local access instead of a public ingress endpoint.
- No automated upgrades, credential rotation or partial deployment repair.
- No complete configuration drift reconciliation.
- Full fresh-cluster automation execution remains untested.
- Full database restoration and disaster recovery remain untested.

These limitations guide subsequent portability, deployment automation,
observability and cloud infrastructure improvements.

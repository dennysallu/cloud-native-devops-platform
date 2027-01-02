# Incident Report — KodeBox Control-Plane Resource Saturation

## Summary

| Attribute | Detail |
|---|---|
| Environment | 2-vCPU, approximately 3.8-GiB single-node K3s KodeBox lab |
| Date | January 2, 2027 (lab UTC) |
| Affected areas | Kubernetes API readiness, datastore responsiveness and several infrastructure pods |
| Operational impact | Monitoring deployment automation aborted at readiness preflight |
| Remediation | Stop redundant Compose workloads and scale older Kubernetes/Helm deployments to zero |
| Outcome | API readiness restored, active application and monitoring healthy at acceptance |

## Symptoms

At 17:59:28 UTC, the system reported a 1-minute load of 15.28 and only
523Mi of available memory; the API readiness check still returned OK.
At 18:03:31 UTC a repeatability test for the monitoring deployment failed
at the Kubernetes API readiness preflight. The verbose readiness response
included failed etcd and etcd-readiness checks.

The preflight stopped the deployment before its resource modification
steps. This was not a failed chart upgrade or an instruction to rebuild
the cluster.

The observed readyz check names are not proof of an actual embedded etcd
failure. This lab uses the Kine-backed SQLite datastore. Investigation
found datastore/RPC deadline symptoms; there was no verified datastore
corruption.

## Diagnostic evidence

The lab maintained four parallel copies of the same application from
earlier project phases, in addition to Argo CD, Kubernetes system services
and observability components:

| Deployment mode | Active application workload count before optimization |
|---|---:|
| Docker Compose | 3 containers |
| Direct Kubernetes (taskflow) | 5 pods |
| Helm (taskflow-helm) | 3 pods |
| GitOps (taskflow-gitops) | 3 pods |
| Total | 14 |

A diagnostic sample around 18:04 UTC showed high load, very limited CPU
idle time in later vmstat samples, significant CPU and I/O pressure,
and datastore SQL/RPC delays. Argo CD's server was CrashLoopBackOff and
other infrastructure pods had recent restarts. Metrics Server was not
fully ready at the workload inventory check. The inspected kernel log
interval did not show a recent kernel OOM kill.

These observations support resource saturation and datastore contention
as contributing causes. The precise cause of each historical container
restart was not independently verified, and the diagnosis should not
be interpreted as proof of datastore corruption.

## Remediation and data-preservation controls

1. Reviewed the inventory of Docker Compose containers, Kubernetes
   Deployments, StatefulSets and PVCs.
2. Stopped the existing TaskFlow Compose project at 18:09:21 UTC using
   `docker compose -f app/compose.yaml -p taskflow stop`. The long-running
   containers exited successfully and were retained; no volume deletion
   operation was performed.
3. Checked that the StatefulSets in namespaces `taskflow` and
   `taskflow-helm` retain their PVCs when scaled down.
4. Scaled the frontend and backend Deployments in both older namespaces
   to zero, waited for rollout completion, and then scaled their database
   StatefulSets to zero.
5. Preserved the active `taskflow-gitops` instance, monitoring and Argo CD.
6. Allowed the node to stabilize and repeated health/readiness checks.
7. Reran the failed monitoring deployment automation and the full
   observability functional verifier.

Kubernetes database PVCs in all three application namespaces remained
Bound with their original volume bindings, and no namespaces, database
claims, Helm releases or deployment definitions were deleted.

The old Kubernetes workloads were deliberately parked through live
replica changes. Their earlier manifests and Helm values may still
declare nonzero replicas. A later reapply, Helm upgrade or restoration
can reactivate them and must be planned against available capacity.

## Measured recovery

| Metric | Pre-optimization diagnostic | Post-optimization at 18:15:28 UTC | Observed change |
|---|---:|---:|---|
| One-minute load average | 13.48 | 1.17 | Approximately 91% lower |
| CPU pressure, some avg10 | 96.35% | 24.10% | 72.25 percentage points lower |
| Memory pressure, some avg10 | 6.13% | 0.00% | 6.13 percentage points lower |
| I/O pressure, some avg10 | 33.49% | 0.05% | 33.44 percentage points lower |
| Available host memory | 536Mi | 841Mi | +305Mi (~57% higher) |
| Active application containers/pods | 14 | 3 | 11 fewer (~79%) |

These are observations at two points in time, not a controlled benchmark.
The 14-to-3 count refers only to TaskFlow app containers/pods, excluding
Kubernetes and observability infrastructure. The remaining CPU pressure
and limited memory headroom reinforce that the host remains constrained.

## Recovery acceptance

At 18:15:28 UTC:

- Kubernetes API: OK.
- CoreDNS, local-path provisioner and Metrics Server: Running and Ready
  (the completed CRD job was expected).
- Argo CD components: Ready, with historical restart counts.
- Observability components: Ready.
- Active TaskFlow frontend, backend and PostgreSQL: Ready.
- TaskFlow Argo CD state: Synced and Healthy.

At 18:17:43 UTC the monitoring deployment automation passed successfully.
It preserved the Helm revision (3), Grafana Secret identity and resource
version, and monitoring PVC identities and volume bindings. The
ServiceMonitor, dashboard ConfigMap and PrometheusRule were unchanged.

At 18:22:05 UTC the operational verifier confirmed 14/14 scrape targets UP,
all monitoring pods ready, required TaskFlow metrics available, Grafana
database OK, Alertmanager ready and all three application rules inactive
with health OK.

## Lessons and prevention

- On a small single-node lab, retain historical deployment artifacts without
  running all historical implementations continuously.
- Treat the GitOps-managed deployment as the active reference environment.
- Verify PVC retention policy before scaling stateful workloads.
- Use readiness checks as fail-closed operational preconditions.
- Inspect CPU pressure, memory availability, I/O pressure and datastore
  latency together, not simply CPU or free memory percentages.
- Avoid unnecessary control-plane restarts, datastore edits, namespace
  deletion or destructive storage cleanup.
- Preserve operational history and compare measured snapshots after changes.

## Residual risk and future direction

The node is still a single point of failure, and monitoring competes with
application and control-plane workloads for resources. Persistent
local-path storage has node-local failure risk. Storage retention was
verified, but backup/restore and data integrity after restoring older
instances were not exercised.

The long-term design is to move toward the planned Terraform-based AWS/EKS
environment with appropriate capacity, worker separation, persistent
storage, monitoring controls and recovery planning. No cloud migration
has yet been completed.

## Evidence and links

- Phase 8 screenshots 19 (redundant workload optimization/PVC retention),
  20 (system health and control-plane recovery), 21 (repeatable deployment)
  and 22 (functional verification).
- Automation commit: `8669394`.
- [Architecture](../architecture/observability-architecture.md)
- [Implementation](../implementation/observability-implementation.md)
- [Operations runbook](../runbooks/observability-operations.md)
- [Grafana incident](grafana-memory-limit-and-rollout.md)

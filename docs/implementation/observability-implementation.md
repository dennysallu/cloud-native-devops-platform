# Phase 8 — Monitoring, Observability and Alerting

## Status and scope

Technical implementation and functional acceptance were completed in the
KodeBox laboratory on January 2, 2027 (dates below are taken from the lab's
UTC terminal output). Documentation, screenshot integration and repository
finalization are separate closing activities.

This phase extends the existing container security, Kubernetes, Helm and
GitOps implementation with centralized metric collection, provisioning,
alerting and repeatable operations. The active application is the
Argo CD-managed TaskFlow deployment.

## 1. Monitoring foundation

The kube-prometheus-stack chart was selected for its integrated Prometheus
Operator, Prometheus, Alertmanager, Grafana, kube-state-metrics and Node
Exporter components. A version and checksum were pinned before installation.

| Lock | Approved value |
|---|---|
| Chart version | 97.3.1 |
| Chart application version (Prometheus Operator) | v0.96.0 |
| SHA-256 | 4a263e4d73f1111a6a52ef2c96961f579726e518fec48e93c9472c760a1dce30 |

The chart archive is cached under
`~/.cache/devops-platform/monitoring/97.3.1/`, rather than committed to Git.
The approved values file configures single replicas, limited resource
requests/limits, shorter retention and persistent volume claims for Grafana
and Prometheus. Helm lint and integrity verification passed.

A dedicated observability namespace was created with privileged Pod
Security enforcement and restricted audit/warn labels, necessary for
identified monitoring workload requirements. TaskFlow's restricted security
boundary remains unchanged. Access to monitoring services is private,
and Grafana credentials are stored in a Kubernetes Secret rather than Git.

## 2. Installation and Grafana recovery

The initial chart installation established the monitoring infrastructure.
Grafana subsequently experienced repeated container failures. Diagnostics
showed that both Grafana sidecars had reached their 64Mi memory limits,
with exit code 137 and contemporaneous kernel memory-cgroup OOM evidence.
The Grafana main container also had one restart with exit code 1; that
exit was not independently attributable to OOM.

The remediation increased the main container memory limit from 256Mi to
384Mi and both sidecar limits from 64Mi to 128Mi. Resource requests and CPU
limits were adjusted as well. The deployment strategy was changed to
Recreate.

The first Helm upgrade failed because the live Deployment retained
`spec.strategy.rollingUpdate` while switching to Recreate. After explicitly
removing the incompatible field, the same pinned chart and revised values
were applied. Helm revision 3 was deployed successfully.

| Evidence | Before | After |
|---|---|---|
| Grafana pod | 1/3, CrashLoopBackOff | 3/3, Running |
| Container restarts | 11 combined | 0 in replacement pod at verification |
| Main memory limit | 256Mi | 384Mi |
| Sidecar memory limits | 64Mi each | 128Mi each |
| Observed sidecar usage after recovery | — | 78Mi and 76Mi |
| Grafana usage after recovery | — | 259Mi |

The observed post-recovery memory usage supports the sizing decision.
All monitoring workloads became ready and the existing TaskFlow GitOps
application remained Synced and Healthy. See the
[Grafana incident report](../troubleshooting/grafana-memory-limit-and-rollout.md)
for detailed diagnosis and resolution.

## 3. Infrastructure monitoring

The initial Prometheus functional checks returned 13 active scrape
targets, all UP, with no DOWN or UNKNOWN targets. Metrics for node CPU,
Kubernetes pod inventory and container memory were queryable.

Grafana's Prometheus data source uses the internal Prometheus service, with
UID `prometheus` and a 60-second configured interval. Infrastructure
dashboards were inspected for cluster- and namespace-level resource
visibility.

A single-node resource-efficient configuration was chosen instead of
replicating a production HA topology. Prometheus retention is configured
for three days or a 1GB setting (the runtime API reported 3d or 1GiB).
Grafana has a 1Gi PVC and Prometheus has a 2Gi PVC.

## 4. TaskFlow metrics integration

The existing backend was inspected before adding monitoring integration.
It already uses `@prometheus-io/client` 0.16.1 and exposes:

- `taskflow_http_requests_total` (counter)
- `taskflow_http_request_duration_seconds` (histogram)
- `taskflow_http_requests_in_flight` (gauge)
- `taskflow_http_requests_aborted_total` (counter)

The HTTP middleware normalizes route and method labels, avoids raw
identifiers, tracks completed or aborted request lifecycles, and excludes
monitoring scrapes from application traffic measurements.

The deployed backend was verified directly: HTTP 200, Prometheus text
content type, Cache-Control no-store and all four custom metric definitions.

### Network policy and service discovery

To maintain default-deny network isolation, an optional monitoring ingress
rule was added to the TaskFlow Helm chart, with a corresponding strict
values schema entry. Monitoring access is disabled by default and enabled
for the GitOps KodeBox environment only. The rule targets backend pods,
permits TCP port 3000 and matches both the observability namespace and
the intended Prometheus instance.

Helm lint and CI validation passed across all ten profile/lifecycle
combinations. GitOps CI validated the updated resource inventory:

| Type | Count |
|---|---:|
| ConfigMap | 3 |
| Deployment | 2 |
| NetworkPolicy | 7 |
| Service | 4 |
| StatefulSet | 1 |
| Total | 17 |

The application synchronized to commit `f0177a5`, remained Healthy, and
the monitoring policy appeared with Argo CD tracking metadata. Existing
baseline NetworkPolicies were retained.

The ServiceMonitor `taskflow-backend` in the observability namespace
matches the release selector and targets the TaskFlow GitOps backend
Service's named HTTP port and `/metrics` path. Server-side dry-run passed
before application. Prometheus discovered one additional scrape target.
The application target was UP with no scrape error and `up=1`.

### Controlled API traffic

After confirming the frontend could reach both API endpoints, a sequential
read-only test generated 300 GET requests through the frontend's reverse
proxy over approximately five minutes.

| Measurement | Observed result |
|---|---:|
| Requests successfully completed | 300 / 300 |
| Failed requests | 0 |
| GET /api/projects, HTTP 200 | 150 |
| GET /api/tasks, HTTP 200 | 150 |
| API request rate (5-minute window) | 0.984 requests/s |
| API p95 latency (histogram estimate) | 23.83 ms |
| API 5xx error rate (5-minute window) | 0 |
| In-flight requests at sample time | 0 |
| Backend target availability | 1 (UP) |

The count, rate, latency and health signals were verified using PromQL.
These results are point-in-time observations from controlled lab traffic,
not a load benchmark, capacity guarantee or production SLA.

## 5. Dashboard as code

A custom nine-panel application dashboard was added using a Grafana JSON
model and a Kustomize ConfigMap generator.

- Title: **TaskFlow - Application Observability**
- UID: `taskflow-application`
- Data source UID: `prometheus`
- Refresh: 1 minute
- Provisioned as non-editable.
- Six stat panels, two time-series panels and one table.
- Stable ConfigMap name: `taskflow-application-dashboard`.

The dashboard presents backend scrape health, API request rate, p95
latency, 5xx error rate, in-flight requests, API counters, per-route rates
and route/status breakdowns. API-specific queries omit health probes.
Prometheus histogram latency is estimated rather than a direct percentile
measurement from individual request traces.

The ConfigMap was validated server-side, applied successfully and
discovered by the Grafana dashboard sidecar. An additional 180 successful
read-only requests were generated to verify live panel updates.

## 6. Application alerting

Three permanent rules were created using a PrometheusRule resource:

| Alert | Condition | Hold | Severity |
|---|---|---|---|
| TaskFlowBackendDown | Any selected scrape target is down, or all are absent | 2m | critical |
| TaskFlowHighErrorRate | API 5xx ratio >5%, with API request rate >=0.1/s | 5m | warning |
| TaskFlowHighLatency | API p95 backend latency >500ms, with API request rate >=0.1/s | 5m | warning |

The group evaluation interval is 60 seconds. The minimum traffic threshold
reduces misleading error/latency alerts during very low activity.
`promtool check rules` reported three valid rules, and Kubernetes
server-side validation passed. Following initial rule discovery, all three
rules evaluated with health OK and inactive states.

### End-to-end alert delivery

A temporary synthetic rule named `TaskFlowAlertPipelineTest` was created
with `vector(1)`, a 15-second evaluation interval and a one-minute hold.
No actual application failure was induced.

| Lab UTC | Observed milestone |
|---|---|
| 17:45:08 | Temporary synthetic rule created |
| 17:46:30 | Rule discovered, state unknown |
| 17:46:40 | Pending |
| 17:47:43 | Firing observed |
| 17:49:34 | Prometheus firing and Alertmanager active confirmed |
| 17:51:06 | Rule expression patched to false |
| 17:52:52 | Prometheus inactive and Alertmanager count zero |

The synthetic rule was deleted after successful resolution. The permanent
rules remained installed.

Alertmanager's default receiver is named `null`. This verifies
Prometheus-to-Alertmanager ingestion and resolution, but does not validate
external delivery to email, Slack, PagerDuty or other destinations.

## 7. Control-plane resource optimization

Deployment automation initially stopped at the Kubernetes API readiness
check. The host was running four copies of TaskFlow: Docker Compose,
direct Kubernetes manifests, Helm and GitOps, in addition to Argo CD and
monitoring. The observed CPU and I/O contention, datastore timeouts and
recent infrastructure pod restarts indicated that the lab's finite
capacity was being exceeded.

The older Compose deployment was stopped without deleting its containers
or volumes. Direct Kubernetes and Helm workloads were scaled to zero
after confirming database PVC retention. Only the GitOps application
remained active. All three Kubernetes application database PVCs stayed
Bound.

| Metric | Pre-optimization diagnostic sample | Post-optimization sample |
|---|---:|---:|
| 1-minute load average | 13.48 | 1.17 |
| CPU PSI some, avg10 | 96.35% | 24.10% |
| Memory PSI some, avg10 | 6.13% | 0.00% |
| I/O PSI some, avg10 | 33.49% | 0.05% |
| Available host memory | 536Mi | 841Mi |
| Running TaskFlow app containers/pods across deployments | 14 | 3 |

The observed one-minute load fell by approximately 91%, available memory
increased by approximately 57% and active duplicate application workload
count fell by approximately 79%. These figures compare two lab snapshots;
they are not controlled performance benchmarks or guaranteed savings.

The API readiness endpoint returned OK, infrastructure pods were ready,
and Argo CD reported TaskFlow Synced and Healthy. The previously stopped
deployment automation succeeded on retry. See the
[control-plane incident report](../troubleshooting/kodebox-control-plane-resource-saturation.md)
for observations, limitations and remediation.

## 8. Operational automation

| Script | Purpose |
|---|---|
| scripts/observability/create-grafana-secret.sh | Validate namespace and Secrets encryption; provision or preserve Grafana credentials |
| scripts/observability/deploy-monitoring.sh | Plan or apply a pinned Helm installation and declarative monitoring resources |
| scripts/observability/verify-monitoring.sh | Check Kubernetes readiness, target health, application metrics, Grafana and Alertmanager, and alert evaluation |

The default deployment mode is `--plan`. The script checks API readiness,
chart integrity, Helm lint and existing release configuration. A matching,
healthy release is preserved instead of generating unnecessary Helm
revisions. Apply mode provisions the namespace and credentials, waits for
the required CRDs and applies the TaskFlow ServiceMonitor, dashboard and
alert rules.

The repeatable deployment test verified that the existing Helm revision
(3), Grafana Secret identity and resource version, and monitoring PVC
identities and volume bindings were unchanged. Custom resources were
reported unchanged. This demonstrates idempotent behavior against the
existing deployed environment; a clean-cluster recovery has not been
independently exercised.

The operational verifier uses the Kubernetes API proxy so it does not
require persistent port-forwards. Access is restricted by Kubernetes
authorization.

## 9. Final technical acceptance

At 18:22:05 UTC, the automated verification completed successfully:

| Check | Result |
|---|---|
| Kubernetes API readiness | OK |
| Monitoring pods | 6/6 pods ready |
| Active Prometheus targets | 14/14 UP, 0 DOWN |
| Required application request, histogram and in-flight series | Available |
| Grafana | Database OK, version 13.4.1 |
| Alertmanager | Ready |
| Permanent TaskFlow alert rules | 3/3 evaluating, inactive, health OK |
| Deployment rerun | Preserved release, credentials and PVC identities |
| GitOps application | Synced, Healthy at post-optimization check |

Historical restarts observed during the resource incident remained in pod
status; they do not mean the replacement or recovered workloads were
unhealthy at acceptance. The checks establish successful observed
operation, not a long-term availability commitment.

## 10. Repository changes

```text
observability/
  monitoring/
    chart-version.txt
    app-version.txt
    sha256.txt
    namespace.yaml
    values-kodebox.yaml
    taskflow-servicemonitor.yaml
  dashboards/
    kustomization.yaml
    taskflow-application.json
  alerting/
    taskflow-prometheusrule.yaml
scripts/observability/
  create-grafana-secret.sh
  deploy-monitoring.sh
  verify-monitoring.sh
```

Relevant application integration changes also reside in the TaskFlow Helm
values, strict schema, NetworkPolicy template, GitOps environment values
and GitOps CI verifier.

| Commit | Scope |
|---|---|
| d995cd3 | Resource-optimized Kubernetes monitoring stack |
| f0177a5 | TaskFlow application metric integration |
| 3f1c39a | Grafana dashboard as code |
| 0bcdf1c | Prometheus application alerting |
| 8669394 | Deployment and operational verification automation |

All five implementation commits were pushed to main. Phase-closing
documentation and screenshot commits and their CI status are tracked
separately.

## 11. Evidence index

The following screenshots provide implementation, troubleshooting and operational acceptance evidence for Phase 8.

| Checkpoint | Evidence |
|---|---|
| 01 | Monitoring chart version and integrity verification — [Screenshot 01](../screenshots/08-observability/01-monitoring-chart-version-and-integrity-verification.png) |
| 02 | Observability namespace and security foundation — [Screenshot 02](../screenshots/08-observability/02-observability-namespace-and-security-foundation.png) |
| 03 | Monitoring stack Helm installation — [Screenshot 03](../screenshots/08-observability/03-monitoring-stack-helm-installation.png) |
| 04 | Grafana memory-limit root-cause analysis — [Screenshot 04](../screenshots/08-observability/04-grafana-memory-limit-root-cause-analysis.png) |
| 05 | Grafana resource optimization and stability — [Screenshot 05](../screenshots/08-observability/05-grafana-resource-optimization-and-stability-verification.png) |
| 06 | Prometheus scrape targets and metrics — [Screenshot 06](../screenshots/08-observability/06-prometheus-scrape-targets-and-metrics-verification.png) |
| 07 | Grafana Prometheus data source — [Screenshot 07](../screenshots/08-observability/07-grafana-prometheus-datasource-verification.png) |
| 08 | Kubernetes cluster resource dashboard — [Screenshot 08](../screenshots/08-observability/08-grafana-kubernetes-cluster-resource-dashboard.png) |
| 09 | TaskFlow namespace resource dashboard — [Screenshot 09](../screenshots/08-observability/09-grafana-taskflow-namespace-resource-dashboard.png) |
| 10 | TaskFlow backend metrics endpoint — [Screenshot 10](../screenshots/08-observability/10-taskflow-backend-prometheus-metrics-endpoint.png) |
| 11 | GitOps monitoring NetworkPolicy synchronization — [Screenshot 11](../screenshots/08-observability/11-gitops-monitoring-network-policy-synchronization.png) |
| 12 | TaskFlow application scrape verification — [Screenshot 12](../screenshots/08-observability/12-prometheus-taskflow-application-scrape-verification.png) |
| 13a / 13b | PromQL application request and health metrics — [Screenshot 13a](../screenshots/08-observability/13a-prometheus-taskflow-api-request-metrics.png) / [Screenshot 13b](../screenshots/08-observability/13b-prometheus-taskflow-application-health-metrics.png) |
| 14 | Custom TaskFlow application dashboard — [Screenshot 14](../screenshots/08-observability/14-grafana-taskflow-application-observability-dashboard.png) |
| 15 | Permanent alert rule evaluation — [Screenshot 15](../screenshots/08-observability/15-prometheus-taskflow-alert-rule-evaluation.png) |
| 16 | Synthetic alert state transition — [Screenshot 16](../screenshots/08-observability/16-prometheus-synthetic-alert-state-transition.png) |
| 17 | Prometheus-to-Alertmanager delivery — [Screenshot 17](../screenshots/08-observability/17-prometheus-alertmanager-alert-delivery.png) |
| 18 | Alert resolution — [Screenshot 18](../screenshots/08-observability/18-prometheus-alertmanager-alert-resolution.png) |
| 19 | KodeBox workload optimization and PVC retention — [Screenshot 19](../screenshots/08-observability/19-kodebox-workload-resource-optimization.png) |
| 20 | Control-plane recovery verification — [Screenshot 20](../screenshots/08-observability/20-kodebox-control-plane-recovery-verification.png) |
| 21 | Repeatable monitoring deployment — [Screenshot 21](../screenshots/08-observability/21-repeatable-observability-deployment-automation.png) |
| 22 | Automated functional verification — [Screenshot 22](../screenshots/08-observability/22-observability-functional-verification-automation.png) |

## 12. Limitations and next steps

- Single-node capacity and local-path storage limit availability and
  recovery options.
- No external notification destination, log aggregation, distributed
  tracing, production SLO or disaster-recovery test is included.
- Monitoring infrastructure is not itself managed by an Argo CD application;
  it is deployed with version-controlled operational automation.
- The runtime acceptance was for the existing lab deployment, not a fresh
  production cluster.
- Policy enforcement and Terraform-based AWS/EKS deployment remain future
  project phases.

## Related documentation

- [Architecture](../architecture/observability-architecture.md)
- [Operations runbook](../runbooks/observability-operations.md)
- [Grafana incident report](../troubleshooting/grafana-memory-limit-and-rollout.md)
- [Resource saturation incident report](../troubleshooting/kodebox-control-plane-resource-saturation.md)

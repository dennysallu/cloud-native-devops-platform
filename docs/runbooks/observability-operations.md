# Observability Operations Runbook

## Purpose

Deploy, verify and maintain the Phase 8 monitoring stack in the existing
single-node K3s KodeBox environment. This runbook assumes the TaskFlow
GitOps deployment is already installed and healthy.

For architecture and security reasoning, see the
[architecture document](../architecture/observability-architecture.md).

## 1. Prerequisites and safety

Run cluster commands on the KodeBox server, not on the MacBook unless an
authorized kubeconfig and network connectivity have been configured.

- Repository checked out at the approved revision.
- K3s and Helm installed at the project's approved versions.
- Administrative access to the lab K3s kubeconfig.
- Existing encrypted Kubernetes Secrets and local-path storage available.
- Python 3, PyYAML, jq, curl, openssl and standard Linux utilities installed.
- Sufficient CPU, memory and disk for application and monitoring workloads.
- Healthy TaskFlow GitOps application and monitoring ingress policy.

Never store a kubeconfig, Grafana password, decoded Secret, or other
credential in Git or a public screenshot. Do not delete PVCs or the
namespace to work around a failed deployment. Check capacity and readiness
before making changes. Stop if a script reports an unexpected release or
credential state.

Set working variables:

```bash
cd ~/projects/cloud-native-devops-platform

K=(sudo /usr/local/bin/k3s kubectl \
  --kubeconfig /etc/rancher/k3s/k3s.yaml)
H=(sudo /usr/local/bin/helm \
  --kubeconfig /etc/rancher/k3s/k3s.yaml)
```

Verify capacity and readiness:

```bash
uptime
free -h
df -h /
"${K[@]}" --request-timeout=30s get --raw='/readyz'
"${K[@]}" get nodes
"${K[@]}" -n argocd get application taskflow-gitops
```

Expected: API ready, node Ready and TaskFlow Synced/Healthy. If readiness
fails or resource pressure is severe, investigate before proceeding.

## 2. Deploy the monitoring stack

Use the checked-in automation instead of repeating the initial manual
installation steps. Review the chart version, app version, checksum and
values in `observability/monitoring/`.

### Plan

```bash
./scripts/observability/deploy-monitoring.sh --plan
```

The plan verifies the API, pinned chart checksum, Helm lint and current
release configuration. It does not modify Kubernetes resources, although
it may populate the local chart cache.

For the existing matching release, expect action `preserve`. The script
is designed to stop on incompatible existing configurations rather than
perform unattended upgrades.

### Apply

```bash
./scripts/observability/deploy-monitoring.sh --apply
```

The automation applies the namespace, provisions or preserves the Grafana
Secret, installs or preserves the pinned monitoring release, waits for
ServiceMonitor and PrometheusRule CRDs, and applies TaskFlow monitoring
resources.

The credentials script checks Secrets encryption and validates the existing
Secret. Its missing-secret safeguards are intended to prevent silently
replacing credentials for an existing persistent Grafana installation.

The existing-release path was tested with Helm revision 3. A fresh-cluster
installation or recovery using these scripts should be treated as a
separate acceptance exercise.

## 3. Verify monitoring

```bash
./scripts/observability/verify-monitoring.sh
```

The verifier accesses internal HTTP endpoints through the authenticated
Kubernetes API service proxy. It does not require persistent port-forwards.

Expected results for the observed lab topology:

- Kubernetes API readiness OK.
- All non-completed monitoring pods Running and Ready.
- All active Prometheus targets UP (14 at Phase 8 acceptance).
- TaskFlow request counter, histogram buckets and in-flight metric available.
- Grafana database healthy.
- Alertmanager ready.
- All three permanent TaskFlow rules evaluating successfully.

A fresh deployment may require time for service discovery and 60-second
scrape/evaluation cycles. Rerun after allowing the system to settle.
If checks fail repeatedly, diagnose rather than suppressing failures.

For supplementary inventory:

```bash
"${H[@]}" -n observability list
"${K[@]}" -n observability get pods,pvc
"${K[@]}" -n observability get servicemonitor,prometheusrule
"${K[@]}" -n taskflow-gitops get networkpolicy
```

Historical restart counters need not be zero. Check current readiness and
whether restart counts are increasing.

## 4. Access the monitoring UIs

Monitoring Services are ClusterIP only. For a local terminal on the
KodeBox host, run one port-forward per terminal:

```bash
"${K[@]}" -n observability port-forward \
  svc/monitoring-kube-prometheus-prometheus 9090:9090 \
  --address 127.0.0.1
```

```bash
"${K[@]}" -n observability port-forward \
  svc/monitoring-grafana 3000:80 \
  --address 127.0.0.1
```

```bash
"${K[@]}" -n observability port-forward \
  svc/monitoring-kube-prometheus-alertmanager 9093:9093 \
  --address 127.0.0.1
```

Open the corresponding localhost URLs within the authorized access
environment. For a browser on another machine, use an approved SSH tunnel
or the lab's private port forwarding feature; localhost on the MacBook
is not automatically localhost on KodeBox. Do not bind these services to
all interfaces or expose them publicly to bypass access restrictions.

Retrieve credentials only when needed, through an authorized operator
session. The Secret is `monitoring-grafana-admin` in observability and
contains `admin-user` and `admin-password`. Avoid sharing values or
capturing them in documentation. If a Secret is missing but persisted
Grafana data exists, recover the original credentials or plan a supported
credential recovery, not an automatic replacement.

If the localhost port is unreachable, verify that the port-forward process
is still running. This can be a session issue rather than a service outage.

## 5. Useful metrics and diagnostic queries

Use Prometheus or Grafana Explore with the Prometheus data source. Scope
application queries to the active namespace and backend Service.

**Scrape availability**

```promql
up{namespace="taskflow-gitops",service="taskflow-gitops-backend"}
```

**API requests by method, route and status**

```promql
sum by (method, route, status_code) (
  taskflow_http_requests_total{
    namespace="taskflow-gitops",service="taskflow-gitops-backend",route=~"/api/.*"
  }
)
```

**API request rate (requests/s)**

```promql
sum(rate(taskflow_http_requests_total{
  namespace="taskflow-gitops",service="taskflow-gitops-backend",route=~"/api/.*"
}[5m]))
```

**API p95 backend latency (milliseconds)**

```promql
1000 * histogram_quantile(0.95, sum by (le) (
  rate(taskflow_http_request_duration_seconds_bucket{
    namespace="taskflow-gitops",service="taskflow-gitops-backend",route=~"/api/.*"
  }[5m])
))
```

**5xx request rate (requests/s)**

```promql
sum(rate(taskflow_http_requests_total{
  namespace="taskflow-gitops",service="taskflow-gitops-backend",
  route=~"/api/.*",status_code=~"5.."
}[5m]))
or
0 * sum(rate(taskflow_http_requests_total{
  namespace="taskflow-gitops",service="taskflow-gitops-backend",route=~"/api/.*"
}[5m]))
```

**In-flight HTTP requests**

```promql
sum(taskflow_http_requests_in_flight{
  namespace="taskflow-gitops",service="taskflow-gitops-backend"
})
```

An empty result is not the same as healthy zero. Check the scrape target
and series availability. Histograms require sufficient samples; a latency
result may be NaN when there is no traffic. Counters may reset on process
replacement; use rates or increases for time-window analysis.

### Optional read-only traffic check

Avoid performing this during resource pressure or on a production system.
The following generates two read-only requests through the active frontend
without changing application data:

```bash
"${K[@]}" -n taskflow-gitops exec \
  deployment/taskflow-gitops-frontend -- sh -c '
  for endpoint in /api/projects /api/tasks; do
    wget -q -T 5 -O /dev/null "http://127.0.0.1:8080$endpoint" || exit 1
    echo "PASS: GET $endpoint"
  done
'
```

Allow at least one scrape interval for new samples to appear.

## 6. Maintain declarative configuration

| Change | Source |
|---|---|
| Monitoring versions/resources | observability/monitoring/values-kodebox.yaml and version/checksum locks |
| Backend scrape discovery | observability/monitoring/taskflow-servicemonitor.yaml |
| Dashboard | observability/dashboards/taskflow-application.json |
| Dashboard ConfigMap provisioning | observability/dashboards/kustomization.yaml |
| Application alert rules | observability/alerting/taskflow-prometheusrule.yaml |
| Prometheus ingress permission | TaskFlow Helm chart and GitOps KodeBox values |

For manifest-only changes, review the diff and run server-side dry-run:

```bash
"${K[@]}" apply --dry-run=server \
  -f observability/monitoring/taskflow-servicemonitor.yaml
"${K[@]}" apply --dry-run=server -k observability/dashboards
"${K[@]}" apply --dry-run=server \
  -f observability/alerting/taskflow-prometheusrule.yaml
```

Check alert rule syntax in the installed Prometheus container:

```bash
python3 -c '
import sys, yaml
with open("observability/alerting/taskflow-prometheusrule.yaml") as f:
    manifest = yaml.safe_load(f)
yaml.safe_dump(manifest["spec"], sys.stdout, sort_keys=False)
' | "${K[@]}" -n observability exec -i \
  statefulset/prometheus-monitoring-kube-prometheus-prometheus \
  -c prometheus -- /bin/promtool check rules /dev/stdin
```

Check scripts and chart changes:

```bash
for script in scripts/observability/*.sh; do
  bash -n "$script" || exit 1
  test -x "$script" || exit 1
done
bash scripts/ci/validate-helm.sh
bash scripts/ci/validate-gitops.sh
git diff --check
```

For TaskFlow Helm values or NetworkPolicy changes, use Git and allow
Argo CD to reconcile the application. Do not use direct kubectl edits as
the normal delivery mechanism. Review actual sync revision and health,
not just a Synced status that may refer to an earlier revision.

For compatible monitoring manifest changes, use the deployment automation
and then the verifier. Changes to chart or Helm values require an explicit
upgrade plan because the automation intentionally preserves matching
installed releases and rejects unexpected release state. Review release
history, rendered resources, PVC retention and rollback implications
before any upgrade. Do not delete the release or PVCs as a substitute for
a controlled upgrade. No generic automated rollback is currently part
of the script.

## 7. Alert handling

| Alert | First checks |
|---|---|
| TaskFlowBackendDown | Pod readiness, Service/EndpointSlices, ServiceMonitor selectors, Prometheus target error, monitoring ingress policy |
| TaskFlowHighErrorRate | API error responses, backend logs and PostgreSQL connectivity; compare 5xx ratio with traffic |
| TaskFlowHighLatency | Backend logs, database behavior, CPU throttling and host contention; inspect p95 and request rate |

Check both Prometheus and Alertmanager. An inactive rule with health OK
is a successful evaluation, not proof that an external notification path
works. An unknown initial state may resolve after the next evaluation.

A synthetic firing/resolution test was completed using a separate temporary
PrometheusRule; it was deleted after verification. Do not alter permanent
alert thresholds or disrupt TaskFlow just to demonstrate alerting. Before
future tests, verify alert routes and obtain approval if any external
receivers could be notified.

The current receiver is `null`; external notifications need a separate
configuration and delivery test.

## 8. Troubleshoot common failures

### Grafana CrashLoopBackOff

```bash
"${K[@]}" -n observability get pods -l app.kubernetes.io/name=grafana
"${K[@]}" -n observability get pods \
  -l app.kubernetes.io/name=grafana -o json |
  jq '.items[] | .status.containerStatuses[] |
      {name,ready,restartCount,lastState}'
"${K[@]}" -n observability top pods \
  -l app.kubernetes.io/name=grafana --containers
sudo journalctl -k --since "30 minutes ago" --no-pager |
  grep -i 'memory cgroup out of memory' || true
```

Check actual limits, recent termination reasons and memory use. The
approved Grafana limits are 384Mi main and 128Mi per sidecar. Do not
increase limits blindly on the constrained host. See the
[Grafana incident](../troubleshooting/grafana-memory-limit-and-rollout.md).

### TaskFlow scrape target missing or DOWN

```bash
"${K[@]}" -n observability get servicemonitor taskflow-backend -o yaml
"${K[@]}" -n taskflow-gitops get svc taskflow-gitops-backend -o yaml
"${K[@]}" -n taskflow-gitops get endpointslices \
  -l kubernetes.io/service-name=taskflow-gitops-backend
"${K[@]}" -n taskflow-gitops get networkpolicy \
  taskflow-gitops-monitoring-ingress -o yaml
"${K[@]}" -n observability get prometheus \
  monitoring-kube-prometheus-prometheus -o json |
  jq '.spec | {serviceMonitorSelector,serviceMonitorNamespaceSelector}'
```

Confirm the Service's named port, namespace/service labels, release
selector, Pod readiness and Prometheus source labels. Inspect Prometheus
Targets for the actual scrape error. Do not remove default-deny policies.

### API readiness or datastore timeout

```bash
uptime
free -h
vmstat 1 5
for resource in cpu memory io; do
  echo "--- $resource ---"
  cat "/proc/pressure/$resource"
done
"${K[@]}" --request-timeout=30s get --raw='/readyz?verbose'
sudo journalctl -u k3s --since "15 minutes ago" --no-pager
```

The K3s readiness output can show etcd-named checks even when a Kine-backed
datastore is used. Do not infer corruption or perform datastore surgery
from readiness errors alone. Investigate host resource contention and
logs first. See the [resource saturation incident](../troubleshooting/kodebox-control-plane-resource-saturation.md).

## 9. Manage the lab capacity

Current normal operation:

- `taskflow-gitops`: active backend, frontend and PostgreSQL.
- `observability`: active monitoring stack.
- `argocd` and `kube-system`: active platform services.
- `taskflow` and `taskflow-helm`: previous deployment workloads at zero
  replicas, existing StatefulSet PVCs retained.
- Docker Compose: stopped, retained containers and volumes.

Do not start every earlier deployment simultaneously on the 2-vCPU,
3.8-GiB lab. Scale or restart only the instance required for a specific
test, after checking capacity. Restore the database first and verify
readiness before restoring the backend and frontend. The direct
Kubernetes deployment previously used two backend and two frontend
replicas; Helm used one each. Scaling those live resources to zero
creates a difference from their earlier declared replica settings.
A subsequent Helm upgrade or manifest apply can restore workloads, so
review the plan and resource budget first.

For the Compose deployment, do not use `down -v`. Starting only the
long-running services avoids rerunning completed initialization jobs.
Inspect the existing Compose profile and environment configuration first.

The fact that PVCs remain Bound is evidence of storage preservation, not
a tested backup or proof of disaster recovery. The original datastore
contents should be verified if an older instance is restored.

## 10. Record operational changes

Record significant incidents and improvements with symptoms, evidence,
cause or contributing factors, changes, verification and residual risk.
Use aggregate measurements from actual output rather than extrapolated
production savings. Keep passwords and sensitive access information out of
screenshots. Commit and push approved configuration and documentation
through the established repository workflow.

# Observability Architecture

## Overview

Phase 8 introduces centralized infrastructure monitoring, application metrics,
dashboards and alerting for the Cloud-Native DevOps Platform. The active
reference workload is TaskFlow 2.0, delivered by Argo CD to the
`taskflow-gitops` namespace.

This is a resource-constrained, single-node K3s laboratory, not a production
high-availability deployment. Kubernetes-native configuration and a
version-controlled monitoring profile provide a foundation for a later
multi-node cloud deployment.

## Architecture objectives

- Monitor Kubernetes infrastructure and the active TaskFlow application.
- Collect bounded-cardinality HTTP metrics and visualize operational signals.
- Evaluate actionable application alert rules and validate alert delivery.
- Keep dashboards, alert rules and deployment automation in Git.
- Maintain application network isolation and protect administrative access.
- Preserve credentials, monitoring storage and existing application data.
- Fit the monitoring stack within the available lab resources.

## Architecture diagram

```mermaid
flowchart TD
    GIT["GitHub repository"]
    ARGO["Argo CD"]
    AUTO["Observability deployment scripts"]
    ADMIN["Authorized operator"]
    GIT --> ARGO
    GIT --> AUTO

    subgraph K3S["Single-node K3s cluster"]
        subgraph APP["taskflow-gitops namespace"]
            FE["TaskFlow frontend"]
            BE["TaskFlow backend /metrics"]
            DB["PostgreSQL"]
            DBPVC[("Database PVC")]
            FE --> BE
            BE --> DB
            DB --- DBPVC
        end
        subgraph OBS["observability namespace"]
            OP["Prometheus Operator"]
            SM["ServiceMonitor"]
            RULE["PrometheusRule"]
            PROM["Prometheus"]
            GRAF["Grafana"]
            AM["Alertmanager"]
            KSM["kube-state-metrics"]
            NE["Node Exporter"]
            DASH["Dashboard ConfigMap"]
            PPVC[("Prometheus PVC")]
            GPVC[("Grafana PVC")]
            SM --> OP
            RULE --> OP
            OP -->|"Reconciles configuration"| PROM
            OP -->|"Reconciles configuration"| AM
            PROM -->|"Scrapes metrics"| KSM
            PROM -->|"Scrapes metrics"| NE
            GRAF -->|"PromQL"| PROM
            PROM -->|"Firing / resolved alerts"| AM
            DASH -->|"Sidecar provisioning"| GRAF
            PROM --- PPVC
            GRAF --- GPVC
        end
        PROM -->|"Authorized TCP 3000 scrape"| BE
        INFRA["API server, kubelet, CoreDNS"]
        PROM -->|"Scrapes"| INFRA
    end

    ARGO -->|"Application desired state"| APP
    AUTO -->|"Helm and Kubernetes manifests"| OBS
    ADMIN -->|"Private port-forward / API access"| GRAF
    ADMIN -->|"Private port-forward / API access"| PROM
    ADMIN -->|"Private port-forward / API access"| AM
```

Arrows from Prometheus to monitored endpoints represent scrape requests, not
application request routing. The frontend continues to communicate with the
backend, which communicates with PostgreSQL.

## Components and responsibilities

| Component | Responsibility |
|---|---|
| K3s | Kubernetes runtime and API control plane |
| Argo CD | Reconcile the TaskFlow Helm application from Git |
| Helm | Deploy the pinned monitoring stack |
| Prometheus Operator | Reconcile Prometheus, Alertmanager and monitoring custom resources |
| Prometheus | Scrape, retain and query time-series data; evaluate rules |
| Grafana | Provide infrastructure and application dashboards |
| Alertmanager | Receive, group, suppress and route alerts |
| kube-state-metrics | Expose Kubernetes object state metrics |
| Node Exporter | Expose Linux host metrics |
| ServiceMonitor | Discover the TaskFlow backend metrics endpoint |
| PrometheusRule | Store application alert expressions declaratively |
| Kustomize / ConfigMap | Package the custom Grafana dashboard for sidecar provisioning |

## Version and environment baseline

| Item | Validated lab configuration |
|---|---|
| Host | KodeBox, Ubuntu 24.04.5 LTS |
| Capacity | 2 vCPU, approximately 3.8 GiB RAM, 29 GB root filesystem |
| Kubernetes | Single-node K3s |
| Monitoring chart | kube-prometheus-stack 97.3.1 |
| Chart application version (operator) | v0.96.0 |
| Prometheus image version | 3.17.0-distroless |
| Grafana runtime version | 13.4.1 |
| Helm release | monitoring, namespace observability, revision 3 at acceptance |
| Active application | TaskFlow 2.0, namespace taskflow-gitops |

The chart version, app version and chart archive SHA-256 are stored under
`observability/monitoring/`. The pinned chart is linted and checksum-verified
before deployment. A checksum validates correspondence to the recorded
artifact; it does not independently establish publisher authenticity.

## Collection and query paths

Prometheus uses the operator to discover ServiceMonitors and PrometheusRules
with the label `release: monitoring`. It monitors the Kubernetes API server,
kubelet, CoreDNS, node-exporter, kube-state-metrics and monitoring components.

TaskFlow already exposes a Prometheus text-format metrics endpoint:

- Endpoint: `GET /metrics`, TCP 3000.
- Service: `taskflow-gitops-backend`, named port `http`.
- Monitoring resource: `observability/taskflow-backend` ServiceMonitor.
- Scrape interval: 60 seconds; scrape timeout: 10 seconds.
- Namespace and Service selectors target only the GitOps backend.
- Default Prometheus data-source UID in Grafana: `prometheus`.

| Metric | Type | Purpose |
|---|---|---|
| taskflow_http_requests_total | Counter | Completed HTTP requests |
| taskflow_http_request_duration_seconds | Histogram | Backend latency distribution |
| taskflow_http_requests_in_flight | Gauge | Current HTTP request concurrency |
| taskflow_http_requests_aborted_total | Counter | Incomplete request lifecycles |

Request labels include normalized method, route and status code for the counter
and histogram. Unknown paths and dynamic identifiers are normalized to limit
cardinality. Scrapes of `/metrics` are excluded from traffic instrumentation.
API-specific panels and rules filter to `route=~"/api/.*"` to exclude
operational health probes.

## Network isolation and access

The application namespace retains default-deny network policies. An optional
Helm network policy is enabled specifically in the KodeBox GitOps values.
It permits traffic to the TaskFlow backend on TCP 3000 only from pods matching
both the observability namespace and the selected Prometheus instance labels.

The peer combines these selectors in the same ingress rule:

- Namespace: `kubernetes.io/metadata.name: observability`.
- Pod: `app.kubernetes.io/name: prometheus`.
- Pod: `operator.prometheus.io/name: monitoring-kube-prometheus-prometheus`.

NetworkPolicy controls traffic by network identity and port, not HTTP URL
path. The rule therefore permits connectivity to the backend port, rather
than exclusively to the metrics path. The monitoring policy is managed by
Argo CD as application desired state; direct manual edits are not the normal
management method.

Grafana, Prometheus and Alertmanager use ClusterIP services. No external
Ingress or LoadBalancer was configured for the monitoring stack. Operators
use authenticated Kubernetes API access or temporary, localhost-bound
port-forwards. The API proxy requires appropriate permissions; these lab
scripts use the existing administrative K3s kubeconfig.

The Grafana administrator Secret is provisioned outside Git. It is checked
for expected keys, kept stable across repeat runs, and protected by enabled
Kubernetes Secrets encryption at rest. Administrators must not publish
credential values, kubeconfigs or authentication tokens.

### Pod Security boundary

The observability namespace enforces the privileged Pod Security profile and
retains restricted audit and warning profiles. This accommodates node-exporter
host namespaces and mounts and Grafana's initial volume-permission container.
This is a deliberate monitoring-specific exception, not a relaxation of the
restricted TaskFlow namespace. Limit access to the observability namespace to
trusted operators and review a more granular security design before production.

## Storage and resource profile

Prometheus and Grafana run with persistent local-path volumes:

| Component | Storage / retention |
|---|---|
| Prometheus | 2 GiB claim, 3 days or approximately 1 GiB retention limit |
| Grafana | 1 GiB claim, persistent local database |
| Alertmanager | No persistent volume configured in this lab profile |

Resource requests and limits are defined in
`observability/monitoring/values-kodebox.yaml`.

| Component | CPU request / limit | Memory request / limit |
|---|---|---|
| Prometheus | 100m / 500m | 256Mi / 512Mi |
| Prometheus Operator | 50m / 250m | 64Mi / 192Mi |
| Grafana | 100m / 500m | 256Mi / 384Mi |
| Each Grafana sidecar | 25m / 200m | 64Mi / 128Mi |
| Alertmanager | 25m / 150m | 32Mi / 128Mi |
| kube-state-metrics | 25m / 150m | 32Mi / 128Mi |
| Node Exporter | 25m / 150m | 32Mi / 64Mi |

Prometheus uses a 60-second scrape and evaluation cadence for this lab. The
profile disables monitoring for control-plane components not exposed as
standalone targets in this K3s deployment. Grafana uses a single replica
and a Recreate deployment strategy, avoiding simultaneous replicas during
updates against its local ReadWriteOnce storage. This entails potential
Grafana downtime during upgrades.

## Dashboards and alerting

The custom dashboard, **TaskFlow - Application Observability**, is defined
in JSON and packaged as a stable-name ConfigMap labeled
`grafana_dashboard: "1"`. The Grafana sidecar discovers the ConfigMap and
provisions a non-editable dashboard with UID `taskflow-application`.
Changes are made in Git rather than manually modifying the provisioned
dashboard.

The dashboard includes nine panels for availability, request volume and rate,
p95 latency, 5xx rate, in-flight requests and route/status breakdowns.

Application alert rules cover backend scrape availability, API 5xx ratio
and p95 backend latency. Prometheus sends firing and resolved alerts to
Alertmanager. The lab uses the default null receiver; external email, chat
and incident-management integrations have not been configured or validated.

## Deployment and ownership boundaries

- Argo CD reconciles TaskFlow and its monitoring ingress policy.
- The monitoring Helm release is operated by the observability scripts.
- The ServiceMonitor, dashboard ConfigMap and PrometheusRule are applied
  declaratively by those scripts, outside the TaskFlow Argo CD application.
- A separate monitoring Argo CD application has not been implemented.
- Existing healthy, matching release state is preserved rather than
  upgraded automatically. Upgrade and rollback are controlled operations.

## Resource-constrained operating model

Only the GitOps instance of TaskFlow remains actively running after Phase 8
resource optimization. Prior direct Kubernetes and Helm instances are
scaled to zero, and the Docker Compose instance is stopped. Their
configuration and existing database storage remain available for later use.
This reduces duplicate workload overhead without removing earlier
implementation stages.

Single-node deployment is appropriate for this learning environment, not a
production recommendation. Failure of the only node can affect the
application and monitoring together. Local-path volumes are node-dependent.
The current baseline has no production HA, tested disaster recovery,
external alert routing or dedicated observability node pool.

## Future cloud deployment

A planned Terraform-based AWS/EKS phase can reuse the application Helm
chart, metrics instrumentation, ServiceMonitor, dashboards and alert rules,
while replacing lab-specific assumptions. Reassess capacity, storage
classes, retention, resource limits, control-plane targets, network policy
implementation, IAM, Secrets management and ingress/TLS. Consider multiple
workers, resilient storage, backups and external alert routes.

Migration has not yet been implemented or tested.

## Related documentation

- [Phase 8 implementation](../implementation/observability-implementation.md)
- [Observability runbook](../runbooks/observability-operations.md)
- [Grafana memory-limit incident](../troubleshooting/grafana-memory-limit-and-rollout.md)
- [KodeBox resource saturation incident](../troubleshooting/kodebox-control-plane-resource-saturation.md)

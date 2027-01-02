# Incident Report — Grafana Memory Limits and Helm Rollout

## Summary

| Attribute | Detail |
|---|---|
| Environment | KodeBox single-node K3s lab |
| Date | January 2, 2027 (lab UTC) |
| Affected component | Grafana and its dashboard/data source sidecars |
| Symptoms | Repeated container exits and intermittent Grafana unavailability |
| Secondary failure | Helm upgrade rejected due to incompatible Deployment strategy fields |
| Outcome | Monitoring release revision 3 deployed; Grafana 3/3 ready at verification |

## Symptoms and impact

Following installation of kube-prometheus-stack, Grafana repeatedly
restarted. At 16:28:07 UTC its pod was 1/3 ready, CrashLoopBackOff, with 11
combined container restarts. This affected access to the dashboard and
data source provisioning components. It did not establish that the entire
Prometheus stack or TaskFlow application was down.

## Investigation and evidence

Container failures and configured limits were inspected. The relevant
observed results were:

| Container | Restarts | Last exit code | Memory limit |
|---|---:|---:|---|
| grafana | 1 | 1 | 256Mi |
| grafana-sc-dashboard | 5 | 137 | 64Mi |
| grafana-sc-datasources | 5 | 137 | 64Mi |

Kernel logs included `Memory cgroup out of memory: Killed process`
entries for Python processes and earlier memory figures near the
sidecar caps. The host still reported approximately 829Mi of available
memory at the 16:28:07 sample.

The sidecars' repeated exit code 137, contemporary cgroup OOM events and
later measured memory usage above 64Mi support the conclusion that their
container memory limits were insufficient. Exit code 137 alone is not
proof of OOM, and the Grafana main container's exit code 1 was not
independently diagnosed. The evidence does not establish a host-wide OOM.

## Remediation

The approved KodeBox Helm profile was updated:

| Container | Old memory request / limit | New memory request / limit | New CPU request / limit |
|---|---|---|---|
| Grafana | 128Mi / 256Mi | 256Mi / 384Mi | 100m / 500m |
| Each sidecar | 32Mi / 64Mi | 64Mi / 128Mi | 25m / 200m |

Grafana's single-replica deployment strategy was also set to Recreate
for its persistent local storage. The revised values passed Helm lint
and rendering showed the desired resources and strategy.

### Secondary issue: strategy field conflict

The first Helm upgrade, started at 16:29:49 UTC, failed as revision 2.
The API rejected the Deployment because switching to `Recreate` left
`spec.strategy.rollingUpdate` on the live resource.

The existing strategy was first inspected. A targeted merge patch removed
only the incompatible rollingUpdate field and established Recreate:

```bash
K=(sudo /usr/local/bin/k3s kubectl \
  --kubeconfig /etc/rancher/k3s/k3s.yaml)

"${K[@]}" -n observability patch deployment monitoring-grafana \
  --type=merge \
  -p '{"spec":{"strategy":{"type":"Recreate","rollingUpdate":null}}}'
```

This was a one-time correction to existing state, not a replacement for
version-controlled Helm configuration. The pinned chart was upgraded with
the approved values, `--reset-values`, wait options and a 10-minute
timeout. Revision 3 succeeded. Pod Security warnings were observed for
monitoring-specific host access and Grafana initialization, within the
dedicated namespace's intended privileged-enforcement/restricted-warning
policy.

## Verification

At 16:39:26 UTC:

| Check | Result |
|---|---|
| Release | monitoring, revision 3, deployed |
| Grafana pod | 3/3 Running, 0 restarts in new pod |
| Grafana container memory | 259Mi / 384Mi |
| Dashboard sidecar memory | 78Mi / 128Mi |
| Data source sidecar memory | 76Mi / 128Mi |
| Node pressure conditions | MemoryPressure, DiskPressure, PIDPressure all False |
| Host available memory | 938Mi |
| TaskFlow GitOps application | Synced, Healthy |

The sidecars were using more than the old 64Mi limits at this sample.
The main Grafana container also used slightly more than the old 256Mi
limit. These observations support the new sizing.

Grafana and Prometheus PVCs remained Bound to their existing volumes.
The later automation re-run also demonstrated preservation of the
monitoring PVC identities and bindings.

## Lessons and preventive actions

- Treat memory requests and limits as workload-specific settings, not
  generic minimums; validate actual usage under the intended workload.
- Inspect container-level status, resource use and kernel evidence before
  assuming node-wide memory exhaustion.
- Review live Deployment strategy when changing between RollingUpdate
  and Recreate; clear incompatible fields where required.
- Validate the chart render and preserve existing storage and credentials
  during changes.
- Monitor restart trends beyond the initial successful rollout.
- Maintain sufficient node headroom; higher memory limits alone do not
  solve host resource saturation.

The post-fix snapshot demonstrated recovery, not a guarantee of continuous
availability. A later cluster resource incident is documented separately.

## Evidence and links

- Phase 8 screenshot checkpoints 04 (root-cause evidence) and 05
  (post-optimization stability).
- Configuration commit: `d995cd3`.
- [Architecture](../architecture/observability-architecture.md)
- [Implementation](../implementation/observability-implementation.md)
- [Operations runbook](../runbooks/observability-operations.md)
- [Control-plane resource incident](kodebox-control-plane-resource-saturation.md)

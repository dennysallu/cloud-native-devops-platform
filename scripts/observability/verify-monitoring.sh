#!/usr/bin/env bash
set -euo pipefail

NAMESPACE="observability"

K=(sudo /usr/local/bin/k3s kubectl
   --kubeconfig /etc/rancher/k3s/k3s.yaml
   --request-timeout=30s)

BASE="/api/v1/namespaces/$NAMESPACE/services"

PROM="$BASE/http:monitoring-kube-prometheus-prometheus:9090/proxy"
GRAFANA="$BASE/http:monitoring-grafana:80/proxy"
ALERTMANAGER="$BASE/http:monitoring-kube-prometheus-alertmanager:9093/proxy"

api() {
    "${K[@]}" get --raw "$1"
}

echo "===== OBSERVABILITY FUNCTIONAL VERIFICATION ====="
date -u

echo
echo "===== KUBERNETES API READINESS ====="
api '/readyz'
echo

echo
echo "===== MONITORING WORKLOAD READINESS ====="

"${K[@]}" -n "$NAMESPACE" get pods -o json |
    jq -e '
        [.items[] | select(.status.phase != "Succeeded")] |
        length > 0 and all(.[];
            .status.phase == "Running" and
            any(.status.conditions[]?;
                .type == "Ready" and .status == "True")
        )
    ' >/dev/null

"${K[@]}" -n "$NAMESPACE" get pods

echo "PASS: Monitoring pods are ready"

echo
echo "===== PROMETHEUS SCRAPE TARGET HEALTH ====="

api "$PROM/api/v1/targets?state=active" |
    jq -e '
        select(.status == "success") |
        .data.activeTargets |
        {
            total: length,
            up: ([.[] | select(.health == "up")] | length),
            down: ([.[] | select(.health != "up")] | length)
        } |
        select(.total > 0 and .down == 0)
    '

echo "PASS: All active Prometheus targets are healthy"

echo
echo "===== TASKFLOW APPLICATION METRICS ====="

for metric in \
    taskflow_http_requests_total \
    taskflow_http_request_duration_seconds_bucket \
    taskflow_http_requests_in_flight
do
    QUERY="count(${metric}{namespace=\"taskflow-gitops\",service=\"taskflow-gitops-backend\"})"

    ENCODED="$(jq -rn --arg q "$QUERY" '$q | @uri')"

    api "$PROM/api/v1/query?query=$ENCODED" |
        jq -e '
            .status == "success" and
            (.data.result | length) == 1 and
            (.data.result[0].value[1] | tonumber) > 0
        ' >/dev/null

    echo "PASS: $metric available"
done

echo
echo "===== GRAFANA HEALTH ====="

api "$GRAFANA/api/health" |
    jq -e 'select(.database == "ok") | {database,version}'

echo "PASS: Grafana database is healthy"

echo
echo "===== ALERTMANAGER READINESS ====="

api "$ALERTMANAGER/-/ready"
echo

echo "PASS: Alertmanager is ready"

echo
echo "===== TASKFLOW ALERT RULE EVALUATION ====="

api "$PROM/api/v1/rules?type=alert" |
    jq -e '
        select(.status == "success") |
        [.data.groups[] |
            select(.name == "taskflow.application") |
            .rules[]] |
        select(
            (map(.name) | sort) ==
            ["TaskFlowBackendDown",
             "TaskFlowHighErrorRate",
             "TaskFlowHighLatency"]
        ) |
        select(all(.[];
            .health == "ok" and
            (.lastError // "") == ""
        )) |
        map({name,state,health})
    '

echo "PASS: TaskFlow alert rules are evaluating successfully"

echo
echo "PASS: Observability functional verification completed"

#!/usr/bin/env bash

set -euo pipefail
umask 077

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

cd "$ROOT"

CHART="helm/taskflow"
VALUES="gitops/environments/kodebox/taskflow-values.yaml"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TMP_DIR"' EXIT

echo "===== TASKFLOW GITOPS CI VALIDATION ====="

echo
echo "===== VALIDATE BOOTSTRAP AUTOMATION SYNTAX ====="

bash -n scripts/gitops/bootstrap-taskflow.sh

echo "PASS: GitOps bootstrap script syntax validated"

echo
echo "===== VALIDATE DECLARATIVE GITOPS CONFIGURATION ====="

python3 - <<'PY'
from pathlib import Path
import yaml


def load(path):
    return yaml.safe_load(Path(path).read_text())


def require(condition, message):
    if not condition:
        raise SystemExit(f"FAIL: {message}")
    print(f"PASS: {message}")


repo = "https://github.com/dennysallu/cloud-native-devops-platform.git"
namespace = "taskflow-gitops"
server = "https://kubernetes.default.svc"

app = load("gitops/applications/taskflow-gitops.yaml")
project = load("gitops/projects/taskflow.yaml")
ns = load("gitops/environments/kodebox/namespace.yaml")
values = load("gitops/environments/kodebox/taskflow-values.yaml")

require(
    app["apiVersion"] == "argoproj.io/v1alpha1"
    and app["kind"] == "Application"
    and app["metadata"]["name"] == namespace
    and app["metadata"]["namespace"] == "argocd",
    "Application identity validated",
)

require(
    project["apiVersion"] == "argoproj.io/v1alpha1"
    and project["kind"] == "AppProject"
    and project["metadata"]["name"] == "taskflow"
    and project["metadata"]["namespace"] == "argocd"
    and app["spec"]["project"] == "taskflow",
    "Application and AppProject association validated",
)

source = app["spec"]["source"]

require(
    source["repoURL"] == repo
    and source["targetRevision"] == "main"
    and source["path"] == "helm/taskflow"
    and source["helm"]["releaseName"] == namespace
    and source["helm"]["valueFiles"] == [
        "../../gitops/environments/kodebox/taskflow-values.yaml"
    ],
    "Approved Git source and Helm configuration validated",
)

require(
    project["spec"]["sourceRepos"] == [repo],
    "AppProject repository restriction validated",
)

destination = {
    "server": server,
    "namespace": namespace,
}

require(
    app["spec"]["destination"] == destination
    and project["spec"]["destinations"] == [destination],
    "Application destination restriction validated",
)

require(
    project["spec"]["clusterResourceWhitelist"] == [],
    "Cluster-scoped resource management prohibited",
)

allowed = {
    ("", "ConfigMap"),
    ("", "Service"),
    ("apps", "Deployment"),
    ("apps", "StatefulSet"),
    ("batch", "Job"),
    ("networking.k8s.io", "NetworkPolicy"),
}

configured = {
    (item["group"], item["kind"])
    for item in project["spec"]["namespaceResourceWhitelist"]
}

require(
    configured == allowed,
    "AppProject resource allowlist validated",
)

require(
    project["spec"]["orphanedResources"]["warn"] is True,
    "Orphaned resource warnings enabled",
)

policy = app["spec"]["syncPolicy"]

require(
    policy["automated"]["enabled"] is True
    and policy["automated"]["selfHeal"] is True
    and policy["automated"]["prune"] is False
    and policy["automated"]["allowEmpty"] is False,
    "Automated synchronization safety policy validated",
)

require(
    set(policy["syncOptions"]) == {
        "CreateNamespace=false",
        "FailOnSharedResource=true",
        "PruneLast=true",
    },
    "Synchronization safety options validated",
)

require(
    ns["apiVersion"] == "v1"
    and ns["kind"] == "Namespace"
    and ns["metadata"]["name"] == namespace,
    "Target namespace identity validated",
)

labels = ns["metadata"]["labels"]

require(
    labels["app.kubernetes.io/part-of"] == "taskflow"
    and all(
        labels[f"pod-security.kubernetes.io/{mode}"] == "restricted"
        and labels[f"pod-security.kubernetes.io/{mode}-version"] == "v1.37"
        for mode in ("enforce", "audit", "warn")
    ),
    "Restricted namespace Pod Security validated",
)

require(
    values["lifecycle"]["stage"] == "application"
    and values["tests"]["applicationConnectivity"]["enabled"] is False,
    "GitOps application lifecycle configuration validated",
)
PY

echo
echo "===== VALIDATE GITOPS HELM CONFIGURATION ====="

helm lint "$CHART" \
    --values "$VALUES" \
    --kube-version 1.37.4 \
    --strict

helm template taskflow-gitops "$CHART" \
    --namespace taskflow-gitops \
    --values "$VALUES" \
    --kube-version 1.37.4 \
    > "$TMP_DIR/taskflow-gitops.yaml"

test -s "$TMP_DIR/taskflow-gitops.yaml"

echo "PASS: GitOps Helm rendering completed"

echo
echo "===== VALIDATE RENDERED RESOURCE SECURITY ====="

python3 - "$TMP_DIR/taskflow-gitops.yaml" <<'PY'
import sys
from collections import Counter
from pathlib import Path
import yaml

project = yaml.safe_load(
    Path("gitops/projects/taskflow.yaml").read_text()
)

allowed = {
    (item["group"], item["kind"])
    for item in project["spec"]["namespaceResourceWhitelist"]
}

resources = [
    resource
    for resource in yaml.safe_load_all(
        Path(sys.argv[1]).read_text()
    )
    if resource is not None
]

if not resources:
    raise SystemExit("FAIL: No rendered resources")

seen = set()

for resource in resources:
    api = resource["apiVersion"]
    group = api.split("/")[0] if "/" in api else ""
    kind = resource["kind"]
    metadata = resource["metadata"]
    name = metadata["name"]

    if (group, kind) not in allowed:
        raise SystemExit(
            f"FAIL: Unauthorized resource: {kind}/{name}"
        )

    if metadata.get("namespace", "taskflow-gitops") != "taskflow-gitops":
        raise SystemExit(
            f"FAIL: Unauthorized namespace: {kind}/{name}"
        )

    identity = (group, kind, name)

    if identity in seen:
        raise SystemExit(
            f"FAIL: Duplicate resource: {kind}/{name}"
        )

    seen.add(identity)

    if "helm.sh/hook" in metadata.get("annotations", {}):
        raise SystemExit(
            f"FAIL: Unexpected Helm hook: {kind}/{name}"
        )

counts = Counter(resource["kind"] for resource in resources)

expected = {
    "ConfigMap": 3,
    "Service": 4,
    "Deployment": 2,
    "StatefulSet": 1,
    "NetworkPolicy": 6,
}

if dict(counts) != expected:
    raise SystemExit(
        f"FAIL: Unexpected resource inventory: {dict(counts)}"
    )

for kind, count in sorted(counts.items()):
    print(f"{kind}: {count}")

print(f"Total resources: {len(resources)}")
print("PASS: All rendered resources permitted by AppProject")
print("PASS: Resource namespace boundaries validated")
print("PASS: No duplicate resources or unexpected Helm hooks")
print("PASS: Expected application resource inventory validated")
PY

echo
echo "===== FINAL ACCEPTANCE SUMMARY ====="

echo "PASS: Bootstrap automation syntax validated"
echo "PASS: Declarative GitOps configuration validated"
echo "PASS: AppProject security boundaries validated"
echo "PASS: Automated synchronization safety controls validated"
echo "PASS: GitOps Helm linting and rendering validated"
echo "PASS: Rendered resource security validated"

echo
echo "PASS: TaskFlow GitOps CI validation completed"

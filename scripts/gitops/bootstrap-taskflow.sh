#!/usr/bin/env bash

set +x
set -euo pipefail
umask 077

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

cd "$ROOT"

K=(sudo /usr/local/bin/k3s kubectl \
    --kubeconfig /etc/rancher/k3s/k3s.yaml)

NS="taskflow-gitops"
ARGO_NS="argocd"
APP="taskflow-gitops"

NAMESPACE_FILE="gitops/environments/kodebox/namespace.yaml"
PROJECT_FILE="gitops/projects/taskflow.yaml"
APPLICATION_FILE="gitops/applications/taskflow-gitops.yaml"
VALUES_FILE="gitops/environments/kodebox/taskflow-values.yaml"

MODE="plan"

fail() {
    echo "ERROR: $*" >&2
    exit 1
}

usage() {
    cat <<'HELP'
Usage: bootstrap-taskflow.sh [--plan | --apply]

Prepare TaskFlow GitOps onboarding on an existing
KodeBox K3s cluster with Argo CD installed.

Options:
  --plan    Review prerequisites without modifying resources
            (default).
  --apply   Apply declarative onboarding configuration.
  --help    Display this help message.

Fresh onboarding requires the foundation lifecycle stage
and disabled automated synchronization.

Database lifecycle transitions remain manually controlled.
Existing database credentials are preserved.
No resources are deleted or pruned.
HELP
}

[[ $# -le 1 ]] || fail "Specify only one execution mode"

case "${1:---plan}" in
    --plan) MODE="plan" ;;
    --apply) MODE="apply" ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
esac

command -v jq >/dev/null
command -v helm >/dev/null
command -v python3 >/dev/null

echo "===== TASKFLOW GITOPS BOOTSTRAP ====="
echo "Mode: $MODE"
echo "Application: $APP"
echo "Target namespace: $NS"

echo
echo "===== VERIFY DECLARATIVE CONFIGURATION ====="

python3 - "$APPLICATION_FILE" "$VALUES_FILE" \
    "$PROJECT_FILE" "$NAMESPACE_FILE" <<'PY'
import sys
import yaml

def require(condition, message):
    if not condition:
        raise SystemExit(f"ERROR: {message}")

app, values, project, namespace = [
    yaml.safe_load(open(path)) for path in sys.argv[1:]
]

repo = "https://github.com/dennysallu/cloud-native-devops-platform.git"
destination = {
    "server": "https://kubernetes.default.svc",
    "namespace": "taskflow-gitops",
}

require(app["metadata"]["name"] == "taskflow-gitops",
        "Unexpected Application name")

require(app["metadata"]["namespace"] == "argocd",
        "Unexpected Application namespace")

require(app["spec"]["project"] == "taskflow",
        "Unexpected AppProject")

require(app["spec"]["destination"] == destination,
        "Unexpected Application destination")

require(app["spec"]["source"]["repoURL"] == repo,
        "Unexpected source repository")

require(app["spec"]["source"]["targetRevision"] == "main",
        "Unexpected target revision")

require(app["spec"]["source"]["path"] == "helm/taskflow",
        "Unexpected chart path")

require(app["spec"]["source"]["helm"]["releaseName"]
        == "taskflow-gitops", "Unexpected release name")

require(app["spec"]["source"]["helm"]["valueFiles"] ==
        ["../../gitops/environments/kodebox/taskflow-values.yaml"],
        "Unexpected Helm values file")

require(project["metadata"]["name"] == "taskflow",
        "Unexpected project name")

require(project["metadata"]["namespace"] == "argocd",
        "Unexpected project namespace")

require(project["spec"]["destinations"] == [destination],
        "Unexpected project destinations")

require(project["spec"]["sourceRepos"] == [repo],
        "Unexpected project source repositories")

require(project["spec"]["clusterResourceWhitelist"] == [],
        "Cluster-scoped resources must not be permitted")

require(namespace["metadata"]["name"] == "taskflow-gitops",
        "Unexpected workload namespace")

policy = app["spec"].get("syncPolicy", {})
automated = policy.get("automated") or {}

require(automated.get("prune", False) is False,
        "Automated pruning must remain disabled")

require(automated.get("allowEmpty", False) is False,
        "Empty automated synchronization must remain disabled")

require({"CreateNamespace=false",
         "FailOnSharedResource=true",
         "PruneLast=true"}.issubset(policy.get("syncOptions", [])),
        "Required synchronization safeguards missing")

require(values["tests"]["applicationConnectivity"]["enabled"] is False,
        "Helm lifecycle tests must be disabled for Argo CD")

print("PASS: Declarative GitOps configuration verified")
PY

STAGE="$(python3 - "$VALUES_FILE" <<'PY'
import sys
import yaml
with open(sys.argv[1]) as f:
    print(yaml.safe_load(f)["lifecycle"]["stage"])
PY
)"

AUTO_SYNC="$(python3 - "$APPLICATION_FILE" <<'PY'
import sys
import yaml
with open(sys.argv[1]) as f:
    policy = yaml.safe_load(f)["spec"].get("syncPolicy", {})
automated = policy.get("automated")
enabled = automated is not None and automated.get("enabled") is not False
print(str(enabled).lower())
PY
)"

echo "Lifecycle stage: $STAGE"
echo "Automated synchronization: $AUTO_SYNC"

echo
echo "===== VERIFY HELM CONFIGURATION ====="

helm lint helm/taskflow \
    --values "$VALUES_FILE" \
    --strict

echo
echo "===== VERIFY CLUSTER AND ARGO CD ====="

"${K[@]}" get --raw='/readyz'

echo

"${K[@]}" get crd \
    applications.argoproj.io \
    appprojects.argoproj.io

"${K[@]}" rollout status \
    deployment/argocd-server \
    -n "$ARGO_NS" --timeout=60s

echo
echo "===== VERIFY GIT SOURCE CONSISTENCY ====="

test "$(git branch --show-current)" = "main" ||
    fail "Expected main branch"

test -z "$(git status --porcelain -- gitops helm/taskflow)" ||
    fail "Uncommitted GitOps or Helm configuration detected"

LOCAL_REVISION="$(git rev-parse HEAD)"
REMOTE_REVISION="$(git ls-remote origin refs/heads/main | cut -f1)"

[[ "$LOCAL_REVISION" == "$REMOTE_REVISION" ]] ||
    fail "Local revision differs from GitHub main"

echo "PASS: Local and remote Git revisions match"

echo
echo "===== REVIEW EXISTING APPLICATION ====="

EXISTING="$("${K[@]}" get application "$APP" \
    -n "$ARGO_NS" --ignore-not-found -o name)"

if [[ -z "$EXISTING" ]]; then

    [[ "$STAGE" == "foundation" ]] ||
        fail "Fresh onboarding requires foundation lifecycle stage"

    [[ "$AUTO_SYNC" == "false" ]] ||
        fail "Fresh onboarding requires manual synchronization"

    echo "PASS: Fresh onboarding lifecycle prerequisites verified"

else

    "${K[@]}" get application "$APP" \
        -n "$ARGO_NS" -o json | jq -e '
            .spec.project == "taskflow" and
            .spec.destination.namespace == "taskflow-gitops" and
            .spec.destination.server == "https://kubernetes.default.svc" and
            .spec.source.repoURL ==
                "https://github.com/dennysallu/cloud-native-devops-platform.git" and
            .spec.source.path == "helm/taskflow" and
            .status.sync.status == "Synced" and
            .status.health.status == "Healthy"
        ' > /dev/null ||
        fail "Existing Application does not meet onboarding safety requirements"

    echo "PASS: Existing Application is Synced and Healthy"

fi

echo
echo "===== REVIEW PLANNED ACTIONS ====="

echo "1. Apply restricted TaskFlow namespace"
echo "2. Provision or preserve database Secrets"
echo "3. Apply restricted AppProject"
echo "4. Apply declarative Application"
echo "5. Display Application status"

if [[ "$MODE" == "plan" ]]; then

    echo
    echo "PASS: GitOps bootstrap plan completed"
    echo "No Kubernetes resources modified"
    exit 0

fi

echo
echo "===== APPLY NAMESPACE CONFIGURATION ====="

"${K[@]}" apply -f "$NAMESPACE_FILE"

echo
echo "===== PREPARE DATABASE SECRETS ====="

bash scripts/helm/create-taskflow-secrets.sh \
    --namespace "$NS"

echo
echo "===== APPLY APPPROJECT ====="

"${K[@]}" apply -f "$PROJECT_FILE"

echo
echo "===== APPLY APPLICATION ====="

"${K[@]}" apply -f "$APPLICATION_FILE"

echo
echo "===== REVIEW APPLICATION STATUS ====="

"${K[@]}" get application "$APP" -n "$ARGO_NS"

echo
echo "PASS: TaskFlow GitOps onboarding configuration applied"
echo "No explicit synchronization or pruning requested"

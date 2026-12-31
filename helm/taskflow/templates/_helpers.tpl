{{/*
Return the stable application name.
*/}}
{{- define "taskflow.name" -}}
{{- .Chart.Name | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{/*
Return a DNS-compatible resource name.

Input:
  root: Helm root context
  suffix: resource-specific suffix

Limit generated names to 61 characters to reserve room
for the single PostgreSQL StatefulSet pod ordinal (-0).

Preserve valid short names. Names requiring normalization,
alphabetic prefixing or truncation receive a deterministic
hash calculated from the original, unmodified name.
*/}}
{{- define "taskflow.resourceName" -}}
{{- $root := .root -}}
{{- $suffix := required "resource name suffix is required" .suffix -}}
{{- if not (regexMatch "^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$" $suffix) -}}
{{- fail "resource name suffix must be a valid DNS label" -}}
{{- end -}}
{{- $original := printf "%s-%s" $root.Release.Name $suffix -}}
{{- $name := replace "." "-" $original -}}
{{- if not (regexMatch "^[a-z]" $name) -}}
{{- $name = printf "taskflow-%s" $name -}}
{{- end -}}
{{- if or (ne $name $original) (gt (len $name) 61) -}}
{{- $hash := sha256sum $original | trunc 10 -}}
{{- $name = printf "%s-%s" ($name | trunc 50 | trimAll "-") $hash -}}
{{- end -}}
{{- if not (regexMatch "^[a-z]([a-z0-9-]{0,59}[a-z0-9])?$" $name) -}}
{{- fail "generated resource name is not a valid DNS label" -}}
{{- end -}}
{{- $name -}}
{{- end -}}

{{/*
Return the chart identification label.
*/}}
{{- define "taskflow.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{/*
Return stable release selector labels.

Do not include chart or application versions because
workload selectors must remain stable across upgrades.
*/}}
{{- define "taskflow.selectorLabels" -}}
app.kubernetes.io/name: {{ include "taskflow.name" . | quote }}
app.kubernetes.io/instance: {{ .Release.Name | quote }}
{{- end -}}

{{/*
Return component-specific selector labels.

Input:
  root: Helm root context
  component: workload component name
*/}}
{{- define "taskflow.componentSelectorLabels" -}}
{{- $component := required "component name is required" .component -}}
{{- if not (regexMatch "^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$" $component) -}}
{{- fail "component name must be a valid DNS label" -}}
{{- end -}}
{{ include "taskflow.selectorLabels" .root }}
app.kubernetes.io/component: {{ $component | quote }}
{{- end -}}

{{/*
Return common application metadata labels.
*/}}
{{- define "taskflow.labels" -}}
helm.sh/chart: {{ include "taskflow.chart" . | quote }}
{{ include "taskflow.selectorLabels" . }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service | quote }}
{{- end -}}

{{/*
Return common metadata labels with a component label.

Input:
  root: Helm root context
  component: workload component name
*/}}
{{- define "taskflow.componentLabels" -}}
{{- $component := required "component name is required" .component -}}
{{- if not (regexMatch "^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$" $component) -}}
{{- fail "component name must be a valid DNS label" -}}
{{- end -}}
{{ include "taskflow.labels" .root }}
app.kubernetes.io/component: {{ $component | quote }}
{{- end -}}

{{/*
Normalize a positive CPU quantity into integer millicores.

Supported format: positive integer followed by m.
The numeric length is bounded to prevent integer overflow.
*/}}
{{- define "taskflow.cpuMillicores" -}}
{{- $quantity := toString . -}}
{{- if not (regexMatch "^[1-9][0-9]{0,8}m$" $quantity) -}}
{{- fail (printf "unsupported CPU quantity: %s" $quantity) -}}
{{- end -}}
{{- trimSuffix "m" $quantity | int64 -}}
{{- end -}}

{{/*
Normalize a positive memory quantity into integer MiB.

Supported formats: positive integer followed by Mi or Gi.
The numeric length is bounded to prevent integer overflow.
*/}}
{{- define "taskflow.memoryMiB" -}}
{{- $quantity := toString . -}}
{{- if not (regexMatch "^[1-9][0-9]{0,8}(Mi|Gi)$" $quantity) -}}
{{- fail (printf "unsupported memory quantity: %s" $quantity) -}}
{{- end -}}
{{- if hasSuffix "Gi" $quantity -}}
{{- mul (trimSuffix "Gi" $quantity | int64) 1024 -}}
{{- else -}}
{{- trimSuffix "Mi" $quantity | int64 -}}
{{- end -}}
{{- end -}}

{{/*
Validate a resource group's CPU and memory relationships.

Input:
  name: configuration group name
  resources: requests and limits object
*/}}
{{- define "taskflow.validateResources" -}}
{{- $name := .name -}}
{{- $resources := .resources -}}

{{- $cpuRequest := include "taskflow.cpuMillicores" $resources.requests.cpu | int64 -}}
{{- $cpuLimit := include "taskflow.cpuMillicores" $resources.limits.cpu | int64 -}}

{{- $memoryRequest := include "taskflow.memoryMiB" $resources.requests.memory | int64 -}}
{{- $memoryLimit := include "taskflow.memoryMiB" $resources.limits.memory | int64 -}}

{{- if gt $cpuRequest $cpuLimit -}}
{{- fail (printf "%s: CPU request exceeds CPU limit (%s > %s)" $name $resources.requests.cpu $resources.limits.cpu) -}}
{{- end -}}

{{- if gt $memoryRequest $memoryLimit -}}
{{- fail (printf "%s: memory request exceeds memory limit (%s > %s)" $name $resources.requests.memory $resources.limits.memory) -}}
{{- end -}}
{{- end -}}

{{/*
Validate all configured resource groups, including groups
that are not active during the current lifecycle stage.
*/}}
{{- define "taskflow.validateAllResources" -}}
{{- $groups := dict
    "database.resources" .Values.database.resources
    "backend.resources" .Values.backend.resources
    "frontend.resources" .Values.frontend.resources
    "initialization.waitForDatabase.resources" .Values.initialization.waitForDatabase.resources
    "initialization.bootstrap.resources" .Values.initialization.bootstrap.resources
    "initialization.migration.resources" .Values.initialization.migration.resources
    "initialization.seed.resources" .Values.initialization.seed.resources
    "tests.applicationConnectivity.resources" .Values.tests.applicationConnectivity.resources
-}}
{{- range $name, $resources := $groups -}}
{{- include "taskflow.validateResources" (dict "name" $name "resources" $resources) -}}
{{- end -}}
{{- end -}}

{{/*
Enforce separate external Secret objects for PostgreSQL
administrator and application credentials.

Secret names and key formats are validated by JSON Schema.

This helper validates references only. Secret existence,
key presence and credential separation must be verified
by deployment preflight checks without exposing values.
*/}}
{{- define "taskflow.validateDatabaseSecrets" -}}
{{- $admin := .Values.database.auth.admin -}}
{{- $application := .Values.database.auth.application -}}

{{- if eq $admin.existingSecret $application.existingSecret -}}
{{- fail "database.auth: administrator and application credentials must reference separate Secret objects" -}}
{{- end -}}
{{- end -}}

{{/*
Calculate the backend termination grace period.

Convert the application shutdown timeout from milliseconds
to seconds, rounding upward, and add a ten-second margin.

The default 10000ms timeout preserves the existing
20-second Kubernetes termination grace period.
*/}}
{{- define "taskflow.backendTerminationGracePeriodSeconds" -}}
{{- $timeout := int64 .Values.backend.config.shutdownTimeoutMs -}}
{{- if or (lt $timeout 1000) (gt $timeout 60000) -}}
{{- fail "backend.config.shutdownTimeoutMs must be between 1000 and 60000" -}}
{{- end -}}
{{- $seconds := div (add $timeout 999) 1000 -}}
{{- add $seconds 10 -}}
{{- end -}}

{{/*
Centralized cross-field configuration validation.

JSON Schema validates configuration structure and formats.
These helpers enforce relationships between configuration
values without accessing the Kubernetes API.
*/}}
{{- define "taskflow.validateConfiguration" -}}
{{- include "taskflow.validateAllResources" . -}}
{{- include "taskflow.validateDatabaseSecrets" . -}}
{{- $storageMiB := include "taskflow.memoryMiB" .Values.database.persistence.size | int64 -}}
{{- if lt $storageMiB 1 -}}
{{- fail "database.persistence.size must be positive" -}}
{{- end -}}
{{- $gracePeriod := include "taskflow.backendTerminationGracePeriodSeconds" . | int64 -}}
{{- if or (lt $gracePeriod 11) (gt $gracePeriod 70) -}}
{{- fail "calculated backend termination grace period is outside the supported range" -}}
{{- end -}}
{{- end -}}

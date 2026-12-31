#!/usr/bin/env bash

# Verify consistency between authoritative database sources
# and the database assets distributed with the TaskFlow chart.
#
# This script is read-only and does not require Helm,
# Kubernetes access or database credentials.

set -euo pipefail

export LC_ALL=C

fail() {
    printf 'ERROR: %s\n' "$*" >&2
    exit 1
}

usage() {
    cat <<'USAGE'
Usage: verify-database-assets.sh [--help]

Verify that TaskFlow database initialization assets
match their authoritative application source files.

Checks:
  - Required directory and file inventory
  - Unexpected files and symbolic links
  - Non-empty regular files
  - Byte-for-byte source consistency
  - Bootstrap shell syntax

Exit codes:
  0  Validation successful
  1  Validation failed
  2  Invalid command-line arguments

The script does not modify files or access Kubernetes.
USAGE
}

if (( $# > 0 )); then
    if [[ $# -eq 1 && "$1" == "--help" ]]; then
        usage
        exit 0
    fi

    usage >&2
    exit 2
fi

for command in bash dirname find sort cmp sha256sum
do
    command -v "$command" >/dev/null 2>&1 ||
        fail "Required command not found: $command"
done

SCRIPT_DIR="$(
    cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &&
    pwd -P
)"

REPO_ROOT="$(
    cd -- "$SCRIPT_DIR/../.." &&
    pwd -P
)"

SOURCE_DIR="$REPO_ROOT/app/database"
CHART_DIR="$REPO_ROOT/helm/taskflow/files/database"

EXPECTED_FILES=(
    "bootstrap/001_application_role.sql"
    "bootstrap/bootstrap.sh"
    "migrations/001_initial_schema.sql"
    "seeds/001_demo_data.sql"
)

EXPECTED_DIRS=(
    "bootstrap"
    "migrations"
    "seeds"
)

verify_directory() {
    local directory="$1"

    [[ -d "$directory" && ! -L "$directory" ]] ||
        fail "Required directory missing or invalid: $directory"
}

verify_inventory() {
    local root="$1"
    local label="$2"
    local relative
    local directory
    local actual
    local expected

    verify_directory "$root"

    for directory in "${EXPECTED_DIRS[@]}"
    do
        verify_directory "$root/$directory"
    done

    for relative in "${EXPECTED_FILES[@]}"
    do
        [[ -f "$root/$relative" && ! -L "$root/$relative" ]] ||
            fail "$label: required regular file missing or invalid: $relative"

        [[ -s "$root/$relative" ]] ||
            fail "$label: empty database asset: $relative"
    done

    # Reject unexpected files, nested directories, symbolic
    # links and special filesystem objects in asset directories.
    actual="$(
        for directory in "${EXPECTED_DIRS[@]}"
        do
            find "$root/$directory" \
                -mindepth 1 \
                -printf '%y %P\n' |
                while IFS= read -r entry
                do
                    printf '%s %s/%s\n' \
                        "${entry:0:1}" \
                        "$directory" \
                        "${entry:2}"
                done
        done |
        sort
    )"

    expected="$(
        printf 'f %s\n' "${EXPECTED_FILES[@]}" |
        sort
    )"

    [[ "$actual" == "$expected" ]] ||
        fail "$label: unexpected database asset inventory"

    printf 'PASS: %s asset inventory verified\n' "$label"
}

echo "===== TASKFLOW DATABASE ASSET VALIDATION ====="

verify_inventory "$SOURCE_DIR" "Application source"
verify_inventory "$CHART_DIR" "Helm chart"

# The chart asset root must contain only the three
# approved database initialization directories.
ACTUAL_ROOT="$(
    find "$CHART_DIR" \
        -mindepth 1 \
        -maxdepth 1 \
        -printf '%y %f\n' |
        sort
)"

EXPECTED_ROOT="$(
    printf 'd %s\n' "${EXPECTED_DIRS[@]}" |
        sort
)"

[[ "$ACTUAL_ROOT" == "$EXPECTED_ROOT" ]] ||
    fail "Helm chart: unexpected database root inventory"

echo "PASS: Helm database root inventory verified"

for relative in "${EXPECTED_FILES[@]}"
do
    cmp -s \
        "$SOURCE_DIR/$relative" \
        "$CHART_DIR/$relative" ||
        fail "Database asset content mismatch: $relative"

    digest="$(
        sha256sum "$SOURCE_DIR/$relative"
    )"

    printf 'PASS: %s\n' "$relative"
    printf '  SHA256: %s\n' "${digest%% *}"
done

bash -n "$SOURCE_DIR/bootstrap/bootstrap.sh" ||
    fail "Invalid application bootstrap shell syntax"

bash -n "$CHART_DIR/bootstrap/bootstrap.sh" ||
    fail "Invalid packaged bootstrap shell syntax"

echo "PASS: Bootstrap shell syntax verified"
echo
echo "Database assets verified: ${#EXPECTED_FILES[@]}/4"
echo "PASS: Database source consistency validation completed"

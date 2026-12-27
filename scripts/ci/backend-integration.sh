#!/usr/bin/env bash

set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"

RUN_ID="$(openssl rand -hex 8)"
NETWORK="taskflow-ci-${RUN_ID}"
DB_CONTAINER="taskflow-ci-db-${RUN_ID}"

ADMIN_PASSWORD="$(openssl rand -hex 32)"
APP_PASSWORD="$(openssl rand -hex 32)"

cleanup() {
    local exit_code=$?

    trap - EXIT

    echo
    echo "===== CLEANING UP TEST RESOURCES ====="

    local cleanup_failed=0

    if docker container inspect "$DB_CONTAINER" >/dev/null 2>&1; then
        if ! docker rm -fv "$DB_CONTAINER" >/dev/null; then
            echo "ERROR: Test container cleanup failed" >&2
            cleanup_failed=1
        fi
    fi

    if docker network inspect "$NETWORK" >/dev/null 2>&1; then
        if ! docker network rm "$NETWORK" >/dev/null; then
            echo "ERROR: Test network cleanup failed" >&2
            cleanup_failed=1
        fi
    fi

    if [[ "$cleanup_failed" -ne 0 ]]; then
        echo "ERROR: Temporary resource cleanup failed" >&2

        if [[ "$exit_code" -eq 0 ]]; then
            exit_code=1
        fi
    else
        echo "Temporary test resource cleanup completed"
    fi

    exit "$exit_code"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "===== CREATE ISOLATED TEST NETWORK ====="

docker network create --internal "$NETWORK"

echo
echo "===== START POSTGRESQL TEST DATABASE ====="

docker run -d \
    --name "$DB_CONTAINER" \
    --network "$NETWORK" \
    --network-alias taskflow-ci-db \
    --env POSTGRES_DB=taskflow \
    --env POSTGRES_USER=postgres \
    --env POSTGRES_PASSWORD="$ADMIN_PASSWORD" \
    postgres:17-alpine

echo
echo "===== WAIT FOR DATABASE READINESS ====="

ready=false

for attempt in $(seq 1 60); do
    if docker exec "$DB_CONTAINER" \
        pg_isready -h 127.0.0.1 \
        -U postgres -d taskflow >/dev/null 2>&1; then

        ready=true
        echo "PostgreSQL is ready"
        break
    fi

    sleep 2
done

if [[ "$ready" != "true" ]]; then
    echo "ERROR: PostgreSQL readiness timeout" >&2
    exit 1
fi

echo
echo "===== DATABASE ROLE BOOTSTRAP ====="

docker run --rm \
    --network "$NETWORK" \
    --env DB_HOST=taskflow-ci-db \
    --env DB_PORT=5432 \
    --env DB_NAME=taskflow \
    --env DB_USER=taskflow \
    --env DB_SSL=false \
    --env BOOTSTRAP_DB_USER=postgres \
    --env BOOTSTRAP_DB_PASSWORD="$ADMIN_PASSWORD" \
    --env TASKFLOW_APP_PASSWORD="$APP_PASSWORD" \
    --volume "$ROOT_DIR/app/database/bootstrap:/bootstrap:ro" \
    --entrypoint /bin/bash \
    postgres:17-alpine \
    /bootstrap/bootstrap.sh

echo
echo "===== APPLY DATABASE MIGRATIONS ====="

docker run --rm \
    --network "$NETWORK" \
    --user "$(id -u):$(id -g)" \
    --env HOME=/tmp \
    --env DB_HOST=taskflow-ci-db \
    --env DB_PORT=5432 \
    --env DB_NAME=taskflow \
    --env DB_SSL=false \
    --env MIGRATION_DB_USER=postgres \
    --env MIGRATION_DB_PASSWORD="$ADMIN_PASSWORD" \
    --env MIGRATIONS_DIR=/migrations \
    --volume "$ROOT_DIR/app/backend:/app:ro" \
    --volume "$ROOT_DIR/app/database/migrations:/migrations:ro" \
    --workdir /app \
    node:22-alpine \
    node src/database/migrate.js

echo
echo "===== EXECUTE BACKEND AUTOMATED TESTS ====="

docker run --rm \
    --network "$NETWORK" \
    --user "$(id -u):$(id -g)" \
    --env HOME=/tmp \
    --env NODE_ENV=test \
    --env LOG_LEVEL=silent \
    --env RUN_DB_INTEGRATION=true \
    --env DB_HOST=taskflow-ci-db \
    --env DB_PORT=5432 \
    --env DB_NAME=taskflow \
    --env DB_USER=taskflow \
    --env DB_PASSWORD="$APP_PASSWORD" \
    --env DB_SSL=false \
    --volume "$ROOT_DIR/app/backend:/app:ro" \
    --workdir /app \
    node:22-alpine \
    node --test

echo
echo "===== BACKEND AUTOMATED TESTS PASSED ====="

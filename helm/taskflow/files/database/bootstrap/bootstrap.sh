#!/usr/bin/env bash

set -Eeuo pipefail

fail() {
    printf 'Bootstrap failed: %s\n' "$1" >&2
    exit 1
}

# Validate required configuration.
required_variables=(
    DB_HOST
    DB_PORT
    DB_NAME
    DB_USER
    BOOTSTRAP_DB_USER
    BOOTSTRAP_DB_PASSWORD
    TASKFLOW_APP_PASSWORD
)

for variable in "${required_variables[@]}"; do
    if [[ -z "${!variable:-}" ]]; then
        fail "Required environment variable is missing: $variable"
    fi
done

# Validate the supported database configuration.
[[ "$DB_NAME" == "taskflow" ]] ||
    fail "DB_NAME must be taskflow"

[[ "$DB_USER" == "taskflow" ]] ||
    fail "DB_USER must be taskflow"

[[ "$BOOTSTRAP_DB_USER" == "postgres" ]] ||
    fail "BOOTSTRAP_DB_USER must be postgres"

[[ "$DB_PORT" =~ ^[0-9]{1,5}$ ]] ||
    fail "DB_PORT must be a valid port number"

(( 10#$DB_PORT >= 1 && 10#$DB_PORT <= 65535 )) ||
    fail "DB_PORT must be between 1 and 65535"

[[ "$BOOTSTRAP_DB_PASSWORD" != "$TASKFLOW_APP_PASSWORD" ]] ||
    fail "Administrator and application passwords must differ"

# Configure database connection security.
case "${DB_SSL:-false}" in
    true)
        export PGSSLMODE=verify-full
        ;;
    false)
        export PGSSLMODE=disable
        ;;
    *)
        fail "DB_SSL must be true or false"
        ;;
esac

# Locate the SQL file relative to this script.
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
SQL_FILE="$SCRIPT_DIR/001_application_role.sql"

[[ -r "$SQL_FILE" ]] ||
    fail "Bootstrap SQL file is missing or unreadable"

command -v psql >/dev/null 2>&1 ||
    fail "PostgreSQL client is not installed"

export PGPASSWORD="$BOOTSTRAP_DB_PASSWORD"
export TASKFLOW_APP_PASSWORD
export PGCONNECT_TIMEOUT=5
export PGAPPNAME=taskflow-bootstrap

# Limit execution and advisory lock waiting time.
export PGOPTIONS="-c statement_timeout=60000 -c lock_timeout=30000"

echo "===== TASKFLOW DATABASE BOOTSTRAP ====="
echo "Database host: $DB_HOST"
echo "Database port: $DB_PORT"
echo "Database name: $DB_NAME"
echo "Administrator: $BOOTSTRAP_DB_USER"
echo "Application role: $DB_USER"
echo "TLS mode: $PGSSLMODE"

echo
echo "Applying database role configuration..."

if psql \
    --no-psqlrc \
    --host "$DB_HOST" \
    --port "$DB_PORT" \
    --username "$BOOTSTRAP_DB_USER" \
    --dbname "$DB_NAME" \
    --no-password \
    --set ON_ERROR_STOP=1 \
    --set VERBOSITY=terse \
    --file "$SQL_FILE"; then

    echo
    echo "Database bootstrap completed successfully"

else
    fail "Database role configuration could not be applied"
fi

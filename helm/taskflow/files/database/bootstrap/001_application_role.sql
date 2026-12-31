-- TaskFlow 2.0 database application role bootstrap.
-- Execute using the database administrative account.
-- The application password must be supplied through
-- the TASKFLOW_APP_PASSWORD environment variable.

\set ON_ERROR_STOP on
\getenv app_password TASKFLOW_APP_PASSWORD

BEGIN;

-- Serialize bootstrap, migration and seed operations.
SELECT pg_advisory_xact_lock(2026122601::bigint);

-- Create the application role only if it does not exist.
SELECT 'CREATE ROLE taskflow'
WHERE NOT EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname = 'taskflow'
)
\gexec

-- Enforce restricted application role attributes.
ALTER ROLE taskflow WITH
    LOGIN
    PASSWORD :'app_password'
    NOSUPERUSER
    NOCREATEDB
    NOCREATEROLE
    NOREPLICATION
    NOBYPASSRLS
    NOINHERIT;

-- Restrict database-level privileges.
REVOKE ALL ON DATABASE taskflow FROM PUBLIC;
REVOKE ALL ON DATABASE taskflow FROM taskflow;

GRANT CONNECT ON DATABASE taskflow TO taskflow;

-- Restrict schema-level privileges.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM taskflow;

GRANT USAGE ON SCHEMA public TO taskflow;

-- Configure privileges for existing application tables.
REVOKE ALL ON ALL TABLES IN SCHEMA public
FROM taskflow;

GRANT SELECT, INSERT, UPDATE, DELETE
ON ALL TABLES IN SCHEMA public
TO taskflow;

-- Configure privileges for existing application sequences.
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public
FROM taskflow;

GRANT USAGE, SELECT
ON ALL SEQUENCES IN SCHEMA public
TO taskflow;

-- Configure privileges for future application tables.
ALTER DEFAULT PRIVILEGES
FOR ROLE postgres IN SCHEMA public
REVOKE ALL ON TABLES FROM taskflow;

ALTER DEFAULT PRIVILEGES
FOR ROLE postgres IN SCHEMA public
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLES TO taskflow;

-- Configure privileges for future application sequences.
ALTER DEFAULT PRIVILEGES
FOR ROLE postgres IN SCHEMA public
REVOKE ALL ON SEQUENCES FROM taskflow;

ALTER DEFAULT PRIVILEGES
FOR ROLE postgres IN SCHEMA public
GRANT USAGE, SELECT
ON SEQUENCES TO taskflow;

-- Protect administrative migration and seed metadata.
-- This schema may not exist during initial deployment.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_namespace
        WHERE nspname = 'migration_meta'
    ) THEN
        REVOKE ALL ON SCHEMA migration_meta
        FROM PUBLIC, taskflow;

        REVOKE ALL ON ALL TABLES
        IN SCHEMA migration_meta
        FROM PUBLIC, taskflow;

        REVOKE ALL ON ALL SEQUENCES
        IN SCHEMA migration_meta
        FROM PUBLIC, taskflow;
    END IF;
END;
$$;

COMMIT;

\echo Database application role bootstrap completed

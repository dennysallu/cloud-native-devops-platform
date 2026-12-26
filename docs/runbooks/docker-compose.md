# TaskFlow 2.0 - Docker Compose Operational Runbook

## 1. Purpose

This runbook describes how to deploy, verify, operate
and troubleshoot TaskFlow using Docker Compose.

Execute the commands from the repository root unless
otherwise specified.

## 2. Prerequisites

- Linux host with Docker Engine.
- Docker Compose and Docker Buildx.
- Git, curl, jq and OpenSSL.
- Sufficient memory and disk capacity.
- Access to the required container images.
- Local environment configuration.

See the [Docker setup guide](../environment/docker-setup.md)
for development environment preparation.

## 3. Environment Configuration

For a fresh deployment, create the local environment
file from the provided example.

~~~bash
if [ ! -e app/.env ]; then
  (
    umask 077
    cp app/.env.example app/.env
  )
fi

chmod 600 app/.env
~~~

Generate two independent passwords for the PostgreSQL
administrator and application database role.

~~~bash
openssl rand -hex 32
openssl rand -hex 32
~~~

Edit the environment file locally.

~~~bash
nano app/.env
~~~

Set POSTGRES_PASSWORD and DB_PASSWORD using different
generated values. Review the remaining configuration
against app/.env.example and app/compose.yaml.

Do not publish the generated passwords or include them
in screenshots, documentation or Git commits.

Do not replace credentials on an existing database
without following a coordinated credential rotation
procedure.

Verify that Git ignores the local environment file.

~~~bash
git check-ignore app/.env
~~~

## 4. Compose Command Helper

Define the following helper in the current shell.

~~~bash
dc() {
  docker compose --env-file app/.env \
    -f app/compose.yaml "$@"
}
~~~

The remaining examples use this helper.

It must be defined again when starting a new shell.

## 5. Validate and Deploy

Validate the Compose configuration without printing
resolved environment credentials.

~~~bash
dc config --quiet
~~~

Build the application images.

~~~bash
dc build
~~~

Start the complete application stack.

~~~bash
dc up -d --wait --wait-timeout 180
~~~

Check service status.

~~~bash
dc ps -a
~~~

Expected results:

| Service | Expected State |
| --- | --- |
| taskflow-db | Running and healthy |
| db-bootstrap | Exited with code 0 |
| db-migrate | Exited with code 0 |
| db-seed | Exited with code 0 |
| taskflow-backend | Running and healthy |
| taskflow-frontend | Running and healthy |

Successful initialization jobs are expected to exit.

## 6. Application Access

The frontend is available on the Docker host at:

http://127.0.0.1:8080

For a remote development host, establish an SSH tunnel
from the local workstation.

~~~bash
ssh -N -o ExitOnForwardFailure=yes \
  -L 127.0.0.1:8080:127.0.0.1:8080 \
  USER@LAB_HOST
~~~

Replace USER and LAB_HOST with the appropriate values.

Open http://127.0.0.1:8080 in the local browser.

Restrict SSH access to authorized sources. Do not expose
the unauthenticated application directly to the internet.

## 7. Operational Verification

### Frontend Health

~~~bash
curl -fsS http://127.0.0.1:8080/healthz
~~~

### Application API

~~~bash
curl -fsS http://127.0.0.1:8080/api/projects | jq

curl -fsS \
  'http://127.0.0.1:8080/api/tasks?limit=20' | jq
~~~

A fresh database contains one demonstration project
and three demonstration tasks.

### Backend Operational Endpoints

~~~bash
dc exec -T taskflow-backend node -e '
(async () => {
  for (const path of ["/healthz", "/readyz", "/version"]) {
    const response = await fetch(
      "http://127.0.0.1:3000" + path
    );
    console.log(path, response.status, await response.text());
    if (!response.ok) process.exitCode = 1;
  }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
'
~~~

All three endpoints should return HTTP 200 when the
application and database are operational.

### Backend Metrics

~~~bash
dc exec -T taskflow-backend node -e '
fetch("http://127.0.0.1:3000/metrics")
  .then(async response => {
    if (!response.ok) throw new Error(response.status);
    console.log(await response.text());
  })
  .catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
'
~~~

## 8. Logs and Resource Monitoring

View recent application logs.

~~~bash
dc logs --tail=100 taskflow-frontend
dc logs --tail=100 taskflow-backend
dc logs --tail=100 taskflow-db
~~~

Review initialization job logs when startup fails.

~~~bash
dc logs --tail=100 db-bootstrap db-migrate db-seed
~~~

Follow backend logs interactively.

~~~bash
dc logs -f taskflow-backend
~~~

Press Ctrl+C to stop following logs.

Review logs for sensitive information before sharing.

Inspect resource utilization.

~~~bash
docker stats --no-stream
docker system df
free -h
df -h /
~~~

## 9. Rebuild an Application Component

After frontend source or configuration changes:

~~~bash
dc build taskflow-frontend

dc up -d --no-deps --force-recreate \
  --wait --wait-timeout 90 taskflow-frontend
~~~

For backend changes that do not require schema changes:

~~~bash
dc build taskflow-backend

dc up -d --no-deps --force-recreate \
  --wait --wait-timeout 90 taskflow-backend
~~~

Recreate the frontend if necessary to refresh its
upstream connection after backend replacement.

Database schema changes require a separately reviewed
migration procedure.

## 10. Stop and Recreate the Stack

Stop services without deleting containers.

~~~bash
dc stop
~~~

Start the application stack again.

~~~bash
dc up -d --wait --wait-timeout 180
~~~

Remove containers and Compose networks while retaining
the named database volume.

~~~bash
dc down
~~~

Verify the database volume still exists.

~~~bash
docker volume inspect taskflow_postgres-data
~~~

Recreate the stack.

~~~bash
dc up -d --wait --wait-timeout 180
~~~

Never use docker compose down -v unless permanent
database deletion is explicitly intended and required
data has been backed up.

A named volume is persistent storage, not a backup.

## 11. Controlled Database Failure Test

Perform this test only in an isolated lab environment.

Stop PostgreSQL.

~~~bash
dc stop taskflow-db
~~~

Check backend readiness.

~~~bash
dc exec -T taskflow-backend node -e '
fetch("http://127.0.0.1:3000/readyz")
  .then(async response => {
    console.log(response.status, await response.text());
  });
'
~~~

Expected result: HTTP 503.

Restore PostgreSQL.

~~~bash
dc start taskflow-db
~~~

Wait for the database to become healthy and repeat
the readiness and application API checks.

Expected result: HTTP 200 after database recovery.

The backend should reconnect without requiring a
container restart.

This procedure deliberately interrupts database access.
It is not an automated failover procedure.

## 12. Troubleshooting

| Symptom | Recommended Checks |
| --- | --- |
| Frontend unavailable | Compose status, frontend logs, host port binding |
| Blank browser page | Browser console, Vite configuration, frontend build |
| API returns 502 | Backend status, Nginx upstream and Docker networking |
| API returns 500 | Backend logs, database status and readiness |
| Readiness returns 503 | PostgreSQL availability, connectivity and credentials |
| Initialization job fails | Job logs, role permissions, SQL and migration checksums |
| SSH tunnel fails | SSH access, local port availability and host address |
| Data missing | Active database volume and initialization history |
| Disk utilization increases | Docker images, build cache, logs and volumes |

Do not modify applied migration files to bypass
checksum validation.

Do not delete database volumes as a general
troubleshooting measure.

## 13. Security and Cleanup

- Keep app/.env outside version control.
- Do not print resolved Compose configuration containing
  credentials.
- Restrict application access to the lab environment.
- Retain the active database volume.
- Remove only explicitly identified unused resources.
- Avoid indiscriminate Docker system or volume pruning.
- Review resource usage periodically.

Production deployment requires additional security,
backup, monitoring and availability controls.

## 14. Related Documentation

- [Application architecture](../architecture/taskflow-architecture.md)
- [Implementation and validation](../application/taskflow-implementation.md)
- [Docker setup](../environment/docker-setup.md)

# TaskFlow 2.0 - Implementation and Validation

## 1. Objective

Prepare a realistic full-stack reference workload for
the Cloud-Native DevSecOps and GitOps Platform.

Phase 2 establishes a reproducible application
deployment before introducing continuous integration,
container security and Kubernetes orchestration.

## 2. Implementation Environment

| Component | Configuration |
| --- | --- |
| Environment | KodeBox |
| Operating system | Ubuntu 24.04.5 LTS |
| CPU | 2 logical CPUs |
| Memory | 3.8 GiB usable RAM |
| Container runtime | Docker Engine |
| Local orchestration | Docker Compose |
| Application version | 2.0.0 |

The existing TaskFlow frontend was imported from a
previous project. The original application was retained
separately.

## 3. Application Development

### Frontend

The original React application was extended to support
a PostgreSQL-backed REST API instead of browser
localStorage.

Implemented functionality includes:

- Project creation, editing and deletion.
- Task creation, editing and deletion.
- Three task lifecycle states.
- Priority and due-date management.
- Server-side search, filtering and sorting.
- Pagination.
- Workspace and project dashboard statistics.
- Responsive interface and error handling.

The frontend uses relative API paths through Nginx.

### Backend

The Node.js and Express backend implements:

- Project and task REST APIs.
- Zod request validation.
- Parameterized PostgreSQL queries.
- Database connection pooling.
- Structured logging using Pino.
- Request identifiers.
- Centralized error handling.
- Graceful shutdown.
- Health, readiness, version and metrics endpoints.

Prometheus-compatible metrics include HTTP request
counts, request duration, in-flight requests and
aborted requests.

Monitoring infrastructure will be introduced in a
subsequent phase.

## 4. Database Implementation

PostgreSQL 17 provides persistent application storage.

The relational schema contains projects and tasks,
with foreign keys, validation constraints, indexes
and timestamp update triggers.

Database initialization is divided into three stages.

| Stage | Responsibility |
| --- | --- |
| Bootstrap | Create and configure the restricted application role |
| Migration | Apply versioned database schema changes |
| Seed | Populate initial demonstration records |

Migration and seed history are maintained in protected
metadata tables.

SHA-256 checksums detect changes to previously applied
SQL files. Advisory locks serialize initialization
operations.

The application role has the permissions required for
normal application operations without administrator
privileges or schema modification permissions.

## 5. Containerization

### Frontend Image

- Node.js 22 Alpine build stage.
- Dependency installation using npm ci.
- Vite production build.
- Nginx Alpine runtime stage.
- Static application delivery.
- Same-origin API reverse proxying.

### Backend Image

- Node.js 22 Alpine base image.
- Multi-stage Docker build.
- Production-only dependency installation.
- Non-root runtime user.
- Application source and runtime dependencies.
- No host dependency directory copied into the image.

Both application components use Docker ignore files
to exclude unnecessary build context contents.

### Verified Image Sizes

| Image | Disk Usage | Content Size |
| --- | --- | --- |
| taskflow-frontend:2.0.0 | 103 MB | 28.9 MB |
| taskflow-backend:2.0.0 | 265 MB | 65 MB |

These values are observed Docker image measurements,
not guaranteed sizes for future builds.

## 6. Docker Compose Orchestration

The Compose configuration defines six services.

| Service | Responsibility |
| --- | --- |
| taskflow-db | PostgreSQL database |
| db-bootstrap | Application role initialization |
| db-migrate | Schema migration |
| db-seed | Demonstration data initialization |
| taskflow-backend | REST API |
| taskflow-frontend | Web application and reverse proxy |

Database initialization services are one-shot jobs.
Successful completion is represented by exit code 0.

The startup sequence uses database health and successful
initialization job completion before starting the
application services.

The frontend is published on 127.0.0.1:8080.
Backend and database ports are not published.

Separate frontend and internal database networks
restrict direct communication between components.

PostgreSQL data is stored in the named volume
taskflow_postgres-data.

## 7. Testing and Validation

### Application Validation

| Verification | Result |
| --- | --- |
| Database role and permissions | Passed |
| Schema migration and repeat execution | Passed |
| Demo data initialization | Passed |
| Projects REST API | Passed |
| Tasks REST API | Passed |
| Input validation and error handling | Passed |
| Frontend automated regression tests | Passed |
| Frontend production build | Passed |
| Backend operational endpoints | Passed |
| Prometheus-compatible metrics | Passed |
| Docker Compose configuration | Passed |
| Full-stack browser functionality | Passed |

Automated frontend tests are maintained in the
application repository. Additional integration and
operational checks were performed during development.

### Full-Stack Functional Verification

A temporary project named DevOps Validation and a
task named Verify Docker Compose deployment were
created through the browser.

The records were retrieved through the application API.

The task status was changed to In Progress and verified
through both the browser and the REST API.

Browser refresh confirmed that application records
were retained in PostgreSQL.

### Container Recreation and Persistence

The complete Compose stack was removed and recreated
without deleting its named database volume.

The database container identity changed, while the
validation task and its stored values remained intact.

The database initialization jobs completed successfully
and all three long-running services became healthy.

Observed stack recreation time was approximately
19.8 seconds in the lab environment.

### Database Failure and Recovery

PostgreSQL was deliberately stopped to simulate a
database availability failure.

| Verification | During Outage | After Restoration |
| --- | --- | --- |
| Frontend health | HTTP 200 | HTTP 200 |
| Backend liveness | HTTP 200 | HTTP 200 |
| Backend readiness | HTTP 503 | HTTP 200 |
| Database-dependent API | HTTP 500 | HTTP 200 |

PostgreSQL was manually restarted.

The API recovered at the two-second polling checkpoint.
The backend container identity and startup timestamp
remained unchanged.

The stored validation task was preserved.

This verifies application reconnection after manual
database restoration. It does not demonstrate automatic
database failover or high availability.

## 8. Issues Identified and Resolved

### Frontend Production Build

Symptom:

The frontend returned HTTP 200 but displayed a blank
page in the browser.

Cause:

The production Vite configuration did not include
the React plugin used by the test configuration.
The browser reported React is not defined.

Resolution:

Added vite.config.js with the React plugin, rebuilt
the frontend image and recreated the frontend service.

The application rendered successfully after the fix.

### Dashboard Card Styling

Symptom:

The In Progress dashboard card was visually clipped.

Cause:

A CSS class name was shared by the dashboard card
variant and the progress bar styling.

Resolution:

Assigned a distinct in-progress card variant and
updated the corresponding CSS selector.

Rebuilt the frontend image and verified all four
dashboard statistics cards.

Neither frontend correction required restarting the
backend or database services.

## 9. Security Controls

Implemented controls include:

- Environment credentials excluded from Git.
- Separate database administrator and application roles.
- Least-privilege application database permissions.
- Parameterized SQL queries.
- Request validation and sanitized error responses.
- Non-root backend container execution.
- Production-only backend dependencies.
- Internal database network.
- Loopback-only frontend port binding.
- SSH local port forwarding for remote browser access.

Dependency audit checks reported no known vulnerabilities
at the time of execution. This does not guarantee that
the application or container images are vulnerability-free.

Dedicated container and supply chain security validation
will be introduced in Phase 4.

## 10. Development Resource Cleanup

Following functional and recovery validation:

- The temporary validation task was deleted.
- The temporary validation project was deleted.
- The original Personal project was retained.
- All three original demonstration tasks were retained.
- Standalone development containers were removed.
- The old standalone development network was removed.
- The baseline frontend image tag was removed.
- The original development database volume was retained.
- The active Compose database volume was retained.

All three long-running Compose services were verified
healthy following cleanup.

## 11. Final Resource Baseline

| Resource | Observed Value |
| --- | --- |
| Memory used | 758 MiB |
| Memory available | 3.1 GiB |
| Root filesystem used | 4.4 GB |
| Root filesystem available | 24 GB |
| Root filesystem utilization | 16% |
| Docker image disk usage | 794.2 MB |
| Remaining projects | 1 |
| Remaining tasks | 3 |

These values represent a point-in-time lab measurement.
They are not production capacity or performance benchmarks.

## 12. Implementation History

| Commit | Description |
| --- | --- |
| a80c6f7 | Import existing TaskFlow frontend |
| c5d875e | Implement backend and PostgreSQL foundation |
| 6d7de08 | Implement projects REST API |
| 26f7b0b | Implement tasks REST API |
| 7e72b4d | Implement Prometheus-compatible backend metrics |
| 76b43a6 | Integrate frontend with backend API |
| 09b6b59 | Containerize and orchestrate with Docker Compose |

## 13. Current Limitations

The application is a controlled lab workload.

Application authentication, public HTTPS, database TLS,
automated backups, high availability and production
secret management are not implemented.

CI/CD, container security scanning, Kubernetes, GitOps,
centralized observability and AWS infrastructure are
planned for subsequent phases.

## 14. Verification Evidence

| No. | Verification | Evidence |
| --- | --- | --- |
| 01 | Original frontend container baseline | [Screenshot](../screenshots/02-application-containerization/01-taskflow-frontend-baseline-verification.png) |
| 02 | Frontend browser verification | [Screenshot](../screenshots/02-application-containerization/02-taskflow-frontend-browser-verification.png) |
| 03 | Backend operational endpoints | [Screenshot](../screenshots/02-application-containerization/03-taskflow-backend-operational-endpoints.png) |
| 04 | Backend database connectivity | [Screenshot](../screenshots/02-application-containerization/04-taskflow-backend-database-connectivity.png) |
| 05 | Standalone database failure and recovery | [Screenshot](../screenshots/02-application-containerization/05-taskflow-database-failure-recovery.png) |
| 06 | Database schema migration | [Screenshot](../screenshots/02-application-containerization/06-taskflow-database-schema-migration.png) |
| 07 | Database seed verification | [Screenshot](../screenshots/02-application-containerization/07-taskflow-database-seed-verification.png) |
| 08 | Database role bootstrap | [Screenshot](../screenshots/02-application-containerization/08-taskflow-database-bootstrap-verification.png) |
| 09 | Projects REST API verification | [Screenshot](../screenshots/02-application-containerization/09-taskflow-projects-api-verification.png) |
| 10 | Tasks REST API verification | [Screenshot](../screenshots/02-application-containerization/10-taskflow-tasks-api-verification.png) |
| 11 | Prometheus-compatible backend metrics | [Screenshot](../screenshots/02-application-containerization/11-taskflow-backend-metrics-verification.png) |
| 12 | Docker Compose deployment | [Screenshot](../screenshots/02-application-containerization/12-taskflow-docker-compose-deployment.png) |
| 13 | Full-stack application dashboard | [Screenshot](../screenshots/02-application-containerization/13-taskflow-full-stack-dashboard.png) |
| 14 | Container recreation and data persistence | [Screenshot](../screenshots/02-application-containerization/14-taskflow-container-recreation-and-data-persistence.png) |
| 15 | Compose database failure and recovery | [Screenshot](../screenshots/02-application-containerization/15-taskflow-database-failure-and-recovery.png) |

## 15. Related Documentation

- [Application architecture](../architecture/taskflow-architecture.md)
- [Reference workload decision](../decisions/001-reference-workload.md)
- [Docker Compose runbook](../runbooks/docker-compose.md)

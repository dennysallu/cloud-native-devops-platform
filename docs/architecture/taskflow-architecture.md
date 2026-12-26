# TaskFlow 2.0 - Application Architecture

## 1. Overview

TaskFlow 2.0 is a full-stack task and project management
application used as the reference workload for the
Cloud-Native DevSecOps and GitOps Platform.

The application provides a realistic workload for
containerization, automated testing, continuous integration,
security scanning, Kubernetes deployment, observability,
scalability and reliability testing.

## 2. Implemented Architecture

~~~mermaid
flowchart TD
    U["Browser / MacBook"]
    T["SSH Local Port Forwarding"]

    U --> T

    subgraph LAB["KodeBox - Docker Compose"]
        subgraph FN["Frontend Network"]
            F["Nginx + React / Port 80"]
        end

        B["Node.js + Express / Port 3000"]

        subgraph DN["Internal Database Network"]
            D["PostgreSQL 17 / Port 5432"]
            BOOT["Database Bootstrap"]
            MIG["Schema Migration"]
            SEED["Demo Data Seed"]
        end

        V[("Persistent PostgreSQL Volume")]

        F -->|"/api/*"| B
        B -->|"SQL / Application Role"| D
        D --- V

        D -.->|"Healthy"| BOOT
        BOOT -.->|"Success"| MIG
        MIG -.->|"Success"| SEED
        SEED -.->|"Success"| B
    end

    T -->|"127.0.0.1:8080"| F
~~~

The backend participates in both application networks.
The frontend does not connect directly to PostgreSQL.

## 3. Technology Stack

| Component | Technology |
| --- | --- |
| Frontend | React 18, Vite 6 |
| Web server | Nginx Alpine |
| Backend | Node.js 22, Express 5 |
| Database | PostgreSQL 17 |
| Input validation | Zod |
| Structured logging | Pino |
| Metrics | Prometheus-compatible client |
| Frontend testing | Vitest, React Testing Library, jsdom |
| Containerization | Docker multi-stage builds |
| Local orchestration | Docker Compose |

## 4. Application Components

### Frontend

The frontend provides a responsive task and project
management interface with:

- Task and project creation, editing and deletion.
- To Do, In Progress and Completed task states.
- Priority and due-date management.
- Server-side searching, filtering, sorting and pagination.
- Workspace and project-level dashboard statistics.
- Loading, validation and error states.

The frontend uses relative API paths and does not contain
database credentials.

Application records are stored in PostgreSQL rather than
browser localStorage.

### Backend

The backend provides REST APIs for project and task
management.

Its responsibilities include:

- Request validation.
- Parameterized database queries.
- Database connection pooling.
- Structured request logging and request identifiers.
- Centralized error handling.
- Operational health and readiness endpoints.
- Prometheus-compatible metrics.
- Graceful process shutdown.

The backend container runs as the non-root node user.

### Database

PostgreSQL stores projects and tasks using a relational
schema with primary keys, foreign keys, constraints,
indexes and timestamp update triggers.

The database initialization workflow consists of:

1. Application role bootstrap.
2. Versioned schema migrations.
3. Demo data seeding.

Migration and seed history are recorded in protected
database metadata tables. Applied SQL files are checked
using SHA-256 checksums.

The application uses a restricted database role rather
than the PostgreSQL administrator account.

## 5. Request Flow

1. The browser connects to the Nginx frontend.
2. Nginx serves the compiled React application.
3. React sends requests to relative /api paths.
4. Nginx forwards API requests to the backend service.
5. Express validates requests and executes database queries.
6. PostgreSQL returns the requested records.
7. The backend returns JSON responses through Nginx.

Docker service discovery resolves internal service names.

Same-origin API routing avoids the need for cross-origin
browser requests in the Compose deployment.

## 6. API and Operational Endpoints

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| /api/projects | GET, POST | List and create projects |
| /api/projects/:id | GET, PATCH, DELETE | Manage a project |
| /api/tasks | GET, POST | List and create tasks |
| /api/tasks/:id | GET, PATCH, DELETE | Manage a task |
| /healthz | GET | Backend process liveness |
| /readyz | GET | Backend database readiness |
| /metrics | GET | Prometheus-compatible metrics |
| /version | GET | Backend application version |

The frontend has its own /healthz endpoint.

Backend operational endpoints are accessed internally
in the current Compose deployment. Nginx exposes the
application API under /api/.

## 7. Network Architecture

| Component | Port | Host Exposure |
| --- | --- | --- |
| Frontend | 80 | 127.0.0.1:8080 |
| Backend | 3000 | Not published |
| PostgreSQL | 5432 | Not published |

Two Docker networks separate frontend communication
from database communication.

The backend connects to both networks. PostgreSQL and
database initialization services use the internal
database network.

Remote browser access during development is provided
through SSH local port forwarding.

## 8. Persistent Storage

PostgreSQL stores its data in the Compose-managed named
volume taskflow_postgres-data.

The volume is retained when Compose containers and
networks are removed using docker compose down without
the volume removal option.

Persistence was verified by recreating the complete
Compose stack and comparing an application record before
and after recreation.

Persistent storage does not replace database backups.

## 9. Reliability and Recovery

The application distinguishes process liveness from
database readiness.

During a simulated PostgreSQL outage:

- Frontend health returned HTTP 200.
- Backend liveness returned HTTP 200.
- Backend readiness returned HTTP 503.
- Database-dependent task requests returned HTTP 500.

After PostgreSQL was manually restored:

- The application API recovered at the two-second
  polling checkpoint in the observed test.
- Backend readiness returned HTTP 200.
- The backend recovered without a container restart.
- The validation task remained intact.

This demonstrates automatic application reconnection
following manual database restoration and local data
persistence, not database high availability or failover.

## 10. Security and Current Limitations

Implemented controls include:

- Non-root backend container execution.
- Restricted application database permissions.
- Parameterized SQL queries and input validation.
- Separate frontend and database networks.
- No published backend or database ports.
- Loopback-only frontend port binding.
- Environment credentials excluded from Git.
- Production-only backend dependencies.

The current application is intended for controlled lab
use. Application authentication, public HTTPS, database
TLS, automated backups, high availability and production
secret management are not yet implemented.

Environment variables are not a substitute for a
dedicated production secrets management solution.

Container image scanning, supply chain verification,
Kubernetes security and AWS integration are planned
for subsequent phases.

## 11. Related Documentation

- [Reference workload decision](../decisions/001-reference-workload.md)
- [Environment baseline](../environment/environment-baseline.md)
- [Docker installation](../environment/docker-setup.md)

# ADR 001 - TaskFlow as the Reference Workload

## Status

Accepted and implemented in Phase 2.

## Context

The Cloud-Native DevSecOps and GitOps Platform requires
an application that supports realistic deployment,
database, security, observability and reliability
scenarios without making application development the
primary objective.

WorldPulse was initially considered as the reference
application. An existing TaskFlow frontend was also
available for reuse.

## Decision

Use TaskFlow 2.0 as the reference workload.

Extend the existing React frontend with a Node.js and
Express REST API backed by PostgreSQL.

Use Nginx for static frontend delivery and same-origin
API reverse proxying.

Use Docker Compose for initial integration and local
operational validation before Kubernetes deployment.

## Rationale

TaskFlow provides:

- A realistic frontend, backend and database architecture.
- Persistent application records.
- Predictable API behavior for automated testing.
- Database initialization and migration scenarios.
- Health, readiness and metrics endpoints.
- Repeatable performance and failure testing scenarios.
- No dependency on external news or weather API keys.
- Compatibility with the available KodeBox resources.

Reusing the existing frontend also avoids starting
application development entirely from scratch.

## Alternatives Considered

| Alternative | Consideration |
| --- | --- |
| WorldPulse | External service dependencies introduce additional variables into repeatable testing |
| Static frontend only | Insufficient for database and backend reliability scenarios |
| Multiple microservices | Additional operational complexity without a demonstrated requirement |
| TaskFlow 2.0 | Provides the required workload with manageable infrastructure complexity |

## Consequences

The platform must manage both application containers
and a persistent database.

Database credentials, migrations, readiness checks,
persistent storage and failure recovery become part
of the deployment lifecycle.

Application development is limited to functionality
needed to support the platform engineering objectives.

The current deployment is a controlled lab workload,
not a publicly accessible production service.

## Future Considerations

Subsequent phases will introduce automated CI,
container security, Kubernetes, Helm, GitOps,
observability, progressive delivery and AWS
infrastructure integration.

Additional application functionality will only be
introduced when required by those platform objectives.

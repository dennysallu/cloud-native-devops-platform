# TaskFlow 2.0 - Frontend

A responsive React and Vite task and project management
frontend backed by a Node.js REST API and PostgreSQL.

This application serves as the reference workload for
the Cloud-Native DevOps Platform.

## Features

- Project creation, editing and deletion.
- Task creation, editing and deletion.
- To Do, In Progress and Completed task states.
- High, Medium and Low priorities.
- Optional due dates and overdue indicators.
- Server-side search, filtering and sorting.
- Pagination.
- Workspace and project dashboard statistics.
- Responsive layout.
- Loading, validation and error states.

## Technology Stack

- React 18.
- Vite 6.
- Lucide React.
- Native Fetch API.
- Vitest and React Testing Library.
- Nginx.
- Docker multi-stage builds.

## Development and Testing

Node.js 22 and npm are recommended.

From the frontend directory, install dependencies:

~~~bash
npm ci
~~~

Run automated tests:

~~~bash
npm test
~~~

Run tests in watch mode:

~~~bash
npm run test:watch
~~~

Build the production application:

~~~bash
npm run build
~~~

The generated static assets are stored in dist/.

The Vite development server can be started using:

~~~bash
npm run dev
~~~

The frontend requires a working backend API.
Standalone Vite development requires additional
API proxy configuration or an equivalent same-origin
development setup.

The Docker Compose deployment is the recommended
method for full-stack integration testing.

## API Integration

The frontend communicates with the backend using
relative API paths.

| Endpoint | Purpose |
| --- | --- |
| /api/projects | Project management |
| /api/tasks | Task management |

Nginx serves the production frontend and forwards
API requests to the backend service.

Database credentials are not required by the frontend.

## Data Persistence

Unlike the original TaskFlow application, version 2.0
does not use browser localStorage for task persistence.

Application records are stored in PostgreSQL through
the backend REST API.

Existing browser-local records from the original
application are not automatically migrated.

## Container Deployment

The frontend Dockerfile uses:

1. Node.js 22 Alpine for dependency installation
   and the production build.
2. Nginx Alpine for serving compiled static assets
   and reverse proxying API requests.

The frontend listens on port 80 inside its container.

Docker Compose publishes it on 127.0.0.1:8080
on the Docker host.

## Related Documentation

- [Main project README](../../README.md)
- [Application architecture](../../docs/architecture/taskflow-architecture.md)
- [Implementation and validation](../../docs/application/taskflow-implementation.md)
- [Docker Compose runbook](../../docs/runbooks/docker-compose.md)

# Cloud-Native DevOps Platform

A hands-on cloud-native DevSecOps and GitOps platform project
focused on building a secure, automated, observable, and reliable
application delivery lifecycle.

## Project Status

**Status:** In Progress

The platform is being implemented incrementally, starting with
the development environment and progressing toward automated
application delivery on Kubernetes and AWS.

**Latest Milestone:** Phase 1 - Initial Environment Setup

**Next Phase:** Application Preparation and Containerization

### Implemented and Verified

- Linux development environment provisioning and system updates.
- Essential Linux development and troubleshooting utilities.
- Git configuration and GitHub repository initialization.
- Repository-scoped SSH authentication.
- Docker Engine, Docker Compose and Docker Buildx installation.
- Container execution and network connectivity validation.
- Environment baseline documentation and verification evidence.

The remaining platform capabilities are planned for subsequent
implementation phases.

## Project Overview

This project demonstrates the design and implementation of a
cloud-native application delivery platform using modern DevOps,
DevSecOps, and GitOps practices.

The platform will use WorldPulse, a full-stack web application,
as the reference workload to demonstrate the application
lifecycle from source code to deployment and operations.

## Project Objectives

- Containerize and deploy a full-stack application.
- Automate infrastructure provisioning using Infrastructure as Code.
- Implement continuous integration and automated testing.
- Integrate security scanning into the delivery pipeline.
- Deploy and manage applications on Kubernetes using Helm.
- Implement declarative application delivery using GitOps.
- Establish monitoring, logging, and distributed tracing.
- Demonstrate scalability, reliability, and automated recovery.
- Apply cloud security and cost optimization best practices.
- Maintain reproducible technical documentation and runbooks.

## Planned Technology Stack

| Category | Technologies |
| --- | --- |
| Application | React, Node.js, Express, PostgreSQL |
| Version Control | Git, GitHub |
| Containerization | Docker, Docker Compose |
| Container Registry | GitHub Container Registry, Amazon ECR |
| Infrastructure as Code | Terraform |
| Container Orchestration | Kubernetes, K3s, Amazon EKS |
| Application Packaging | Helm |
| CI/CD | GitHub Actions |
| GitOps | Argo CD |
| Progressive Delivery | Argo Rollouts |
| Security | Trivy, Gitleaks, Cosign, Kyverno |
| Monitoring | Prometheus, Grafana |
| Logging | Loki |
| Distributed Tracing | OpenTelemetry, Tempo |
| Performance Testing | k6 |
| Automation | Bash, Python |
| Cloud Platform | AWS |

The technology stack may evolve based on implementation
requirements, resource availability, and architectural decisions.

## Planned Architecture

The platform will follow a layered application delivery model:

1. Source code management using Git and GitHub.
2. Continuous integration, testing, and security scanning.
3. Container image build and registry publication.
4. Infrastructure provisioning using Terraform.
5. Kubernetes application deployment using Helm and GitOps.
6. Monitoring, logging, tracing, and operational validation.

Detailed architecture diagrams and design decisions will be
maintained in the documentation directory.

## Repository Structure

| Directory | Purpose |
| --- | --- |
| .github/workflows/ | CI/CD workflow definitions |
| app/ | Application source code |
| infrastructure/ | Infrastructure as Code |
| kubernetes/ | Kubernetes resource manifests |
| helm/ | Helm charts |
| gitops/ | GitOps deployment configurations |
| observability/ | Monitoring, logging, and tracing |
| security/ | Security policies and configurations |
| scripts/ | Automation and operational scripts |
| tests/ | Automated tests |
| docs/ | Architecture, runbooks, and implementation evidence |
| docs/environment/ | Environment setup guides and configuration baseline |
| docs/screenshots/ | Implementation and verification screenshots |

## Implementation Roadmap

- [x] Phase 1: Initial environment setup
- [ ] Phase 2: Application preparation and containerization
- [ ] Phase 3: Continuous integration
- [ ] Phase 4: Container security and supply chain security
- [ ] Phase 5: Kubernetes deployment
- [ ] Phase 6: Helm application packaging
- [ ] Phase 7: GitOps continuous delivery
- [ ] Phase 8: Observability
- [ ] Phase 9: Progressive delivery and scalability
- [ ] Phase 10: Reliability and recovery testing
- [ ] Phase 11: AWS infrastructure integration
- [ ] Phase 12: Final validation and documentation

## Development Environment

Initial implementation and testing are performed in a Linux-based
lab environment before progressing to cloud infrastructure.

| Component | Configuration |
| --- | --- |
| Lab Environment | KodeBox |
| Hostname | devops-lab |
| Operating System | Ubuntu 24.04.5 LTS |
| Architecture | x86_64 |
| CPU | 2 logical CPUs |
| Memory | 3.8 GiB usable RAM |
| Root Filesystem | 29 GiB |
| Git | 2.43.0 |
| Docker Engine | 29.10.2 |
| Docker Compose | 5.8.1 |
| Docker Buildx | 0.39.1 |
| Version Control | Git and GitHub |
| Repository Authentication | Repository-scoped SSH deploy key |

These values represent the verified Phase 1 environment
baseline. Configuration and software versions may change
as the project progresses.

See the [Environment Baseline](docs/environment/environment-baseline.md)
for detailed configuration and validation results.

## Security Principles

- Least-privilege access.
- No hardcoded credentials or secrets.
- Infrastructure and configuration version control.
- Automated security validation.
- Secure container image management.
- Reproducible and auditable deployments.

## Documentation

### Phase 1 - Environment Setup

| Document | Description |
| --- | --- |
| [Linux Development Environment Setup](docs/environment/linux-setup.md) | Environment provisioning, operating system updates, kernel verification and essential utilities |
| [Git and GitHub Environment Setup](docs/environment/git-github-setup.md) | Git configuration, SSH authentication, repository initialization and version control workflow |
| [Docker Installation and Configuration](docs/environment/docker-setup.md) | Docker installation, service configuration, functional testing and cleanup |
| [Environment Baseline](docs/environment/environment-baseline.md) | Consolidated infrastructure, software, security and operational baseline |
| [Verification Screenshots](docs/screenshots/01-environment-setup/) | Seven screenshots documenting environment setup and validation |

### Planned Documentation

As implementation progresses, additional documentation will include:

- Architecture diagrams
- Architecture Decision Records (ADRs)
- Implementation guides
- Operational runbooks
- Troubleshooting procedures
- Security considerations
- Cost management and cleanup procedures
- Implementation and verification screenshots

## Author

**Denny Sallu**

Cloud and DevOps Engineering Portfolio Project

# Development Environment Baseline

## 1. Overview

This document establishes the initial development
environment baseline for the Cloud-Native DevOps
Platform project.

It consolidates the verified infrastructure resources,
operating system configuration, installed software,
version control configuration, security considerations
and operational readiness established during Phase 1.

The baseline provides a reference point for subsequent
implementation, troubleshooting and capacity planning.

| Parameter | Value |
|---|---|
| Project | Cloud-Native DevOps Platform |
| Environment Type | Development and testing |
| Baseline Date | December 23, 2026 (UTC) |
| Baseline Version | 1.0 |
| Project Phase | Phase 1 - Initial Environment Setup |
| Maintainer | Denny Sallu |

## 2. Development Environment Architecture

The initial development workflow consists of a local
workstation, a dedicated Linux development server and
a remote GitHub repository.

```mermaid
flowchart LR
    A["Local Workstation<br/>MacBook"] -->|Terminal access| B["KodeBox<br/>Ubuntu Linux"]
    B --> C["Git"]
    B --> D["Docker Engine"]
    D --> E["containerd / runc"]
    C -->|SSH push and pull| F["GitHub Repository"]
    D -->|Image pulls| G["Docker Hub"]
```

The development server is used for hands-on
implementation and testing.

GitHub provides remote version control and project
documentation hosting.

Kubernetes, CI/CD pipelines, GitOps controllers and
AWS infrastructure are planned for subsequent phases
and are not part of the current deployed environment.

## 3. Infrastructure Baseline

| Parameter | Verified Configuration |
|---|---|
| Hosting Platform | KodeKloud KodeBox |
| Hostname | devops-lab |
| Environment | Dedicated development server |
| Processor | Intel Xeon CPU @ 2.20 GHz |
| Logical CPUs | 2 |
| Architecture | x86_64 / amd64 |
| Hypervisor | KVM |
| Total Memory | 3.8 GiB |
| Root Filesystem Capacity | 29 GiB |
| Swap | Not configured |
| Automatic Deletion | Disabled |

The reported CPU and memory configuration represents
the resources exposed to the virtual machine.

The environment is intended for development and
functional testing rather than production workloads.

## 4. Operating System Baseline

| Parameter | Verified Configuration |
|---|---|
| Distribution | Ubuntu |
| Release | 24.04.5 LTS |
| Release Codename | noble |
| Initial Kernel | 7.0.0-1021-gcp |
| Current Kernel | 7.0.0-1022-gcp |
| Package Manager | APT |
| Service Manager | systemd |
| Development User | kk_user |
| Administrative Access | sudo |
| System State | Running |
| Failed Systemd Units | 0 |

Available standard operating system updates were
applied, and the updated kernel was activated through
a controlled reboot.

Ubuntu Pro extended security updates were not enabled
during this setup.

## 5. Installed Software Inventory

### Core Components

| Component | Verified Version |
|---|---|
| Git | 2.43.0 |
| Docker Client | 29.10.2 |
| Docker Engine | 29.10.2 |
| Docker API | 1.57 |
| Docker Compose | 5.8.1 |
| Docker Buildx | 0.39.1 |
| containerd | 2.4.3 |
| runc | 1.5.3 |
| docker-init | 0.19.0 |

### Essential Linux Packages

The following packages were verified as installed:

- curl
- wget
- ca-certificates
- gnupg
- unzip
- zip
- jq
- tree
- vim
- nano
- htop
- net-tools
- dnsutils
- lsb-release
- bash-completion

These utilities support system administration,
network troubleshooting, automation and application
development activities.

Software versions represent the verified baseline
and may change during future maintenance activities.

## 6. Docker Configuration Baseline

| Parameter | Verified Configuration |
|---|---|
| Installation Source | Official Docker APT repository |
| Docker Repository Distribution | noble |
| Docker Repository Component | stable |
| Storage Driver | overlayfs |
| Cgroup Driver | systemd |
| Cgroup Version | 2 |
| Docker Root Directory | /var/lib/docker |
| Docker API Socket | /run/docker.sock |
| Daemon Mode | Rootful |
| Development User Access | docker group membership |

### Service Configuration

| Systemd Unit | Current State | Startup State |
|---|---|---|
| docker.service | Active | Enabled |
| containerd.service | Active | Enabled |
| docker.socket | Active | Enabled |

### Resource Inventory

| Resource | Count |
|---|---|
| Containers | 0 |
| Images | 0 |
| Local Volumes | 0 |
| Build Cache Entries | 0 |
| Default Networks | 3 |

The temporary containers and images used during
functional testing were removed.

The standard bridge, host and none networks were
retained.

## 7. Version Control Baseline

| Parameter | Configuration |
|---|---|
| Version Control System | Git |
| Remote Hosting | GitHub |
| Repository Owner | dennysallu |
| Repository Name | cloud-native-devops-platform |
| Repository Visibility | Public |
| Default Branch | main |
| Remote Name | origin |
| Authentication | Repository-scoped SSH deploy key |
| Deploy Key Access | Read and write |
| Commit Identity | Denny Sallu |
| Commit Email | GitHub noreply address |
| Commit Convention | Conventional Commits style |

Repository URL:

https://github.com/dennysallu/cloud-native-devops-platform

Local project directory:

```text
/home/kk_user/projects/cloud-native-devops-platform
```

### Repository State at Baseline Capture

| Parameter | Result |
|---|---|
| Current Branch | main |
| Upstream Branch | origin/main |
| Working Tree | Clean |
| Unpublished Commits | 0 |
| Verified Commit Count | 2 |
| Latest Verified Commit | 2c30080 |

The repository state was captured before creating the
remaining Phase 1 documentation and evidence files.

It represents a historical baseline rather than the
current repository state after subsequent commits.

## 8. Resource Utilization Baseline

Resource utilization was recorded during the initial
environment verification and again after completing
operating system, Git and Docker configuration.

| Parameter | Initial | Final Baseline |
|---|---|---|
| Total Memory | 3.8 GiB | 3.8 GiB |
| Used Memory | 498 MiB | 589 MiB |
| Available Memory | 3.3 GiB | 3.2 GiB |
| Root Filesystem | 29 GiB | 29 GiB |
| Used Disk Space | 2.1 GiB | 3.1 GiB |
| Available Disk Space | 26 GiB | 25 GiB |
| Disk Utilization | 8% | 11% |
| Swap | None | None |

Final measurement timestamp:

December 23, 2026, 21:40:58 UTC.

The final baseline was captured with no application
containers running.

Resource utilization is a point-in-time measurement
and will vary with workload activity.

## 9. Functional Validation Results

| Validation Activity | Result |
|---|---|
| Operating System Identification | Passed |
| CPU and Memory Verification | Passed |
| Storage Verification | Passed |
| Administrative Access | Passed |
| Standard Package Updates | Passed |
| Updated Kernel Activation | Passed |
| Package Integrity Check | Passed |
| Systemd Health Verification | Passed |
| Essential Utility Verification | Passed |
| Git Installation Verification | Passed |
| Git Identity Configuration | Passed |
| GitHub SSH Authentication | Passed |
| Initial Repository Push | Passed |
| Local and Remote Commit Synchronization | Passed |
| Docker Client and Daemon Communication | Passed |
| Docker Access Without sudo | Passed |
| Docker Hub Image Download | Passed |
| Hello World Container Execution | Passed |
| Nginx Container Startup | Passed |
| Published Port Connectivity | HTTP 200 |
| Container Outbound HTTPS Connectivity | Passed |
| Nginx Configuration Validation | Passed |
| Temporary Resource Cleanup | Passed |
| GitHub HTTPS Connectivity | HTTP 200 |

These results validate the tested functionality of
the development environment.

They do not constitute a comprehensive security,
performance or production readiness assessment.

## 10. Security Baseline

The following security practices were established:

- Standard operating system updates were applied.
- Docker was installed using its official APT
  repository and repository signing key.
- Administrative operations were performed using sudo.
- GitHub authentication uses a repository-scoped
  SSH deploy key instead of an account-wide SSH key.
- SSH host key verification was retained.
- Private SSH key permissions were verified.
- Git commits use a GitHub noreply email address.
- Repository exclusions were configured using
  a project-level .gitignore file.
- Temporary Nginx testing used a loopback-only
  published port.
- Temporary Docker resources were removed using
  targeted cleanup commands.
- Documentation is reviewed before publication.

### Security Limitations

- Docker group membership grants root-equivalent
  access to the development user.
- Docker is operating in rootful mode.
- The deploy key has repository write access.
- Ubuntu Pro extended security updates were not enabled.
- Automated secret scanning is not yet implemented.
- Container image vulnerability scanning is not yet
  implemented.
- Automated repository protection and pull request
  checks have not yet been configured.

These limitations are recorded explicitly and will
be addressed or reassessed where appropriate during
subsequent implementation phases.

## 11. Operational Constraints and Observations

| Constraint or Observation | Operational Consideration |
|---|---|
| 2 logical CPUs | Monitor concurrent builds and workloads |
| 3.8 GiB memory | Introduce platform components incrementally |
| No swap | Monitor memory pressure and OOM events |
| 29 GiB root filesystem | Monitor images, logs and build cache |
| Hosted lab environment | Maintain important project files in GitHub |
| Public repository | Review all files before publication |
| Write-enabled deploy key | Revoke when access is no longer required |
| Docker nftables log observation | Inspect complete logs if networking issues occur |

The earlier Docker nftables log messages did not
prevent successful container execution or networking.

The exact cause of those messages was not established.

The available development resources may be insufficient
for running all planned Kubernetes, GitOps and
observability components simultaneously.

Capacity will be reassessed before introducing
resource-intensive workloads.

## 12. Environment Readiness

| Capability | Current Status |
|---|---|
| Linux Administration | Ready |
| Git Version Control | Ready |
| GitHub Repository Access | Ready |
| Docker Containerization | Ready |
| Docker Compose | Installed; application testing pending |
| Docker Buildx | Installed; application builds pending |
| Application Preparation | Next Phase |
| Continuous Integration | Planned |
| Container Security | Planned |
| Kubernetes | Planned |
| Helm | Planned |
| GitOps | Planned |
| Observability | Planned |
| Progressive Delivery | Planned |
| Reliability Testing | Planned |
| AWS Infrastructure | Planned |

The environment is ready to begin application
preparation and containerization.

Readiness for later project phases will be assessed
against their specific technical and resource
requirements.

## 13. Standard Environment Health Checks

The following commands can be used to reassess the
development environment before starting new work.

### System Health

```bash
hostname
uname -r
free -h
df -h /
systemctl is-system-running
systemctl --failed --no-pager
```

### Docker Health

```bash
docker version
docker compose version
docker buildx version

systemctl is-active docker containerd docker.socket

docker system df
```

### Repository Health

```bash
cd ~/projects/cloud-native-devops-platform

git status
git branch -vv
git remote -v
git log -5 --oneline
```

### External Connectivity

```bash
curl -sS -o /dev/null \
  -w "GitHub HTTP Status: %{http_code}\n" \
  https://github.com
```

Review any unexpected changes before proceeding
with additional implementation activities.

## 14. Verification Evidence

The following screenshot inventory was established
during the environment setup activities.

| Evidence File | Purpose |
|---|---|
| [01-linux-environment-verification.png](../screenshots/01-environment-setup/01-linux-environment-verification.png) | Initial environment verification |
| [02-linux-system-update-verification.png](../screenshots/01-environment-setup/02-linux-system-update-verification.png) | System updates and kernel activation |
| [03-essential-linux-utilities-verification.png](../screenshots/01-environment-setup/03-essential-linux-utilities-verification.png) | Essential package verification |
| [04-git-installation-and-configuration.png](../screenshots/01-environment-setup/04-git-installation-and-configuration.png) | Git installation and identity configuration |
| [05-github-ssh-authentication-verification.png](../screenshots/01-environment-setup/05-github-ssh-authentication-verification.png) | SSH authentication verification |
| [06-github-repository-initialization.png](../screenshots/01-environment-setup/06-github-repository-initialization.png) | Initial remote repository verification |
| [07-docker-installation-verification.png](../screenshots/01-environment-setup/07-docker-installation-verification.png) | Docker installation and functional testing |

Evidence directory:

`docs/screenshots/01-environment-setup/`

All seven screenshots have been reviewed and published
to the project repository. Their PNG formats and local
contents were verified against the remote-tracking commit.

## 15. Related Documentation

Detailed implementation procedures are maintained
in the following documents:

- [Linux Development Environment Setup](linux-setup.md)
- [Git and GitHub Environment Setup](git-github-setup.md)
- [Docker Engine Installation and Configuration](docker-setup.md)

## 16. Baseline Maintenance

This document records the initial environment
configuration established during Phase 1.

Significant changes to infrastructure capacity,
operating system versions, container runtime
configuration or development tooling should be
documented as the project progresses.

Historical measurements must not be interpreted
as current live system metrics.

Configuration changes should be reviewed and
tracked through Git commits.

## 17. Conclusion

The initial Linux, Git, GitHub and Docker development
environment has been successfully established and
functionally validated.

No blocking functional issues were identified during
the consolidated environment verification.

The environment provides a foundation for Phase 2:
Application Preparation and Containerization.

The environment verification evidence has been reviewed,
published and synchronized with the local repository.
Final documentation review and repository validation
complete the Phase 1 environment setup process.

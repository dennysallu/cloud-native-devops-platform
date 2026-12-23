# Docker Engine Installation and Configuration

## 1. Overview

Docker Engine was installed and configured on the development
server to provide the containerization foundation for the
Cloud-Native DevOps Platform project.

Docker will be used to build, test, package and run application
containers before deployment to Kubernetes.

## 2. Environment

| Parameter | Value |
|---|---|
| Environment | KodeKloud KodeBox |
| Hostname | devops-lab |
| Operating System | Ubuntu 24.04.5 LTS |
| Architecture | x86_64 / amd64 |
| CPU | 2 logical CPUs |
| Memory | 3.8 GiB |
| Root Filesystem | 29 GiB |
| Installation Date | 2026-12-23 (UTC) |
| Installation Method | Official Docker APT repository |

## 3. Installation Objectives

- Install Docker Engine and the required CLI components.
- Configure Docker services for automatic startup.
- Enable Docker CLI access for the development user.
- Verify container image downloading and execution.
- Validate container networking and published ports.
- Establish a clean and documented environment baseline.

## 4. Pre-installation Verification

Check for existing Docker installations and potentially
conflicting container runtime packages.

```bash
command -v docker
command -v containerd
command -v runc

dpkg -l | grep -E 'docker|containerd|runc'

systemctl list-unit-files | grep -E 'docker|containerd'
```

No existing Docker installation or conflicting runtime
packages were detected during the initial checks.

## 5. Installation Prerequisites

Update the APT package index and install the required
utilities.

```bash
sudo apt update

sudo apt install -y ca-certificates curl

sudo install -m 0755 -d /etc/apt/keyrings
```

The required packages were already available on the server.

## 6. Configure the Docker GPG Key

Download the official Docker repository signing key.

```bash
sudo curl -fsSL \
  https://download.docker.com/linux/ubuntu/gpg \
  -o /etc/apt/keyrings/docker.asc

sudo chmod a+r /etc/apt/keyrings/docker.asc
```

Inspect the downloaded key.

```bash
gpg --show-keys --with-fingerprint \
  /etc/apt/keyrings/docker.asc
```

Observed signing key fingerprint:

```text
9DC8 5822 9FC7 DD38 854A E2D8 8D81 803C 0EBF CD88
```

The signing key is used by APT to authenticate repository
metadata. For a new installation, verify the current key
against a trusted Docker source.

## 7. Configure the Official Docker Repository

Create the Docker APT repository configuration using the
Ubuntu release codename and system architecture.

```bash
sudo tee /etc/apt/sources.list.d/docker.sources \
  > /dev/null <<REPO
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
REPO
```

The resulting repository configuration uses:

| Parameter | Value |
|---|---|
| Repository | download.docker.com/linux/ubuntu |
| Distribution | noble |
| Component | stable |
| Architecture | amd64 |
| Signing Key | /etc/apt/keyrings/docker.asc |

Refresh the package index and verify package availability.

```bash
sudo apt update

apt-cache policy docker-ce docker-ce-cli \
  containerd.io docker-buildx-plugin \
  docker-compose-plugin
```

All required packages were available from the official
Docker stable repository.

## 8. Install Docker Engine and Plugins

```bash
sudo apt install -y \
  docker-ce \
  docker-ce-cli \
  containerd.io \
  docker-buildx-plugin \
  docker-compose-plugin
```

### Installed Packages

| Package | Purpose |
|---|---|
| docker-ce | Docker Engine daemon |
| docker-ce-cli | Docker command-line client |
| containerd.io | Container runtime management |
| docker-buildx-plugin | Advanced container image builds |
| docker-compose-plugin | Multi-container application management |
| docker-ce-rootless-extras | Supporting utilities for rootless Docker |
| pigz | Parallel gzip compression |

The final two packages were installed automatically by APT.

Installation results:

- Packages installed: 7
- Download size: 94.3 MB
- Additional disk space: 379 MB
- Installation errors: None reported

The installation selected the available stable package
versions at the time of execution. Future installations
may resolve to different versions.

## 9. Verify Docker Services

```bash
sudo systemctl status docker --no-pager

sudo systemctl status containerd --no-pager

sudo systemctl status docker.socket --no-pager

systemctl is-enabled docker containerd docker.socket

systemctl is-active docker containerd docker.socket
```

### Verified Service Configuration

| Systemd Unit | Current State | Startup State |
|---|---|---|
| docker.service | Active | Enabled |
| containerd.service | Active | Enabled |
| docker.socket | Active | Enabled |

Docker daemon and BuildKit initialization completed
successfully.

The Docker API socket was available at:

```text
/run/docker.sock
```

## 10. Configure Docker Access

### Inspect Existing Permissions

```bash
whoami

id

getent group docker

ls -l /var/run/docker.sock

docker ps
```

The development user initially received a permission denied
error because the account was not a member of the Docker
group.

The Docker socket was owned by root and the docker group,
with permissions set to 0660.

### Configure Group Membership

```bash
sudo usermod -aG docker "$USER"

getent group docker

id "$USER"
```

Activate the updated group membership in a new shell.

```bash
newgrp docker
```

Verify access.

```bash
whoami
id
groups
docker ps
```

Docker CLI access without sudo was successfully verified.

### Security Considerations

- Docker group membership provides root-equivalent access
  to the host.
- This configuration is intended for the dedicated
  development environment.
- Docker socket permissions were not weakened.
- The Docker daemon continues to run with root privileges.
- This configuration is not rootless Docker.
- Production access must be restricted to authorized users.

A fresh login session loads the updated supplementary
group membership without requiring newgrp.

## 11. Verify Component Versions

```bash
docker version

docker compose version

docker buildx version

containerd --version

runc --version
```

### Verified Versions

| Component | Version |
|---|---|
| Docker Client | 29.10.2 |
| Docker Engine | 29.10.2 |
| Docker API | 1.57 |
| Docker Compose | 5.8.1 |
| Docker Buildx | 0.39.1 |
| containerd | 2.4.3 |
| runc | 1.5.3 |
| docker-init | 0.19.0 |

Docker client-server communication was successfully
verified.

## 12. Functional Testing

### 12.1 Hello World Container

```bash
docker run hello-world
```

The image was successfully downloaded from Docker Hub,
and the container executed and exited successfully.

Observed output:

```text
Hello from Docker!
This message shows that your installation appears to be working correctly.
```

Image digest observed during testing:

```text
sha256:8c1bdbe92e92a6c632bd8ece95b3547a40c7607df1e44fd91f649a030a4abdd1
```

### 12.2 Nginx Container

Deploy a temporary Nginx container.

```bash
docker run -d \
  --name nginx-test \
  -p 127.0.0.1:8080:80 \
  nginx:alpine
```

Verify the container and image inventory.

```bash
docker ps

docker ps -a

docker images
```

The Nginx container started successfully.

The published port was restricted to the host loopback
interface to avoid unnecessary external exposure.

The mutable image tags used during these temporary tests
are not intended as a production image versioning strategy.

### 12.3 Container Networking

```bash
curl -I http://127.0.0.1:8080

docker port nginx-test

docker inspect --format \
  '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' \
  nginx-test

docker exec nginx-test nginx -t

docker exec nginx-test wget -q -O /dev/null \
  -T 10 https://example.com \
  && echo "Container outbound connectivity: PASS"
```

### Verified Test Results

| Test | Result |
|---|---|
| Docker Hub image pull | Passed |
| Hello World execution | Passed |
| Nginx container startup | Passed |
| HTTP connectivity | HTTP 200 OK |
| Nginx version | 1.31.11 |
| Published Port | 127.0.0.1:8080 to 80/tcp |
| Observed Container IP | 172.17.0.2 |
| Nginx configuration validation | Passed |
| Container DNS resolution | Passed |
| Outbound HTTPS connectivity | Passed |

The container IP address was dynamically allocated and
may differ during subsequent deployments.

## 13. Temporary Resource Cleanup

Stop the running test container.

```bash
docker stop nginx-test
```

Verify that both test containers have stopped.

```bash
docker ps
docker ps -a
```

Remove the test containers.

```bash
docker rm nginx-test gifted_dewdney
```

The name gifted_dewdney was automatically assigned to
the Hello World container during this installation.
Use the actual container name when repeating the procedure.

Remove the temporary test images.

```bash
docker rmi hello-world:latest nginx:alpine
```

Verify the remaining Docker resources.

```bash
docker ps -a
docker images
docker volume ls
docker network ls
docker system df
```

### Final Resource Inventory

| Resource | Count |
|---|---|
| Containers | 0 |
| Images | 0 |
| Local Volumes | 0 |
| Build Cache Entries | 0 |
| Default Networks | 3 |

The standard bridge, host and none networks were retained.

Targeted resource removal was used instead of broad
pruning commands to avoid deleting unrelated resources.

## 14. Final Docker Configuration Baseline

```bash
docker info --format 'Server Version: {{.ServerVersion}}
Storage Driver: {{.Driver}}
Cgroup Driver: {{.CgroupDriver}}
Cgroup Version: {{.CgroupVersion}}
Operating System: {{.OperatingSystem}}
Architecture: {{.Architecture}}
Docker Root Directory: {{.DockerRootDir}}
Containers: {{.Containers}}
Images: {{.Images}}'
```

### Observed Configuration

| Parameter | Value |
|---|---|
| Server Version | 29.10.2 |
| Storage Driver | overlayfs |
| Cgroup Driver | systemd |
| Cgroup Version | 2 |
| Operating System | Ubuntu 24.04.5 LTS |
| Architecture | x86_64 |
| Docker Root Directory | /var/lib/docker |
| Containers | 0 |
| Images | 0 |

The default Docker configuration was retained.

## 15. Final System Health

```bash
systemctl is-system-running

systemctl --failed --no-pager

systemctl is-active docker containerd docker.socket

free -h

df -h /

git status
```

### Verified System Baseline

| Parameter | Result |
|---|---|
| System State | Running |
| Failed Systemd Units | 0 |
| Total Memory | 3.8 GiB |
| Used Memory | 636 MiB |
| Available Memory | 3.2 GiB |
| Swap | Not configured |
| Root Filesystem | 29 GiB |
| Used Disk Space | 3.1 GiB |
| Available Disk Space | 25 GiB |
| Disk Utilization | 11% |
| Git Branch | main |
| Git Working Tree | Clean before documentation changes |

Resource utilization represents a point-in-time
measurement and will vary with workload activity.

## 16. Observations and Troubleshooting

During Docker daemon initialization, informational log
entries concerning the deletion of nftables IPv4 and
IPv6 rules contained error details.

The original service status output truncated these details,
so the exact cause was not established.

Docker subsequently completed initialization successfully.

Functional testing confirmed:

- Successful container startup.
- Working published port connectivity.
- Successful container DNS resolution.
- Successful outbound HTTPS connectivity.

No firewall or Docker networking configuration changes
were required for the tested functionality.

If networking issues occur later, inspect the complete
service logs before making configuration changes.

```bash
sudo journalctl -u docker --no-pager -n 100

sudo journalctl -u containerd --no-pager -n 100
```

## 17. Operational Considerations

- Docker and containerd remain active and enabled.
- Temporary test containers and images have been removed.
- Default Docker networks have been retained.
- Resource usage must be monitored as Kubernetes and
  observability components are introduced.
- The 4 GB development environment may require resource
  optimization or additional capacity for larger workloads.
- Production image versions should be explicitly controlled.
- Credentials and sensitive configuration must not be
  committed to the project repository.

## 18. Verification Evidence

Screenshot captured during functional testing:

[Docker installation and functional testing](../screenshots/01-environment-setup/07-docker-installation-verification.png)

The screenshot has been reviewed and published to the
project repository. Its local copy was verified against
the remote-tracking commit.

It demonstrates:

- Installed Docker component versions.
- Active and enabled Docker services.
- Development user group membership.
- Successful container execution.
- HTTP and outbound network connectivity.
- Docker image inventory before cleanup.

## 19. References

- [Docker Engine installation on Ubuntu](https://docs.docker.com/engine/install/ubuntu/)
- [Docker Linux post-installation steps](https://docs.docker.com/engine/install/linux-postinstall/)
- [Docker networking](https://docs.docker.com/engine/network/)
- [Docker Compose](https://docs.docker.com/compose/)
- [Docker Build](https://docs.docker.com/build/)

## 20. Completion Status

Docker Engine installation, configuration, functional
testing and temporary resource cleanup have been
successfully completed.

The environment is ready for the application preparation
and containerization phase.

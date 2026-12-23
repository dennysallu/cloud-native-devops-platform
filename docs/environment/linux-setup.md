# Linux Development Environment Setup

## 1. Overview

This document describes the provisioning, preparation
and validation of the Linux development environment for
the Cloud-Native DevOps Platform project.

The environment provides a foundation for containerization,
automation, Kubernetes, infrastructure as code and
continuous integration and delivery activities.

## 2. Environment Selection

KodeKloud KodeBox was selected as the initial development
environment to provide a dedicated Linux server for
hands-on implementation and testing.

A standard Ubuntu image was selected instead of a
preconfigured DevOps environment to allow installation
and configuration of the required components from scratch.

### Provisioning Configuration

| Parameter | Value |
|---|---|
| Platform | KodeKloud KodeBox |
| Hostname | devops-lab |
| Operating System | Ubuntu 24.04.5 LTS |
| Architecture | x86_64 |
| Logical CPUs | 2 |
| Memory | 3.8 GiB |
| Root Filesystem | 29 GiB |
| Hypervisor | KVM |
| Development User | kk_user |
| Automatic Deletion | Disabled |

## 3. Initial Environment Verification

Verify the operating system and kernel.

```bash
cat /etc/os-release
uname -r
uname -m
```

Inspect CPU, memory and storage resources.

```bash
lscpu
free -h
df -h
```

Verify external connectivity.

```bash
curl -sS -o /dev/null \
  -w "HTTP Status: %{http_code}\n" \
  https://github.com
```

Verify administrative access.

```bash
sudo whoami
```

### Initial Verification Results

| Parameter | Result |
|---|---|
| Operating System | Ubuntu 24.04.5 LTS |
| Initial Kernel | 7.0.0-1021-gcp |
| Architecture | x86_64 |
| Processor | Intel Xeon CPU @ 2.20 GHz |
| Logical CPUs | 2 |
| Total Memory | 3.8 GiB |
| Used Memory | 498 MiB |
| Available Memory | 3.3 GiB |
| Swap | Not configured |
| Root Filesystem | 29 GiB |
| Used Disk Space | 2.1 GiB |
| Available Disk Space | 26 GiB |
| Disk Utilization | 8% |
| GitHub Connectivity | HTTP 200 |
| Administrative Access | Verified |

CPU information represents the resources exposed to the
virtual machine and does not necessarily describe the
physical host configuration.

## 4. Operating System Updates

Refresh the APT package index.

```bash
sudo apt update
```

Review available package updates.

```bash
apt list --upgradable
```

Simulate the upgrade before applying changes.

```bash
sudo apt upgrade --simulate
```

### Upgrade Assessment

| Parameter | Result |
|---|---|
| Packages to Upgrade | 74 |
| New Packages | 6 |
| Packages to Remove | 0 |
| Packages Held Back | 0 |
| Standard LTS Security Updates | 57 |

The simulation was reviewed before proceeding with
the actual upgrade.

Apply the available package updates.

```bash
sudo apt upgrade
```

The package upgrade completed successfully.

Ubuntu also reported additional security updates
available through Ubuntu Pro ESM Apps for certain
Python-related packages.

Ubuntu Pro was not enabled as part of this setup.
Therefore, completion of the standard package upgrade
does not imply that all possible extended security
updates have been applied.

## 5. Post-upgrade Verification

```bash
apt list --upgradable

sudo dpkg --audit

uname -r

systemctl --failed --no-pager
```

Check whether a reboot is requested.

```bash
if [ -f /var/run/reboot-required ]; then
  cat /var/run/reboot-required
else
  echo "No reboot-required flag present"
fi
```

The following results were observed:

- No remaining upgrades reported by APT.
- No package inconsistencies reported by dpkg.
- No failed systemd units.
- No reboot-required flag.
- The running kernel remained on the previous version.

Inspect installed kernel packages.

```bash
dpkg -l 'linux-image-*' | grep '^ii'
```

A newer kernel was installed but was not yet running.

## 6. System Reboot and Kernel Verification

Reboot the development server to activate the updated
kernel.

```bash
sudo reboot
```

Reconnect to the server after the reboot completes.

Verify the active kernel.

```bash
uname -r
```

### Kernel Version Comparison

| State | Kernel Version |
|---|---|
| Before Update | 7.0.0-1021-gcp |
| After Reboot | 7.0.0-1022-gcp |

The updated kernel was successfully activated.

### Post-reboot Health Verification

```bash
uptime

systemctl is-system-running

systemctl --failed --no-pager

sudo dpkg --audit

apt list --upgradable

df -h /
```

The server returned to a running state with no failed
systemd units or reported package inconsistencies.

Root filesystem utilization after the operating system
updates was approximately 10%.

## 7. Essential Linux Utilities

Install or verify the utilities required for development,
troubleshooting and automation activities.

```bash
sudo apt install -y \
  curl \
  wget \
  ca-certificates \
  gnupg \
  unzip \
  zip \
  jq \
  tree \
  vim \
  nano \
  htop \
  net-tools \
  dnsutils \
  lsb-release \
  bash-completion
```

All 15 requested packages were already installed at the
available package versions.

### Utility Reference

| Package | Purpose |
|---|---|
| curl | HTTP requests and API testing |
| wget | File downloads |
| ca-certificates | Trusted certificate authorities |
| gnupg | Cryptographic signature and key verification |
| unzip | Extract ZIP archives |
| zip | Create ZIP archives |
| jq | Process JSON data |
| tree | Display directory structures |
| vim | Terminal text editor |
| nano | Terminal text editor |
| htop | Interactive process and resource monitoring |
| net-tools | Legacy network troubleshooting utilities |
| dnsutils | DNS troubleshooting utilities |
| lsb-release | Linux distribution information |
| bash-completion | Shell command completion |

### Package Verification

```bash
dpkg-query -W \
  -f='${db:Status-Abbrev}\t${Package}\t${Version}\n' \
  curl wget ca-certificates gnupg unzip zip jq \
  tree vim nano htop net-tools dnsutils \
  lsb-release bash-completion | column -t
```

All requested packages were verified as installed.

## 8. Final Linux Environment Verification

The consolidated environment verification was performed
after completing Git and Docker configuration.

```bash
hostname

whoami

grep '^PRETTY_NAME=' /etc/os-release

uname -sr

uname -m

free -h

df -h /

systemctl is-system-running

systemctl --failed --no-pager
```

### Final Verified Baseline

| Parameter | Result |
|---|---|
| Hostname | devops-lab |
| Operating System | Ubuntu 24.04.5 LTS |
| Kernel | 7.0.0-1022-gcp |
| Architecture | x86_64 |
| Logical CPUs | 2 |
| Total Memory | 3.8 GiB |
| Used Memory | 589 MiB |
| Available Memory | 3.2 GiB |
| Swap | Not configured |
| Root Filesystem | 29 GiB |
| Used Disk Space | 3.1 GiB |
| Available Disk Space | 25 GiB |
| Disk Utilization | 11% |
| System State | Running |
| Failed Systemd Units | 0 |
| GitHub Connectivity | HTTP 200 |

Resource measurements were captured on December 23,
2026, UTC, and represent point-in-time observations.

## 9. Security and Operational Considerations

- A standard Linux image was used to establish a
  controlled development environment.
- Available standard package updates were applied.
- Package upgrades were reviewed before execution.
- The updated kernel was activated through a reboot.
- Administrative commands were executed using sudo.
- Extended Ubuntu Pro security updates were not enabled.
- Sensitive credentials must not be stored in the
  public project repository.
- System resources must be monitored as additional
  platform components are introduced.
- The development server has limited memory and no swap.
- Additional capacity may be required for simultaneous
  Kubernetes and observability workloads.

## 10. Verification Evidence

The following screenshot files are designated as evidence
for the Linux environment preparation activities.

| Screenshot | Purpose |
|---|---|
| [01-linux-environment-verification.png](../screenshots/01-environment-setup/01-linux-environment-verification.png) | Initial Linux environment validation |
| [02-linux-system-update-verification.png](../screenshots/01-environment-setup/02-linux-system-update-verification.png) | Post-update and reboot verification |
| [03-essential-linux-utilities-verification.png](../screenshots/01-environment-setup/03-essential-linux-utilities-verification.png) | Essential utility verification |

Evidence directory:

`docs/screenshots/01-environment-setup/`

The screenshots have been reviewed and published to the
project repository. Local copies were verified against
the remote-tracking commit.

## 11. Related Documentation

- [Docker Installation and Configuration](docker-setup.md)

## 12. References

- [Ubuntu Server Documentation](https://documentation.ubuntu.com/server/)
- [Ubuntu Security](https://ubuntu.com/security)
- [Ubuntu Pro](https://ubuntu.com/pro)

## 13. Completion Status

Linux environment provisioning, standard package updates,
kernel activation, essential utility verification and
system health validation have been completed.

The Linux environment is ready for subsequent project
implementation activities.

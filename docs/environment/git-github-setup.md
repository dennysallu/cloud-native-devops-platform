# Git and GitHub Environment Setup

## 1. Overview

This document describes the Git configuration, GitHub
repository initialization, SSH authentication and version
control workflow established for the Cloud-Native DevOps
Platform project.

Git is used to track application source code, infrastructure
configuration, deployment manifests, automation scripts
and technical documentation.

GitHub provides remote repository hosting and will be
used for collaboration, continuous integration and
GitOps-based delivery workflows.

## 2. Environment

| Parameter | Value |
|---|---|
| Development Environment | KodeKloud KodeBox |
| Hostname | devops-lab |
| Operating System | Ubuntu 24.04.5 LTS |
| Development User | kk_user |
| Git Version | 2.43.0 |
| Remote Hosting Platform | GitHub |
| Repository Visibility | Public |
| Default Branch | main |
| Authentication Method | SSH deploy key |
| Configuration Date | December 23, 2026 (UTC) |

## 3. Git Installation Verification

Check whether Git is available on the development server.

```bash
git --version
```

Observed version:

```text
git version 2.43.0
```

Git was already installed in the selected Ubuntu
environment. No additional Git installation was required.

Inspect the existing global configuration.

```bash
git config --global --list
```

No existing global Git configuration file was found
during the initial verification.

## 4. Configure Git Identity

Configure the author name, GitHub noreply email address
and default branch.

```bash
git config --global user.name "Denny Sallu"

git config --global user.email "<GitHub-noreply-email>"

git config --global init.defaultBranch main
```

Replace the email placeholder with the noreply email
address provided in the GitHub account settings.

The actual GitHub noreply address was configured on
the development server.

### Configuration Verification

```bash
git config --global --list
```

| Parameter | Configuration |
|---|---|
| user.name | Denny Sallu |
| user.email | GitHub-provided noreply address |
| init.defaultBranch | main |

The GitHub noreply address was selected to avoid
publishing a personal email address in commit metadata.

Git author configuration identifies the author of a
commit. It does not authenticate the user to GitHub.

## 5. Create the GitHub Repository

A public GitHub repository was created for the project.

| Parameter | Value |
|---|---|
| Repository Name | cloud-native-devops-platform |
| Repository Owner | dennysallu |
| Visibility | Public |
| Default Branch | main |

Repository URL:

https://github.com/dennysallu/cloud-native-devops-platform

The repository was initially created without a README,
.gitignore or license file.

This allowed the initial project structure and
documentation to be created locally and published
through Git.

## 6. Initialize the Local Repository

Create the project directory.

```bash
mkdir -p ~/projects/cloud-native-devops-platform

cd ~/projects/cloud-native-devops-platform
```

Initialize the Git repository.

```bash
git init
```

Verify the repository.

```bash
pwd

ls -la

git status
```

The local repository was initialized with the main branch.

Project directory:

```text
/home/kk_user/projects/cloud-native-devops-platform
```

The .git directory contains Git repository metadata,
configuration, references and stored objects.

## 7. Configure SSH Authentication

### 7.1 Verify the SSH Client

```bash
ssh -V

ls -ld ~/.ssh

ls -la ~/.ssh
```

The OpenSSH client was already available on the server.

Existing SSH access configuration was preserved,
including the authorized_keys file.

### 7.2 Generate an SSH Key Pair

Generate a dedicated Ed25519 SSH key pair for the
development environment.

```bash
ssh-keygen -t ed25519 -C "kodebox-devops-lab"
```

The default key locations were used.

| File | Purpose |
|---|---|
| ~/.ssh/id_ed25519 | Private authentication key |
| ~/.ssh/id_ed25519.pub | Public authentication key |

Verify file permissions and the public key fingerprint.

```bash
ls -la ~/.ssh

ssh-keygen -lf ~/.ssh/id_ed25519.pub
```

The private key permissions were verified as 0600,
and the public key permissions were verified as 0644.

The private key must remain on the development server
and must never be committed to the repository.

### 7.3 Configure the SSH Agent

Start an SSH agent for the current shell session.

```bash
eval "$(ssh-agent -s)"
```

Add the private key to the agent.

```bash
ssh-add ~/.ssh/id_ed25519
```

Verify the loaded identity.

```bash
ssh-add -l
```

The loaded identity matched the generated public
key fingerprint.

The SSH agent environment may not persist across
terminal reconnections.

### 7.4 Configure the GitHub Deploy Key

The generated public key was registered as a
repository-scoped GitHub deploy key.

Display the public key when required.

```bash
cat ~/.ssh/id_ed25519.pub
```

Navigate to the GitHub repository settings:

Settings > Deploy keys > Add deploy key

| Parameter | Configuration |
|---|---|
| Key Title | KodeBox - DevOps Lab |
| Key Type | Ed25519 |
| Scope | Project repository |
| Read Access | Enabled |
| Write Access | Enabled |

A repository-scoped deploy key was selected instead
of an account-wide SSH key to limit authentication
access to the project repository.

Write access was required to publish project commits
from the development environment.

### 7.5 Verify GitHub SSH Authentication

```bash
ssh -T git@github.com
```

During the initial connection, the GitHub SSH host
fingerprint was checked before accepting the host key.

Observed authentication result:

```text
Hi dennysallu/cloud-native-devops-platform!
You've successfully authenticated, but GitHub does not
provide shell access.
```

The authentication message confirmed that the deploy
key was associated with the intended repository.

GitHub does not provide interactive SSH shell access.
The authentication test can return exit status 1 even
when authentication succeeds.

## 8. Configure the Remote Repository

Associate the local repository with the GitHub
repository using its SSH URL.

```bash
git remote add origin \
  git@github.com:dennysallu/cloud-native-devops-platform.git
```

Verify the remote configuration.

```bash
git remote -v
```

Expected remote configuration:

```text
origin  git@github.com:dennysallu/cloud-native-devops-platform.git (fetch)
origin  git@github.com:dennysallu/cloud-native-devops-platform.git (push)
```

The remote name origin identifies the configured
GitHub repository.

## 9. Initialize the Project Structure

The initial project directories were created to
separate application code, infrastructure, deployment
configuration, security, observability and documentation.

```bash
mkdir -p \
  .github/workflows \
  app \
  infrastructure/terraform \
  kubernetes \
  helm \
  gitops \
  observability \
  security \
  scripts \
  tests \
  docs/architecture \
  docs/runbooks \
  docs/decisions \
  docs/screenshots/01-environment-setup
```

Initial project structure:

```text
cloud-native-devops-platform/
├── .github/
│   └── workflows/
├── app/
├── infrastructure/
│   └── terraform/
├── kubernetes/
├── helm/
├── gitops/
├── observability/
├── security/
├── scripts/
├── tests/
├── docs/
│   ├── architecture/
│   ├── runbooks/
│   ├── decisions/
│   └── screenshots/
│       └── 01-environment-setup/
├── .gitignore
└── README.md
```

The docs/environment directory was introduced later
during environment documentation activities.

Placeholder .gitkeep files were added to empty leaf
directories because Git tracks files rather than
empty directories.

The .gitkeep filename is a project convention and
does not have special functionality within Git.

## 10. Configure Repository Exclusions

A project-level .gitignore file was created to exclude
sensitive configuration, generated files and local
development artifacts.

The exclusion categories include:

- Operating system and editor artifacts.
- Environment variable files.
- Private keys and credential files.
- Local cloud and Kubernetes configuration.
- Node.js dependencies and build output.
- Python caches and virtual environments.
- Terraform state and local working directories.
- Terraform variable and plan files.
- Temporary files and logs.
- Local database data.

Example environment and Terraform variable files
can be tracked when they contain only safe sample values.

The Terraform dependency lock file is intentionally
retained for provider version consistency.

A .gitignore file does not remove files that are already
tracked and does not replace dedicated secret scanning.

Secret scanning will be introduced during the
continuous integration and security phases.

## 11. Create the Initial Project README

The initial README was created to describe:

- Project overview and objectives.
- Reference application workload.
- Planned technology stack.
- Proposed architecture.
- Repository structure.
- Implementation roadmap.
- Development environment.
- Security principles.
- Documentation and project author.

The project status was identified as In Progress.

Planned technologies and capabilities are not presented
as completed implementations.

## 12. Create the Initial Git Commit

Review the working directory and stage the initial files.

```bash
git status --short

git add .

git diff --cached --stat
```

Create the initial commit.

```bash
git commit -m "chore: initialize project structure and documentation"
```

### Initial Commit Results

| Parameter | Result |
|---|---|
| Commit ID | 4c29f9b |
| Branch | main |
| Files Added | 16 |
| Lines Added | 234 |
| Commit Type | Initial project commit |

Verify the commit and working tree.

```bash
git log -1 --oneline

git log -1 --format=fuller

git status
```

The author configuration and initial commit were
successfully verified.

## 13. Publish the Repository to GitHub

Push the initial commit and establish upstream tracking.

```bash
git push -u origin main
```

The -u option establishes the upstream relationship
between the local main branch and origin/main.

Subsequent commits can be published using:

```bash
git push origin main
```

Verify local and remote synchronization.

```bash
git status

git branch -vv

git rev-parse HEAD

git ls-remote origin refs/heads/main
```

The initial local and remote commit hashes matched.

The repository structure and README were also
verified through the GitHub web interface.

## 14. Git Commit Message Convention

The project uses Conventional Commits-style messages
to improve the readability of the commit history.

| Prefix | Purpose |
|---|---|
| feat | Introduce functionality |
| fix | Correct a defect |
| docs | Update documentation |
| chore | Perform maintenance or setup |
| refactor | Restructure existing code |
| test | Add or update tests |
| ci | Modify continuous integration configuration |
| build | Modify build configuration |
| perf | Improve performance |

Example commit messages:

```text
chore: initialize project structure and documentation
docs: document Docker installation and configuration
```

This convention is currently followed manually.
Automated enforcement has not yet been configured.

## 15. Standard Git Workflow

The following workflow will be used for project changes.

```bash
git status

git diff

git add <file-path>

git diff --cached --stat

git diff --cached --check

git diff --cached

git commit -m "<type>: <description>"

git push origin main

git status
```

Replace the placeholders with the intended file path
and an appropriate commit message.

Review staged changes before committing to avoid
publishing unintended files or sensitive information.

Direct commits to main are used during the initial
project setup.

Feature branches, pull requests and automated checks
will be introduced as the delivery workflow matures.

## 16. Repository Synchronization Baseline

At the consolidated environment verification stage,
the repository contained two commits.

| Commit | Description |
|---|---|
| 4c29f9b | Initialize project structure and documentation |
| 2c30080 | Document Docker installation and configuration |

The following state was verified on December 23,
2026, UTC:

- Current branch: main.
- Upstream branch: origin/main.
- Local and remote commit hashes matched.
- Working tree was clean.
- No unpublished commits remained.

The latest verified commit at that stage was:

```text
2c30080db90d65bebabb48b108fee671a63e3519
```

This represents a point-in-time repository baseline
and will change as the project progresses.

## 17. Troubleshooting Observations

### 17.1 Working Directory After Reconnection

A terminal reconnection returned the shell to the
development user's home directory.

The README was initially created outside the
project directory during that session.

The file was moved into the intended repository,
and its location was verified before staging.

After reconnecting, return to the project directory.

```bash
cd ~/projects/cloud-native-devops-platform

pwd

git status
```

Do not initialize another Git repository when the
existing project repository is already available.

### 17.2 SSH Agent Connection

A later shell session returned the following message:

```text
Could not open a connection to your authentication agent.
```

The SSH agent was restarted and the identity was
loaded again.

```bash
eval "$(ssh-agent -s)"

ssh-add ~/.ssh/id_ed25519

ssh-add -l
```

The repository push subsequently completed successfully.

The SSH agent is not strictly required when the SSH
client can directly access the configured identity file.

## 18. Security and Operational Considerations

- Use the GitHub noreply address for public commits.
- Restrict deploy key access to the intended repository.
- Protect private SSH keys and their file permissions.
- Prefer passphrase-protected keys for interactive use
  where practical.
- Verify SSH host fingerprints using a trusted source.
- Do not disable SSH host key verification.
- Review staged changes before every commit.
- Never publish credentials, private keys or sensitive
  infrastructure configuration.
- Treat repository write access as a privileged capability.
- Revoke the KodeBox deploy key when the environment
  is retired or access is no longer required.
- Use dedicated secret scanning in future CI workflows.
- Evaluate branch protection and pull request checks
  as the project delivery workflow matures.

The repository is public. All files and screenshot
evidence must be reviewed before publication.

## 19. Verification Evidence

The following screenshots are designated as evidence
for Git and GitHub environment configuration.

| Screenshot | Purpose |
|---|---|
| [04-git-installation-and-configuration.png](../screenshots/01-environment-setup/04-git-installation-and-configuration.png) | Git version and identity configuration |
| [05-github-ssh-authentication-verification.png](../screenshots/01-environment-setup/05-github-ssh-authentication-verification.png) | Repository-scoped SSH authentication |
| [06-github-repository-initialization.png](../screenshots/01-environment-setup/06-github-repository-initialization.png) | Initial GitHub repository verification |

Evidence directory:

`docs/screenshots/01-environment-setup/`

The screenshots have been reviewed and published to the
project repository. Local copies were verified against
the remote-tracking commit.

## 20. Related Documentation

- [Linux Development Environment Setup](linux-setup.md)
- [Docker Installation and Configuration](docker-setup.md)

## 21. References

- [Git Documentation](https://git-scm.com/doc)
- [GitHub SSH Documentation](https://docs.github.com/en/authentication/connecting-to-github-with-ssh)
- [GitHub Deploy Keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)
- [GitHub Commit Email Configuration](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address)
- [Conventional Commits](https://www.conventionalcommits.org/)

## 22. Completion Status

Git configuration, repository initialization,
repository-scoped SSH authentication, initial commit
creation and remote synchronization have been completed.

The version control environment is ready to support
subsequent application development, infrastructure
automation and continuous delivery activities.

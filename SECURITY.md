# Security

This file lists the rules that protect this repository against supply chain attacks. Such an
attack replaces something a workflow depends on, an action or a package, and then uses the token
the workflow hands it.

A workflow is a file under `.github/workflows/` that tells GitHub which jobs to run, and a token
is the key a job gets to read or write the repository. Six documented attacks on GitHub Actions
between 2024 and 2026 followed this one pattern. Every rule below says what it protects against;
[SECURITY-REFERENCE.md](SECURITY-REFERENCE.md) holds the details and the limits of each one.

## Report a vulnerability

Do not open an issue for a vulnerability. Report it in private, through
[the form of this repository](https://github.com/honeyglass/actions/security/advisories/new).
Only you and the people who maintain the repository see the report until the fix is published.

## An example

Someone gains write access to the repository of an action this repository uses and moves its tag
`v7` to a commit with their own code.

1. A workflow that names the action by its tag, `actions/checkout@v7`, runs their code on its
   next run. That is how `tj-actions/changed-files` was taken over in March 2025.
2. This repository names the action by a commit id: `actions/checkout@3d3c42e…`. That id is the
   pin. A commit id stands for exactly one content and cannot be moved.
3. So the workflow keeps running the code it ran before. The organization honeyglass also
   refuses to run an action from another repository that a workflow names by anything but a full
   commit id.

The opposite case is a change in this repository itself. A pull request runs its own version of
every workflow file, so a pull request that removes the supply check from `ci.yml` still passes
CI. Only an organization admin can merge a pull request that changes a workflow file, so the
admin has to read the change before merging it.

## What protects this repository

### Pins

| Rule                                                                                   | Protects against                             | Set in                                      |
| :------------------------------------------------------------------------------------- | :------------------------------------------- | :------------------------------------------ |
| Every action of another repository is pinned to a full commit id                       | a moved tag that runs someone else's code    | workflows, `action.yml` files, organization |
| Every package is pinned to an exact version, a package from GitHub to a full commit id | a new release that reaches an install unseen | `package.json`                              |
| pnpm is pinned with the hash of its download                                           | a replaced pnpm download                     | `package.json`                              |
| Dependabot proposes new pins, within the same major version                            | a pin that no longer gets its fixes          | `.github/dependabot.yml`                    |

### The install

| Rule                                                              | Protects against                                                                             | Set in                |
| :---------------------------------------------------------------- | :------------------------------------------------------------------------------------------- | :-------------------- |
| Every install is frozen to the lockfile                           | an install of other versions than the lockfile records                                       | CI                    |
| No package version younger than three days installs               | a compromised release, which is usually found within hours                                   | `pnpm-workspace.yaml` |
| No dependency runs an install script, and no pnpmfile loads       | code that runs during the install                                                            | `pnpm-workspace.yaml` |
| Only a package named in `package.json` may come from git or a URL | a package deep in the tree that fetches code from a host nobody chose                        | `pnpm-workspace.yaml` |
| A version with weaker proof of its origin fails the install       | a release published with a stolen npm token, where earlier releases came with stronger proof | `pnpm-workspace.yaml` |

The lockfile, `pnpm-lock.yaml`, records the exact version and hash of every package.

### Workflows and tokens

| Rule                                                              | Protects against                                                      | Set in                  |
| :---------------------------------------------------------------- | :-------------------------------------------------------------------- | :---------------------- |
| Every workflow token can read, not write, unless a job needs more | a token that pushes code, moves a tag or publishes a release          | workflows, organization |
| No workflow token opens or approves a pull request                | code in a job that puts a change up for merge with the workflow token | organization            |
| Workflows start on `pull_request`, never on `pull_request_target` | code from a fork that runs with a writable token and the secrets      | workflows               |
| `actions/checkout` leaves no token behind                         | a later step that reads the token from `.git/config`                  | workflows               |
| No job gets a secret, except the merge job                        | a step that steals a secret                                           | workflows               |
| CI runs on Linux only                                             | no attack: it keeps CI cheap and the same everywhere                  | supply check            |

### Branches, tags and Dependabot

Dependabot is GitHub's bot that opens pull requests to update packages and actions.

| Rule                                                                                                                                                       | Protects against                                                                                                  | Set in                |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------- | :-------------------- |
| Only an organization admin, and the merge app through a Dependabot pull request its check passed, changes the default branch; only an admin changes a tag  | a stolen token that puts code on `main` or moves a tag                                                            | organization          |
| Only Dependabot pushes to a branch under `dependabot/`                                                                                                     | another person's commit in a pull request that merges by itself                                                   | organization          |
| A Dependabot pull request merges by itself only when its check lets it through                                                                             | an unseen merge of a package from a new publisher or source, or of an action off the list or younger than 14 days | dependabot-auto-merge |
| A known vulnerability in a package gets a pull request at once                                                                                             | a fix that waits for the weekly update                                                                            | organization          |
| Public repositories scan for secrets, private keys included, and refuse a push that brings one, unless someone with write access bypasses it with a reason | a token or a key that leaks into the history                                                                      | organization          |
| Public repositories take private reports of a vulnerability                                                                                                | a vulnerability that becomes public before its fix                                                                | organization          |

## What you check yourself

| What you do                                                                                                 | Why                                                                                                                                                                                                                                                                |
| :---------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Read every change under `.github/workflows/`, and every workflow file a pull request adds, before you merge | a pull request runs its own version of every workflow file: one that removes the supply check step from `ci.yml` still passes CI, as the required check passes without the step, and any workflow file that a Dependabot event starts can read the merge app's key |
| Call no reusable workflow; write its steps into the file                                                    | the organization's commit id rule does not cover a reusable workflow, and the supply check fails every job that calls one                                                                                                                                          |
| Keep secrets out of every commit, private or public                                                         | private repositories have no secret scanning                                                                                                                                                                                                                       |
| When the check `dependabot-rerun-active` fails, run the `gh workflow enable` it names                       | GitHub turns off the daily re-run workflow after 60 days without activity in a public repository                                                                                                                                                                   |

## When you write a workflow

1. Pin every action of another repository to a full commit id and write its version as a comment.
   Copy the Dependabot workflow templates unchanged, with no comment added.
   [Pins](SECURITY-REFERENCE.md#pins)
2. Start the file with `permissions: contents: read`, and give a job more only where it needs it.
   [Workflow tokens](SECURITY-REFERENCE.md#workflow-tokens)
3. Start it on `pull_request`, never on `pull_request_target`.
   [Workflow tokens](SECURITY-REFERENCE.md#workflow-tokens)
4. Set `persist-credentials: false` on `actions/checkout`.
   [Workflow tokens](SECURITY-REFERENCE.md#workflow-tokens)
5. Give no job a secret. A workflow that must open a pull request uses a GitHub App of its own,
   installed on that repository alone. [Secrets](SECURITY-REFERENCE.md#secrets)
6. Run every job on `ubuntu-latest`, and call no reusable workflow.
   [Runners](SECURITY-REFERENCE.md#runners)

The organization's settings, the three rulesets among them, are written by the program
[organization](organization/README.md); its [REFERENCE.md](organization/REFERENCE.md) holds the
steps you take in the browser.

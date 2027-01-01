# Security reference

Read [SECURITY.md](SECURITY.md) first: it lists the rules and what each one protects against.
This file holds the details and the limits of each rule.

- [Pins](#pins)
- [The install](#the-install)
- [The actions supply-check and plugin-validate](#the-actions-supply-check-and-plugin-validate)
- [Workflow tokens](#workflow-tokens)
- [Secrets](#secrets)
- [Requests to GitHub and the registry](#requests-to-github-and-the-registry)
- [Rulesets](#rulesets)
- [Pull requests that merge by themselves](#pull-requests-that-merge-by-themselves)
- [The Dependabot workflow files](#the-dependabot-workflow-files)
- [Re-runs](#re-runs)
- [Alerts and security updates](#alerts-and-security-updates)
- [Secret scanning](#secret-scanning)
- [Vulnerability reports](#vulnerability-reports)
- [Runners](#runners)
- [Pull requests that change a workflow](#pull-requests-that-change-a-workflow)

## Pins

A pin names a dependency by a value that cannot change: a commit id for an action, an exact
version for a package.

| What                                      | Pinned by                                                      | Example                                     |
| :---------------------------------------- | :------------------------------------------------------------- | :------------------------------------------ |
| an action of another repository           | its full 40-character commit id, with the version as a comment | `actions/checkout@3d3c42e5…b1 # v7.0.1`     |
| an action of this repository, in a caller | its full commit id                                             | `honeyglass/actions/supply-check@360a5d3…`  |
| a package from the npm registry           | its exact version                                              | `"zod": "4.6.7"`                            |
| a package from GitHub                     | its full commit id                                             | `github:honeyglass/utils#a6c8b94…`          |
| pnpm                                      | its version and the sha512 of its download                     | `"packageManager": "pnpm@12.31.0+sha512.…"` |

A tag can be moved to another commit by anyone who gains write access to the action's repository.
A commit id cannot. The organization honeyglass has GitHub enforce this: an action from another
repository runs only when the workflow names it by a full commit id.

> [!WARNING]
> A reusable workflow is not covered by the organization's setting and can still be named by a
> tag. The supply check fails every job that calls one, so write the job's steps into the file;
> see [Runners](#runners).

pnpm comes through Corepack, which ships with Node 24 and refuses a download whose hash differs.
No action installs pnpm, as the one that would reads the version and drops the hash.

A pin nobody moves stops getting fixes. Dependabot proposes new pins:

| Update       | When                                     | Waits until the release is | Major versions |
| :----------- | :--------------------------------------- | :------------------------- | :------------- |
| actions      | monthly, on the 1st at 11:00 Berlin time | 14 days old                | not proposed   |
| npm packages | weekly, on Sunday at 11:00 Berlin time   | 3 days old                 | not proposed   |

A direct dependency's major version never merges by itself, so you raise one by hand when you
need it. An update of an action in a workflow file always waits for an organization admin; monthly
keeps those pull requests few. A security update is not held to this table and can propose a major
version; see [Alerts and security updates](#alerts-and-security-updates).

Stands in: `package.json`, `.github/dependabot.yml`, every workflow and `action.yml`.

## The install

An install is the step that downloads the packages the lockfile records. The lockfile,
`pnpm-lock.yaml`, records the exact version and the integrity hash of every package.

| Setting                                       | What it does                                                                            |
| :-------------------------------------------- | :-------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`              | refuses when the lockfile and `package.json` disagree                                   |
| `minimumReleaseAge: 4320`                     | pnpm resolves no version younger than three days                                        |
| `allowBuilds: {}` and `strictDepBuilds: true` | no dependency runs an install script; one that would fails the install                  |
| `ignorePnpmfile: true`                        | pnpm loads no `.pnpmfile.cjs`, whose code would run at every install                    |
| `blockExoticSubdeps: true`                    | only a package named in `package.json` may come from git or a tarball URL               |
| `trustPolicy: no-downgrade`                   | a version with weaker proof of its origin than the versions before it fails the install |

A compromised release is usually found and pulled within hours, so Dependabot waits the same three
days before it proposes an npm version. A version that loses its proof of origin, for example one
published from a plain token after releases from the project's CI, is what a stolen npm token looks
like. The supply check refuses a `pnpm-workspace.yaml` without `ignorePnpmfile: true`.

> [!NOTE]
> The three days hold only for versions from the npm registry. A `github:` package and an action
> are held by their commit id, and an action the merge app merges also by its release's 14 days.

The committed `dist/` holds this repository's own TypeScript, compiled file by file, and no
bundle. `pnpm test` fails when `dist/` differs from a fresh build.

Stands in: `pnpm-workspace.yaml`, `.github/workflows/ci.yml`, `package.json`.

## The actions supply-check and plugin-validate

Both actions run in a caller's job. Each installs its own dependencies, without the dev ones, from
this repository's lockfile, with `--ignore-scripts` and `--ignore-pnpmfile`, before it reads any
file of the caller. So no file of the caller decides what the action installs or runs. Node comes
without a cache, so no store another run saved reaches that install. Both checks run on Node 24: the
input `node-version` of supply-check names the version for the steps after the action, which the
action sets up only after its check, so no caller decides on which Node the check runs. The input
takes the versions listed in the first step of `supply-check/action.yml`, 24 and 26, and any other
value fails that step. Only an organization admin adds a version to it.

Stands in: `supply-check/action.yml`, `claude/plugin-validate/action.yml`.

## Workflow tokens

Each job gets a token from GitHub. What the token may do is set by `permissions`.

Every workflow starts with `permissions: contents: read`. The organization's default for the token
is read too, and no repository can choose write, so a workflow without the line still gets a token
that cannot write. A job's own `permissions` replace the line for that job:

| Job            | Workflow                      | Permissions                                             | Why                                                                       |
| :------------- | :---------------------------- | :------------------------------------------------------ | :------------------------------------------------------------------------ |
| `check`        | `dependabot-auto-merge.yml`   | `contents: read`, `pull-requests: read`, `checks: read` | reads the pull request and its checks                                     |
| `find`         | `dependabot-rerun.yml`        | no right beyond `Metadata: read` (`permissions: {}`)    | GitHub shows a public repository's pull requests and runs to such a token |
| `rerun-active` | `dependabot-rerun-active.yml` | no right beyond `Metadata: read` (`permissions: {}`)    | GitHub shows a public repository's workflow state to such a token         |
| `rerun`        | `dependabot-rerun.yml`        | `actions: write`, `pull-requests: read`                 | GitHub requires `actions: write` to re-run; see [Re-runs](#re-runs)       |

The organization does not let GitHub Actions create or approve pull requests, even for a workflow
that asks for `pull-requests: write`. So code that runs in a job cannot put a change up for merge,
or approve one, in the name of GitHub Actions.

Two more rules for every workflow:

- **`pull_request`, never `pull_request_target`.** The second runs in the context of the target
  repository, with a writable token and the secrets in reach, while it checks out the fork's code.
  That pattern is known as Pwn Request.
- **`actions/checkout` with `persist-credentials: false`.** Otherwise the token stays in
  `.git/config`, and every later step, a dependency's code included, can read it.

Stands in: every workflow, `organization/ci/permissions.ts`.

## Secrets

A secret is a value GitHub hands a job only when the workflow names it, such as a key.

No job gets a secret except the job `merge` of `dependabot-auto-merge.yml`, which gets the merge
app's key (see [Pull requests that merge by themselves](#pull-requests-that-merge-by-themselves)).

| Step                                            | Token it gets                                                                                                          |
| :---------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| the supply check, `mode: check`                 | the job's read-only token, to ask GitHub about a pinned commit, the repository's visibility and the workflow templates |
| the supply check, any other mode                | none                                                                                                                   |
| the step of plugin-validate that runs the check | none                                                                                                                   |
| `actions/setup-node` in both actions            | the job's token, its default, to download Node                                                                         |

A workflow that must open a pull request uses a GitHub App of its own, installed on that repository
alone, whose key is shared with that repository only. A stolen key then opens no pull request
anywhere else.

## Requests to GitHub and the registry

The TypeScript code of dependabot-auto-merge, organization and supply-check follows no redirect,
neither from GitHub's API nor from the npm registry. It sends its token only to the address it
asked and takes only that address's answer. A renamed or transferred repository answers with a
redirect; the program then stops and names it, and you decide. The steps that run `gh` alone, in
`merge`, `rerun` and `rerun-active`, leave a redirect to `gh`.

The reads of dependabot-auto-merge from the npm registry go to `registry.npmjs.org` alone, without
a token. The job holds a token that reads the repository, and that token must reach no other
server.

## Rulesets

A ruleset is a list of rules GitHub enforces on branches or tags. The organization honeyglass holds
three, and each covers every repository, a new one included.

| Ruleset                       | Refuses                                                                                                        | Who may bypass it                                                                                        |
| :---------------------------- | :------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------- |
| `main: only the person`       | a push, a force push and a deletion on the default branch                                                      | an organization admin; the merge app through a pull request only, in the repositories it is installed on |
| `tags: only the person`       | creating, moving and deleting a tag                                                                            | an organization admin                                                                                    |
| `dependabot: only Dependabot` | creating a branch under `dependabot/` and pushing to one, a force push and the "Update branch" button included | Dependabot alone, not even an organization admin                                                         |

"The person" in these names is an organization admin. Without the first two, a stolen token with
write access could put code on the default branch or move a tag, and every workflow that pins it
would run that code.

The check of dependabot-auto-merge passes only a pull request whose branch lies under
`dependabot/` in the repository itself. So the ruleset and the check hold the same branches. A
Dependabot branch named otherwise, through another `separator`, `prefix` or `template` in
`.github/dependabot.yml`, waits for an organization admin.

> [!WARNING]
> Deleting a branch under `dependabot/` stays open to anyone with write access: the merge app
> deletes the branch after the merge and holds no bypass there.

`setup`, the command of the program organization, reads each ruleset back after it writes it and
stops when GitHub kept a value other than sent. Each repository that uses dependabot-auto-merge
has a fourth ruleset, `main: required checks`, which makes the merge app wait for its CI as well.

Stands in: `organization/core/rulesets.ts`, `dependabot-auto-merge/core/rulesets.ts`; the steps
in [organization/REFERENCE.md](organization/REFERENCE.md).

## Pull requests that merge by themselves

The merge app is the GitHub App honeyglass-dependabot-auto-merge. It merges a Dependabot pull
request only when the check of dependabot-auto-merge lets it through. The app bypasses
`main: only the person`, so this check is all that stands between a package or an action and the
default branch.

The check lets a pull request through when all of these hold:

- Dependabot opened it against the default branch, from a branch under `dependabot/` of the same
  repository.
- It has one verified commit of Dependabot's own.
- It changes only `package.json` and `pnpm-lock.yaml`, with every version a minor or patch or one
  the lockfile rule lets through, or only `action.yml` files by the actions rule.
- The required checks passed.

The lockfile rule lets a new version through at once only when someone the lockfile already
trusts published it from the same source; every other one waits 14 days. The actions rule merges
only a listed JavaScript action whose release is immutable and at least 14 days old. Only an
organization admin adds to that list. `actions/create-github-app-token` is not on it, as it
receives the merge app's key. Both rules stand in full in
[dependabot-auto-merge/REFERENCE.md](dependabot-auto-merge/REFERENCE.md).

An update in a workflow file always waits for an organization admin: the merge app has no right to
change workflow files, and a workflow sets the triggers, rights and secrets of its jobs.

`dependabot-auto-merge.yml` runs two jobs:

| Job     | Runs                                                      | Gets                                 |
| :------ | :-------------------------------------------------------- | :----------------------------------- |
| `check` | the check's npm code                                      | the job's read-only token, no secret |
| `merge` | `gh` alone, on a machine of its own where no npm code ran | the merge app's key                  |

`merge` merges the head commit `check` judged. Neither job checks out or runs code of the pull
request. The app token `merge` makes writes only this repository's contents and pull requests, and
it is revoked when the job ends.

## The Dependabot workflow files

A repository's Dependabot workflows are copies of honeyglass/actions' workflow templates under
`dependabot-auto-merge/workflows/public/` or `.../private/`. Two checks hold them to the templates.

The supply check finds every workflow file under a template's name, in any letter case, and every
one that names an
action of `honeyglass/actions/dependabot-auto-merge/`. These files must match the templates of the
repository's visibility byte for byte, with every pin at one commit on honeyglass/actions' main.
A widened right, the other visibility's file, a leftover, a missing file or pins at two commits
fail the required check. A workflow file the check cannot read, one tracked as a symlink or YAML
with an anchor, an alias, a merge key or an explicit tag, fails in every repository. The forms stand in
[supply-check/REFERENCE.md](supply-check/REFERENCE.md).

Each of the five actions of dependabot-auto-merge refuses to run unless the workflow that runs it
carries its template's file name, in the repository the job runs in:

| Action                 | Template                      |
| :--------------------- | :---------------------------- |
| `check`, `merge`       | `dependabot-auto-merge.yml`   |
| `find-reruns`, `rerun` | `dependabot-rerun.yml`        |
| `rerun-active`         | `dependabot-rerun-active.yml` |

The action checks the file name, not the content: a changed file under the template's name still
runs it, and only the supply check holds that content to the template. In `merge` the app token is
made before this refusal.

> [!WARNING]
> Neither check holds the merge app's key. The key is a Dependabot secret of the organization:
> any workflow file that a Dependabot event starts can read and use it, without these actions.

The supply check reads a file by its name and by what it names. A workflow under another name that
runs the actions through an action of the repository passes the supply check, and the action
itself then refuses to run. A job that calls a reusable workflow fails the supply check; see
[Runners](#runners).

## Re-runs

A run is one execution of a workflow. A Dependabot pull request for a fresh fix fails CI while the
fix is younger than three days, as the install refuses it. `dependabot-rerun.yml` runs such a CI
again once, three days after the commit reached GitHub. It runs once a day and can be started by
hand.

The job `find` names each run of an open Dependabot pull request, beside the auto-merge run, that
failed on its first attempt, started before the three days had passed, and was created in the last
30 days. Once every other run of the commit passed, it also names the
auto-merge run, so the check reads the checks as they now stand. No log text decides, so a failure
of another cause runs again once too.

These are not re-run and wait for an organization admin:

- a run that was cancelled or timed out
- an auto-merge run that failed
- a run someone already re-ran by hand

The job `rerun` holds `actions: write`, the right GitHub requires to re-run. That right also lets
a job re-run and approve any run or job, cancel and delete runs, delete logs, artifacts and caches,
turn workflows off and on, start a workflow and set the OIDC subject claim customization. So `rerun` runs `gh` alone on a machine of its own, where no npm code ran. It
re-runs a run only when GitHub names it a `pull_request` run of Dependabot whose commit is the
head of an open pull request Dependabot opened against the default branch, from a branch under
`dependabot/` of the same repository. No text from a pull request reaches its shell. A
re-run keeps its run's actor, commit, workflow and pins, so a pull request is judged by the code it
was first judged by.

Once a day, before it reads any pull request, `find` checks that GitHub runs the Dependabot
workflows of the repository's visibility and no other. A private repository made public fails
within a day and gets no re-run until its files fit. A file that ran only on another branch can
keep a record GitHub names active.

> [!WARNING]
> In a public repository GitHub turns a scheduled workflow off after 60 days without activity.
> Then no re-run comes until you run `gh workflow enable dependabot-rerun.yml -R <repository>`.

`dependabot-rerun-active.yml` shows that case on each Dependabot pull request: its job fails
unless GitHub names the rerun workflow active, and names the command. It holds no right beyond
`Metadata: read` and runs
`gh` alone. A private repository has no such file; there the job fails before any request and says
to delete it.

## Alerts and security updates

Dependabot alerts and security updates are two settings of each repository. With both on,
Dependabot opens a pull request as soon as GitHub reports a known vulnerability in a package of
`pnpm-lock.yaml` and a fixed version exists. That pull request skips the weekly schedule, the
three days a version update waits and the rule against major versions.

CI's install still refuses a fix younger than three days, so the fix fails CI first; see
[Re-runs](#re-runs). The check of dependabot-auto-merge then judges it like any version update.

> [!NOTE]
> GitHub raises no alert for an action pinned by commit id, so an action gets no security update.

The organization's code security configurations turn both settings on in every new repository and
enforce them, so the repository's owner cannot switch them off. Only an organization admin or
security manager changes a configuration. In a repository made before the configuration, or
transferred into the organization, an organization admin turns them on.

The configuration for private and internal repositories keeps GitHub Advanced Security and its
paid features off, and enforces that: a new private or internal repository has secret scanning,
push protection and code scanning off, and its owner cannot switch them on. Switching one on is a
change to the code of `setup`.

Stands in: `organization/ci/configuration.ts`; the steps in
[organization/REFERENCE.md](organization/REFERENCE.md).

## Secret scanning

Secret scanning reports a credential found anywhere in a repository's history. Push protection
refuses a push that brings one; anyone with write access can bypass it by giving a reason, and
GitHub then opens an alert. In a public repository both also cover generic patterns: secrets
that no service issues, such as private keys and connection strings with a password.

| Repository          | Secret scanning and push protection                                                            |
| :------------------ | :--------------------------------------------------------------------------------------------- |
| public              | on, by the configuration `public: dependabot and secret scanning`, free in a public repository |
| private or internal | off                                                                                            |

The public configuration is the default for new public repositories, and `setup` attaches it to
every existing public one. Turning secret scanning on scans the whole history and may raise alerts
for old secrets; push protection acts on new pushes only.

Between two runs of `setup` a repository can hold the wrong configuration:

- a repository made public keeps secret scanning off until the next run
- a repository that is no longer public keeps the public configuration until the next run, and
  GitHub bills Secret Protection there

## Vulnerability reports

Private vulnerability reporting lets anyone report a vulnerability in private, as a draft security
advisory of the repository. GitHub offers it in public repositories alone.

| Repository          | Private vulnerability reporting                                      |
| :------------------ | :------------------------------------------------------------------- |
| public              | on, by the configuration `public: dependabot and secret scanning`    |
| private or internal | not offered by GitHub; a vulnerability goes to an organization admin |

The configuration is enforced, so a repository's owner cannot switch it off. A report stays
private until the repository's admins publish the advisory, usually with the fix. A repository
made public gets the setting at the next run of `setup`.

## Runners

A runner is the machine a job runs on. The supply check fails a workflow file with a job whose
runner is not on `ALLOWED_RUNNERS` in `supply-check/core/runners.ts`, which holds `ubuntu-latest`
alone. A job that calls a reusable workflow fails too, as the check does not see its runner. Only
an organization admin adds a runner to it.

This rule guards no attack. A macOS runner minute costs about ten times a Linux one, and one image
keeps CI the same in every repository; macOS runs stay on the developer's machine. The forms a
job's runner may take stand in [supply-check/REFERENCE.md](supply-check/REFERENCE.md#the-runners).

## Pull requests that change a workflow

With `pull_request`, GitHub runs the workflow files as the pull request changes them. So a pull
request runs its own version of every workflow file.

A pull request that removes the supply check step from its own `ci.yml` is not held by the check:
the job `checks` still passes, and the ruleset `main: required checks` requires that job by its
name. The supply check stops a change made by mistake, not one made on purpose.

What still holds:

- Only an organization admin can merge a pull request that changes a workflow file, as the merge
  app has no right to change workflow files. So the admin has to read the change first.
- A Dependabot pull request that changes a workflow file never merges by itself.

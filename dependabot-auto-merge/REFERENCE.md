# Dependabot-auto-merge: reference

The details behind the [README](README.md). Read the README first. Each section here answers
one question and can be read alone.

- [Which pull requests merge](#which-pull-requests-merge)
- [The lockfile rule](#the-lockfile-rule): updates of npm packages
- [The Actions rule](#the-actions-rule): updates of GitHub Actions
- [Who merges](#who-merges)
- [The workflow files](#the-workflow-files)
- [The daily re-run](#the-daily-re-run)
- [The repository's settings](#the-repositorys-settings)
- [When a run fails](#when-a-run-fails)

## Which pull requests merge

A pull request merges when all four hold. Everything else waits for you.

- **Author**: Dependabot opened it against the default branch and pushed its head, from a branch
  under `dependabot/` of the repository itself.
- **Commit**: it holds one commit, Dependabot's, which GitHub verified.
- **Files**: it changes only `package.json` and `pnpm-lock.yaml` files, or only `action.yml`
  files. The first kind is judged by the lockfile rule, the second by the Actions rule.
- **Checks**: every check the default branch requires passed.

The header of [`core/verdict.ts`](core/verdict.ts) lists every case that waits.

## The lockfile rule

A lockfile, `pnpm-lock.yaml`, records the exact version of every package: the ones you name in
`package.json`, and the ones those packages depend on. The check compares the lockfile before and
after the pull request and judges every version it gains.

**What passes**

- **A patch or minor version.** Each new version is compared with the highest version of the same
  package below it, by npm's caret range. 0.3.1 to 0.4.0 counts as a major version.
- **A package you name yourself** passes only as a patch or minor between two releases. A
  prerelease waits, also `1.2.3-rc.1` to `1.2.3-rc.2`.
- **`package.json`** may change only values of `dependencies`, `devDependencies` and
  `optionalDependencies`, each to the specifier its lockfile records.

**What the npm registry is asked**

A package new to the lockfile, and each new version of a package it holds, is also judged by what
registry.npmjs.org serves: its maintainers, its publisher, its provenance and its age. The check
reads the registry without a token. It does not verify the signature of a provenance statement.
A version whose publisher published none of the held versions waits, as code of a party the
lockfile never trusted. One whose provenance names another source waits too, as a stolen account
token publishes without provenance or with provenance from another repository.

`npm_config_registry` may name registry.npmjs.org or a server on 127.0.0.1 alone. Any other value
fails the check when it reads the registry.

**When a package brings its own dependencies along**

An example: you use package A, and A needs package B. Dependabot moves A from 1.2.0 to 1.3.0. The
new A needs B at 3.0.0 in place of 2.5.0. For B that is a major version, which alone would wait.
But B only comes along because of A, and A itself makes an allowed move. So the move passes. B's
new version is still judged by the registry facts above.

```text
 Dependabot moves A (1.2.0 to 1.3.0)
        │
        ▼
 Is A's own move allowed? ──── no ───▶ the pull request waits for you
        │ yes
        ▼
 Does A bring a dependency B that makes a larger move?
        │ no                        │ yes
        ▼                           ▼
   A passes                  B comes along with A ───▶ B's move passes too
```

Six such cases are allowed. The check's output names the case. None of them holds for a package
you name yourself in `package.json`.

| Name               | What passes                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `held-version`     | A starts to need a version the lockfile already holds                                        |
| `alias`            | the same under an alias name                                                                 |
| `held-name`        | A starts to need a patch or minor of a package the lockfile already holds                    |
| `consumer-move`    | a dependency of A makes a larger move: a major, a 0.x minor, a 0.0.x version or a prerelease |
| `same-maintainers` | A brings a package new to the lockfile whose maintainers all maintain A                      |
| `release-age`      | A brings a package new to the lockfile whose version has been public for 14 days             |

The last three hold only when A itself moves a patch or minor, or passes by one of these cases in
turn. `same-maintainers` also asks that both versions name the same source repository in their
provenance, or that neither has any.

**What does not merge by itself**

In these cases the check does not merge. The pull request stays open until you merge or close it:

- A version is lower than every version of the package in the lockfile.
- A package you name yourself moves a major, a 0.x minor, a 0.0.x version, or to or from a
  prerelease.
- A package keeps its version but gains a dependency with a major move, or a new package.
- The registry knows too little about a new version (a new publisher, a missing provenance or
  other maintainers), and the version is younger than 14 days.
- The registry does not serve a version with the lockfile's integrity, its checksum. That holds
  at any age.

The 14 days here are another time than the 3 days of `minimumReleaseAge`
([The two waiting times](README.md#the-two-waiting-times)).

> [!WARNING]
> Nothing judges a waiting version again when it turns 14 days old. Only a re-run of the
> auto-merge run, or Dependabot's next pull request for the same update, does. So a security
> update with such a version waits for you.

The rule stands in [`core/lockfile.ts`](core/lockfile.ts) and
[`core/manifest.ts`](core/manifest.ts).

## The Actions rule

An `action.yml` names other actions by commit id, with the version in a comment:

```yaml
uses: actions/checkout@<commit> # v4.2.2
```

Dependabot moves such a pin to a newer release. The Actions rule judges a pull request whose
changed files are all `action.yml` or `action.yaml` files outside `.github/workflows/`.

- **Lines**: the file may differ only in such `uses` lines of a step at `runs.steps`, and each
  line names the same action before and after ([`core/pin.ts`](core/pin.ts)).
- **List**: the action stands on `ALLOWED_ACTIONS` in [`core/verdict.ts`](core/verdict.ts):
  `actions/checkout`, `actions/setup-node`, `actions/upload-artifact`,
  `actions/download-artifact` and `actions/github-script`. Only you add to the list.
- **Move**: a patch or minor version.
- **Facts of GitHub**: the tag of each version names its pinned commit. The new commit lies on the
  action's default branch, and its `action.yml` names `runs.using` `node20` or `node24`, a
  JavaScript action. Its release names that tag and is no draft and no prerelease. GitHub holds
  the release immutable, and it has been public for 14 days.

A fact GitHub answers with a 404 makes the update wait. Any other answer the check cannot read
fails the check. A composite or Docker action can load code its commit id does not fix, so only a
JavaScript action passes. Only an immutable release's tag cannot move, so only its publish time
dates the commit. The 14 days give a bad release time to be found, as an action bundles its
packages where the lockfile rule does not see them.

> [!WARNING]
> An update of an action in a workflow file never merges by itself: the merge app holds no
> Workflows permission.

> [!WARNING]
> A release younger than 14 days waits, and nothing judges it again when it turns 14 days old.
> Dependabot's cooldown of 14 days in `.github/dependabot.yml` opens the pull request only when it
> can merge.

> [!WARNING]
> An action whose releases GitHub does not hold immutable waits at every update. Its maintainers
> choose that.

## Who merges

Two jobs share the work, so the code that reads packages never holds the right to merge.

- **The check job** runs [`check`](check/action.yml). It runs npm code, with the job's read-only
  token and no secret. It decides, and it waits for CI.
- **The merge job** runs [`merge`](merge/action.yml) on a machine of its own, where no npm code
  ran. It holds the merge app's key and merges with `gh` alone.

Beside an organization admin, who bypasses both rulesets, only the merge app, a GitHub App of its
own, can merge, and only through a pull request. The organization's ruleset
`main: only the person` lets no one else but an organization admin change the default branch
([The rulesets](../organization/REFERENCE.md#the-rulesets)). The repository's ruleset
`main: required checks` names no app as a bypass, so the merge app waits for CI too.

> [!WARNING]
> GitHub's own auto-merge never uses the merge app's bypass, so it would wait for ever. The check
> job waits for CI itself instead. It runs as long as the CI it waits for, up to 30 minutes.

## The workflow files

A workflow is a file in `.github/workflows/`. It tells GitHub what to run on an event, such as a
new pull request. For the auto-merge a repository needs two or three such files. You do not write
them yourself, you copy the templates from this repository.

| File                          | Runs                               | What it does                                                |
| ----------------------------- | ---------------------------------- | ----------------------------------------------------------- |
| `dependabot-auto-merge.yml`   | on each pull request of Dependabot | decides and merges (`check`, then `merge`)                  |
| `dependabot-rerun.yml`        | once a day, or by hand             | re-runs failed runs once (`find-reruns`, then `rerun`)      |
| `dependabot-rerun-active.yml` | on each pull request of Dependabot | checks that the daily workflow is still on (`rerun-active`) |

**Public or private**

The templates lie in two folders, one for public and one for private repositories. Take the
folder that fits your repository's visibility.

| File                          | Public                                                                        | Private                                                                   |
| ----------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `dependabot-auto-merge.yml`   | [template](workflows/public/dependabot-auto-merge.yml)                        | [template](workflows/private/dependabot-auto-merge.yml), the same text    |
| `dependabot-rerun.yml`        | [template](workflows/public/dependabot-rerun.yml), reads without a permission | [template](workflows/private/dependabot-rerun.yml), needs two read rights |
| `dependabot-rerun-active.yml` | [template](workflows/public/dependabot-rerun-active.yml)                      | none                                                                      |

The reason for the difference: a job's token reads the pull requests and runs of a public
repository without a permission, and those of a private one only with `actions: read` and
`pull-requests: read`. And only in a public repository does GitHub disable a scheduled workflow
after
60 days without activity, so the third file exists only there. In a private repository it fails
before any request and says to delete it.

Three guards keep these files as they are:

- **Secrets**: a workflow Dependabot starts sees only Dependabot secrets. So the merge app's client
  id and key, `DEPENDABOT_AUTO_MERGE_CLIENT_ID` and `DEPENDABOT_AUTO_MERGE_PRIVATE_KEY`, are
  Dependabot secrets of the organization.
- **Supply check**: the [supply check](../supply-check/README.md) refuses any other text under
  these file names, and any other file that names one of these actions.
- **Workflow**: each action's program or script runs only from its workflow template, in the
  repository the job runs in. It reads the workflow's name from `github.workflow_ref` and refuses
  any other before any request of its own ([SECURITY-REFERENCE.md](../SECURITY-REFERENCE.md#the-dependabot-workflow-files)). In `merge` the app's
  token is made before the script refuses. It stays inside the action and is revoked when the job
  ends.

> [!WARNING]
> The merge app's key is a Dependabot secret of the organization. Any workflow file that a
> Dependabot event starts can read and use it, without any action of honeyglass/actions. Neither
> the supply check nor the actions see such a use.

## The daily re-run

pnpm installs no version younger than three days. The setting `minimumReleaseAge` in
`pnpm-workspace.yaml` says so. But a security update comes at once, with the first version that
fixes the alert, however young. Then `pnpm install` fails in CI, and nothing runs CI again. The
rerun workflow does, decided by time alone.

- **When**: at the first daily run after `minimumReleaseAge` has passed since the commit's first
  run was created. The age is the one the supply check allows for the repository.
- **What, first**: the failed jobs of each run beside the auto-merge run that failed on its first
  attempt.
- **What, then**: the auto-merge run, so the check reads CI as it now stands. This happens only
  when the auto-merge run passed on its first attempt, every other run succeeded, and one of them
  succeeded in a re-run that started after it.
- **Once**: a run is re-run on its first attempt only, whatever made it fail. A re-run GitHub
  refuses holds back no other.

These wait for you: a run that ended as `cancelled` or `timed_out`, an auto-merge run that failed,
and a run someone already re-ran by hand.

**Two checks before anything is re-run**

- **Visibility**: `find-reruns` fails unless GitHub's records of the workflow files fit the
  repository's visibility. Then nothing is re-run that day.
- **Turned off**: in a public repository GitHub disables a scheduled workflow after 60 days
  without activity. So on each pull request of Dependabot
  [`rerun-active`](rerun-active/action.yml) fails unless GitHub names `dependabot-rerun.yml`
  `active`. Its failed run is re-run with CI's failed runs once the rerun workflow is on again.

**The rights of the two jobs**

| Job     | Public repository                       | Private repository                      |
| ------- | --------------------------------------- | --------------------------------------- |
| `find`  | no permission                           | `pull-requests: read`, `actions: read`  |
| `rerun` | `actions: write`, `pull-requests: read` | `actions: write`, `pull-requests: read` |

`actions: read` reads every workflow, run and job of the repository with their logs, artifacts and
caches, its concurrency groups, its environments with their branch policies and protection rules,
and the OIDC subject claim customization. `actions: write` is the right GitHub requires to re-run.
`rerun` holds it on a machine of its own. In a public repository the reads of `find` were measured
to answer under `permissions: {}`.

The rule stands in [`core/reruns.ts`](core/reruns.ts), its guards in
[SECURITY-REFERENCE.md](../SECURITY-REFERENCE.md#re-runs).

> [!WARNING]
> The rerun workflow knows the auto-merge run by its file name,
> `.github/workflows/dependabot-auto-merge.yml`. Under any other name it counts as one more CI
> run: its failure is re-run as CI's is, and it is never re-run after CI passed.

> [!WARNING]
> A re-run runs the workflow version and the pins of its first run, not those on the default
> branch now.

> [!WARNING]
> A private repository made public lacks `dependabot-rerun-active.yml`. Its daily `find` fails
> until the file stands. A public repository made private keeps the file. Its daily `find` fails
> until you delete it.

On that last warning: GitHub keeps a record of each workflow file. Where it was measured, a file
deleted from the default branch had no record after that push. A file that ran only on another
branch keeps a record GitHub names `active`.

Not measured in a run: a private repository's `find` job without its two rights, and, under
`permissions: {}`, a list that holds an open pull request and the answer for a workflow GitHub
holds no record of.

## The repository's settings

`setup` tells GitHub which CI jobs must pass before a pull request merges. Run it once per
repository, with the token of an organization admin:

```sh
GITHUB_TOKEN=$(gh auth token) node dist/dependabot-auto-merge/ci/index.js \
  setup honeyglass/oriko -- 'checks (ubuntu-latest)'
```

It creates the ruleset `main: required checks`, or replaces the one of that name. Name each check
as GitHub names the job, with its matrix values. Each check binds to the GitHub Actions app. `setup`
writes nothing when GitHub's list of rulesets may be cut at a full page or names
`main: required checks` twice, and it stops when GitHub holds the ruleset otherwise than sent.

> [!WARNING]
> The ruleset requires only the checks you named. A job added to `ci.yml` later, or a new matrix
> value, does not hold back a merge until you run `setup` again with the new list.

## When a run fails

A run is one execution of a workflow on GitHub, shown in the repository's "Actions" tab. Two
matter here: the auto-merge run on each pull request of Dependabot, and the daily run of the rerun
workflow.

- **`no merge, left to the person`**: the auto-merge run passes and nothing merges. The line names
  the first reason.
- **The check fails on a read**: the registry or GitHub answers nothing in time, fails, redirects,
  or answers what the check cannot read. The rerun workflow never re-runs a failed auto-merge run.
  You re-run it, or Dependabot's next pull request for the same update is judged anew.
- **The wait runs out**: re-run the job once CI finished.
- **No ruleset requires a check**: run `setup`.
- **`rerun-active` fails**: first turn the rerun workflow on with the `gh workflow enable` it
  names, then re-run the job. On a 404, add `dependabot-rerun.yml` first.
- **The daily `find` fails**: make the workflow files those of the folder it names, or run the
  `gh workflow enable` it names. In a private repository a refused read may mean the `find` job
  lacks `actions: read` or `pull-requests: read`.
- **A run you re-ran by hand fails again**: re-run it again, as the workflow re-runs a run once.
  A `rerun-active` run re-run before `gh workflow enable` fails again, and holds the auto-merge
  run back until you re-run it once more.

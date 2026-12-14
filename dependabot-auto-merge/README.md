# dependabot-auto-merge

Merges Dependabot's pull requests for you when CI is green and every package you name in
`package.json` moves only a patch or minor version. A larger move of such a package, such as a
major version, stays open until you merge it yourself.

A patch or minor version promises to break nothing you use. A major version may, so you read
what it changes before you merge it.

## Requirements

- a repository that installs with pnpm, so it has a `package.json` and a `pnpm-lock.yaml`
- a CI job that runs the [supply check](../supply-check/README.md)
- the organization's settings and its merge app, as
  [organization's README](../organization/README.md) says
- the token of an organization admin, for step 2 below

## Install

You set a repository up once, in four steps:

1. **Merge app**: install the merge app on the repository and add the repository to its two
   secrets ([Done by the person in the browser](../organization/README.md#done-by-the-person-in-the-browser)).
2. **Required checks**: run `setup` once and name the CI jobs that must pass, the job that runs
   the supply check among them ([The repository's settings](REFERENCE.md#the-repositorys-settings)).
3. **Workflow files**: copy the templates for your repository's visibility, public or private,
   into `.github/workflows/`, and replace every `<commit>` with one commit of honeyglass/actions
   whose CI was green ([The workflow files](REFERENCE.md#the-workflow-files)).
4. **Dependabot**: copy this repository's [`.github/dependabot.yml`](../.github/dependabot.yml)
   and name your own folders in it. It proposes npm updates weekly after 3 days, updates of
   actions monthly after 14 days, and no major version.

To call the code from a tool instead, install `@honeyglass/actions` as
[supply-check's README](../supply-check/README.md#as-a-package) says:

```ts
import { verdictOf, rulesetsOf, rerunsOf } from '@honeyglass/actions/dependabot-auto-merge';
```

## An example

Dependabot opens a pull request that moves `zod` from 4.6.4 to 4.6.5.

1. The check reads the change: a patch version. That is allowed.
2. CI runs and passes.
3. The pull request merges. Nobody clicked anything.

A pull request that moves `zod` from 4.6.5 to 5.0.0 is a major version. The check says so, and the
pull request waits for you.

## When Dependabot opens a pull request

Dependabot proposes updates on a schedule, and for npm packages also at once when a vulnerability
is known. All are judged by the same rules.

|                    | npm, scheduled       | Actions, scheduled   | npm, security update                         |
| ------------------ | -------------------- | -------------------- | -------------------------------------------- |
| When               | once a week          | once a month         | at once, when GitHub reports a vulnerability |
| Which versions     | patch and minor only | patch and minor only | the first that fixes it, a major too         |
| Age of the version | at least 3 days      | at least 14 days     | any, also one hour                           |
| Typical result     | merges               | see the table below  | merges, or waits 3 days, or waits for you    |

The schedule stands in the repository's `.github/dependabot.yml`; the table shows this
repository's. Security updates are a setting of the organization and come for npm packages alone.

## The two waiting times

| Time    | Holds for                                                                                                                               |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 3 days  | every version, before pnpm installs it (`minimumReleaseAge`)                                                                            |
| 14 days | new things the check cannot place: a new package of other maintainers, a version from a new publisher, a new release of a GitHub Action |

The reason for both: a compromised release is usually found and pulled within hours. So a
security update younger than 3 days first fails in CI. A daily workflow runs CI again, once, after
3 days ([The daily re-run](REFERENCE.md#the-daily-re-run)). Nothing judges a version again when
it turns 14 days old: it waits for you, or for Dependabot's next pull request.

## What merges by itself

| Dependabot's pull request …                                                                      | Result        |
| ------------------------------------------------------------------------------------------------ | ------------- |
| moves a package you name in `package.json` a patch or minor (1.2.3 to 1.2.4 or 1.3.0)            | merges        |
| moves the version of an allowed action in an `action.yml` a patch or minor                       | merges        |
| moves a package you name in `package.json` a major, a 0.x minor (0.3.1 to 0.4.0) or a prerelease | waits for you |
| moves the version of an action in a workflow file in `.github/workflows/`                        | waits for you |

On the two rows about actions: Dependabot also updates GitHub Actions such as `actions/checkout`.
Only a repository that offers actions itself, as this one does, has an `action.yml`. Every
repository has workflow files, and you merge their updates yourself.

The number of packages a pull request changes does not decide. A weekly pull request can move
twenty packages at once. What counts is the move of each single package: when every move is
allowed, it merges. When a single one is not, the whole pull request waits, and the check's
output names it.

The check judges every version the lockfile gains, also those of the packages your packages
depend on. A package that only comes along with another may make a larger move or be new, by the
six cases in the reference. A pull request that Dependabot did not open, or that changes other
files, always waits for you. All rules stand in the [reference](REFERENCE.md), the bounds of the
check's reads in [SECURITY.md](../SECURITY.md).

## The flow

```text
 1 open             2 decide            3 wait              4 merge

 Dependabot   ──▶   check job     ──▶   check job     ──▶   merge job
 opens a            "may this           waits for CI        merges and
 pull request       merge?"             to pass             deletes the branch
```

1. **Open**: Dependabot opens a pull request.
2. **Decide**: the check job reads what the pull request changes and prints one line. Either
   `merge once the required checks pass: …`, or `no merge, left to the person: …` with the reason.
   The person is you.
3. **Wait**: the check job waits until CI passed, up to 30 minutes.
4. **Merge**: a second job merges the pull request and deletes its branch. It merges exactly the
   commit the check judged.

## When something fails

A run is one execution of a workflow on GitHub. You see it in the repository's "Actions" tab and
on the pull request.

| You see …                                    | Do this                                                                                                             |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `no merge, left to the person` and a reason  | The reason says why. Merge or close it yourself. After a failed required check the daily re-run may still merge it. |
| the check failed while reading npm or GitHub | Re-run the job. No workflow does that for you.                                                                      |
| the wait for CI ran out                      | Re-run the job once CI finished.                                                                                    |
| "no ruleset requires a check"                | Run `setup`.                                                                                                        |
| `rerun-active` or the daily `find` failed    | Do what the message names: a `gh workflow enable`, or workflow files to copy or delete.                             |

More cases: [When a run fails](REFERENCE.md#when-a-run-fails).

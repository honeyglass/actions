# dependabot-auto-merge

Two actions, one per job, merge a pull request Dependabot opened and pushed, when it changes only
`package.json` and `pnpm-lock.yaml` and every update in it moves a minor or patch version, once the
checks the default branch requires pass, the supply check among them. Everything else waits for
the person: a major version, an update without a type, an update of a GitHub Action, a push by
someone else, a second commit, a commit GitHub did not verify, another target branch, a required
check that failed.

## Why a GitHub App merges

The organization's ruleset `main: only the person` lets only an organization admin change the
default branch, so neither Dependabot nor the job's `GITHUB_TOKEN` can merge. A GitHub App of its
own, the merge app, is the one exception: it may bypass that ruleset through a pull request only,
in the repositories the person installed it on. The program [`organization`](../organization/README.md)
writes that ruleset. The repository's ruleset `main: required checks` requires the checks and
names no app as a bypass, so the merge app waits for them like everyone else.

[`check`](check/action.yml) runs the check's npm code with the job's read-only token and no
secret, and waits for the required checks. [`merge`](merge/action.yml) runs in a job of its own, on
a machine where no npm code ran: it makes a token of the merge app, limited to the repository's
contents and pull requests, merges through the API the head commit the check judged, so a commit
pushed since does not merge, and deletes the pull request's branch under `dependabot/`, as
Dependabot leaves some behind. [`merge.sh`](merge/merge.sh) does both requests with `gh` alone.

> [!WARNING]
> GitHub's auto-merge never uses the merge app's bypass, so it would wait for ever. The check job
> waits for the checks itself instead, up to 30 minutes, and runs as long as the CI it waits for.

> [!WARNING]
> An update of a GitHub Action changes a workflow, which then runs in the very CI that gates it, so
> it never merges without the person.

## As an action

`.github/workflows/dependabot-auto-merge.yml` in each repository:

```yaml
name: dependabot-auto-merge

on:
  pull_request:

permissions:
  contents: read

jobs:
  # Runs the check's npm code with a read-only token and no secret, and answers merge true or false.
  # github.actor is who pushed, as GitHub names it; the pull request's author alone proves nothing.
  check:
    if: github.actor == 'dependabot[bot]' && github.event.pull_request.user.login == 'dependabot[bot]'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: read
      checks: read
    outputs:
      merge: ${{ steps.check.outputs.merge }}
    steps:
      # Pinned to a pushed commit of honeyglass/actions whose CI was green, as ci.yml pins the
      # supply check. The check allows only minor and patch updates of package.json and
      # pnpm-lock.yaml; see its README.
      - id: check
        uses: honeyglass/actions/dependabot-auto-merge/check@<commit>
  # A machine of its own, where no npm code ran, holds the merge app's key.
  merge:
    needs: check
    if: needs.check.outputs.merge == 'true'
    runs-on: ubuntu-latest
    steps:
      - uses: honeyglass/actions/dependabot-auto-merge/merge@<commit>
        with:
          client-id: ${{ secrets.DEPENDABOT_AUTO_MERGE_CLIENT_ID }}
          private-key: ${{ secrets.DEPENDABOT_AUTO_MERGE_PRIVATE_KEY }}
```

A workflow Dependabot starts sees only Dependabot secrets, so both are Dependabot secrets of the
organization.

## The repository's settings

Once per repository, with the token of an organization admin:

```sh
GITHUB_TOKEN=$(gh auth token) node dist/dependabot-auto-merge/ci/index.js \
  setup honeyglass/oriko -- 'checks (ubuntu-latest)'
```

It creates the ruleset `main: required checks`, or replaces the one of that name. Each check is
named as GitHub names the job, with its matrix values, and binds to the GitHub Actions app, so a
status another app reports under the same name does not count. The merge app's bypass comes from
the organization's ruleset, which [`organization`](../organization/README.md) writes once for every
repository.

> [!WARNING]
> The ruleset requires only the checks `setup` named, and the job waits for those alone. A job
> added to `ci.yml` later, or a new matrix value, does not hold back a merge until `setup` runs
> again with the new list.

## As a package

```ts
import { verdictOf, rulesetsOf } from '@honeyglass/actions/dependabot-auto-merge';
```

# dependabot-auto-merge

The action merges a pull request Dependabot opened, when every update in it moves a minor or patch
version, once the checks the default branch requires pass, the supply check among them. Everything
else waits for the person: a major version, an update without a type, a second commit, a commit
GitHub did not verify, another target branch, a required check that failed.

## Why a GitHub App merges

The ruleset `main: only the person` lets only an organization admin change the default branch, so
neither Dependabot nor the job's `GITHUB_TOKEN` can merge. A GitHub App of its own, the merge app,
is the one exception: it may bypass that ruleset through a pull request only. The second ruleset,
`main: required checks`, requires the checks and names no app as a bypass, so the merge app waits
for them like everyone else.

The check runs with the job's read-only token, and so does the wait for the required checks. Only
once they passed does the step make a token of the merge app, limited to the repository's contents
and pull requests, and merge through the API the head commit it checked: a commit pushed after the
check does not merge. Then it deletes the pull request's branch, as Dependabot leaves some behind;
only a branch under `dependabot/` goes.

> [!WARNING]
> GitHub's auto-merge never uses the merge app's bypass, so it would wait for ever. The job waits
> for the checks itself instead, up to 30 minutes, and runs as long as the CI it waits for.

## As an action

`.github/workflows/dependabot-auto-merge.yml` in each repository:

```yaml
name: dependabot-auto-merge

on:
  pull_request:

# Read only: the check reads the pull request and its check runs; the merge app's token merges.
permissions:
  contents: read
  pull-requests: read
  checks: read

jobs:
  merge:
    if: github.event.pull_request.user.login == 'dependabot[bot]'
    runs-on: ubuntu-latest
    steps:
      - uses: honeyglass/actions/dependabot-auto-merge@<commit>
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
  setup honeyglass/oriko <app id> -- 'checks (ubuntu-latest)'
```

It creates both rulesets, or replaces a ruleset of the same name. Each check
is named as GitHub names the job, with its matrix values, and binds to the GitHub Actions app, so
a status another app reports under the same name does not count.

> [!WARNING]
> The ruleset requires only the checks `setup` named, and the job waits for those alone. A job
> added to `ci.yml` later, or a new matrix value, does not hold back a merge until `setup` runs
> again with the new list.

## As a package

```ts
import { verdictOf, rulesetsOf } from '@honeyglass/actions/dependabot-auto-merge';
```

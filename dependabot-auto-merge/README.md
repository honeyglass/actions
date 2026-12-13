# dependabot-auto-merge

Two actions, one per job, merge a pull request Dependabot opened and pushed from a branch under
`dependabot/` of the repository itself, when it changes only `package.json` and `pnpm-lock.yaml`
and every version its lockfiles add moves a minor or patch version or a step of the lockfile rule
lets it through, or only `action.yml` files whose pins move by the
[Actions rule](#the-actions-rule), once the checks the default branch requires pass, the supply
check among them. Everything else waits for the person: a direct dependency's major version or a
move from or to a prerelease, a package new to the lockfile that no step lets through, a version
that moves down, a `package.json` change beyond its dependency values, an update of a GitHub Action
in a workflow file or one the Actions rule does not let through, a push by someone else, a second
commit, a commit GitHub did not verify, another target branch, a head branch outside `dependabot/`
or in another repository, a required check that failed, after at most one re-run by the
[rerun workflow](#the-rerun-workflow).

The check reads each changed `pnpm-lock.yaml` and `package.json` at the commit's parent and at the
commit, so a security update, whose commit names no update type, is judged as a weekly one is.
Each version a lockfile adds is judged against the highest version of its package below it, and
each dependency of an importer or of a package against the version that importer or package used
at the parent, by npm's caret range, so 0.3.1 to 0.4.0 counts as a major version. A `package.json` passes only when
it changes nothing but values of `dependencies`, `devDependencies` and `optionalDependencies`, each
to the specifier its lockfile records. The rules stand in [`core/lockfile.ts`](core/lockfile.ts)
and [`core/manifest.ts`](core/manifest.ts).

The steps of the lockfile rule let a package's own dependencies through, never an importer's: a
package that starts to depend on a version the lockfile holds, on an alias of one, or on a minor or
patch of a package it holds; and, under a package whose own version moves a minor or patch, or
moves a major the steps let through in turn, a dependency that moves to a major version, a 0.x
minor, a 0.0.x version or a prerelease, and a package new to the lockfile that the registry still
serves with the lockfile's integrity, whose maintainers all maintain the package that depends on
it, when neither version has provenance or both name the same source repository, or else whose
version has been public for 14 days. The merge line names each such update with its step and the
package it moves under.

Every version a lockfile adds of a package the lockfile holds, direct or not, passes only when its
publisher published one of the held versions of that package, each version as the registry serves
it with the integrity its lockfile records; else once it has been public for 14 days and the
registry still serves it with the lockfile's integrity, as a new package's must. The publisher is
what the registry names as `_npmUser`: for trusted publishing its provider and the id of its
configuration, so a version from another configuration, such as another repository, counts as one
of a new publisher; else the account that published it, by a name npm allows an account, as
npm-user-validate 4.0.0 defines it. The registry serves a
configuration's id as a lower-case UUID, with or without a leading `oidc:`, both read as the same
configuration; npm documents neither form, and any other form, like a version whose publisher the
registry does not name, counts as one of a new publisher. When a held version has provenance, as
its `dist.attestations` marks it, a version passes only with an SLSA provenance statement naming
the same source repository as that of the nearest held version with provenance, else it waits 14
days too: a stolen account token publishes without provenance, or with provenance from another
repository.

For these facts the check reads the npm registry, registry.npmjs.org. For a new package and the
package that depends on it, it reads the packument, npm's word for what the registry serves of a
package, and the attestations of each version it reads of them, whether its entry marks them or
not: a 404 or an answer without an SLSA provenance statement reads as no provenance only for a
version whose entry marks none. For every other version of a held package, it reads its version
manifest, what the registry serves of one version, then those of the held versions, nearest
first, until one has the same publisher and it knows the nearest held version with provenance;
then the attestations of the version and of that held version, when both have provenance, and
the packument only for a version the publisher rule holds back. It reads at most 50 packuments,
300 attestations and 600 version manifests per pull request.
It reads only when nothing else makes the pull request wait, sends no token, no cookie and no
authorization header, and follows no redirect. A provenance statement counts as the registry
serves it, bound to its version by its subject and sha512; its signature is not verified.
`npm_config_registry` may name registry.npmjs.org, with or without the trailing slash npm writes,
or a server on 127.0.0.1, as the tests run one; any other value fails the check when it reads the
registry. A registry that answers nothing in time or fails, and any answer the check cannot read,
fail the check too. The rerun workflow never re-runs a failed auto-merge run, so the person
re-runs it, or Dependabot's next pull request on the same line is judged anew.

> [!WARNING]
> Every version a lockfile adds counts, a sub-dependency's too. A weekly update or a security fix
> waits for the person when it brings in a version below every one the lockfile holds, a direct
> dependency's major, 0.x minor or 0.0.x version, or a sub-dependency's major or a new package
> under a package whose own version stays. A package new to the lockfile waits at any age when the
> registry does not know it, does not serve its version, or serves it with another integrity than
> the lockfile's, and while it is younger than 14 days when the registry does not show the
> maintainers and source of the package that depends on it. A version of a held package from a
> publisher of none of its held versions, or without provenance of the source repository of the
> nearest held version with provenance, waits while it is younger than 14 days, as a new package
> does, also a security fix's. A direct dependency merges only between two releases: a move from or
> to a prerelease waits, also `1.2.3-rc.1` to `1.2.3-rc.2`. Nothing re-runs the check when such a
> version turns 14 days old: only a re-run of the auto-merge run by the rerun workflow, or
> Dependabot's next pull request on the same line, judges it again, so a security update with such
> a version waits for the person.

## The Actions rule

A pull request whose every changed file is a modified `action.yml` or `action.yaml` outside
`.github/workflows/`, where GitHub keeps workflows, is judged by the Actions rule. Both texts of
each file may differ only in lines of the form `uses: <owner>/<name>@<commit> # v<x>.<y>.<z>`, as
Dependabot pins a step, each the `uses` of a step at `runs.steps`, naming the same action before
and after; the rule stands in [`core/pin.ts`](core/pin.ts). The action's repository must stand on
`ALLOWED_ACTIONS` in [`core/verdict.ts`](core/verdict.ts) with GitHub's repository id, as a name
alone does not say whose repository it is: `actions/checkout` (197814629), `actions/setup-node`
(189476904), `actions/upload-artifact` (192625955), `actions/download-artifact` (192626254) and
`actions/github-script` (205262760). Only the person adds to it. `actions/create-github-app-token`
is not on it, as it receives the merge app's key. The move must be a minor or patch by npm's caret
range, as a direct dependency's, and each version of a repository must stand at one commit in all
the pull request's pins, as its tag names one.

For each move the check then reads GitHub with the job's token, GET requests to api.github.com
alone: the repository's id and name must be the list's; the tag `v<version>` of the old and of the
new version must each name the pinned commit, an annotated tag resolved once; GitHub's compare of
the repository's default branch with the new commit must answer `identical` or `behind`, and a
commit GitHub does not know lies on no default branch; the `action.yml` at the new commit must
name `runs.using` `node20` or `node24`, a JavaScript action, which runs only files of its own
commit, where a composite or Docker action can load code its commit id does not fix; and the
release of the new tag must name that tag, be no draft and no prerelease, be held immutable by
GitHub, and have been published 14 days ago, as only an immutable release's tag cannot move, so
only its publish time dates the commit. A 404 for a tag, a compare, the `action.yml` or a release
is such a fact, and the pull request waits; any other answer the check cannot read fails it. It
reads at most 10 pairs of an action and a version per pull request, refused before the first
request, and as each version stands at one commit, those pairs bound the reads to 48 requests:
one for the repository, two for each version's tag, and a compare, an `action.yml` and a release
for each new version. Each request has 30 s, and no request starts after 10 minutes. The merge
line names each move with its commit and its release's age, such as
`"actions/setup-node" 7.0.0 → 7.2.0 (minor, 8fccf15, immutable release, 15 days public)`.

> [!WARNING]
> An action on the list whose releases GitHub does not hold immutable, as its maintainers choose,
> waits for the person at every update. A release younger than 14 days waits too, and nothing
> re-runs the check when it turns 14 days old; Dependabot's cooldown of 14 days for actions in
> `.github/dependabot.yml`, which a test holds equal to the rule's age, opens the pull request when
> it can merge.

## Why a GitHub App merges

The organization's ruleset `main: only the person` lets only an organization admin change the
default branch, so neither Dependabot nor the job's `GITHUB_TOKEN` can merge. A GitHub App of its
own, the merge app, is the one exception: it may bypass that ruleset through a pull request only,
in the repositories the person installed it on. The program [`organization`](../organization/README.md)
writes that ruleset. The repository's ruleset `main: required checks` requires the checks and
names no app as a bypass, so the merge app waits for them like everyone else.

[`check`](check/action.yml) runs the check's npm code with the job's read-only token and no
secret, reads the npm registry with no token at all, and waits for the required checks.
[`merge`](merge/action.yml) runs in a job of its own, on a machine where no npm code ran: it
makes a token of the merge app, limited to the repository's contents and pull requests, merges
through the API the head commit the check judged, so a commit pushed since does not merge, and
deletes the pull request's branch under `dependabot/`, as Dependabot leaves some behind.
[`merge.sh`](merge/merge.sh) does both requests with `gh` alone.

The program's requests to GitHub's API follow no redirect, as its registry reads do. A contents
read answered 302, and a repository read answered 301, as a renamed or transferred repository
answers, fail the job for the person instead of being followed with the token.

> [!WARNING]
> GitHub's auto-merge never uses the merge app's bypass, so it would wait for ever. The check job
> waits for the checks itself instead, up to 30 minutes, and runs as long as the CI it waits for.

> [!WARNING]
> An update of a GitHub Action in a workflow file never merges without the person: the merge app
> holds no Workflows permission, and a workflow sets the triggers, rights and secrets of its jobs.
> An update of an `action.yml` merges by the Actions rule alone. Both run in the CI that gates the
> pull request, an `action.yml` whenever a workflow of the repository uses it by a local path, so
> the rule takes no trust in the new commit from that CI's result.

## As an action

Each repository copies the workflow templates of its visibility into `.github/workflows/`, under
their names, with every `<commit>` one pushed commit of honeyglass/actions whose CI was green:
the files of [`workflows/public/`](workflows/public/) or [`workflows/private/`](workflows/private/).
The [supply check](../supply-check/README.md) refuses any other text under these names, and any
other file that names one of these actions.

`.github/workflows/dependabot-auto-merge.yml` in each repository, the same text in both folders:
[`workflows/public/dependabot-auto-merge.yml`](workflows/public/dependabot-auto-merge.yml) and
[`workflows/private/dependabot-auto-merge.yml`](workflows/private/dependabot-auto-merge.yml).

A workflow Dependabot starts sees only Dependabot secrets, so the merge app's client id and key,
`DEPENDABOT_AUTO_MERGE_CLIENT_ID` and `DEPENDABOT_AUTO_MERGE_PRIVATE_KEY`, are Dependabot secrets
of the organization.

Each action runs only from its workflow template in the repository the job runs in, as
`github.workflow_ref` names the workflow: `check` and `merge` from
`.github/workflows/dependabot-auto-merge.yml`, `find-reruns` and `rerun` from
`dependabot-rerun.yml`, `rerun-active` from `dependabot-rerun-active.yml`. Its `action.yml`
passes the value from the context, which no caller sets, and its program or script refuses any
other workflow before any request. A workflow that runs an action through an action of the
repository or a reusable workflow names another file and is refused, and the supply check holds a
file under a workflow template's name to that workflow template, so only a workflow template runs
these actions. In `merge` the app's token is made before the script refuses; it stays inside the
action and is revoked when the job ends.

> [!WARNING]
> The merge app's key is a Dependabot secret of the organization. Any workflow file that a
> Dependabot event starts can read it and use it without any action of honeyglass/actions, and
> neither the supply check nor the actions see such a use.

## The rerun workflow

A security update comes at once, with the first version that fixes the alert, however young. CI's
frozen install refuses a version younger than `minimumReleaseAge`, three days, and nothing runs CI
again. A second workflow re-runs it, decided by time alone: every version in the commit was
published before the commit reached GitHub, which is when its first run was created, so from
that moment plus `minimumReleaseAge` on the release age can no longer refuse it. The re-run comes
with the workflow's first daily run after that moment. The age is the one the
[supply check](../supply-check/README.md) allows for the repository.

Once a day, [`find-reruns`](find-reruns/action.yml) reads the fields it decides by of every open
pull request, whoever opened it, keeps those Dependabot opened against the default branch from a
branch under `dependabot/` of the repository itself, the ones the check admits, of every update
type, and reads their head commit's runs. It counts Dependabot's own runs alone:
`pull_request` runs of `dependabot[bot]` on the repository's own branch, so no run of another
actor or of a fork holds them back. Then it names:

- `rerun-failed-jobs`: each run beside the auto-merge run that failed (conclusion `failure`) on
  its first attempt, which started before the age passed, once the age has passed;
- `rerun`: the auto-merge run, once it succeeded on its first attempt without a merge, every
  other run succeeded, and one of them on an attempt that started after the auto-merge run's, so
  the check reads the checks as they now stand.

A run is re-run on its first attempt only, as GitHub counts it, so each failure gets one re-run,
whatever its cause; no log text decides. No other run is ever re-run: one that ended `timed_out`,
`cancelled` or with any conclusion other than `failure`, an auto-merge run that failed, a run
someone already re-ran by hand. A run created more than 30 days ago is not named, as GitHub
re-runs it no more. A re-run GitHub refuses holds back no other: `rerun.sh` asks for each
and fails the job at the end, naming the refused runs.

> [!WARNING]
> The rerun workflow knows the auto-merge run by its file, `.github/workflows/dependabot-auto-merge.yml`.
> Under any other name it counts as one more run: its failure is re-run as CI's is, and it is
> never re-run after CI passed.

> [!WARNING]
> A run someone already re-ran by hand, CI, [`rerun-active`](rerun-active/action.yml) or the
> auto-merge run, is never re-run by the workflow: it waits for the person, who re-runs it again.
> A `rerun-active` run re-run before `gh workflow enable` fails again, and holds the auto-merge run
> back until the person re-runs it once more.

> [!WARNING]
> A re-run runs the workflow version and the pins of its first run, not those on the default
> branch now. A pull request whose runs started before the pins moved is judged again by the code
> it was first judged by.

[`rerun`](rerun/action.yml) needs the job token's `actions: write`, the right GitHub requires to
re-run. GitHub's table of the permissions of apps gives the same right more: re-run any run of
the repository, any of its jobs or its failed jobs; approve, cancel, force-cancel and delete a
run; delete a run's logs, an artifact and caches; disable and enable a workflow; create a
`workflow_dispatch` event; set the OIDC subject claim customization. So the job runs on a machine
of its own, where no npm code ran, and runs `gh` alone. [`rerun.sh`](rerun/rerun.sh) takes run
ids alone and re-runs them only when GitHub, asked in that job, names each one a `pull_request`
run of `dependabot[bot]` on the repository's own branch whose commit is the head of an open pull
request `dependabot[bot]` opened against the default branch from a branch under `dependabot/` of
the repository itself. So a run of a merged pull request, of an earlier head, or of a branch the
check refuses is never re-run, whatever `find-reruns` named, even a run an older check judged.
Listing the open pull requests needs `pull-requests: read`; `gh`'s `--jq` keeps their commit ids
alone, so no title, branch name or text reaches the shell. A re-run keeps its run's actor, event and commit, so it runs with
Dependabot's privileges, and the check judges the same commit again.

In a public repository the `find` job asks for no permission, `permissions: {}`, and its token then
holds `Metadata: read` alone. Measured on 2026-12-11 in a public repository of the organization: a
job under `permissions: {}`, whose log listed `Metadata: read` as its token's one permission, ran
`find-reruns`, which passed on an empty list of open pull requests (HTTP 200), and a separate `gh`
request of the same job read the runs of a Dependabot head commit (HTTP 200). A list that holds
an open pull request was not read by such a token in a run; the same day, a request with no token
at all got the one open Dependabot pull request of this repository with HTTP 200. GitHub's docs
data marks both lists as readable for public resources (`allowsPublicRead`). In a private
repository the job holds `actions: read` and `pull-requests: read`. A private repository's file
without them should fail; no run there measured it. `find-reruns` reads the repository's
visibility first, as the scheduled event carries no payload. When GitHub refuses a list or a
workflow's record for the person, it keeps the refusal's next, and only for a private repository
adds the two rights, as the step to take if one is missing. The `rerun` job holds
`actions: write` and `pull-requests: read` in both files.

Before it reads any pull request, `find-reruns` reads GitHub's record of each workflow template's
name and checks that the records fit the visibility: each name of its folder of workflow
templates must have a record GitHub names `active` at `.github/workflows/<name>`, and a name only
the other folder holds must have no record or one GitHub names `deleted`. Otherwise the job fails,
names the folder or the `gh workflow enable` that turns a workflow on, and nothing is re-run that
day. So a private repository made public, of which GitHub holds no record of
`dependabot-rerun-active.yml`, fails its next daily run, without a push. A record is GitHub's,
not the default branch's: where it was measured, a file deleted from the default branch had no
record after that push, while a file that ran only on another branch keeps a record GitHub names
`active`. So `find-reruns` sees a file deleted from the default branch, as the supply check does
at the next push, and it also counts a file the default branch never held. The four reads use
the rights the job already holds; under `permissions: {}` no run measured the answer for a
workflow GitHub holds no record of.

`.github/workflows/dependabot-rerun.yml` in each public repository with the auto-merge workflow:
[`workflows/public/dependabot-rerun.yml`](workflows/public/dependabot-rerun.yml).

`.github/workflows/dependabot-rerun.yml` in each private repository with the auto-merge workflow:
[`workflows/private/dependabot-rerun.yml`](workflows/private/dependabot-rerun.yml).

> [!WARNING]
> A public repository with the private `dependabot-rerun.yml` fails the supply check at its next
> push or pull request, as the file is not the public workflow template.

In a public repository GitHub disables a scheduled workflow after 60 days without activity, and
then no re-run comes; the workflow cannot report that itself. So in a public repository a third
workflow runs on each Dependabot pull request: [`rerun-active`](rerun-active/action.yml) reads
the state GitHub names for `dependabot-rerun.yml` and fails unless it is `active`, naming
`gh workflow enable dependabot-rerun.yml -R <repo>`, which turns it on again. Its failed run is
one more run of the pull request: once the rerun workflow is on again and the age has passed, it
is re-run with CI's failed runs, and the auto-merge run follows. So the person turns the workflow
on first. A `rerun-active` run that failed again after a re-run, by hand while the workflow was
still off or on a second error of GitHub's, needs one more re-run by hand once the workflow is on,
as the workflow re-runs a run once.

The job asks for no permission, `permissions: {}`, and its token then holds `Metadata: read`
alone. Measured on 2026-12-11 in a public repository of the organization: a job under
`permissions: {}`, whose log listed `Metadata: read` as its token's one permission, read the rerun
workflow's state with HTTP 200 and passed. GitHub's docs data marks the request as readable for
public resources (`allowsPublicRead`); its page says "Anyone with read access to the repository
can use this endpoint." The job runs in a workflow of its own, on a machine where no npm code ran,
and runs `gh` alone, from [`rerun-active.sh`](rerun-active/rerun-active.sh); `gh`'s `--jq` keeps
the state alone.

A private repository has no `dependabot-rerun-active.yml`. GitHub disables a scheduled workflow
for inactivity in a public repository alone. In a private one, by GitHub's table of the
permissions of apps, reading the state needs `actions: read`; no run there measured it. The same
right reads every workflow, run and job of the repository with their logs, artifacts and caches,
its concurrency groups, its environments with their branch policies and protection rules, and the
OIDC subject claim customization, and there the job would hold it only to catch a workflow turned
off by hand or a missing file. The action passes the visibility the pull request event names, and
only `false` goes on to the request: in a private repository the job fails before any request,
says to delete the file, and names no right; a value other than `true` or `false`, as an event
without a repository gives, stops it before any request as well.

> [!WARNING]
> A private repository made public lacks this file; its next daily `find` fails, names the public
> folder and re-runs nothing until the file stands. A public repository made private keeps its
> file; the job then fails on the next Dependabot pull request and says to delete it, and the
> daily `find` fails while GitHub holds a record of the file that is not `deleted`. Where it was
> measured, deleting the file from the default branch removed the record, so the daily `find`
> passes again. A record from a run of the file on another branch alone stays `active`, and the
> daily `find` stays red while GitHub keeps it.

`.github/workflows/dependabot-rerun-active.yml` in each public repository with the rerun workflow:
[`workflows/public/dependabot-rerun-active.yml`](workflows/public/dependabot-rerun-active.yml).

## The repository's settings

Once per repository, with the token of an organization admin:

```sh
GITHUB_TOKEN=$(gh auth token) node dist/dependabot-auto-merge/ci/index.js \
  setup honeyglass/oriko -- 'checks (ubuntu-latest)'
```

It creates the ruleset `main: required checks`, or replaces the one of that name, and refuses to
write it when two rulesets of the repository carry that name, or GitHub lists a full page of 100
rulesets of the repository, behind which one of that name may stand. After the write it reads the
ruleset back, as [`organization`](../organization/README.md#the-command) does, and stops when
GitHub holds a field other than sent. Each check is named as GitHub
names the job, with its matrix values, and binds to the GitHub Actions app, so a status another
app reports under the same name does not count. The merge app's bypass comes from the
organization's ruleset, which [`organization`](../organization/README.md) writes once for every
repository.

> [!WARNING]
> The ruleset requires only the checks `setup` named, and the job waits for those alone. A job
> added to `ci.yml` later, or a new matrix value, does not hold back a merge until `setup` runs
> again with the new list.

## As a package

```ts
import { verdictOf, rulesetsOf, rerunsOf } from '@honeyglass/actions/dependabot-auto-merge';
```

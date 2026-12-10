# Plan: Dependabot's security pull requests reach main without the person

Date: 2026-12-10, revised 2026-12-11. Work item: TODO #11 of honeyglass/actions, with #10 and #3.
The person's goal: "dass es unsere Sicherheitskriterien erfüllt und weitestgehend automatisiert ist."

This is a plan. Nothing here is built yet.

## Status

Decided (section 9.1):

- D7, by the person on 2026-12-11: alerts and security updates for new repositories come from
  the organization's code security configuration, as the default for new repositories.
- D1 to D6, D8 and D9, by the person on 2026-12-11: the recommended variant of each ("ja passt
  alle soweit").
- The names of section 9.2 the person saw, on 2026-12-11: `dependabot-rerun.yml`, `find-reruns`,
  `rerun`, `rerun-failed-jobs`, `dependabot: alerts and security updates`, and the folder
  `plannings/` for this plan.

Open for the person:

- D10: how a disabled rerun workflow gets noticed (sections 3.6 and 9.3). Its recommended
  variant gives one job a new right, so it waits for the person; package 2b waits with it.
- Two names of section 9.2: `ChangedFileContent`, which replaced the agreed `ChangedLockfile`
  in this revision and is built under that name until the person says otherwise, and
  `rerun-state`, which waits with D10.

Changed in this revision (2026-12-11):

- The decisions above are recorded; section 9 splits decided and open.
- `package.json` is now judged by its content, not by its name alone (section 2.4), tested
  against all 82 Dependabot pull requests with a manifest change in the 13 repositories; the
  lockfile's other content is pinned too (section 2.2).
- The scheduled workflow's 60 days without activity: facts, a check and D10 (section 3.6).
- Facts: CI runs on Linux only; the required checks in section 4; a private repository's
  `ignorePnpmfile`; the organization's Actions minutes ran out on 2026-12-10, which holds back
  every job in the 7 private repositories (section 3.7, section 10); the open Dependabot pull
  requests of 2026-12-11.
- Names: `ChangedLockfile` becomes `ChangedFileContent`, as the type now holds a `package.json`
  too; `rerun-state` is new for D10's job (section 9.2).
- Sections 7.5, 7.6, 8 and 10 follow; package 7 splits into public (7a) and private (7b).

## 0. The design in short

1. dependabot-auto-merge judges an npm pull request by the versions its `pnpm-lock.yaml` moves,
   read from the file at the commit's parent and at the commit, and by the content of each
   changed `package.json`. The update type in the commit message no longer decides. Every
   refusal it has today stays, in the same order.
2. A scheduled workflow in each repository reruns the failed runs of a Dependabot pull request
   once three days have passed since its commit reached GitHub. On a later run it reruns the
   auto-merge run, after the checks passed. One job finds the runs with a read-only token; a
   second job reruns them with `actions: write` and runs no npm code.
3. organization's `setup` writes a code security configuration with Dependabot alerts and
   security updates, and makes it the default for new repositories.
4. honeyglass/actions and honeyglass/skills get the auto-merge workflow. The private repository
   without it gets it only after its CI installs and checks every lockfile Dependabot updates.
5. Security updates stay ungrouped: one pull request per vulnerable package.
6. Open (D10): a gh-only job in the auto-merge workflow reports when the rerun workflow is no
   longer `active`, for example after 60 days without activity in a public repository.

## 1. Facts this plan stands on

| Fact | Source |
| :-- | :-- |
| The verdict allows the update types `version-update:semver-minor` and `-patch` only, read from the commit message's metadata block; an update without a type waits. | `dependabot-auto-merge/core/verdict.ts:22-25`, `:71-77`; `core/metadata.ts:17-38`; `core/metadata.schema.ts:16` |
| The refusals before the update types: author, sender, target branch, one commit, head commit, commit author, verified, changed files (modified `package.json` or `pnpm-lock.yaml`, 1 to 99 files). | `core/verdict.ts:57-70`, `:83-94` |
| The check job checks out nothing; it reads commits and files through the API with the job's read-only token. | `check/action.yml:1-9`; `ci/check.ts:27-77` |
| The commits schema keeps no parent today; GitHub's answer holds `parents`. | `ci/github.schema.ts:27-36`; measured on a security pull request's commits list |
| The wait counts the newest run of each required check and stops at the first failed one; it waits 30 minutes at most. | `core/checks.ts:27-52`; `ci/index.ts:43` |
| The required checks need not be up to date with main. | `core/rulesets.ts:20-24`, `:39` |
| The supply check fixes `minimumReleaseAge: 4320` in every workspace it checks. | `supply-check/core/template.ts:24-36` |
| The supply check already parses lockfiles: `yamlOf`, `LockfileSchema` (two documents when `packageManager` is set), and the version grammar. | `supply-check/core/parse.ts:17`; `supply-check/core/supply.schema.ts:106-119`; `supply-check/core/grammar.ts:61-64`, `:125` |
| dependabot-auto-merge already imports from supply-check. | `dependabot-auto-merge/ci/index.ts:24` |
| A security pull request of 2026-12-10 changed only `pnpm-lock.yaml`: `cross-spawn@7.0.6` became `7.1.2` in `packages`, in `snapshots` and in one dependent's entry. Its metadata: `dependency-name`, `dependency-version`, `dependency-type: indirect`, no `update-type`. | a private repository, read with `gh api` |
| GitHub's files API left out the patch of a lockfile change of 734 added and 671 removed lines. A check cannot rely on the patch; it must read both files. | a private repository's security pull request, `pulls/{n}/files` |
| The contents API serves a file of 1 to 100 MB only with the raw or object media type. | [REST: repository contents](https://docs.github.com/en/rest/repos/contents) |
| A re-run keeps `github.actor`; `github.triggering_actor` is who started the re-run. "Any workflow re-runs will use the privileges of `github.actor`." | [Contexts reference](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts) |
| "Re-runs use the privileges of the actor who initially triggered the workflow." A re-run uses the same `GITHUB_SHA` and `GITHUB_REF`, up to 30 days after the initial run. | [Re-run workflows and jobs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs) |
| "When you manually re-run a Dependabot workflow, it will run with the same privileges as before even if the user who initiated the rerun has different privileges." | [Troubleshooting Dependabot on GitHub Actions](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/troubleshooting-dependabot-on-github-actions) |
| `POST .../actions/runs/{run_id}/rerun` and `.../rerun-failed-jobs` need the repository permission Actions: write. | [REST: workflow runs](https://docs.github.com/en/rest/actions/workflow-runs); [permissions for GitHub Apps](https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps) |
| Events the `GITHUB_TOKEN` triggers create no new workflow run, except `workflow_dispatch` and `repository_dispatch`. | [GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token) |
| The comment commands page lists `@dependabot rebase` and `recreate`, and says nothing about who may give a command. | [Comment commands](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-pull-request-comment-commands) |
| Cooldown is for version updates only. Groups take `applies-to: security-updates`. Open security pull requests are limited to 10, fixed. Dependabot rebases on its schedule when it finds a change, on reopen, and on a conflict. `ignore` is marked as acting on security updates. | [Dependabot options reference](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference) |
| `update-types` under `allow` does not act on security updates. | [Controlling dependencies updated](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/manage-your-dependency-security/controlling-dependencies-updated) |
| A code security configuration is written with a classic token's `write:org` by an organization admin or security manager; `PUT .../{configuration_id}/defaults` takes `default_for_new_repos`. The organization fields `dependabot_*_enabled_for_new_repositories` carry "Endpoint closing down notice. Please use code security configurations instead." | [REST: code security configurations](https://docs.github.com/en/rest/code-security/configurations); [REST: organizations](https://docs.github.com/en/rest/orgs/orgs) |
| Today the organization has one configuration, GitHub's own "GitHub recommended" (alerts enabled, security updates `not_set`, unenforced), no default for new repositories, and the deprecated fields are false. | read with `gh api` on 2026-12-10 |
| Scheduled workflows run on the default branch's latest commit; in a public repository they are disabled after 60 days without activity. The docs do not say what counts as activity. | [Events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows); [Disable and enable workflows](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows) |
| A workflow's `state` is one of `active`, `deleted`, `disabled_fork`, `disabled_inactivity`, `disabled_manually`; it is read with Actions: read and enabled again with `PUT .../actions/workflows/{id}/enable`, Actions: write. | [REST: workflows](https://docs.github.com/en/rest/actions/workflows) |
| Notifications of a scheduled workflow go to the user who created it, or who last changed its cron line, or who enabled it again. | [Notifications for workflow runs](https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs) |
| On 2026-12-11 every workflow in the six public repositories is `active`; Dependabot itself runs as the workflow `dynamic/dependabot/dependabot-updates`. | read with `gh api .../actions/workflows` |
| Dependabot on standard runners does not count toward the included Actions minutes. Standard runners in public repositories are free. A standard Linux runner costs $0.006 a minute in a private repository. | [Dependabot on Actions runners](https://docs.github.com/en/code-security/concepts/supply-chain-security/about-dependabot-on-github-actions-runners); [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) |
| The organization's included Actions minutes ran out on 2026-12-10 with a budget of $0 and stop, so GitHub starts no job in the 7 private repositories until the person raises the budget or the billing cycle starts again. | team lead, 2026-12-11 |
| CI runs on Linux only in every repository (honeyglass/actions 48c7c1d, oriko 9a6b4f0). honeyglass/actions reports `checks (ubuntu-latest)` and `plugin-validate (ubuntu-latest)`; oriko's ruleset requires `checks (ubuntu-latest, 24)`, `checks (ubuntu-latest, lts/*)`, `install (ubuntu-latest)`, `skill`. | `.github/workflows/ci.yml:26`, `:64`; `gh api repos/honeyglass/oriko/rules/branches/main` |
| The check allows two file names, `package.json` and `pnpm-lock.yaml`, and judges neither by content today. | `core/verdict.ts:31`, `:83-94` |
| The supply check parses a `package.json` with `parseJson` and `JsonValueSchema`; a lockfile importer's installed fields are `IMPORTED`. | `supply-check/core/manifest.ts:25-27`; `supply-check/core/fields.ts:22-27` |
| Every Dependabot pull request in the 13 repositories, open, merged or closed (115 with a files list), changed only `package.json` and `pnpm-lock.yaml` when it was an npm update, and only workflow files or an `action.yml` when it was a GitHub Actions update. Four closed npm pull requests in a private repository list 98 files of every kind, as their base was rewritten after they opened. | `gh pr list --state all --author app/dependabot`, `pulls/{n}/files`, 2026-12-11 |
| Open Dependabot pull requests on 2026-12-11: 20, all in three private repositories; none in a public one. | `gh pr list --author app/dependabot` per repository |
| No repository uses pnpm catalogs: no `catalog:` value and no `catalog` key in any `pnpm-workspace.yaml`. | searched in the 13 local checkouts |

A correction to the brief: a re-run does not change `github.actor`; it changes
`github.triggering_actor`, and the re-run keeps the first actor's privileges and event. So a
re-run of a Dependabot run passes the check job's `if: github.actor == 'dependabot[bot]'`, gets
Dependabot's secrets, and judges the same event. A push by someone else does change
`github.actor`, as it is a new event.

### Not verified

1. Whether a workflow's `GITHUB_TOKEN` with `actions: write` may re-run a run that Dependabot
   triggered. The docs name the permission only. The first trial (section 7.6) checks it.
2. Whether Dependabot obeys `@dependabot rebase` written by `github-actions[bot]` or by an app.
3. Whether an `ignore` entry with `update-types: [version-update:semver-major]` also drops a
   security update whose only fix is a major version.
4. Whether `update-types` in a group with `applies-to: security-updates` keeps majors out.
5. How Dependabot labels a 0.x update, such as 0.3.1 to 0.4.0.
6. Whether `not_set` in a code security configuration keeps GitHub's own default for each feature.
7. How soon a re-run's check runs exist after `rerun-failed-jobs` answers.
8. On 2026-12-10 the CI of every security pull request read here passed. The release age failure
   (`ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`) was measured locally, not seen on GitHub.
9. What counts as activity for the 60 days: a push to the default branch, a pull request, a
   Dependabot pull request, its merge by the merge app. The docs do not say, and it cannot be
   measured in less than 60 days (trial 5).
10. Whether GitHub warns anyone before it disables a scheduled workflow for inactivity.
11. Whether Dependabot ever changes `pnpm-workspace.yaml`; it would be for pnpm catalogs, which
    no repository uses.

## 2. The update type from pnpm-lock.yaml

### 2.1 What the check reads

The pull request holds one commit, so the commit's parent is the state it starts from. For each
changed file whose base name is `pnpm-lock.yaml`, the check reads the file at
`parents[0].sha` and at the commit's sha:
`GET /repos/{repo}/contents/{path}?ref={sha}` with `accept: application/vnd.github.raw+json`.
The job's token already has `contents: read`. Each lockfile is judged on its own, so a
workspace with one root lockfile and a repository with a second lockfile in a subfolder both work.

### 2.2 The rule

Each lockfile is parsed with the supply check's `yamlOf` and `LockfileSchema`, every document
of it. A key of `packages` is `name@version`, split by the supply check's grammar. For each
package name, B is its set of versions at the parent and A at the commit.

- A version in B but not in A is not judged: a removed version runs no code.
- A version in both whose `resolution.integrity` differs waits: same version, other content.
- Each version v in A but not in B is judged:
  - v is not a registry version (`major.minor.patch`, such as a codeload tarball): waits.
  - B is empty, so the name is new to the lockfile: it waits (D2).
  - no version in B is lower than v: the package moves down: waits.
  - else b is the highest version in B below v, and v is judged against b by npm's caret
    range `^b` ([node-semver, caret ranges](https://github.com/npm/node-semver#caret-ranges-123-025-004)):
    v outside `^b` is `version-update:semver-major`; inside it, the minor when the minor
    differs, else the patch. Outside `^b` are another major, for 0.x another minor, for 0.0.x
    another patch, and a prerelease unless b is a prerelease of the same `major.minor.patch`.
    D3 keeps the caret rule for 0.x.
- A lockfile change that moves no version waits.
- Beside the versions: the schema is strict, so no top-level key outside `lockfileVersion`,
  `settings`, `importers`, `catalogs`, `packages` and `snapshots` passes
  (`supply-check/core/supply.schema.ts:107-119`); `lockfileVersion` and `settings` must be equal
  at both commits. An importer's `specifier` ties to `package.json` (section 2.4). `snapshots`
  can name no version that `packages` lacks, so the judgment of `packages` covers them.

The computed types use Dependabot's words, so `ALLOWED_UPDATES` (`core/verdict.ts:22-25`)
stays the allow-list. The verdict line names each move, such as `cross-spawn 7.0.6 → 7.1.2 (minor)`.

| Change from parent to commit | Judged as | Verdict |
| :-- | :-- | :-- |
| `cross-spawn` 7.0.6 → 7.1.2, indirect | minor | merges |
| a direct dependency 8.0.5 → 8.1.6 in `package.json` and the lockfile, with its changed sub-dependencies | each added version on its own | merges when all are minor or patch |
| `cross-spawn` {6.0.5, 7.0.6} → {6.0.6, 7.1.2} | patch from 6.0.5, minor from 7.0.6 | merges |
| `cross-spawn` {7.0.6} → {7.0.6, 8.0.0} | 8.0.0 against 7.0.6: major | waits |
| `foo` 0.3.1 → 0.4.0 | major by the caret rule (D3) | waits |
| `foo` 1.2.3 → 1.3.0-rc.1 | prerelease outside `^1.2.3` | waits |
| `foo` 1.2.3 → 1.2.2 | moves down | waits |
| `bar@1.0.0`, new to the lockfile | new name (D2) | waits |
| `foo@1.2.3` kept, other integrity | same version, other content | waits |
| a `github:` dependency moves to another commit | no registry version | waits |

### 2.3 Where it goes

| File | Change |
| :-- | :-- |
| `ci/github.schema.ts:27-36` | `CommitsSchema` keeps `parents: [{ sha }]`. |
| `ci/github.ts:64-105` | `requested` reads JSON only; a second function beside it reads a text answer with the raw media type, through the same URL check and refusals. |
| `ci/check.ts:27-48` | After commits and files: when the pull request holds one commit with one parent, it reads each modified `pnpm-lock.yaml` and `package.json` at both shas and passes the texts to `verdictOf`. |
| `core/verdict.ts:51-79` | `verdictOf(pullRequest, commits, files, changes)`. Lines 57-70 stay first and unchanged. The lockfile judgment and the `package.json` property (2.4) replace lines 71-77. A commit with another number of parents than one waits. |
| new modules in `core/` | the rule of 2.2 and the property of 2.4, pure. It takes the name `updatesOf`, the project's word for the updates a pull request makes (`core/metadata.ts:20-26`). |
| `core/metadata.ts`, `core/metadata.schema.ts` | removed under D1, with the export at `index.ts:17`. No repository outside honeyglass/actions imports `updatesOf` or `ALLOWED_UPDATES` (searched in the 13 local checkouts). |
| `types.ts:32-36` | `Update` keeps `name` and `updateType`, and gains the two versions for the verdict line; a type for one changed file with its two texts. |

Every refusal of today stays: another author or sender, another target branch, more than one
commit, a commit that is not the head, a commit by someone else, an unverified commit, a file
other than a modified `package.json` or `pnpm-lock.yaml`, 100 or more files, and a major
version. The update type now comes from the lockfile, so "an update without a type" stops being
a reason, and "a version that moves down", "a name new to the lockfile" and "no registry
version" become reasons. Section 2.4 adds "a `package.json` changed beyond its dependency values".

### 2.4 package.json: a property, tested on every real case

Today a changed `package.json` passes by its name alone (`core/verdict.ts:31`), so a change to
`scripts`, `bin` or `exports` beside the versions would merge. The rule "check facts, not text"
puts its content inside the check. The check reads each changed `package.json` at the parent and
at the commit, as it reads the lockfile, and parses both with the supply check's `parseJson` and
`JsonValueSchema` (`supply-check/core/manifest.ts:25-27`). It merges only when both properties hold:

1. The two documents are equal once the values in `dependencies`, `devDependencies` and
   `optionalDependencies` are left out. The keys of these three maps and their order count, so
   an added or removed dependency waits, and so does any change to every other field,
   `peerDependencies` and `resolutions` included. The three are the fields a lockfile importer
   records (`supply-check/core/fields.ts:22-27`, without `packageManagerDependencies`, which no
   `package.json` field holds).
2. Each changed value equals the `specifier` the commit's lockfile records for that dependency,
   in the importer of that `package.json`'s folder. So every changed range is one whose resolved
   version the lockfile judgment of section 2.2 judged. A `package.json` without a changed
   lockfile above it waits.

Measured on 2026-12-11 against every Dependabot pull request in the 13 repositories that changed
a `package.json`, open, merged or closed: 82 pull requests, 128 changed manifests, 528 changed
values, each read at the pull request's parent and head through the API.

| Result | Count |
| :-- | :-- |
| a change outside the values of the three maps, or an added or removed key | 0 |
| changed values in `dependencies` / `devDependencies` / other fields | 148 / 380 / 0 |
| exact → exact, `^` → `^`, `~` → `~` (ranges only in two private repositories) | 293, 225, 10 |
| a changed value that differs from the head lockfile's `specifier` | 0 |
| a changed value with no changed lockfile (one closed pull request in a private repository: `prettier` in `package.json` alone) | 1, refused; CI's `--frozen-lockfile` refuses it too |

No open or merged real case would be refused, so the property adds no open decision.

The other files the check allows by name are exactly these two (`core/verdict.ts:31`); every
other file waits, workflow files and `action.yml` included. `pnpm-workspace.yaml` is not on the
list and stays off it: no real Dependabot pull request changed it, and Dependabot would do so
only for pnpm catalogs, which no repository uses (not verified, item 11). Should catalogs come,
the same property fits, and only the person widens the list: the parsed documents equal outside
the values of `catalog` and `catalogs`, each changed value equal to the lockfile's `catalogs`
specifier.

## 3. The check after three days

### 3.1 Why the pull request stays red

Dependabot opens a security pull request as soon as an alert appears, with the smallest fixing
version of any age. CI's `pnpm install --frozen-lockfile` refuses a version younger than
`minimumReleaseAge`. Nothing runs CI again: Dependabot rebases only on a conflict, on reopen, or
when its schedule finds a change (options reference, `rebase-strategy`).

### 3.2 Variants

| Variant | Token | What runs next, and as whom | Text from outside | Verified |
| :-- | :-- | :-- | :-- | :-- |
| A. Re-run the failed runs, later the auto-merge run (decided, D4) | `GITHUB_TOKEN` with `actions: write`, in a job without npm code | the same runs, same event and `GITHUB_SHA`; `github.actor` stays `dependabot[bot]` with Dependabot's privileges and secrets | the acting job reads none | actor and privileges: documented. That the `GITHUB_TOKEN` may re-run: not verified |
| B. Comment `@dependabot rebase` | `GITHUB_TOKEN` with `pull-requests: write` | Dependabot pushes a new commit; everything runs as today | the acting job reads none | not documented whether Dependabot obeys a bot. If it obeys only a person, the comment needs the person's token, a long-lived secret with all their rights: refused |
| C. Wait for Dependabot | none | a rebase only on a conflict or a found change | none | documented, never reliable |
| D. The person re-runs | the person's | as A | none | today's state |
| E. Own `pnpm audit --fix update` (TODO #10) | an app's key per repository | a pull request by the app; pnpm keeps `minimumReleaseAge`, so no young fix | registry data | a second source of pull requests and a merge path of its own |

A rebase (B) also resolves the fix again with `minimum-release-age=0`, and Dependabot stops
rebasing after 30 days. A (D4) needs no new trust in Dependabot and keeps the commit the
check already judged.

### 3.3 The decided variant (D4): two passes of one scheduled workflow

For each open pull request that `dependabot[bot]` opened against the default branch, with head
commit H, the job `find` reads H's workflow runs (`GET .../actions/runs?head_sha=H&event=pull_request`).
Let T0 be the earliest `created_at` of these runs, and `age` the `minimumReleaseAge` the supply
check lets pass for the repository (`supply-check/core/template.ts:26`, with the exceptions at
`:42-50`; 4320 minutes everywhere today).

- Pass 1: when now is at least T0 + age, each run of H other than the auto-merge run whose
  newest attempt ended `failure`, whose actor is `dependabot[bot]`, and which started before
  T0 + age, goes to `rerun-failed-jobs`.
- Pass 2: the auto-merge run of H goes to `rerun` when its newest attempt ended `success` (it
  did not merge, as the pull request is open), every other run of H ended `success`, at least
  one of them on attempt 2 or later, and that attempt started after the auto-merge attempt.

Why the time decides: every version in H's lockfile was published before Dependabot pushed H,
so before T0. From T0 + age on, each is at least `age` old, and pnpm's release age can no
longer refuse H. A run that started before T0 + age may have failed on the release age; one that
started later cannot have. After pass 1 the newest attempt started after T0 + age, so pass 1
re-runs each commit at most once.

Why two passes: re-run at the same moment as CI, the auto-merge check may read the old failed
check run before the re-run's check runs exist (`core/checks.ts:32-52`; not verified, item 7).
The next scheduled run reads the finished result instead. Pass 2 also takes over when the person
re-runs CI by hand.

What it does not do: it does not read the job log for `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`.
The log is text a run printed, and the rule is to check facts, not text. So it does not know the
cause: a failure with another cause gets one more run, fails again, and waits for the person.
This replaces "failed only on the release age" with "could have failed on the release age, and
can no longer": D9.

A re-run is safe for the merge: the check judges the same event again, reads the pull request's
commits and files as they are now, and merges only the head commit the event names
(`merge/merge.sh:48-64`).

### 3.4 Where it lives

Code in honeyglass/actions, as dependabot-auto-merge is: the finding as a command of the
program `dependabot-auto-merge`, two new actions beside `check` and `merge`, and a workflow file
in each repository that pins both. The new names wait for the person (section 9.2).

Two other places were weighed. A `schedule` trigger inside `dependabot-auto-merge.yml` would mix
two events in one file, and its `check` job would then need an event test as well. One
workflow in honeyglass/actions for all repositories would need an app installed everywhere with
`actions: write`, against the pattern SECURITY.md sets for an app that opens pull requests:
installed on one repository, its key shared with that repository only (`SECURITY.md:37-39`).
The job token of each repository reaches that repository alone.

```yaml
name: dependabot-rerun

on:
  schedule:
    - cron: '17 5 * * *' # D5
  workflow_dispatch:

permissions:
  contents: read

jobs:
  # Runs npm code with a token that can only read runs and pull requests, and answers run ids.
  find:
    runs-on: ubuntu-latest
    permissions:
      actions: read
      pull-requests: read
    outputs:
      rerun: ${{ steps.find.outputs.rerun }}
      rerun-failed-jobs: ${{ steps.find.outputs.rerun-failed-jobs }}
    steps:
      - id: find
        uses: honeyglass/actions/dependabot-auto-merge/find-reruns@<commit>
  # A machine of its own, where no npm code ran, holds the token that re-runs.
  rerun:
    needs: find
    if: needs.find.outputs.rerun != '' || needs.find.outputs['rerun-failed-jobs'] != ''
    runs-on: ubuntu-latest
    permissions:
      actions: write
    steps:
      - uses: honeyglass/actions/dependabot-auto-merge/rerun@<commit>
        with:
          rerun: ${{ needs.find.outputs.rerun }}
          rerun-failed-jobs: ${{ needs.find.outputs['rerun-failed-jobs'] }}
```

The `rerun` action is a shell script run by `gh`, as `merge/merge.sh` is. Each id must match
`^[1-9][0-9]{0,19}$`. Before each request the script reads the run and goes on only when its
`actor.login` is `dependabot[bot]` and its `event` is `pull_request`: an allow-list at the place
the id is used. Exit codes as in `merge.sh`: 0 done, 1 refused by GitHub, 2 a value of the wrong form.

### 3.5 Guideline 4

| Job | Reads text from outside | Holds | Acts |
| :-- | :-- | :-- | :-- |
| `find` | the pull request list carries Dependabot's titles and release notes; the schema keeps numbers, logins, shas, times and conclusions | `actions: read`, `pull-requests: read`; no secret | no |
| `rerun` | no: only `find`'s ids, checked by form, and each run's `actor` and `event` from GitHub | `actions: write` | re-runs |
| `check` (auto-merge) | as today, plus two lockfiles of Dependabot's commit, parsed by schema | read-only token, no secret | no |
| `merge` (auto-merge) | as today | the merge app's key | merges |
| D10's job, if taken | no: one field, the rerun workflow's `state`, from GitHub | `actions: read` | no |

`find` asks for no `contents: read`, so its npm code cannot read a private repository's code.
It can read logs and artifacts through `actions: read`; the auto-merge `check` job's npm code
can read code today, a risk of the same kind as TODO #4.

### 3.6 A rerun workflow GitHub disabled

In a public repository GitHub disables a scheduled workflow after 60 days without activity. Then
no re-run comes, and nothing shows it: the workflow cannot report its own state. The docs do not
say what counts as activity (not verified, item 9), nor whether GitHub warns first (item 10).
A measurement needs 60 quiet days (trial 5). The fact the organization can read is the
workflow's `state` (`active` or `disabled_inactivity`, REST: workflows), with Actions: read.

| Variant | How | Token rights | Cost |
| :-- | :-- | :-- | :-- |
| A. A gh-only job in `dependabot-auto-merge.yml` (recommended) | On every Dependabot pull request a third job reads `GET /repos/{repo}/actions/workflows/dependabot-rerun.yml` and fails unless `state` is `active`, an allow-list of one; its message names `gh workflow enable dependabot-rerun.yml -R <repo>`. It runs no npm code. | new: `actions: read` for that job alone. With it the job could read that repository's logs and artifacts; it runs only `gh`, on a machine of its own. The `check` job does not get it. | one short job per Dependabot pull request (free in a public repository, about a minute in a private one). The sign comes when a Dependabot pull request opens, which is when a re-run may be needed. The person enables the workflow by hand. |
| B. organization's `setup` enables each disabled `dependabot-rerun.yml` | `setup` lists the repositories' workflows and calls `.../enable` for each one in `disabled_inactivity`, one line each | none new: the person's admin token | silent between two runs of `setup`, which the person starts |
| C. The merge app enables it in the `merge` job | the merge app gets Actions: write | widens the merge app's rights in every repository it is installed on | not recommended |
| D. Nothing | the person sees an open red pull request that does not merge | none | silent; today's state |

A widens a right, so it is the person's decision: D10.

### 3.7 Actions minutes in the private repositories

Since 2026-12-10 GitHub starts no job in the 7 private repositories: CI, auto-merge and the
rerun workflow all wait until the person raises the budget or the billing cycle starts again.
Dependabot still runs there, as it does not count toward the minutes, so its pull requests keep
opening (20 open on 2026-12-11, all private) and none merges.

The rerun workflow's cost there, with the daily cadence of D5: the `find` job takes about a
minute, so about 30 minutes a month per private repository; 5 repositories (the 4 with
auto-merge and the one of D6) make about 150 minutes, about $0.90 at $0.006 a minute. Each
`rerun` job, each re-run of CI and each re-run of the auto-merge run comes on top, only when a
pull request needs it. In a public repository all of it is free. Section 10 therefore builds and
tries everything in a public repository first; the private repositories follow once jobs run there.

## 4. The three repositories without auto-merge

What adding it costs in each: the workflow file, the merge app installed on the repository and
the repository added to both Dependabot secrets' `--repos` (organization README, steps 2 and 4),
and `dependabot-auto-merge setup <repo> -- <checks>` with an admin's token. Then the rerun workflow.

| Repository | CI today | Required checks to name | Risk |
| :-- | :-- | :-- | :-- |
| honeyglass/actions | supply check, format, typecheck, `dist/` equals a fresh build, api tests; plugin-validate; Linux only since 48c7c1d (`.github/workflows/ci.yml`) | `checks (ubuntu-latest)`, `plugin-validate (ubuntu-latest)` | Its dependencies `yaml`, `zod` and `@honeyglass/utils` run in every repository's supply check and auto-merge check, installed from this lockfile. They reach another repository only when its pin moves, and pins move by hand (TODO #3), so the person sees each first. |
| honeyglass/skills | supply check, format, lint, typecheck, test; an install e2e job | `checks (ubuntu-latest)`, `skill` | low |
| a private repository | no supply check; installs and tests the root lockfile only. Dependabot also updates a second lockfile in a subfolder, which CI never installs; 16 of its 17 open Dependabot pull requests of 2026-12-11 change only the subfolder's files. Its root `pnpm-workspace.yaml` holds `ignorePnpmfile: true` since 9acc239. No job runs there while the minutes are out (3.7). | to define after its CI changes | Auto-merge would merge lockfile changes no check ran on. CI first: the supply check, and an install and test of every lockfile. |

Decided (D6, working decision): honeyglass/actions and honeyglass/skills get it now; the
private repository after its CI covers every lockfile, and once jobs run there again (3.7).

## 5. New repositories

| Variant | How | Token | Covers |
| :-- | :-- | :-- | :-- |
| A. organization's `setup` writes a code security configuration and sets it as the default for new repositories (decided, D7) | creates or replaces the configuration by name, as `setup` does with rulesets (`organization/ci/setup.ts:34-60`); then `PUT /orgs/{org}/code-security/configurations/{id}/defaults` with `default_for_new_repos: all` | classic `write:org`, which the `admin:org` the README asks for includes (`organization/README.md:43-48`); an organization admin | every new repository, however it is made; a run of `setup` restores it |
| B. the organization's `dependabot_*_enabled_for_new_repositories` | `PATCH /orgs/{org}` | admin | GitHub closes these fields down: refused |
| C. the make-repo template | make-repo calls `PUT /repos/{owner}/{repo}/vulnerability-alerts` and `.../automated-security-fixes` | admin of the repository | only repositories make-repo creates; nothing restores a change |

The configuration: `dependency_graph`, `dependabot_alerts` and `dependabot_security_updates`
enabled, every other feature `not_set` (not verified, item 6). It is the default for new
repositories only and is attached to no existing repository (D7, the person, 2026-12-11).
GitHub's "GitHub recommended" stays untouched.

## 6. Grouping

| Variant | `dependabot.yml` | Pull requests | One young fix | One major fix |
| :-- | :-- | :-- | :-- | :-- |
| A. No group (decided, D8) | unchanged | one per vulnerable package | holds its own pull request only | waits alone; the others merge |
| B. One group per directory | `groups: { security: { applies-to: security-updates, patterns: ['*'] } }` | one per lockfile directory | holds every fix in the group until the re-run | holds the whole group for the person |
| C. Group minor and patch only | as B, plus `update-types: [minor, patch]` | majors alone | as B | alone; not verified that this works for security updates (item 4) |

A costs conflicts: each merge can put the next pull request on the same lockfile in conflict,
then Dependabot rebases it and CI runs again. B costs speed: one young or major fix holds all.
The limit of 10 open security pull requests is fixed for every variant. D8 took A.

## 7. What changes

### 7.1 honeyglass/actions

| File | Change |
| :-- | :-- |
| `dependabot-auto-merge/core/*`, `ci/check.ts`, `ci/github.ts`, `ci/github.schema.ts`, `types.ts`, `index.ts` | the lockfile judgment and the `package.json` property (section 2) |
| `dependabot-auto-merge/core/`, `ci/`, `ci/index.ts` | the finding of section 3.3 as a pure function and a command; schemas for the pull request list and the run list |
| `dependabot-auto-merge/find-reruns/action.yml`, `dependabot-auto-merge/rerun/action.yml`, `rerun.sh` | the two new actions (names open, section 9.2) |
| a gh-only action for the state of the rerun workflow | variant A of D10 (section 3.6), only once the person decides; name open |
| `.github/dependabot.yml:14-19` | add the new action folder that uses `actions/setup-node` |
| `organization/ci/`, `organization/core/` | the code security configuration and its default (section 5) |
| `dist/` | rebuilt in every package, as `pnpm test` compares it |
| `README.md:19-31` | both paragraphs: security pull requests, re-runs, new repositories |
| `dependabot-auto-merge/README.md:3-8`, `:34-78`, `:100-104` | what merges (the `package.json` property included), the rerun workflow beside the auto-merge one, the 60 days and D10, the exports |
| `organization/README.md:26-57` | the configuration, its reason, and the line `setup` answers |
| `SECURITY.md:8-12`, `:63-73` | the organization's settings now include alerts and security updates for new repositories; "Dependabot waits the same three days before it opens a pull request" holds for version updates only |
| `TODO.md` | #11 progress; #10 keeps the rest |

### 7.2 The make-repo template (`templates/repo/`)

`.github/workflows/dependabot-auto-merge.yml` with the new pins (and D10's job, if the person
takes it); the new rerun workflow;
`SECURITY.md:71-86` (what merges, the rerun job and its `actions: write`) and `:90-95` (security
updates do not wait three days; CI refuses them until then); `.github/dependabot.yml` stays as it is (D8: no group).

### 7.3 Each repository with the auto-merge workflow

blog, utils, oriko, adx and four private repositories; later honeyglass/actions, honeyglass/skills
and the third (D6).

| File | Change |
| :-- | :-- |
| `.github/workflows/dependabot-auto-merge.yml` | D10's job, if the person takes it. The pins of `check` and `merge` move to a pushed commit of honeyglass/actions with green CI. TODO #3 is open: today only the person moves them. Under either answer to #3 the move waits for the person, as a change to a workflow never merges by itself. |
| the new rerun workflow | as in section 3.4, pinned to the same commit |
| `SECURITY.md` | the bullets "Dependabot's minor and patch updates merge..." (oriko: `:73-86`) and "Dependencies install frozen and three days late" (oriko: `:92-102`) |
| `.github/dependabot.yml` | unchanged (D8: no group) |

One pin move per repository, after both packages of honeyglass/actions are pushed and green,
so no repository moves its pins twice.

### 7.4 The organization

The person runs `organization setup` once the package is pushed, with an admin's token.

### 7.5 Tests, in the style of `tests/api/dependabotautomerge.api.spec.ts`

The fake GitHub API on 127.0.0.1 answers each request, the bin runs, and the test asserts the
exit code, the line, the step output and the requests. `rerun.sh` runs with a fake `gh` on
`PATH`, as `merge.sh` does (`:481-577`).

- check: each row of the table in 2.2; two lockfiles in a workspace; a lockfile with two
  documents; a lockfile the contents API refuses (status) or that is no YAML; a commit with two
  parents; the lockfile requests go to the parent's and the commit's sha; `lockfileVersion` or
  `settings` changed.
- check, `package.json` (2.4): a changed `scripts`, `bin` or `exports`; an added and a removed
  dependency; a changed `peerDependencies` or `resolutions` value; a value that differs from the
  lockfile's `specifier`; a `package.json` without a changed lockfile; a workspace member's
  `package.json` against its importer; a `package.json` in a subfolder with its own lockfile.
  Fixtures follow the real cases of 2.4: exact to exact, `^` to `^`, `~` to `~`.
- find: before T0 + age nothing; at T0 + age `rerun-failed-jobs`; a run started after T0 + age
  is not re-run; a run by another actor, a pull request by another author or to another branch
  is left; pass 2 after a re-run, not after a first attempt; the auto-merge run that failed is left.
- rerun.sh: ids of the wrong form stop before any request; a run whose actor or event is
  another is refused; GitHub refuses a re-run.
- organization: the configuration created, replaced by name, set as the default.
- D10's job, if taken: `active` passes; `disabled_inactivity`, `disabled_manually` and a
  workflow GitHub does not know fail with the command that enables it.

### 7.6 Trials on GitHub, with the person

On 2026-12-11 no public repository has an open Dependabot pull request, and no job runs in the
private ones (3.7). So each trial below waits for a Dependabot pull request in a public
repository, or for a test repository the person agrees to.

1. `workflow_dispatch` of the rerun workflow in a public repository, once a Dependabot pull
   request there has a run that pass 1 selects: does the `GITHUB_TOKEN` re-run it (item 1)?
2. A real security pull request in a public repository whose fix is older than three days
   merges by itself; the check's line names the moves.
3. A young fix: wait for a real one, or, with the person's word, a public test repository whose
   CI fails until a date. Pass 1 re-runs CI, pass 2 the auto-merge run, and it merges.
4. A new repository made after `setup` has alerts and security updates on.
5. The 60 days (items 9 and 10), only with the person's word: a public test repository with the
   rerun workflow and no other activity. After 60 days: is the workflow `disabled_inactivity`,
   who got word of it, and does D10's job report it on the next Dependabot pull request? A
   second one that only gets Dependabot pull requests tells whether those count as activity.

## 8. Risks and edge cases

| Case | What happens | Note |
| :-- | :-- | :-- |
| A malicious or broken fix older than three days | It merges when it is minor or patch and CI passes, as a weekly update does. | The three days guard only against a release found within them. A version npm pulled fails the re-run's install and waits. |
| A security pull request that also changes a workflow | The file allow-list refuses it; it waits. | Unchanged. |
| A fix that needs a major | The lockfile shows it as major; it waits. | If the new major `ignore` also drops such security updates (item 3), no pull request opens and the alert stays open. Check before the ignore lands. |
| A group with one young fix | Every fix in it would wait for the re-run. | D8 groups nothing, so a young fix holds only its own pull request. |
| Two pull requests on one lockfile | After the first merges, GitHub refuses a conflicting second merge; `merge` fails, Dependabot rebases, CI runs again. A merge without conflict is not tested together with the first, as checks need not be up to date (`core/rulesets.ts:20-24`); main's own CI run shows it. | Unchanged. |
| A flaky failure on any Dependabot pull request | It gets one re-run after three days and may then merge. | New: the README's "a required check that failed" changes to "waits, after one re-run". D9. |
| A re-run after a pin move | It runs the old pinned code, as a re-run keeps `GITHUB_SHA`. | Pull requests opened before the new pins keep the old verdict and wait. |
| A stolen `actions: write` token during `rerun` | It could re-run, cancel or delete runs and logs, and dispatch `workflow_dispatch` workflows of that repository. | The job runs `gh` only, reads no outside text, and re-runs only Dependabot's pull request runs. A re-run runs the same commit with its first privileges. |
| The release age changes for one repository | `find` reads the value the supply check allows for that repository. | One source. |
| A public repository without activity for 60 days | GitHub disables its scheduled workflow; re-runs stop without a sign of their own. | D10's job reports it on the next Dependabot pull request (section 3.6). |
| A dependent switches from 7.x to an existing 6.x | The rule judges versions per name, not who uses which. | Edge case; Dependabot does not write such a change. |
| `package.json` changes beside the versions | It waits: the property of 2.4. | Tested on 128 real manifests: no open or merged case is refused. |
| `pnpm-workspace.yaml` changed by Dependabot | It waits: the file is not on the list. | Only for pnpm catalogs, which no repository uses; only the person widens the list (2.4). |
| No Actions minutes in the private repositories | No CI, auto-merge or re-run starts there; Dependabot keeps opening pull requests, up to 10 open security ones per repository. | 3.7; the person raises the budget, or the billing cycle starts again. |
| A lockfile with a `__proto__` key | The parser is the supply check's, with the same gap. | TODO #5. |
| A large lockfile | The check parses two copies. | TODO #7 concerns the supply check's own walk, not the parse. |
| Re-runs after 30 days | GitHub allows none. | Dependabot stops rebasing after 30 days as well. |

## 9. Decisions

### 9.1 Decided

Each decision with its question, the variant taken first, and the variants not taken.

- D1. Does the lockfile decide every npm pull request, or only an update without a type?
  - Taken (working decision): every one. It keeps "check facts, not text". Cost: a weekly group
    that pulls in a sub-dependency's major waits; the metadata code is removed.
  - Not taken: only updates without a type.
- D2. Does a package name new to a lockfile wait for the person?
  - Taken (working decision): it waits; an unlisted case is refused. Cost: a weekly group or a
    fix that adds a sub-dependency waits.
  - Not taken: it merges with the rest.
- D3. Does a 0.x minor change (0.3.1 to 0.4.0) count as a major?
  - Taken (working decision): yes, by npm's caret range. Cost: such updates wait.
  - Not taken: only a change of the first number.
- D4. How does a pull request whose fix was too young get its checks again?
  - Taken (working decision): a scheduled workflow re-runs the failed runs, then the auto-merge
    run. Cost: a workflow per repository with a job token of `actions: write`; the token's right
    to re-run is checked in trial 1.
  - Not taken: a `@dependabot rebase` comment; the person re-runs.
- D5. How often does the rerun workflow run?
  - Taken (working decision): daily. Cost: about 30 job minutes a month per private repository
    (3.7); a fix merges up to two days after it turns three days old.
  - Not taken: every six hours, four times the minutes.
- D6. Which of the three repositories without auto-merge get it?
  - Taken (working decision): honeyglass/actions and honeyglass/skills now, the private
    repository after its CI covers every lockfile. Cost: one CI change there.
  - Not taken: all three now; none.
- D7. Where do alerts and security updates for new repositories come from?
  - Taken, by the person on 2026-12-11 ("ok" to "in die Organisation, also A"): the
    organization's code security configuration, as the default for new repositories; `setup`
    writes it. It is attached to no existing repository.
  - Not taken: attached and enforced on the 11 existing repositories; the deprecated organization
    fields; the template.
- D8. Are security updates grouped?
  - Taken (working decision): no group, one pull request per vulnerable package.
  - Not taken: one group; minor and patch grouped.
- D9. Does the re-run need the cause, or the time alone?
  - Taken (working decision): the time alone; no text decides. Cost: a failure with another
    cause gets one more run.
  - Not taken: also the failed step is the install step; the log's error code.

### 9.2 New names, open for the person

Searched in honeyglass/actions (outside `dist/`): `rerun` 1 hit (TODO.md), `re-run` 11 (refusal
texts: "re-run the job"), `retry` 20 (the refusal kind), `stale` 0, `schedule` 3, `find-` 0,
`ChangedLockfile` 0, `ChangedFileContent` 0, `state` (as a workflow's state) 0, `code security`
0, `configuration` 0.

| Thing | Name proposed | Why | Met |
| :-- | :-- | :-- | :-- |
| the workflow file in each repository | `dependabot-rerun.yml`, `name: dependabot-rerun` | GitHub's word is "re-run", its API's `rerun`; it sits beside `dependabot-auto-merge.yml` | nothing |
| the program's command and the action that finds the runs | `find-reruns` | says what the step answers | nothing |
| the action that re-runs | `rerun` | `gh run rerun`, `POST .../rerun` | the refusal texts say "re-run" for the same act |
| the two outputs and inputs | `rerun`, `rerun-failed-jobs` | the two REST endpoints they feed | nothing |
| the type of one changed file with its text before and after, a lockfile or a `package.json` | `ChangedFileContent` | follows `ChangedFile` (`types.ts:29-30`) and says what it adds; replaces the earlier `ChangedLockfile`, as the type now holds manifests too | nothing |
| the function of section 2.2 | `updatesOf` (kept) | the project's word for a pull request's updates | today's `updatesOf` of the message, removed under D1 |
| the configuration on GitHub | `dependabot: alerts and security updates` | in the form of the ruleset names, such as `main: only the person` | nothing |
| D10's job and action, if taken | `rerun-state` | GitHub's field is `state`; it says what the job checks | nothing |

Rejected: `stale`, which GitHub uses for a check run's conclusion and actions/stale for inactive
issues; `retry`, the project's refusal kind.

### 9.3 Open decision for the person

- D10. How does a rerun workflow that GitHub disabled get noticed (section 3.6)?
  - A gh-only job in `dependabot-auto-merge.yml` fails on every Dependabot pull request while the
    rerun workflow's `state` is not `active` (recommended). Cost: a new right, `actions: read`,
    for that job alone, which then could read the repository's logs and artifacts; one short job
    per Dependabot pull request; the person enables the workflow by hand.
  - organization's `setup` enables every disabled rerun workflow. Cost: no new right, but silent
    until the person runs `setup`.
  - The merge app enables it. Cost: widens the merge app's rights to Actions: write in every
    repository it is installed on.
  - Nothing. Cost: silent; the person notices an open red pull request.

## 10. Work packages

Each package leaves main green: honeyglass/actions' CI passes, and no other repository changes
until its pins move. Packages in honeyglass/actions and in public repositories run on free
minutes; a package in a private repository waits until jobs run there again (3.7).

| # | Package | Repository | Waits for | Files |
| :-- | :-- | :-- | :-- | :-- |
| 1 | The lockfile judgment and the `package.json` property, with tests, `dist/`, both READMEs, the three-days sentence in SECURITY.md, TODO #11 | honeyglass/actions | names of 9.2 (`ChangedFileContent`, `updatesOf`) | section 2; section 7.1 for the docs |
| 2 | The finding and the re-run actions, with tests, `dist/`, both READMEs, `.github/dependabot.yml` | honeyglass/actions | names of 9.2 | section 3.3 to 3.5; section 7.1 |
| 2b | D10's job as an action, with tests and README | honeyglass/actions | D10 and its name | section 3.6 |
| 3 | The code security configuration in `setup`, with tests, `dist/`, `organization/README.md`, SECURITY.md | honeyglass/actions | the configuration's name | section 5 |
| 4 | The person runs `organization setup` | the organization | package 3 pushed | none |
| 5 | Pins to packages 1, 2 (and 2b), the rerun workflow, SECURITY.md; then trials 1 and 2 | one of blog, utils, oriko, adx | packages 1 and 2 pushed and green; for the trials, a Dependabot pull request in that repository | section 7.3, 7.6 |
| 6 | The template | the repository that holds make-repo | package 5's pins in place; trials 1 and 2 passed | section 7.2 |
| 7a | The other public repositories with auto-merge, one commit each | the other three of blog, utils, oriko, adx | package 5 | section 7.3 |
| 7b | The four private repositories with auto-merge, one commit each | four private repositories | package 5, and jobs running there again (3.7) | section 7.3 |
| 8 | honeyglass/actions and honeyglass/skills get auto-merge and the rerun workflow; the person installs the app, adds both to the secrets' `--repos` and runs `setup` with `checks (ubuntu-latest)`, `plugin-validate (ubuntu-latest)` and with `checks (ubuntu-latest)`, `skill` | two public repositories | package 7a | section 4 |
| 9 | The private repository's CI covers every lockfile and runs the supply check, then auto-merge | a private repository | jobs running there again (3.7) | section 4 |
| 10 | Trials 3, 4 and 5 | a public test repository, if the person agrees | packages 4 and 7a; trial 5 also package 2b | section 7.6 |

Each package that changes a security measure changes SECURITY.md in the same commit: package 1
the three days, package 3 the organization's settings, package 2b and packages 5 to 9 each
repository's bullets (the rerun job's `actions: write`, D10's `actions: read`).

# Plan: Dependabot's security pull requests reach main without the person

Date: 2026-12-10, revised 2026-12-11 (three times). Work item: TODO #11 of honeyglass/actions,
with #10 and #3.
The person's goal: "dass es unsere Sicherheitskriterien erfüllt und weitestgehend automatisiert ist."

## Status

Built, on main of honeyglass/actions (main at 2ecfb59, CI green):

- Package 1, the lockfile judgment and the `package.json` property: e5c2f92. CI's first attempt
  failed only on the timed supply-check test of TODO #9 (1087 ms against 1 s); the re-run of the
  failed job passed.
- Package 2, the finding and the re-run: c2df42f; the fix from the first caller's review 170ebd3;
  the full list of what `actions: write` allows 2ecfb59. CI ran on 2ecfb59, which holds 170ebd3.
- Package 3, the code security configuration in `organization setup`: 3356156.

Package 5 is done: honeyglass/utils pins 2ecfb59 since its commit 38b1c62 (CI green); a first
`workflow_dispatch` of `dependabot-rerun.yml` there ran `find` ("rerun: none; rerun-failed-jobs: none")
and skipped `rerun`, as no Dependabot pull request was open.
Everything else waits as section 10 says.

Decided (section 9.1):

- D7, by the person on 2026-12-11: alerts and security updates for new repositories come from
  the organization's code security configuration, as the default for new repositories.
- D1 to D6, D8 and D9, by the person on 2026-12-11: the recommended variant of each ("ja passt
  alle soweit").
- The names of section 9.2 the person saw, on 2026-12-11: `dependabot-rerun.yml`, `find-reruns`,
  `rerun`, `rerun-failed-jobs`, `dependabot: alerts and security updates`, and the folder
  `plannings/` for this plan.

Open for the person (section 9.3): D10, how a disabled rerun workflow gets noticed; D11 to D17,
which came from the build and its reviews; every built name of section 9.2 the person has not seen.

Changed in this revision (third, 2026-12-11):

- The plan follows the built code at 2ecfb59. Where the code differs from the earlier text, the
  section says so in one line, with the review finding or the coordinator's decision behind it:
  2.1 to 2.4, 3.3 to 3.5, 5, 7.4.
- New section 2.5: what the rule costs, measured on 105 real npm pull requests.
- Section 8 follows the built code; section 9 lists every built name and seven new open
  decisions (D11 to D17); section 10 gives each package's state; section 7.6 lists what only GitHub can show.

## 0. The design in short

1. dependabot-auto-merge judges an npm pull request by the versions its `pnpm-lock.yaml` moves,
   for each package and for each dependency of each importer and package, read from the file at
   the commit's parent and at the commit, and by the content of each changed `package.json`.
   The update type in the commit message no longer decides. Every refusal it had stays, in the
   same order, and comes before any file is read.
2. A scheduled workflow in each repository re-runs the failed runs of a Dependabot pull request
   once three days have passed since its commit reached GitHub. On a later run it re-runs the
   auto-merge run, after the checks passed. One job finds the runs with a read-only token; a
   second job re-runs them with `actions: write` and runs no npm code. Each run is re-run once.
3. organization's `setup` writes a code security configuration with Dependabot alerts and
   security updates, enforced, and makes it the default for new repositories.
4. honeyglass/actions and honeyglass/skills get the auto-merge workflow. The private repository
   without it gets it only after its CI installs and checks every lockfile Dependabot updates.
5. Security updates stay ungrouped: one pull request per vulnerable package.
6. Open (D10): a gh-only job in the auto-merge workflow reports when the rerun workflow is no
   longer `active`, for example after 60 days without activity in a public repository.

## 1. Facts this plan stands on

The rows that name `core/metadata.ts`, `core/verdict.ts:22-25`, the commits schema without
`parents` or "judges neither by content" describe main before package 1 (48c7c1d); sections 2 to 5
say what stands at 2ecfb59.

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

Built in package 1, e5c2f92. Line numbers below are of main at 2ecfb59.

### 2.1 What the check reads

The check reads nothing before the refusals that need no file content: `pullRequestFault`
(`dependabot-auto-merge/core/verdict.ts:95-117`) holds the refusals of before, in their order
and with their texts, and then refuses a commit with another number of parents than one
(`:114-115`). Only when it answers nothing does `ci/check.ts:46-47` read any file. A pull request
left to the person for an earlier reason so costs no request, and a person's own pull request is
left even while the contents API fails. Why: the coordinator's decision against the plan's earlier
wording ("when the pull request holds one commit with one parent").

Then the check reads every changed file, `pnpm-lock.yaml` and `package.json`, at the commit's one
parent and at the commit (`ci/check.ts:63-91`):
`GET /repos/{repo}/contents/{path}?ref={sha}` with `accept: application/vnd.github.raw+json`,
through `requestedText` (`ci/github.ts`), with the job's `contents: read`. Each path segment and
the sha are encoded; a path that would not stay as it is below the URL (`.`, `..`, an empty
segment) is not read, and the verdict then leaves the pull request to the person
(`core/verdict.ts:65-66`). A text must decode as UTF-8 (`ci/github.ts:101`), and an answer may
hold at most 100 MiB (`ci/github.ts:30-32`, `:133-139`); either refusal is kind `ask`, exits 2 and
writes no `merge=` line. GitHub documents the contents API up to 100 MB; the bound in MiB is
slightly larger, so a file GitHub serves is never cut by it.

### 2.2 The rule, as built

`updatesOf` (`core/lockfile.ts:52-72`) parses each changed lockfile with the supply check's
`yamlOf` and `LockfileSchema` (`documentsOf`, `:81-93`). It refuses, so the pull request waits:

- Documents: the same number at both commits, one or two, as pnpm writes; each document is
  judged against the document at its place at the parent (`:60-66`). Stricter than the earlier
  text, which joined the documents: a version in the project's document is never judged against
  pnpm's own document (coordinator's decision).
- `lockfileVersion`, `settings` and `catalogs` equal (`:98-102`). `catalogs` is stricter than the
  earlier text: no rule judges a catalog change, so it waits; no repository uses catalogs.
- A key the commit keeps must keep its whole `resolution` (`:107-112`). Review finding 4 of
  package 1: the earlier text compared the integrity alone, and a `tarball` could change beside it.
  Other fields of a kept entry are not judged (D17).
- Packages: each key the commit adds must split as `name@version` by the supply check's
  `PACKAGE_NAME` and `EXACT_VERSION`; a name the parent did not hold waits (D2, D13); a version
  equal by precedence to one the parent holds, but written otherwise (`1.2.3+x`, `01.2.3`), waits
  (coordinator's case, not in the earlier text); a version with no version of its name below it
  moves down and waits; else it is judged against the highest version of its name below it
  (`moveOf`, `:229-244`).
- Importer edges (`importerMoves`, `:126-142`): each dependency of each importer, in the four
  fields of the supply check's `IMPORTED`, is judged against the same importer's dependency of
  that name and field at the parent. A dependency the importer did not have there waits.
- Snapshot edges (`snapshotMoves`, `:150-179`): each `dependencies` and `optionalDependencies`
  entry of each snapshot is judged against the same key at the parent, or, for a key the parent
  lacks, against every parent snapshot of the version the package moves from (`pairedOf`,
  `:183-193`). It passes against any of them that lets it pass: unchanged, then a patch, then a
  minor (`bestOf`, `:197-204`). A dependency no paired snapshot used waits, also when the
  lockfile already held its version (`:168-171`, D11).
- An edge passes when its version, the peer suffix left out, stays, or when both versions are
  registry versions and the new one lies above the old one (`edgeMove`, `:208-219`); a move down,
  the same version written otherwise, an alias, a `link:` or a tarball waits.
- Every move is judged by npm's caret range `^from`
  ([node-semver, caret ranges](https://github.com/npm/node-semver#caret-ranges-123-025-004);
  `isInCaret`, `:288-295`): outside it is `version-update:semver-major`, as 0.3.1 to 0.4.0 and
  0.0.3 to 0.0.4 are (D3); inside it, minor when the minor number moves, else patch. A prerelease
  lies inside only beside a prerelease of the same three numbers. Precedence follows semver 2.0.0
  with whole numbers of any size (`BigInt`).
- A lockfile that moves no version waits (`:68`); a pull request with no judged update at all
  waits, "it changes no pnpm-lock.yaml, so no update was judged" (`core/verdict.ts:71-72`).

Why the edges: review finding 1 of package 1 (high). The earlier rule judged the set of versions
per name, so a direct dependency moving 1.0.0 → 2.1.0 merged as a minor whenever the lockfile
already held a `2.0.0` for another package. The coordinator's decision: every importer and snapshot
edge is judged from its own old version, stricter than the earlier text, no list widened. The
edge rule was built after the one review round; the coordinator read it, no reviewer did.

Why zero updates waits: review finding 2. A pull request whose only change was a reformatted
`package.json` merged with an empty list of updates, a case no rule named.

`ALLOWED_UPDATES` (`core/verdict.ts:26-29`) stays the allow-list: minor and patch. The merge line
names each move, such as `"cross-spawn" 7.0.6 → 7.1.2 (minor)`. The first reason a pull request
waits is the first one the judgment meets, so a "starts to depend on" can stand before a major the
verdict would name later.

| Change from parent to commit | Judged as | Verdict |
| :-- | :-- | :-- |
| `cross-spawn` 7.0.6 → 7.1.2, indirect | minor | merges |
| `cross-spawn` {6.0.5, 7.0.6} → {6.0.6, 7.1.2}, each consumer moving within its major | patch and minor | merges |
| a direct `foo` 1.0.0 → 2.1.0 while another package holds `foo@2.0.0` | the importer edge: major | waits (merged before finding 1) |
| a consumer patch whose snapshot moves `string-argv` 0.3.2 → 0.4.0 | the snapshot edge: major (D3) | waits |
| `foo` 1.2.3 → 1.3.0-rc.1 | prerelease outside `^1.2.3` | waits |
| a consumer moves `foo` to a lower version | moves down | waits |
| `bar@1.0.0`, new to the lockfile | new name (D2) | waits |
| a package starts to depend on `debug` 4.4.3, which the lockfile held | new edge (D11) | waits |
| `foo@1.2.3` kept, another `resolution` | same version, other content | waits |
| a `github:` dependency moves to another commit, or an edge turns into an alias or `link:` | no registry version | waits |
| only a `package.json` reformatted, no lockfile | no judged update | waits |

### 2.3 Where it is

| File at 2ecfb59 | What it holds |
| :-- | :-- |
| `core/verdict.ts` | `verdictOf(pullRequest, commits, files, changes)`, now async (`:57-81`): `pullRequestFault`, a listed file without its text waits, `updatesOf`, at least one update, `ALLOWED_UPDATES`, `manifestFault`. |
| `core/lockfile.ts` | `updatesOf`, `documentsOf`, the rule of 2.2. |
| `core/manifest.ts` | `manifestFault`, the property of 2.4. |
| `ci/check.ts` | reads the texts after `pullRequestFault`; the commits keep `parents`, no message. |
| `ci/github.ts` | `requestedText` beside `requested`, same URL check, refusals and timeout; the 100 MiB bound and the UTF-8 check. |
| `ci/github.schema.ts` | `CommitsSchema` with `parents`, without `commit.message`. |
| `types.ts` | `Commit.parents`, `ChangedFileContent { path, before, after }`, `Update { name, from, to, updateType }`. |
| `index.ts` | exports `updatesOf` from `core/lockfile.ts` and the type `ChangedFileContent`. |
| removed | `core/metadata.ts`, `core/metadata.schema.ts` (D1). |

### 2.4 package.json: a property, as built

`manifestFault` (`core/manifest.ts:36-80`) parses each changed `package.json` at both commits with
the supply check's `parseJson` and `JsonValueSchema`. It passes only when:

1. both documents are JSON objects;
2. they are equal once the values of `dependencies`, `devDependencies` and `optionalDependencies`
   are left out; the keys of the three maps, their order, and which field is a map count
   (`withoutValues`, `:96-100`), so an added, removed or reordered dependency waits, and so does
   any change to every other field, `scripts`, `bin`, `exports`, `peerDependencies`, `resolutions`,
   `pnpm`, `overrides` and `packageManager` among them;
3. each changed value equals the `specifier` that every document of the nearest changed lockfile
   in its folder or above records in the importer of its folder (`:62-79`); none recorded waits,
   and a changed value without a changed lockfile above it waits.

A document nested past the stack waits as one that "changes more than the values" (`:56-60`):
review finding 3 of package 1, where such a document threw and was reported as a bug.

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

### 2.5 What the rule costs, measured

w-sp1 ran the built rule over 105 real npm Dependabot pull requests of the 13 repositories (the 82
of 2.4 among them), open, merged or closed, read with `gh api`. "Before the fixes" is package 1 as
first built, with the per-name rule and without edges; "alternative" is D11's second variant.

| | merges | waits |
| :-- | --: | --: |
| before the fixes | 35 | 70 |
| as built (strict) | 30 | 75 |
| alternative of D11 | 34 | 71 |

By what really happened to each pull request on GitHub:

| Fate | Pull requests | Merge before the fixes | Merge as built | Merge under the alternative |
| :-- | --: | --: | --: | --: |
| merged by the merge app | 14 | 6 | 6 | 6 |
| merged by the person | 11 | 6 | 4 | 6 |
| closed unmerged | 60 | 10 | 8 | 9 |
| open on 2026-12-11 | 20 | 13 | 12 | 13 |

Of the 25 that really merged, 10 would merge as built and 15 would wait. Of the 14 the merge app
merged, 8 would wait:

- 5 on a 0.x minor of a sub-dependency, which Dependabot labelled minor and the caret rule makes
  major (D3, D12): `string-argv` 0.3.2 → 0.4.0 through `lint-staged`, in four repositories, and
  `@cloudflare/workers-utils` 0.61.0 → 0.62.0;
- 2 on a name new to the lockfile (D2, D13);
- 1 on a new edge to a version the lockfile held (D11); it also waits under the alternative.

The 75 that wait as built, by their first reason:

| First reason | Merged by the merge app | Merged by the person | Closed | Open | All |
| :-- | --: | --: | --: | --: | --: |
| a name new to the lockfile | 2 | 2 | 25 | 1 | 30 |
| a new edge to a version the parent held | 1 | 3 | 11 | 1 | 16 |
| a 0.x minor (major by the caret range) | 5 | 0 | 4 | 0 | 9 |
| more than one commit (a refusal of before) | 0 | 1 | 7 | 0 | 8 |
| a major version | 0 | 1 | 4 | 0 | 5 |
| a version that moves down | 0 | 0 | 0 | 3 | 3 |
| a new edge to a version the parent did not hold | 0 | 0 | 0 | 2 | 2 |
| no lockfile changed | 0 | 0 | 1 | 0 | 1 |
| a prerelease | 0 | 0 | 0 | 1 | 1 |

The alternative of D11 frees 4 of the 16 "new edge to a held version": 2 the person merged, 1
open, 1 closed, all in two private repositories. The other 12 have a second reason. The fixes
of review finding 1 turned one closed pull request from merge to wait: a direct `@types/node`
24 → 26, judged before as a minor from a 26.x another package held. Over every kept entry of the
105, `resolution` never changed; the only other field that changed is `deprecated`, 14 times, all
on one version of one package in a private repository (D17).

Sources: the reports of w-sp1 (last section) and its table, one row per pull request.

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

### 3.3 The decided variant (D4): two passes of one scheduled workflow, as built

Built in package 2: `core/reruns.ts` (pure), `ci/find.ts`, the command `find-reruns`
(`ci/index.ts`), and the actions `find-reruns` and `rerun`.

`find` lists the repository's open pull requests and keeps the head commit of each one
`dependabot[bot]` opened against its base repository's default branch (`headsOf`,
`core/reruns.ts:30-35`; the default branch comes from each pull request's
`base.repo.default_branch`). For each head H it lists the `pull_request` runs
(`GET .../actions/runs?head_sha=H&event=pull_request`, page by page, at most 10 pages of 100; a
full tenth page is refused, kind `ask`, and nothing is written, `ci/find.ts:93-113`).

Only Dependabot's own runs count (`isDependabots`, `core/reruns.ts:81-82`): event `pull_request`,
actor `dependabot[bot]`, and a head repository equal to the repository the run ran in. Why: review
finding 1 of package 2; an outsider's fork pull request from Dependabot's branch could add runs
that held pass 2 back for good. A run listed twice counts once (finding 4).

Let T0 be the earliest `created_at` of H's counted runs, and `age` the `minimumReleaseAge` the
supply check allows for the repository, read from `widened(TEMPLATE.settings, EXCEPTIONS.get(repo))`
(`ci/find.ts:39-41`; 4320 minutes everywhere today).

- Pass 1 (`:88-98`): once now is at least T0 + age, each counted run beside the auto-merge run
  that ended `failure` on its first attempt (`run_attempt == 1`), started before T0 + age and was
  created at most 30 days ago goes to `rerun-failed-jobs`.
- Pass 2 (`:99-111`), only when pass 1 names nothing for H: the newest auto-merge run
  (`.github/workflows/dependabot-auto-merge.yml`, by id) goes to `rerun` when it ended `success`
  on its first attempt and was created at most 30 days ago, every other counted run ended
  `success` (D14), and one of them is on attempt 2 or later and started after the auto-merge
  attempt.

`run_attempt == 1` in both passes: the coordinator's decision beside the earlier time-only text.
It bounds each pass to one re-run per run by a fact GitHub counts, with no state of its own; its
cost: a run someone already re-ran by hand is left to the person. The 30 days: review finding 2a
of package 2; GitHub re-runs no older run, and the earlier rule named such runs every day.

Why the time decides, why two passes, and what it does not do, stand as before: every version in
H's lockfile was published before T0, so from T0 + age on pnpm's release age can no longer refuse
H; a re-run at the same moment as CI could read the old failed check; no log text decides, so a
failure with another cause gets its one re-run too (D9). A re-run judges the same event again and
merges only the head commit the event names (`merge/merge.sh:48-64`).

### 3.4 Where it lives, as built

The finding is the command `find-reruns` of the program `dependabot-auto-merge`; the actions
`dependabot-auto-merge/find-reruns` and `dependabot-auto-merge/rerun` stand beside `check` and
`merge`; each repository holds `.github/workflows/dependabot-rerun.yml`, the block in
`dependabot-auto-merge/README.md`, pinned to the same commit as its auto-merge workflow:

```yaml
name: dependabot-rerun

on:
  schedule:
    - cron: '17 5 * * *'
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}
  cancel-in-progress: false

jobs:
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
  rerun:
    needs: find
    if: needs.find.outputs.rerun != '' || needs.find.outputs['rerun-failed-jobs'] != ''
    runs-on: ubuntu-latest
    permissions:
      actions: write
      pull-requests: read
    steps:
      - uses: honeyglass/actions/dependabot-auto-merge/rerun@<commit>
        with:
          rerun: ${{ needs.find.outputs.rerun }}
          rerun-failed-jobs: ${{ needs.find.outputs['rerun-failed-jobs'] }}
```

The `concurrency` group: review finding 3 of package 2. A dispatch during the scheduled run
waits for it and then reads the attempts the first run's re-runs made; `cancel-in-progress` stays
false, as a cancel could stop a run between the checks of `rerun.sh` and its re-runs.

`rerun.sh` (`dependabot-auto-merge/rerun/rerun.sh`), run by `gh` alone:

1. Each value must have its form before any request (`:53-68`): the repository owner/name, each
   list up to 100 ids of `[1-9][0-9]{0,19}`, one space between two; else exit 2.
2. It lists the open pull requests once (`:74-90`), and keeps through `gh`'s `--jq` the head sha
   of each one `dependabot[bot]` opened against the default branch; each sha must be 40 hex digits.
3. For every id (`:97-115`) GitHub's record must read
   `dependabot[bot] pull_request true <sha>`: actor, event, a head repository equal to the
   repository, and a head sha that is one of the heads of step 2. One id that fails re-runs
   nothing: exit 1.
4. Then it asks for every re-run, and exits 1 at the end naming the ids GitHub refused (`:35-46`),
   so one refusal holds back no other run. Review finding 2b of package 2: the earlier script
   stopped at the first refused request.

Step 2 and 3's head check: review finding 1 of package 5 (utils), fixed in 170ebd3 by the
coordinator's decision. Before it, `rerun.sh` re-ran any Dependabot `pull_request` run of the
last 30 days, also the runs of merged pull requests made before the auto-merge workflow was split,
where npm code ran in the job that held the merge app's key (utils has two from 2026-12-08,
re-runnable until about 2027-01-07). The fix costs the `rerun` job a new right,
`pull-requests: read`; `--jq` passes on commit ids alone. Not closed: a re-run of an open pull
request's head runs the workflow version and pins of its first run (README WARNING, section 8).

### 3.5 Guideline 4, as built

| Job | Reads text from outside | Holds | Acts |
| :-- | :-- | :-- | :-- |
| `find` | every open pull request of the repository, a fork's included; the schema keeps numbers, logins, refs, shas, times and conclusions | `actions: read`, `pull-requests: read`; no secret, no `contents` | no |
| `rerun` | no: `find`'s ids, checked by form; from GitHub, through `--jq`, the open pull requests' head shas and each run's actor, event, head repository match and head sha | `actions: write`, `pull-requests: read` | re-runs |
| `check` (auto-merge) | as before, plus every changed `pnpm-lock.yaml` and `package.json` at two commits, parsed by schema | read-only token, no secret | no |
| `merge` (auto-merge) | as before | the merge app's key | merges |
| D10's job, if taken | no: one field, the rerun workflow's `state`, from GitHub | `actions: read` | no |

What `actions: write` allows beside the two re-runs, from GitHub's table "Repository permissions
for Actions" (15 endpoints; the table is for GitHub Apps, not verified for `GITHUB_TOKEN`), as
`dependabot-auto-merge/README.md:139-143` lists it: re-run any run, any of its jobs or its failed
jobs; approve, cancel, force-cancel and delete a run; delete a run's logs, an artifact and caches;
disable and enable a workflow; create a `workflow_dispatch` event; set the OIDC subject claim
customization. The job runs `gh` alone on a machine of its own and re-runs only what step 3 of
3.4 lets through.

`find` asks for no `contents: read`, so its npm code cannot read a private repository's code.
It can read logs and artifacts through `actions: read`, a risk of the same kind as TODO #4.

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

A widens a right, so it is the person's decision: D10. Package 2b waits for it.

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
| A. organization's `setup` writes a code security configuration and sets it as the default for new repositories (decided, D7; built, 3356156) | creates the configuration or updates the one of its name; reads it back; then `PUT /orgs/{org}/code-security/configurations/{id}/defaults` with `default_for_new_repos: all` | classic `write:org`, which the `admin:org` the README asks for includes; an organization admin or security manager | every repository created after it; a run of `setup` restores every field it sends |
| B. the organization's `dependabot_*_enabled_for_new_repositories` | `PATCH /orgs/{org}` | admin | GitHub closes these fields down: refused |
| C. the make-repo template | make-repo calls `PUT /repos/{owner}/{repo}/vulnerability-alerts` and `.../automated-security-fixes` | admin of the repository | only repositories make-repo creates; nothing restores a change |

As built (`organization/ci/configuration.ts`, `setUpConfiguration`, run after the Actions
settings by `organization/ci/index.ts:73`):

- The body (`:36-62`): `dependency_graph`, `dependabot_alerts`, `dependabot_security_updates`
  `enabled`; the 17 other features that take `not_set` sent as `not_set`; `enforcement: enforced`.
  Enforced: the coordinator's decision, as the earlier text named none and GitHub's create
  default is `enforced`; a new repository's owner cannot switch the three off.
- `advanced_security` is left out (`:29-35`): it knows no `not_set`, GitHub creates it `disabled`,
  and no run restores it. Coordinator's decision; review finding 3 of package 3 marks it for the
  person (D15).
- The list (`:119-126`): a full page of 100 or more is refused (kind `ask`), review finding 7;
  only two states go on, none of the name or exactly one of the organization's own; two of the
  name, or one GitHub or the enterprise owns, is refused before any write.
- After every write, created, updated or answered 204, setup reads the configuration back with
  `GET .../configurations/{id}` and compares (`:130-152`). Review finding 1 of package 3: a 204
  to the update skipped the comparison, so a field GitHub held otherwise reached the default.
  The name and the four fields `dependency_graph`, `dependabot_alerts`,
  `dependabot_security_updates` and `enforcement` (`REQUIRED`, `:70-76`) must be there with the
  value sent; any other field sent stops setup only when GitHub holds another value, and one
  GitHub leaves out is named in setup's line ("GitHub answers no ..."). GitHub's documented answer
  holds no `code_security`, `secret_protection`, and `dependabot_reachability` only with access, so
  a real run's line is expected to name them.
- Then the default, whose answer must say `all` and name this configuration (`:153-162`).
- It attaches the configuration to no repository. GitHub applies a default to each repository
  created after it; a later run's update reaches every repository attached, those created since
  and any the person attached by hand.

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

### 7.1 honeyglass/actions: built

Packages 1 to 3 hold the code of sections 2, 3 and 5, `dist/` rebuilt, the tests of 7.5, and
these docs: `README.md` (the dependabot-auto-merge and organization paragraphs),
`dependabot-auto-merge/README.md` (what merges and waits, the rule, the rerun workflow with its
WARNINGs: 60 days, a re-run keeps the old pins, the workflow's file name), `organization/README.md`
(the configuration, its fields, the two lines `setup` answers, a WARNING on transferred
repositories), `.github/dependabot.yml` (`/dependabot-auto-merge/find-reruns`, which pins
`actions/setup-node`). `SECURITY.md` changed in package 3 only: the organization's settings and the
alert bullet name the configuration. Package 1 left it, as it says nothing on how the auto-merge
decides; the measure stands in each calling repository's SECURITY.md, which changes with its pins
(review finding 5 of package 1, coordinator's decision).

Left: TODO #11's progress line and the copy of this plan in `plannings/security-pull-requests/`
(c9a8768), which is behind this file; one docs commit at the end (package 12).

### 7.2 The make-repo template (`templates/repo/`)

`.github/workflows/dependabot-auto-merge.yml` with the new pins (and D10's job, if the person
takes it); the new rerun workflow, as the README's block; `SECURITY.md`, as package 5 words it for
utils: the alert bullet, the merge bullet (the lockfile and `package.json` rule and what waits), a
rerun bullet (what it re-runs and leaves, its jobs and rights, the full list of `actions: write`,
the 60 days), and the `permissions` bullet naming the two jobs' own rights.

### 7.3 Each repository with the auto-merge workflow

blog, utils, oriko, adx and four private repositories; later honeyglass/actions, honeyglass/skills
and the third (D6).

| File | Change |
| :-- | :-- |
| `.github/workflows/dependabot-auto-merge.yml` | the pins of `check` and `merge` move to a pushed commit of honeyglass/actions with green CI, 2ecfb59 or later (170ebd3 changed `rerun.sh`); D10's job, if taken. TODO #3 is open: only the person moves the pins, now four in two files. |
| `.github/workflows/dependabot-rerun.yml` | new, the README's block at the same commit |
| `SECURITY.md` | as 7.2 |
| `.github/dependabot.yml` | unchanged (D8: no group) |

### 7.4 The organization

The person runs `organization setup` (package 4). Its first run shows what the docs leave open:
how GitHub combines the left-out `advanced_security` with `code_security` and `secret_protection`
sent as `not_set`, whether it takes `not_set` for a feature the organization's plan lacks
(`dependabot_reachability`), and which fields its answer leaves out, which the line names. A
field GitHub holds with another value stops setup before the default.

### 7.5 Tests, as built

`pnpm test` at 2ecfb59: 707 tests pass, `dist/` equal to a fresh build (w-sp2's last run).

- `tests/api/dependabotautomerge.api.spec.ts`: a fake GitHub API on 127.0.0.1 serves raw text and
  records the accept header; fixtures are a weekly workspace update (exact, `^` and, in a
  subfolder, `~`) and lockfile-only security updates. Each rule of 2.2 and 2.4 with an allowed
  case, a refused case and a second case of the same cause; importer and snapshot edges; zero
  updates; nesting; resolution; read failures, the size bound, and that no file is read for a pull
  request `pullRequestFault` leaves.
- `tests/api/dependabotrerun.api.spec.ts`: `rerunsOf` with an exact clock (the age boundary, both
  passes, 30 days ± 1 ms, other actors, events and forks, a run listed twice); `find-reruns`
  through the bin; `rerun.sh` with a fake `gh` that applies the real `--jq` filter with jq (an
  open head, a second page, a merged pull request's run, an earlier head, another author, another
  base, a fork, a refused POST among three).
- `tests/api/organization.api.spec.ts`: create, update, 204, read-back, the list's states, a full
  page, refusals of GitHub, answers of the wrong shape; the fakes answer in GitHub's documented
  shape.
- D10's job, if taken: `active` passes; `disabled_inactivity`, `disabled_manually` and a
  workflow GitHub does not know fail with the command that enables it.

### 7.6 Trials on GitHub, with the person

On 2026-12-11 no public repository has an open Dependabot pull request, and no job runs in the
private ones (3.7). So each trial waits for a Dependabot pull request in a public repository, or
for a test repository the person agrees to.

1. In utils, after package 5: `workflow_dispatch` of the rerun workflow once a Dependabot pull
   request has a run pass 1 selects. Shows: whether the `GITHUB_TOKEN` with `actions: write` may
   re-run a run Dependabot started; whether the re-run gets Dependabot's secrets and passes
   `check`'s `if: github.actor == 'dependabot[bot]'`; whether `find` needs no `contents: read`.
2. A real security pull request whose fix is older than three days merges by itself; the merge
   line names the moves. Shows: the contents API's raw answer for a real lockfile, over 1 MB too.
3. A young fix, real or, with the person's word, a public test repository whose CI fails until a
   date: pass 1 re-runs CI, pass 2 the auto-merge run, and it merges. Shows: whether `run_attempt`
   rises as soon as GitHub takes the re-run request (the `concurrency` group and "once" rest on
   it); how soon the re-run's check runs exist; whether GitHub refuses a re-run of a run in
   progress; how late GitHub starts the schedule.
4. `organization setup` (package 4), then a new repository: alerts and security updates on and
   enforced. Shows: the `advanced_security` combination (D15), `not_set` for a feature the plan
   lacks, whether names are unique regardless of letter case, a fine-grained token's 403.
5. The 60 days (D10), with the person's word: a public test repository with the rerun workflow
   and no other activity; a second one that gets only Dependabot pull requests.
6. Whether Dependabot ever proposes the honeyglass/actions pins (TODO #3).
7. Only when it happens: whether a run whose jobs all skip ends `skipped` (D14); whether a
   pull request run's `path` ever carries an `@ref` suffix; whether `gh --jq` (gojq) reads the two
   filters of `rerun.sh` as jq 1.8 does in the tests.

## 8. Risks and edge cases

| Case | What happens | Note |
| :-- | :-- | :-- |
| A malicious or broken fix older than three days | It merges when every move is minor or patch and CI passes, as a weekly update does. | The three days guard only against a release found within them. A version npm pulled fails the re-run's install and waits. |
| A security pull request that also changes a workflow | The file allow-list refuses it; it waits. | Unchanged. |
| A fix that needs a major | Every importer and snapshot edge is judged from its own old version, so the major shows and waits, also when the lockfile held that major elsewhere (finding 1 of package 1). | If the major `ignore` also drops such security updates (not verified, item 3), no pull request opens and the alert stays open. |
| A dependent switches to another version the lockfile held | Its edge is judged: down, a major, or a new edge waits. | Closed by the edges; the earlier per-name rule let it through. |
| A package starts to use a dependency at a version the lockfile held | It waits. | D11; 16 of 105 real pull requests have it as first reason. |
| A group with one young fix | Every fix in it would wait for the re-run. | D8 groups nothing. |
| Two pull requests on one lockfile | After the first merges, GitHub refuses a conflicting second merge; `merge` fails, Dependabot rebases, CI runs again. A merge without conflict is not tested together with the first, as checks need not be up to date (`core/rulesets.ts`); main's own CI run shows it. | Unchanged. |
| A failure with another cause on a Dependabot pull request | One re-run of a run that ended `failure` on its first attempt; `timed_out`, `cancelled`, `startup_failure`, a failed auto-merge run and a run re-run by hand get none. | D9; the README says "a required check that failed, after at most one re-run by the rerun workflow". |
| A re-run after a pin move | It runs the workflow version and pins of its first run, as a re-run keeps `GITHUB_SHA`. | Only open Dependabot heads are re-run (3.4); a pull request opened before the new pins keeps the old verdict and waits. |
| A stolen `actions: write` token during `rerun` | Everything in GitHub's list of 3.5 for that repository. | The job runs `gh` only and re-runs only runs that pass the checks of 3.4. |
| An outsider's fork pull request from Dependabot's branch | Its runs do not count (`isDependabots`). | Finding 1 of package 2. |
| A runs list over 1000 entries | `find` refuses and writes nothing; the person re-runs by hand. | `ci/find.ts:93-113`. |
| A workflow on Dependabot's pull requests whose jobs all skip, or that ends `neutral` | Pass 2 never comes in that repository; it fails closed. | D14; none of the checked repositories has one today. |
| A 409 from GitHub, such as "work already in progress" on the configuration's update | It reads as kind `ask`, "check the token's permissions". | D16, `statusRefusal` in `dependabot-auto-merge/ci/github.ts`. |
| More than 100 rulesets in the organization | `organization/ci/setup.ts:44` reads the first page only and notices no full page. | Older than package 3, same cause as the configuration list fixed there; package 12. |
| The release age changes for one repository | `find` reads the value the supply check allows for that repository. | One source. |
| A public repository without activity for 60 days | GitHub disables its scheduled workflow; re-runs stop without a sign of their own. | D10. |
| `package.json` changes beside the versions | It waits: the property of 2.4. | Tested on 128 real manifests: no open or merged case is refused. |
| `pnpm-workspace.yaml` changed by Dependabot | It waits: the file is not on the list. | Only the person widens the list (2.4). |
| No Actions minutes in the private repositories | No CI, auto-merge or re-run starts there; Dependabot keeps opening pull requests, up to 10 open security ones per repository. | 3.7. |
| A lockfile or `package.json` with a `__proto__` key | zod's records drop it in the lockfile, as in the supply check; in a `package.json` it stays and the lockfile lookup misses it, so it waits. | TODO #5. |
| 99 changed files of 100 MiB each | All texts are held at once; a crash fails closed. | Not measured. |
| Re-runs after 30 days | GitHub allows none, and `find` names none. | Dependabot stops rebasing after 30 days as well. |

## 9. Decisions

### 9.1 Decided

Each decision with its question, the variant taken first, and the variants not taken.

- D1. Does the lockfile decide every npm pull request, or only an update without a type?
  - Taken (the person, 2026-12-11): every one. It keeps "check facts, not text". Cost: a weekly group
    that pulls in a sub-dependency's major waits; the metadata code is removed.
  - Not taken: only updates without a type.
- D2. Does a package name new to a lockfile wait for the person?
  - Taken (the person, 2026-12-11): it waits; an unlisted case is refused. Cost: a weekly group or a
    fix that adds a sub-dependency waits.
  - Not taken: it merges with the rest.
- D3. Does a 0.x minor change (0.3.1 to 0.4.0) count as a major?
  - Taken (the person, 2026-12-11): yes, by npm's caret range. Cost: such updates wait.
  - Not taken: only a change of the first number.
- D4. How does a pull request whose fix was too young get its checks again?
  - Taken (the person, 2026-12-11): a scheduled workflow re-runs the failed runs, then the auto-merge
    run. Cost: a workflow per repository with a job token of `actions: write`; the token's right
    to re-run is checked in trial 1.
  - Not taken: a `@dependabot rebase` comment; the person re-runs.
- D5. How often does the rerun workflow run?
  - Taken (the person, 2026-12-11): daily. Cost: about 30 job minutes a month per private repository
    (3.7); a fix merges up to two days after it turns three days old.
  - Not taken: every six hours, four times the minutes.
- D6. Which of the three repositories without auto-merge get it?
  - Taken (the person, 2026-12-11): honeyglass/actions and honeyglass/skills now, the private
    repository after its CI covers every lockfile. Cost: one CI change there.
  - Not taken: all three now; none.
- D7. Where do alerts and security updates for new repositories come from?
  - Taken, by the person on 2026-12-11 ("ok" to "in die Organisation, also A"): the
    organization's code security configuration, as the default for new repositories; `setup`
    writes it. It is attached to no existing repository.
  - Not taken: attached and enforced on the 11 existing repositories; the deprecated organization
    fields; the template.
- D8. Are security updates grouped?
  - Taken (the person, 2026-12-11): no group, one pull request per vulnerable package.
  - Not taken: one group; minor and patch grouped.
- D9. Does the re-run need the cause, or the time alone?
  - Taken (the person, 2026-12-11): the time alone; no text decides. Cost: a failure with another
    cause gets one more run.
  - Not taken: also the failed step is the install step; the log's error code.

### 9.2 New names

Searched in honeyglass/actions before the build: `rerun` 1 hit (TODO.md), `re-run` 11 (refusal
texts), `retry` 20 (the refusal kind), `stale` 0, `find-` 0, `ChangedLockfile` 0,
`ChangedFileContent` 0, `code security` 0, `configuration` 0. Rejected then: `stale`, which GitHub
uses for a check run's conclusion and actions/stale for inactive issues; `retry`, the project's
refusal kind.

Seen by the person on 2026-12-11: `dependabot-rerun.yml` (`name: dependabot-rerun`),
`find-reruns`, `rerun`, `rerun-failed-jobs`, `dependabot: alerts and security updates`,
`plannings/`.

Built and still to be confirmed by the person:

| Name | Where | What it names | Alternative named in the reports |
| :-- | :-- | :-- | :-- |
| `ChangedFileContent` (`path`, `before`, `after`) | `types.ts`, exported | one changed file with its text at the parent and at the commit; replaced the agreed `ChangedLockfile`, as it holds a `package.json` too | `ChangedLockfile` |
| `Update.from`, `Update.to` | `types.ts` | the two versions of a move | |
| `Commit.parents` | `types.ts` | the commit's parents; `message` removed | |
| `updatesOf` (new meaning) | `core/lockfile.ts`, exported | the updates a pull request's lockfiles make | |
| `documentsOf` | `core/lockfile.ts`, used by `core/manifest.ts` | a lockfile text's documents | not exported; `core/manifest.ts` calls `yamlOf` and `LockfileSchema` itself |
| `core/lockfile.ts`, `core/manifest.ts` | modules | the rule of 2.2, the property of 2.4 | |
| `manifestFault` | `core/manifest.ts` | the first changed `package.json` that changes more | |
| `pullRequestFault` | `core/verdict.ts`, exported | the first reason that needs no file content | `earlyReasonOf` |
| `requestedText` | `ci/github.ts` | one request whose answer is text | |
| `core/reruns.ts`, `ci/find.ts` | modules | the pure finding, its I/O | |
| `rerunsOf`, `headsOf` | `core/reruns.ts`; `rerunsOf` exported | the runs to re-run; the head commits read | |
| `isDependabots` | `core/reruns.ts` | the allow-list of runs that count | |
| `found` | `ci/find.ts` | the finding against GitHub | |
| `WorkflowRun`, `Reruns` | `types.ts`, exported | one run as the finding reads it; the two id lists | |
| `PullRequestsSchema`, `WorkflowRunsSchema` | `ci/github.schema.ts` | the two lists' shapes | |
| `tests/api/dependabotrerun.api.spec.ts` | tests | after the workflow `dependabot-rerun` | |
| `organization/ci/configuration.ts`, `setUpConfiguration` | organization | the configuration step | |
| `rerun-state` | not built | D10's job and action, if taken | |

Module-private helpers (`changesOf`, `textAt`, `movesOf`, `moveOf`, `edgeMove`, `pairedOf`,
`bestOf`, `withoutValues`, `lockfileAbove`, ...) and local constants (`ANSWER_BYTES`, `RAW_MEDIA`,
`REQUIRED`, ...) are local names; the person did not see them, and no reviewer judged each word.

### 9.3 Open decisions for the person

Each with its variants, the one that keeps the rules first, and the measured cost where there is
one.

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

- D11. Does a package that starts to depend on a dependency at a version the lockfile already
  held wait (section 2.2)?
  - It waits (built, strict): the edge rule judges who uses which code, and a dependency no
    paired snapshot used is code this package did not run with before. Cost: 16 of 105 real pull
    requests have it as first reason; 4 of them would merge under the next variant (2 the person
    merged, 1 open, 1 closed), the other 12 wait for a second reason.
  - It passes when `dependency@version` stands in the parent's `packages`, a property: no new
    tarball enters. What it lets through: code already in the lockfile starts to run in a new
    place, as when pnpm resolves an optional peer (`follow-redirects` gains `debug`, `vitest` gains
    `@vitest/coverage-v8`).
- D12. Does a sub-dependency's 0.x minor keep waiting, now that the numbers are known (D3 stands)?
  - It waits (D3, the caret rule, built). Cost: 9 of 105 real pull requests have it as first
    reason, 5 of them merged by the merge app (`string-argv` 0.3.2 → 0.4.0 four times,
    `@cloudflare/workers-utils` 0.61.0 → 0.62.0).
  - A snapshot edge, never an importer edge, may move by a 0.x minor when the consumer's own move
    is a minor or patch, a property bound to the consumer. What it lets through: a breaking 0.x
    release of a sub-dependency that its consumer's maintainers took into a release they called
    minor or patch; the direct dependencies keep the caret rule. Widens what merges: the person's
    word. Not measured; the 9 first reasons are its upper bound, as a second reason may follow.
- D13. Does a name new to the lockfile keep waiting (D2 stands)?
  - It waits (D2, built). Cost: 30 of 105 real pull requests have it as first reason, 2 of them
    merged by the merge app and 2 by the person.
  - A new name may arrive as a snapshot edge of a consumer whose own move is a minor or patch, a
    property bound to the consumer. What it lets through: a package the person never saw, new
    code fetched for the first time; this is how flatmap-stream entered event-stream in a patch
    release. Widens what merges: the person's word. Not measured; 30 is its upper bound.
- D14. Does pass 2 count only `success` for the other runs?
  - Only `success` (built): fails closed. Cost: a repository with a workflow whose jobs all skip
    on Dependabot's pull requests, or that ends `neutral`, never gets pass 2; none of the checked
    repositories has one today. Review finding 7 of package 2.
  - Also `skipped` and `neutral`, the two conclusions GitHub lets a required check pass with
    (`PASSING_CONCLUSIONS`, `core/checks.ts:17`), a definition with a source. What it lets
    through: a run that did nothing counts as passed for the re-run of the auto-merge run; the
    auto-merge check still waits for the required checks. Not verified that a run whose jobs all
    skip ends `skipped`.
- D15. `advanced_security` in the code security configuration (section 5).
  - Send it and check it in the read-back, with the value GitHub creates it with today,
    `disabled`, so a run restores it as `setup` restores every setting it knows (keeps "a run
    restores a setting changed by hand"). Cost: with `enforced`, a new repository's owner cannot
    turn on GitHub's paid Code Security or Secret Protection; the first run shows how GitHub
    combines it with `code_security` and `secret_protection` sent as `not_set` (not verified).
  - Leave it out (built): GitHub creates it `disabled`, nothing checks or restores it, and the
    README's "every other feature not set" does not hold for it. Review finding 3 of package 3.
- D16. A 409 from GitHub reads as kind `ask` with "check the token's permissions"
  (`statusRefusal`, `dependabot-auto-merge/ci/github.ts`); for the code security configuration
  GitHub answers 409 when work is already in progress, where running again later fits.
  - Map 409 to kind `retry` for every caller (one rule for every request). Cost: the check, the
    wait and the rulesets setup also read a 409 as "re-run later".
  - A parameter per caller: an optional argument, against the rules, so not offered for building.
  - Leave it: the text leads the person to the token on a work-in-progress 409.
- D17. Must a kept lockfile entry keep its other fields too, beside `resolution`?
  - Equal whole: an allow-list of one state, nothing on a kept entry changes. Cost: an entry
    pnpm marks `deprecated` after the registry deprecates the version waits; measured over the
    105: `deprecated` changed 14 times, all on one version of one package in a private repository.
  - Only `resolution` (built), a property: only the resolution decides which code pnpm fetches;
    `hasBin`, `engines`, `os`, `cpu` and the other fields fetch and run nothing (the supply check's
    doc, unverified for pnpm 12's source). Both variants keep the rule; the first is stricter.

## 10. Work packages

Each package leaves main green: honeyglass/actions' CI passes, and no other repository changes
until its pins move. Packages in honeyglass/actions and in public repositories run on free
minutes; a package in a private repository waits until jobs run there again (3.7).

| # | Package | Repository | State |
| :-- | :-- | :-- | :-- |
| 1 | The lockfile judgment and the `package.json` property | honeyglass/actions | done: e5c2f92, CI green (the first attempt failed only on TODO #9's timed test) |
| 2 | The finding and the re-run actions | honeyglass/actions | done: c2df42f; fix 170ebd3 (only open Dependabot heads, `pull-requests: read`); docs 2ecfb59; CI green on 2ecfb59 |
| 2b | D10's job as an action, with tests and README | honeyglass/actions | waits for D10 and the name `rerun-state` |
| 3 | The code security configuration in `setup` | honeyglass/actions | done: 3356156, CI green |
| 4 | The person runs `organization setup` | the organization | waits for the person; trial 4 follows |
| 5 | Pins of `check`, `merge`, `find-reruns`, `rerun`; `dependabot-rerun.yml`; SECURITY.md | honeyglass/utils | done: 38b1c62, pins 2ecfb59, CI green; trials 1 and 2 wait for a Dependabot pull request there | section 7.3, 7.6 |
| 6 | The template | the repository that holds make-repo | waits for trials 1 and 2 |
| 7a | blog, oriko, adx, one commit each | three public repositories | waits for the person's answers in section 9.3, so no repository moves its pins twice; blog also needs `/astro:sync` |
| 7b | The four private repositories with auto-merge | four private repositories | waits for the same answers and for jobs to run there again (3.7) |
| 8 | honeyglass/actions and honeyglass/skills get auto-merge and the rerun workflow; the person installs the app, adds both to the secrets' `--repos` and runs `setup` with `checks (ubuntu-latest)`, `plugin-validate (ubuntu-latest)` and with `checks (ubuntu-latest)`, `skill` | two public repositories | waits for package 7a |
| 9 | The private repository's CI covers every lockfile and runs the supply check, then auto-merge | a private repository | waits for jobs to run there again (3.7) |
| 10 | Trials 3 to 7 | utils, a public test repository if the person agrees | waits for package 5; trial 4 for package 4; trial 5 for package 2b |
| 11 | Whatever D11 to D17 change | honeyglass/actions, then the pins again | waits for the person's answers |
| 12 | The first page of rulesets in `organization/ci/setup.ts:44`, refused when full as the configuration list is; TODO #11's progress; the copy of this plan in `plannings/` | honeyglass/actions | at the end, after the decisions |

Each package that changes a security measure changes SECURITY.md in the same commit: package 3
the organization's settings (done); package 2b and packages 5 to 9 each repository's bullets.

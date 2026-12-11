# Plan: Dependabot's security pull requests reach main without the person

Date: 2026-12-10, revised 2026-12-11 (four times). Work item: TODO #11 of honeyglass/actions,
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
- D10 to D19, by the person on 2026-12-11 ("B + 14 Tage, Weg 2, Punkt 3 ok"; before it, "Bei
  Major nicht!"): the lockfile rule of 2.6 (a new edge to a held version or name, an alias to a
  held key, a new name of the consumer's own maintainers and source, a sub-dependency's move
  outside `^from` under an accepted consumer, a new name of other maintainers once its version is
  14 days public); Dependabot's next pull request as the re-check, no change to the rerun workflow;
  D10 variant A; D14 only `success`; D15 send `advanced_security`; D16 a 409 is kind `retry`;
  D17 only `resolution`; `enforced`; the rerun job's `pull-requests: read`; the built names of 9.2.
- D24, by the person on 2026-12-11: 2.6 step 5 is in "B"; the person saw before choosing that B
  ends "a major waits" for sub-dependencies.
- D20 to D23 and D26, by the coordinator on 2026-12-11, listed for the person to confirm at the
  end; nothing waits for them: D10's own workflow and the names of 9.2; the `check` job reads the
  registry (A); the narrower readings of 2.6; the provenance statement read as the registry serves it.

Open for the person (section 9.3): D25, the publisher-change gap; D27 and D28, levers L3 and L4.
Nothing is built for them.

Changed in this revision (fourth, 2026-12-11):

- 2.5 holds the measured cost of the decided rule: the ladder and the person's actions per update
  line. The planner's measurement record, `automation.md` (sections 0, 8, 9), stays outside the
  repository, as it names private repositories; this plan names none.
- New 2.6 (the rule to build), 2.7 (the registry reads), 2.8 (the tests owed).
- 0, 3.6, 8, 9 and 10 follow the decisions; package 2b no longer waits for D10. D10's job runs in a
  workflow file of its own, `dependabot-rerun-state.yml` (the coordinator's decision, 3.6).
- 9.1 records D20 to D24 and D26; 9.3 keeps D25, D27, D28 and the coordinator's decisions to
  confirm; section 10 gives the packages' state (11c done, 2b with 11d in review, 11a and 11b next).

## 0. The design in short

1. dependabot-auto-merge judges an npm pull request by the versions its `pnpm-lock.yaml` moves,
   for each package and for each dependency of each importer and package, read from the file at
   the commit's parent and at the commit, and by the content of each changed `package.json`.
   The update type in the commit message no longer decides. Every refusal it had stays, in the
   same order, and comes before any file is read. Decided on 2026-12-11, to build (2.6): a new
   edge to a held version or name, an alias to a held key, a new name of the consumer's own
   maintainers and source, a sub-dependency's move outside `^from` under a consumer whose own move
   is a minor or patch, and a new name of other maintainers once its version is 14 days public,
   pass; a direct dependency's major or 0.x move still waits.
2. A scheduled workflow in each repository re-runs the failed runs of a Dependabot pull request
   once three days have passed since its commit reached GitHub. On a later run it re-runs the
   auto-merge run, after the checks passed. One job finds the runs with a read-only token; a
   second job re-runs them with `actions: write` and runs no npm code. Each run is re-run once.
3. organization's `setup` writes a code security configuration with Dependabot alerts and
   security updates, enforced, and makes it the default for new repositories.
4. honeyglass/actions and honeyglass/skills get the auto-merge workflow. The private repository
   without it gets it only after its CI installs and checks every lockfile Dependabot updates.
5. Security updates stay ungrouped: one pull request per vulnerable package.
6. Decided (D10, A), to build in package 2b: a gh-only job in a workflow of its own,
   `dependabot-rerun-state.yml`, reports on every Dependabot pull request when the rerun workflow
   is no longer `active`, for example after 60 days without activity in a
   public repository.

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

Built in package 1, e5c2f92. Line numbers below are of main at 2ecfb59. Decided on 2026-12-11:
2.6 changes this rule; until package 11a is built, 2.2 is what runs.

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

The decided rule of 2.6, measured over the same 105 by the planner (the measurement record
`automation.md`, sections 0, 8 and 9, kept outside the repository). The judge reproduces the built
rule's verdict for all 105 and w-sp1's verdicts for seven combinations, pull request by pull
request. "The private repository of section 4" is the one without auto-merge, whose second
lockfile no CI installs.

| | waits (105) | waits (89 not announced major) | line waits (50 / 36) | the person's actions (all lines / not major) |
| :-- | --: | --: | --: | --: |
| as built | 75 | 59 | 28 / 14 | 37 / 23 |
| no new tarball, no new maintainer (2.6 steps 1 to 4) | 70 | 54 | 24 / 10 | 33 / 19 |
| and a sub-dependency's move outside `^from` (step 5) | 46 | 30 | 19 / 5 | 25 / 11 |
| decided: and a new name at 14 days, no re-run (steps 1 to 6, D18, D19) | 41 | 25 | 19 / 5 | 26 / 12 |
| decided, without the private repository of section 4 | 27 of 74 | 16 of 63 | 11 / 2 | 18 / 9 |

A line is one repository's Dependabot branch without its hash or version; a line waits when its
newest pull request waits. An action: in each line, in the order of Dependabot's commits, each run
of waiting pull requests, which the person ends by merging its newest. The line waits undercount
the person's work, as a run that ends at a merging pull request still needed the person when a
pull request of the run had really merged (blog-27 merges only because the old merge app merged
blog-25). The decided rule's 12 actions over the lines not announced major:

- 4 are artifacts of someone else's commits: oriko-2, and three in two private repositories
  (lever L4).
- 2 end at blog's next weekly pull request, which merges by itself once the same new names are 14
  days public (blog-11 and blog-12 → blog-13, blog-14 → blog-15): D19 as decided, no hand needed.
- 2 are a direct dependency's 0.x move, which waits by D3 and "Bei Major nicht!", each in a
  private repository: `three` 0.128.0 → 0.187.0, `@anthropic-ai/sandbox-runtime` 0.0.81 → 0.0.83.
- 1 is blog-1, -3, -4 → blog-7 (`verkit` 0.4.1, 3.5 to 11.0 days public): blog-7 came when it was
  older than 14 days, but the person had merged blog-3 in real history, so what blog-7 carries in
  the counterfactual is not known.
- 3 are in the private repository of section 4: `@fsouza/prettierd` 0.27.0 → 0.29.0 (a direct 0.x
  move), and two security updates that bring a version below every held one.

7 pull requests wait only for the 14 days: blog-1, -3, -4, -11, -12, -14 and one in a private
repository. Of the 11 the person really merged, 3 still wait: blog-2 (a direct major), blog-3
(`verkit` 10.9 days public), and one in a private repository that holds the person's own commit.
What the counterfactual cannot know: after a hand merge each later pull request of a line would
have another parent; the verdicts are measured against the real parents, which hold the real
merges.

### 2.6 The rule to build (decided 2026-12-11, package 11a)

Everything of 2.1, 2.2 and 2.4 stays, except what this section changes. The measurement behind
it is `automation.md`; its steps 1 to 7 are this section's steps 1 to 5, and its section 9 is step 6.
Names in `code` that the build adds are the coordinator's (D21), for the person to confirm at
the end.

**Words.** Each holds per pair of documents, P at the commit's parent and C at the commit (2.2).

- Held key: a key of P's `packages`. Held name: a name with at least one registry version among
  P's keys (`versionsOf` of 2.2).
- Added key: a key of C's `packages` that P lacks. Its own move is `moveOf` of 2.2: against the
  highest held version below it, the highest registry version of its name among P's keys that lies
  below it by semver precedence; none below is "moves down", one equal by precedence is "written
  another way", a name without a held version is "new", a key that splits into no name and
  registry version is "no registry version". The caret rule of 2.2 names the move patch, minor or
  major; a 0.x minor, a 0.0.x move and a move to a prerelease outside `^from` are major.
- Edge: an importer edge or a snapshot edge of C, as in 2.2. An edge reaches the key its value
  names with the peer suffix left out: `name@version` for a version, the value itself for an
  alias. An alias is a value that is no registry version and splits by `PACKAGE_NAME` and
  `EXACT_VERSION` into a name and a registry version, as `typescript: @typescript/typescript6@6.0.2`.
- New edge: a snapshot edge whose name no paired snapshot used (2.2, `snapshotMoves`).
- Consumer of a snapshot edge: the package key of its snapshot, peer suffix left out. It stays
  when its key is a held key; else its own move is that of its added key.
- Accepted consumer: one whose own move is a patch or a minor, or whose added key is admitted. A
  consumer that stays is not accepted; neither is one whose own move is "moves down", "written
  another way" or "no registry version".
- Admitted: an edge or an added key the rule as built refuses and a step below lets through.
  Admission is the least fixpoint: start with nothing admitted, apply the steps and "edges decide"
  again and again until nothing changes; a cycle admits nothing.
- Edges decide: an added key whose own move is major or whose name is new is admitted when at
  least one edge of C reaches it and every edge of C that reaches it passes as built or is
  admitted. An importer edge is never admitted, so a key an importer edge reaches by a major waits.
  A key that moves down, is written another way or is no registry version is never admitted.
- Same maintainers and source: the registry lists at least one maintainer for the new name, every
  maintainer account the registry lists for the new name it also lists for the consumer's name,
  and, when the registry marks the new version with `dist.attestations`, the SLSA provenance
  statement of the new version and the one of the consumer's version name the same source
  repository (`predicate.buildDefinition.externalParameters.workflow.repository`, compared in
  lower case, a trailing `.git` left out). A consumer's version without a statement then fails it.
- Version age: the check's clock minus the registry's `time[version]` of the new name's version.
  The clock is the runner's when the check runs, passed into the core as an argument, so a test
  sets it.
- Still served: the registry's `versions[version]` exists, and its `dist.integrity` equals the
  `resolution.integrity` of the added key in C's `packages`.

**The steps.** Each is a property; none names a package. A step admits an edge; the keys follow
by "edges decide".

| step | measurement | lets through | consumer |
| :-- | :-- | :-- | :-- |
| 1. held version | 1 (D11) | a new snapshot edge that reaches a held key | any |
| 2. held name | 2 | a new snapshot edge that reaches an added key of a held name whose own move is a patch or minor | any |
| 3. same maintainers and source | 3 (D13, narrowed) | a new snapshot edge that reaches an added key of a new name with the same maintainers and source as its consumer | accepted |
| 4. alias to a held key | 4 | a new snapshot edge written as an alias that reaches a held key | any |
| 5. a move outside `^from` | 5 to 7 (D12, widened) | a snapshot edge whose move (`bestOf` of 2.2) is major; a new snapshot edge that reaches an added key of a held name whose own move is major | accepted |
| 6. a new name at 14 days | in place of 11 (D18) | a new snapshot edge that reaches an added key of a new name that step 3 does not let through, whose version age is at least 14 days (20160 minutes, the unit of `minimumReleaseAge`) and which is still served | accepted |

**What stays refused** (the pull request waits):

- Every refusal of 2.1 and 2.4, and of 2.2 before the edges: `pullRequestFault`, a listed file
  without its text, the documents, `lockfileVersion`, `settings` or `catalogs`, a kept key with
  another `resolution`, a lockfile that moves no version, no judged update.
- An added key that moves down (measurement step 9), is written another way or is no registry
  version, whatever reaches it; an added key no edge reaches.
- Every importer edge that does not pass as built: an importer that starts to use a dependency; a
  direct dependency's major, 0.x minor or 0.0.x move (D3, "Bei Major nicht!"; measurement step 12
  not taken); a move down; an alias, `link:` or tarball.
- A snapshot edge that moves down, keeps its version written another way, or is no move between
  registry versions; an alias that reaches a key P does not hold.
- A new edge to a new name, or a move outside `^from`, under a consumer that is not accepted: one
  that stays (measurement step 10 not taken), one an importer edge reaches by a major, one whose
  own move is refused and not admitted.
- A new name of other maintainers whose version is younger than 14 days or not still served,
  whatever the name's age (measurement steps 8 and 11 not taken). Nothing runs the check again for
  it: Dependabot's next pull request on the same line is judged anew (D19). A security update with
  such a name waits for the person.

**Two passes.** The check judges first without registry facts, with every new snapshot edge to a
new name under an accepted consumer let through (measurement step 11). If the pull request waits
in this pass, its verdict and its reason are final, and the registry is not read. Else the check
reads the registry (2.7) for every added key of a new name that a new snapshot edge reaches, and
for the consumer of each such edge, and judges again with steps 3 and 6 in place of the first
pass's; this verdict is final. Measured: 18 of the 105 would read, at most 19 documents and 21
attestation reads per pull request.

**The verdict.** `updatesOf` returns each move as today, and each admitted edge or key as an
update that names the step that let it through (`allowedBy`, D21); an admitted new name
is an update without a `from`. `verdictOf` keeps `ALLOWED_UPDATES` for every update no step
admitted, so a direct major is refused at today's place with today's text. The merge line names
every update as today, and for an admitted one its step and its consumer with the consumer's own
move; for step 6 the version age in whole days; for step 3 the repository, when there is one.

**The order of the reasons.** The first reason the pull request waits, in this order:

1. `pullRequestFault` (2.1), unchanged.
2. A listed file without its text.
3. Per changed lockfile, in the order GitHub lists the files: its parse; the number of documents;
   then per document, in order: `lockfileVersion`, `settings`, `catalogs`; a kept key with another
   `resolution`; an added key that moves down, is written another way or is no registry version (in
   the key order of C's `packages`); an importer edge that starts to use a dependency, moves down
   or is no move between registry versions (importers in C's order, the fields in `IMPORTED`'s
   order, then the dependency names in C's order); after the fixpoint, a snapshot edge left
   unadmitted (snapshot keys in C's order, `dependencies` before `optionalDependencies`, then the
   names in C's order); an added key left unadmitted (key order); a lockfile that moves no version.
4. No judged update at all.
5. An update no step admitted whose type `ALLOWED_UPDATES` does not hold (a direct major or 0.x
   move), with today's text.
6. `manifestFault` (2.4).

A reason of step 3 for a refused edge names the edge as today ("starts to depend on", the move)
and, when a step needed an accepted consumer, why the consumer is not accepted; for a new name of
other maintainers, its version age in whole days and "it merges from 14 days on, with a later pull
request". When the first pass waits, its reason is the one reported.

### 2.7 The registry reads (package 11b)

**Where.** In the `check` job, after the first pass of 2.6 (D22, variant A, the coordinator's
decision; 9.1 gives the reasons); the core stays pure and takes the facts as an argument. The table
below also shows variant B, a job of its own without any token, the stricter variant the person can
still take (9.3).

**The requests.** Read-only GET, nothing else, to `https://registry.npmjs.org` only. A test points
the client at `http://127.0.0.1:<port>` through an environment variable (`npm_config_registry`,
the variable npm and pnpm read for the registry; D21), checked as
`apiOf` checks `GITHUB_API_URL`; any other value is refused, kind `ask`. No `authorization`
header, no cookie, no token in any form; `accept: application/json` and a `user-agent`.

- The document of a name: `GET {registry}/{name}`, the name checked by `PACKAGE_NAME` first and
  its `/` written `%2f`.
- The attestations of a version: `GET {registry}/-/npm/v1/attestations/{name}@{version}`, the
  name as above, the version checked by `EXACT_VERSION`, only for a version whose document entry
  carries `dist.attestations`.

The names and versions leave the program in these URLs (guideline 3): only names and versions of
C's added keys and their consumers, each checked by the supply check's grammar, the ones CI's
install already sends to the same registry. Requests go one at a time, in the order of 2.6's
keys, and each answer is reduced to the facts below before the next request.

**Guideline 4, line by line.**

| | A: the `check` job, as built (3.5) | A: with the registry reads | B: a job of its own |
| :-- | :-- | :-- | :-- |
| reads text from outside | the changed lockfiles and manifests at two commits, GitHub's answers, each by schema | also the registry's documents and attestations, each by schema | the registry's documents and attestations, each by schema; the names and versions to read, from the `check` job's output, each by grammar |
| sees secrets | no: no secret; the job token reads contents, pull requests and checks | no: the same token, which never goes to the registry | no: `permissions: {}`, no token, no secret |
| acts on the outside world | no: GET requests; its output `merge` goes to the merge job | no: GET requests only | no: GET requests only; its output, the reduced facts, goes to the job that judges |

Guideline 4 holds in each: no job does more than read text from outside. In A, the job reads the
registry's text while it holds a token that reads the repository; in B, the registry's text never
meets a token. B's cost: two more jobs in each repository's `dependabot-auto-merge.yml` (the
`check` job's first pass hands the names to the registry job, which hands the facts to a third
job that judges and waits for the required checks), the facts as a job output (GitHub limits the
size of a job's outputs; the limit was not read here; measured need: the facts of at most 19
documents), and the runner minutes of a private repository (3.7).

**The schemas** (zod, as the program's other answers; keys the check does not read are dropped):

- The document: an object with `name` equal to the requested name; `maintainers`, an array of at
  most 1000 objects with `name`, a non-empty string of at most 214 characters (both bounds the
  check's own); `time`, a record of strings; `versions`, a record. The check parses only the
  entries of the version it judges: `time[version]`, a string `Date.parse` reads as a date, and
  `versions[version]`, an object with `dist`, an object with `integrity` of the supply check's
  `INTEGRITY` grammar and an optional `attestations` object. A document whose `name` differs, or
  such an entry the schema refuses, is refused; a missing `versions[version]` is "not served".
- The attestations: an object with `attestations`, an array of at most 10 objects (a bound of the
  check's own; the registry served 2 per version in the measurement) with `predicateType` (a string)
  and `bundle.dsseEnvelope` with `payloadType` `application/vnd.in-toto+json` and `payload`, base64.
  The check decodes the one whose `predicateType` is `https://slsa.dev/provenance/v1` and parses it
  as an object with `_type` `https://in-toto.io/Statement/v1`, `subject`, an array of exactly one
  object with `name` equal to `pkg:npm/{name}@{version}` (the scope's `@` written `%40`, as the
  registry writes it) and `digest.sha512`, 128 hex digits equal to the lockfile's integrity read as
  hex, and `predicate.buildDefinition.externalParameters.workflow.repository`, a URL
  `https://github.com/{owner}/{repo}`. A second such statement, or none where the document marks
  attestations, is refused. The statement's signature is not verified: the check reads the statement
  as the registry serves it over TLS, bound to the version by its subject and digest, as it trusts
  the registry's other facts and the tarball (D26).

**The facts** the core gets, per name: the maintainers' account names; per version: `time`, the
`integrity`, and the provenance repository or none.

**The bounds.** At most 50 documents and 50 attestation reads per pull request (measured at most
19 and 21); more is refused before the first request, kind `ask`, "the pull request adds more new
names than the check reads". Each answer at most 100 MiB (`vite`'s document measured 39 MB,
`wrangler`'s 30 MB); a larger one is refused, kind `ask`, its rest unread. Each request 30 s
(`FETCH_MS`); all registry reads of one pull request at most 10 minutes, else kind `retry`.

**When the registry does not answer, or answers wrong.** Each refusal exits 2 and writes no
`merge=` line, as the program's refusals do today; the merge job does not run, the auto-merge run
fails, and the pull request waits. The rerun workflow never re-runs a failed auto-merge run (3.3),
so the person re-runs it, or Dependabot's next pull request is judged anew.

| answer | the check |
| :-- | :-- |
| none within 30 s, no connection, a 5xx, a 429 | kind `retry`, "re-run the job in a few minutes" |
| all reads over 10 minutes | kind `retry` |
| a 404 for a document | no refusal: the name is not served; steps 3 and 6 do not let it through; the pull request waits, `merge=false`, exit 0 |
| a 404 for the attestations of a version its document marks | kind `ask` |
| any other status outside 2xx | kind `ask` |
| over 100 MiB, no UTF-8, no JSON, or refused by a schema; a statement whose subject is not the version | kind `ask`, "ask the person to look at the new names, which the check could not read" |
| more than 50 documents or attestation reads | kind `ask`, before any request |

**SECURITY.md.** Each calling repository's merge bullet says, with the pin move (package 7), that
the check reads registry.npmjs.org for the new names of a pull request, without a token, and what
steps 1 to 6 let through.

### 2.8 The tests owed (packages 11a and 11b)

honeyglass/actions is public: every fixture is a minimal lockfile that holds the real packages and
versions of the case named here, and no private repository's name, path or file goes into it. A
case of a public repository carries its pull request; one of a private repository is named by its
packages alone ("private"). The registry is a fake server on 127.0.0.1 that serves documents
and attestations in the registry's shape; the clock is set by the test.

| step | lets through (real case) | refuses (real case) | second case of the same cause |
| :-- | :-- | :-- | :-- |
| 1 | `follow-redirects@1.15.11` starts to depend on `debug` 4.4.3, held (private) | `astro@7.4.4` starts to depend on `tinyps` 0.5.1, a new name (blog-12) | `vitest@4.1.11` → `@vitest/coverage-v8` 4.1.2, held (private) |
| 2 | `@rolldown/binding-wasm32-wasi@1.1.8` → `@emnapi/core` 1.11.1, a minor from the held 1.x (private) | `axios@1.22.0` → `https-proxy-agent` 5.0.1, below every held version (private) | the same consumer → `@emnapi/runtime` 1.11.1 (private) |
| 3 | `@humanfs/types` 0.15.0 under `@humanfs/core@0.19.2` and `@humanfs/node@0.16.8`: one maintainer, no attestations (private) | `fnv1a-64` 0.1.2 under `unifont@1.0.3`: the maintainer is the consumer's, the provenance repository another (blog-13); step 6 then lets it through at 90 days | `@rolldown/binding-wasm32-wasi` 1.3.1 under `rolldown@1.3.1`: the same repository, maintainers inside (private) |
| 4 | `eslint-plugin-jsdoc@64.5.4` → `typescript: @typescript/typescript6@6.0.2`, held (private) | an alias to a key P does not hold: no real case, a fixture | `@typescript-eslint/typescript-estree@8.74.0` → `@typescript/native: typescript@7.0.2` (private) |
| 5 | `lint-staged@17.6.3` → `string-argv` 0.3.2 → 0.4.0, a 0.x minor under a patch (utils-4) | `three` 0.128.0 → 0.187.0 as an importer edge (private); `jest-mock@30.3.0`, which stays, → `@types/node` 20.19.9 → 26.6.5 (private) | `eslint@10.15.0` → `minimatch` 10.2.6 → 11.0.9, a major (private); `wrangler@4.171.1` → `miniflare` 5.20261201.0-beta → 5.20261203.0-beta (blog-26); `rolldown@1.2.16` → `@oxc-project/types` 0.155.0 → 0.156.0 (private) |
| 6 | `tinyps` 0.5.1 under `astro@7.4.5`, 18.1 days public, still served (blog-13) | `tinyps` 0.5.1 under `astro@7.4.4`, 11.1 days (blog-12); the same at 14 days less 1 ms; an integrity the registry no longer serves (a fixture); `@microsoft/mxc-sdk` 1.0.1 under `@anthropic-ai/sandbox-runtime@0.0.82`, which an importer edge reaches by a 0.0.x move (private) | `@bruits/satteri-android-arm64` 0.11.7 under `satteri@0.11.7`, 15.3 days, one maintainer outside the consumer's (blog-15) |

And:

- Edges decide and the chain: `minimatch@11.0.9` is admitted by its edges from `eslint@10.15.0`,
  `@eslint/config-array@0.23.6` and `@typescript-eslint/typescript-estree@8.74.0`; then
  `@isaacs/nonrecursive-glob-match` 1.1.0 under it passes step 3 (private). `unifont@1.0.3`,
  admitted under `astro@7.4.5`, makes its new names `fnv1a-64` and `std-env` pass step 6 (blog-13).
  Refused: `@types/node@26.6.11`, reached by an importer edge 24.19.2 → 26.6.11 (utils-3).
- A cycle: two new packages that depend on each other and no accepted consumer: nothing admitted.
- The two passes: a pull request that waits in the first pass makes no registry request (private:
  `three` as an importer 0.x move, beside new names); one that passes it reads exactly the
  documents and attestations of 2.6, in order.
- Each row of 2.7's failure table, with its kind and exit code; that no request carries an
  `authorization` header; a registry URL other than registry.npmjs.org or 127.0.0.1 is refused;
  the bounds at 50 and 51, 100 MiB and one byte more.
- What stays refused: a version below every held one (private); a consumer that stays (private,
  `debug@4.4.3` → `supports-color` 10.2.2 → 7.2.0); a direct major (private, `@types/node`
  24.13.4 → 26.6.5); a direct 0.0.x move (private); the first reason of each, in 2.6's order.
- The merge line names each admitted update with its step.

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
| `rerun-state` of `dependabot-rerun-state.yml` (D10, A, package 2b) | no: one field, the rerun workflow's `state`, from GitHub | `actions: read` | no |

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
| A. A gh-only job on every Dependabot pull request (recommended; decided, placed in a workflow of its own below) | On every Dependabot pull request a job reads `GET /repos/{repo}/actions/workflows/dependabot-rerun.yml` and fails unless `state` is `active`, an allow-list of one; its message names `gh workflow enable dependabot-rerun.yml -R <repo>`. It runs no npm code. | new: `actions: read` for that job alone. With it the job could read that repository's logs and artifacts; it runs only `gh`, on a machine of its own. The `check` job does not get it. | one short job per Dependabot pull request (free in a public repository, about a minute in a private one). The sign comes when a Dependabot pull request opens, which is when a re-run may be needed. The person enables the workflow by hand. |
| B. organization's `setup` enables each disabled `dependabot-rerun.yml` | `setup` lists the repositories' workflows and calls `.../enable` for each one in `disabled_inactivity`, one line each | none new: the person's admin token | silent between two runs of `setup`, which the person starts |
| C. The merge app enables it in the `merge` job | the merge app gets Actions: write | widens the merge app's rights in every repository it is installed on | not recommended |
| D. Nothing | the person sees an open red pull request that does not merge | none | silent; today's state |

A widens a right, so it was the person's decision: D10, decided on 2026-12-11, variant A, with
`actions: read` for that job alone. Package 2b builds it.

Where it runs, the coordinator's decision of 2026-12-11, for the person's end list (D20): in a
workflow file of its own, `.github/workflows/dependabot-rerun-state.yml`, not in
`dependabot-auto-merge.yml`. Why: a job that fails inside the auto-merge workflow makes that run end
`failure`, and pass 2 takes the auto-merge run only when it ended `success` on its first attempt
(`core/reruns.ts:103`, `autoMerge.conclusion !== 'success' || autoMerge.attempt !== 1`). So the pull
request that shows the sign, or one whose GET met a transient error, would never get pass 2. In a
workflow of its own the run is one more run beside the auto-merge run: `find` counts it (event
`pull_request`, actor `dependabot[bot]`, the repository's own branch), pass 1 re-runs it when it
failed on its first attempt, and pass 2 then follows, as its re-run is a run on attempt 2 that
started after the auto-merge run. A sign that stays (the rerun workflow disabled) re-runs nothing
until the person enables the rerun workflow; its next run re-runs the sign's run, which then passes,
and pass 2 follows, within GitHub's 30 days for a re-run. Package 2b proves this with a test of
`rerunsOf` before the rollout relies on it. Cost: a third workflow file per repository, and the
names below.

```yaml
name: dependabot-rerun-state

on:
  pull_request:

permissions:
  contents: read

jobs:
  # Runs gh alone, no npm code, and fails unless the rerun workflow is active.
  rerun-state:
    if: github.actor == 'dependabot[bot]' && github.event.pull_request.user.login == 'dependabot[bot]'
    runs-on: ubuntu-latest
    permissions:
      actions: read
    steps:
      - uses: honeyglass/actions/dependabot-auto-merge/rerun-state@<commit>
```

The action `dependabot-auto-merge/rerun-state/` (`action.yml` with `name:
dependabot-auto-merge-rerun-state`) runs `rerun-state.sh` with `gh` alone: it reads
`GET /repos/{repo}/actions/workflows/dependabot-rerun.yml`, passes only on `state` `active` (an
allow-list of one), and fails otherwise, naming `gh workflow enable dependabot-rerun.yml -R <repo>`.
The `if` is the `check` job's, so the run skips on any other pull request, and a skipped run of
another actor does not count for `find`. The rerun workflow does not count this workflow as the
auto-merge run, as it knows that one by its file (README WARNING). Not verified: that a run
Dependabot's event starts gets `actions: read` for this job, as Dependabot's runs get a read-only
token; the first Dependabot pull request after the rollout shows it.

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

`.github/workflows/dependabot-auto-merge.yml` with the new pins;
`.github/workflows/dependabot-rerun-state.yml` (D10, 3.6); the new rerun workflow, as the
README's block; `SECURITY.md`, as package 5 words it for
utils: the alert bullet, the merge bullet (the lockfile and `package.json` rule and what waits), a
rerun bullet (what it re-runs and leaves, its jobs and rights, the full list of `actions: write`,
the 60 days), and the `permissions` bullet naming the two jobs' own rights.

### 7.3 Each repository with the auto-merge workflow

blog, utils, oriko, adx and four private repositories; later honeyglass/actions, honeyglass/skills
and the third (D6).

| File | Change |
| :-- | :-- |
| `.github/workflows/dependabot-auto-merge.yml` | the pins of `check` and `merge` move to a pushed commit of honeyglass/actions with green CI, 2ecfb59 or later (170ebd3 changed `rerun.sh`); all at the rollout's commit of section 10. TODO #3 is open: only the person moves the pins, now five in three files. |
| `.github/workflows/dependabot-rerun.yml` | new, the README's block at the same commit |
| `.github/workflows/dependabot-rerun-state.yml` | new (D10, A; its own file by the coordinator's decision, 3.6), the README's block at the same commit, with `actions: read` for its job alone |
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
- `rerun-state` (package 2b): `active` passes; `disabled_inactivity`, `disabled_manually` and a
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
| A malicious or broken fix older than three days | It merges when every move passes 2.6 and CI passes, as a weekly update does. | The three days guard only against a release found within them. A version npm pulled fails the re-run's install and waits. A new name of other maintainers needs 14 days and to be still served (2.6 step 6). |
| A security pull request that also changes a workflow | The file allow-list refuses it; it waits. | Unchanged. |
| A fix that needs a major | A direct dependency's major waits, also when the lockfile held that major elsewhere (finding 1 of package 1). Once 2.6 is built, a sub-dependency's move outside `^from` under an accepted consumer merges (step 5). | If the major `ignore` also drops such security updates (not verified, item 3), no pull request opens and the alert stays open. The person chose step 5 knowing it (D24). |
| A dependent switches to another version the lockfile held | Its edge is judged: down, a major, or a new edge waits. | Closed by the edges; the earlier per-name rule let it through. |
| A package starts to use a dependency at a version the lockfile held | It waits as built; it passes once 2.6 is built (step 1, D11). | 16 of 105 real pull requests have it as first reason. |
| A new name of other maintainers younger than 14 days | It waits; nothing runs the check again for it. Dependabot's next pull request on the line is judged anew (D19). | A security update with such a name waits for the person. |
| The registry does not answer, or answers what a schema refuses | The check refuses, kind `retry` or `ask` (2.7); the merge job does not run. | The rerun workflow does not re-run a failed auto-merge run. |
| A held name's new version published by an account that published none of the held versions | It merges as any move of that name does. | The publisher-change gap: D25. |
| A group with one young fix | Every fix in it would wait for the re-run. | D8 groups nothing. |
| Two pull requests on one lockfile | After the first merges, GitHub refuses a conflicting second merge; `merge` fails, Dependabot rebases, CI runs again. A merge without conflict is not tested together with the first, as checks need not be up to date (`core/rulesets.ts`); main's own CI run shows it. | Unchanged. |
| A failure with another cause on a Dependabot pull request | One re-run of a run that ended `failure` on its first attempt; `timed_out`, `cancelled`, `startup_failure`, a failed auto-merge run and a run re-run by hand get none. | D9; the README says "a required check that failed, after at most one re-run by the rerun workflow". |
| A re-run after a pin move | It runs the workflow version and pins of its first run, as a re-run keeps `GITHUB_SHA`. | Only open Dependabot heads are re-run (3.4); a pull request opened before the new pins keeps the old verdict and waits. |
| A stolen `actions: write` token during `rerun` | Everything in GitHub's list of 3.5 for that repository. | The job runs `gh` only and re-runs only runs that pass the checks of 3.4. |
| An outsider's fork pull request from Dependabot's branch | Its runs do not count (`isDependabots`). | Finding 1 of package 2. |
| A runs list over 1000 entries | `find` refuses and writes nothing; the person re-runs by hand. | `ci/find.ts:93-113`. |
| A workflow on Dependabot's pull requests whose jobs all skip, or that ends `neutral` | Pass 2 never comes in that repository; it fails closed. | D14; none of the checked repositories has one today. |
| A 409 from GitHub, such as "work already in progress" on the configuration's update | It reads as kind `ask`, "check the token's permissions", until package 11d maps it to kind `retry` for every caller. | D16, `statusRefusal` in `dependabot-auto-merge/ci/github.ts`. |
| More than 100 rulesets in the organization | `organization/ci/setup.ts:44` reads the first page only and notices no full page. | Older than package 3, same cause as the configuration list fixed there; package 12. |
| The release age changes for one repository | `find` reads the value the supply check allows for that repository. | One source. |
| A public repository without activity for 60 days | GitHub disables its scheduled workflow; re-runs stop without a sign of their own. | D10 (A, package 2b): `dependabot-rerun-state.yml` fails on the next Dependabot pull request. |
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
- D10. How does a rerun workflow that GitHub disabled get noticed (3.6)?
  - Taken (the person, 2026-12-11, "Punkt 3 ok", the coordinator's recommendation): a gh-only job
    fails on every Dependabot pull request while the rerun workflow's `state` is not `active`,
    with `actions: read` for that job alone. Placed by the coordinator on 2026-12-11 in a workflow
    of its own, `dependabot-rerun-state.yml`, so pass 2 still comes (3.6); its names: D20.
  - Not taken: organization's `setup` enables it; the merge app enables it; nothing.
- D11. Does a package that starts to depend on a version the lockfile held wait?
  - Taken (the person, 2026-12-11, "B"): it passes (2.6 step 1); so do a new edge to a held name
    whose added version moves a patch or minor (step 2) and an alias to a held key (step 4).
  - Not taken: it waits, as built.
- D12. Does a sub-dependency's 0.x minor keep waiting?
  - Taken (the person, 2026-12-11, "B"): a snapshot edge's move outside `^from`, a 0.x minor, a
    major or a prerelease, passes under an accepted consumer (2.6 step 5); D3 stands for importer
    edges. The person confirmed step 5 on 2026-12-11 (D24).
  - Not taken: it waits; the 0.x minor alone.
- D13. Does a name new to the lockfile keep waiting?
  - Taken (the person, 2026-12-11, "B"): a new name of the consumer's own maintainers and source
    passes under an accepted consumer (2.6 step 3); a new name of other maintainers: D18.
  - Not taken: any new name under such a consumer at once (measurement step 11); a name created
    90 days before (measurement step 8).
- D14. Does pass 2 count only `success` for the other runs?
  - Taken (the person, 2026-12-11): only `success`, as built.
  - Not taken: also `skipped` and `neutral`.
- D15. `advanced_security` in the code security configuration (section 5)?
  - Taken (the person, 2026-12-11): send it as `disabled` and check it in the read-back, so a run
    restores it (package 11c).
  - Not taken: leave it out, as built.
- D16. What kind is a 409 from GitHub?
  - Taken (the person, 2026-12-11): kind `retry` for every caller (package 11d).
  - Not taken: a parameter per caller; leave it as kind `ask`.
- D17. Must a kept lockfile entry keep its other fields too?
  - Taken (the person, 2026-12-11): only `resolution`, as built.
  - Not taken: the whole entry equal.
- D18. When may a new name of maintainers the lockfile does not know merge without the person?
  - Taken (the person, 2026-12-11, "14 Tage"): under an accepted consumer, once its version has
    been public 14 days when the check runs and is still served with the lockfile's integrity
    (2.6 step 6; `automation.md` section 9).
  - Not taken: 7 days; 30 days; never, as built.
- D19. What judges a pull request again whose new name is younger than 14 days?
  - Taken (the person, 2026-12-11, "Weg 2"): nothing new; Dependabot's next pull request on the
    same line is judged anew. A security update with such a name waits for the person, who knows.
  - Not taken: a third pass of the rerun workflow at the first run plus 14 days, by time alone; an
    exact day the check hands to `find`.
- Agreed by the person on 2026-12-11 ("Punkt 3 ok"): `enforcement: enforced` in the code security
  configuration (section 5, the coordinator's decision); `pull-requests: read` for the `rerun` job
  (3.4, fix 170ebd3); the built names of 9.2.
- The person's rule, restated on 2026-12-11: "Bei Major nicht!", a major never merges by itself.
  Since D24 it holds for importer edges: a direct dependency's major and 0.x move stay refused.
- D24. Does "Bei Major nicht!" leave 2.6 step 5 as decided?
  - Taken (the person, 2026-12-11): yes, step 5 is in "B". Before the choice the coordinator told
    the person, in German: B means "macht ein Unterpaket einen Sprung (0.x, Major, Beta),
    entscheiden das Paket darüber und die CI"; "B ändert eine frühere Entscheidung von dir.
    Bisher galt 'ein Major wartet' auch für Unterpakete. Mit B gilt es nur noch für die Pakete,
    die du selbst in der package.json nennst."; and under "Was auch mit B weiter wartet": "dein
    eigenes Paket macht einen Major-Sprung". Then the person chose "B + 14 Tage".
  - Not taken: step 5 not built (70 of 105, 54 of 89 wait); a 0.x minor alone (53, 37).

Decided by the coordinator on 2026-12-11; each stays listed for the person to confirm at the end
(9.3), and nothing waits for them.

- D20. Where does D10's job run, and under which names?
  - Taken (the coordinator): a workflow file of its own (3.6), with the names of 9.2:
    `dependabot-rerun-state.yml` (`name: dependabot-rerun-state`), the action
    `dependabot-auto-merge/rerun-state/` (`dependabot-auto-merge-rerun-state`), `rerun-state.sh`,
    the job `rerun-state`. A file of its own keeps pass 2 for the pull request that shows the sign.
  - Not taken: the job inside `dependabot-auto-merge.yml`; the word `rerun-active`.
- D21. The names the build of 2.6 and 2.7 adds.
  - Taken (the coordinator): as proposed (9.2): `allowedBy` with `held-version`, `held-name`,
    `same-maintainers`, `alias`, `consumer-move`, `version-age`; `ci/registry.ts`;
    `PackumentSchema`, `AttestationsSchema`; `NEW_NAME_RELEASE_AGE`; `npm_config_registry`.
  - Not taken: `admittedBy`, `registryDocument`, `NPM_REGISTRY_URL`.
- D22. Which job reads registry.npmjs.org (2.7)?
  - Taken (the coordinator): A, the `check` job. Reasons: security.md applies guidelines 2, 4 and 5
    "where code starts or steers an agent", and the check job runs plain code, no agent session;
    guideline 4 read line by line holds in A (2.7's table); the job reads text from outside while
    it holds its read token already today (the pull request's lockfiles, GitHub's answers), each
    by schema, as the registry's answers will be; the token never goes to the registry, which a
    test owes (2.8). B's cost works against two things the person named: runner minutes in the
    private repositories, and a workflow each repository must carry (two more jobs).
  - Not taken: B, a job of its own without any token, the stricter variant the person can still
    take; C, no registry read (steps 3 and 6 not built).
- D23. Which readings does 2.6 build?
  - Taken (the coordinator): the narrower ones, as 2.6 holds them.
  - Not taken: a consumer that stays counts as accepted; step 3 by the maintainers alone.
- D26. How does the check read a provenance statement (2.7)?
  - Taken (the coordinator): as the registry serves it over TLS, bound to the version by its subject
    and sha512 digest; no new dependency. Reason: every other fact of steps 3 and 6 (maintainers,
    time, integrity) and the tarball itself are trusted from the same registry, so a verified
    signature on this one fact would not move the trust, and a new dependency of the check is
    supply chain surface of its own.
  - Not taken: verify its Sigstore signature, with a new dependency of the check.

### 9.2 New names

Searched in honeyglass/actions before the build: `rerun` 1 hit (TODO.md), `re-run` 11 (refusal
texts), `retry` 20 (the refusal kind), `stale` 0, `find-` 0, `ChangedLockfile` 0,
`ChangedFileContent` 0, `code security` 0, `configuration` 0. Rejected then: `stale`, which GitHub
uses for a check run's conclusion and actions/stale for inactive issues; `retry`, the project's
refusal kind.

Seen by the person on 2026-12-11: `dependabot-rerun.yml` (`name: dependabot-rerun`),
`find-reruns`, `rerun`, `rerun-failed-jobs`, `dependabot: alerts and security updates`,
`plannings/`.

Built; agreed by the person on 2026-12-11 (the names of D10's workflow, not built, follow below):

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
| `rerun-state` | not built | D10's job and action (A) | D20, below |

Not built, the coordinator's names of 2026-12-11, not seen by the person (D20, D21): for D10's own
workflow (3.6), `.github/workflows/dependabot-rerun-state.yml` (`name: dependabot-rerun-state`), the
action folder `dependabot-auto-merge/rerun-state/` with `action.yml` (`name:
dependabot-auto-merge-rerun-state`) and the script `rerun-state.sh`, and the job id `rerun-state`.
Searched in honeyglass/actions at e5c2f92: `rerun-state` 0 hits; the project uses `state` also for
a refusal's field and a check run's status (`ci/find.ts`, `ci/github.schema.ts`). For 2.6 and 2.7:
`allowedBy`, the field of an update that names the step that let it through (the project's word
"allow", as in `ALLOWED_UPDATES`), with the values `held-version`, `held-name`, `same-maintainers`,
`alias`, `consumer-move`, `version-age`; the module `ci/registry.ts` ("registry" as the supply
check uses it, the npm registry); `PackumentSchema` and `AttestationsSchema` ("packument" is npm's
word for a name's document); `NEW_NAME_RELEASE_AGE` = 20160 (minutes, as `minimumReleaseAge`); the
environment variable `npm_config_registry` for the tests' registry (npm's and pnpm's variable for
the registry, so it also reaches pnpm in a job that sets it; the check job sets it nowhere). Each 0
hits in honeyglass/actions at e5c2f92.

Module-private helpers (`changesOf`, `textAt`, `movesOf`, `moveOf`, `edgeMove`, `pairedOf`,
`bestOf`, `withoutValues`, `lockfileAbove`, ...) and local constants (`ANSWER_BYTES`, `RAW_MEDIA`,
`REQUIRED`, ...) are local names; the person did not see them, and no reviewer judged each word.

### 9.3 Open decisions for the person

Open; nothing is built for them. Each with its variants, the one that keeps the rules first, and
the measured cost.

- D25. The publisher-change gap: a held name's new version published by an account that published
  none of the held versions (the registry's `_npmUser`; trusted publishing counts as one account).
  In the 105: 170 added entries in 38 pull requests, 124 of them moves to trusted publishing, 39
  from one account to another, 7 from trusted publishing back to an account (`@emnapi/*` 1.4.5,
  `jsdoc-type-pratt-parser` 5.9.2, all in private repositories). The built rule, 2.6 and the
  person's look let it through.
  - The same 14 days for each such version: closes the cause 2.6 step 6 closes for new names only
    ("code of a party the lockfile never trusted"). With D19, 14 more of the 105 wait (55 of 105,
    39 of 89; the person's actions over the lines not major 17), among them five security updates
    of the private repository of section 4.
  - Leave it, as today.
- D27. Lever L3: `ignore` majors for version updates in every repository.
  - Ignore them everywhere, as actions, blog and one private repository do: the 16 announced
    majors of the 105 would not open, and the person raises a major by hand. Not verified whether
    such an `ignore` also drops a security update whose only fix is a major (section 1, not
    verified 3).
  - Leave each repository's `ignore` as it is.
- D28. Lever L4: nobody pushes to a Dependabot branch (`@dependabot rebase` or `recreate` instead
  of merging main), and Dependabot starts on a new repository only after its history is final.
  - Take both: 8 of the 105 waited as such artifacts (7 histories that changed after Dependabot
    branched, 1 the person's merge of main), 4 of the person's 12 actions under the decided rule.
  - Leave it.

To confirm at the end: the coordinator's decisions of 2026-12-11 in 9.1, D20 (D10's own workflow
and its names), D21 (the names of 2.6 and 2.7), D22 (A; the person can still take B, a job of its
own without any token, which keeps the registry's text away from every token, at the cost of two
more jobs per repository and runner minutes in the private repositories), D23 (the narrower
readings) and D26 (the statement as served; the person can still take its Sigstore verification,
at the cost of a new dependency of the check). Nothing waits for them.

## 10. Work packages

Each package leaves main green: honeyglass/actions' CI passes, and no other repository changes
until its pins move. Packages in honeyglass/actions and in public repositories run on free
minutes; a package in a private repository waits until jobs run there again (3.7).

| # | Package | Repository | State |
| :-- | :-- | :-- | :-- |
| 1 | The lockfile judgment and the `package.json` property | honeyglass/actions | done: e5c2f92, CI green (the first attempt failed only on TODO #9's timed test) |
| 2 | The finding and the re-run actions | honeyglass/actions | done: c2df42f; fix 170ebd3 (only open Dependabot heads, `pull-requests: read`); docs 2ecfb59; CI green on 2ecfb59 |
| 2b | D10's job as an action (A) in a workflow of its own (3.6): `dependabot-auto-merge/rerun-state/` (`action.yml`, `rerun-state.sh`), reading the rerun workflow's `state` with `actions: read` and failing unless it is `active`, naming `gh workflow enable dependabot-rerun.yml -R <repo>`; the tests of 7.5, and a test of `rerunsOf` that a failed run of `dependabot-rerun-state.yml` gets pass 1 and then pass 2; the README's block of `dependabot-rerun-state.yml` and a WARNING | honeyglass/actions | built together with 11d in one change; in review |
| 3 | The code security configuration in `setup` | honeyglass/actions | done: 3356156, CI green |
| 4 | The person runs `organization setup` | the organization | waits for the person (11c is done, so the first run sends `advanced_security`); trial 4 follows |
| 5 | Pins of `check`, `merge`, `find-reruns`, `rerun`; `dependabot-rerun.yml`; SECURITY.md | honeyglass/utils | done: 38b1c62, pins 2ecfb59, CI green; its pins move again in the rollout below |
| 6 | The template | the repository that holds make-repo | waits for the rollout's commit and for trials 1 and 2 |
| 7a | blog, oriko, adx, one commit each | three public repositories | waits for the rollout's commit; blog also needs `/astro:sync` |
| 7b | The four private repositories with auto-merge | four private repositories | waits for the rollout's commit and for jobs to run there again (3.7) |
| 8 | honeyglass/actions and honeyglass/skills get auto-merge and the rerun workflow; the person installs the app, adds both to the secrets' `--repos` and runs `setup` with `checks (ubuntu-latest)`, `plugin-validate (ubuntu-latest)` and with `checks (ubuntu-latest)`, `skill` | two public repositories | waits for package 7a |
| 9 | The private repository's CI covers every lockfile and runs the supply check, then auto-merge | a private repository | waits for jobs to run there again (3.7) |
| 10 | Trials 3 to 7 | utils, a public test repository if the person agrees | waits for package 5; trial 4 for package 4; trial 5 for package 2b |
| 11a | The rule of 2.6 in the core: `core/lockfile.ts`, `core/verdict.ts`, `types.ts`, `index.ts`, the merge line, the README's paragraphs on what merges and its WARNING; the tests of 2.8 with the registry's facts passed in | honeyglass/actions | builds all six steps now (D21, D23, D24 decided) |
| 11b | The registry reads of 2.7 and the two passes: `ci/registry.ts`, its schemas, `ci/check.ts`, `check/action.yml`; the tests of 2.8 for the reads | honeyglass/actions | after 11a; in the `check` job (D22, A), the statement as served (D26) |
| 11c | D15: `advanced_security` sent as `disabled` and checked in the read-back: `organization/ci/configuration.ts`, `organization/README.md`, `tests/api/organization.api.spec.ts`, SECURITY.md (the organization's settings) | honeyglass/actions | done: a4e320a, CI green (run 48735317209) |
| 11d | D16: a 409 is kind `retry` for every caller: `statusRefusal` in `dependabot-auto-merge/ci/github.ts`; a test through the configuration's update in `tests/api/organization.api.spec.ts` (no test pins a 409's kind today) | honeyglass/actions | built together with 2b in one change; in review |
| 12 | The first page of rulesets in `organization/ci/setup.ts:44`, refused when full as the configuration list is; TODO #11's progress; the copy of this plan in `plannings/`; `automation.md` stays outside the repository, as it names private repositories | honeyglass/actions | at the end, after the decisions |

The state on 2026-12-11: 11c is done; 2b and 11d are built in one change and in review; 11a builds
now; 11b follows 11a, as it changes the same test file and builds on 11a's core. 2b and 11a both
change `dependabot-auto-merge/README.md`, in different sections; the second to commit rebases. Each
package rebuilds `dist/` for its own sources; after a rebase, `dist/` is rebuilt, as `pnpm test`
compares it with a fresh build.

The rollout: once 2b, 11a, 11b and 11d are on main with green CI, one commit X of
honeyglass/actions, and each repository moves its pins to X once, in one commit with its
SECURITY.md: the pins of `check`, `merge`, `find-reruns` and `rerun`; the new file
`.github/workflows/dependabot-rerun-state.yml` with the pin of `rerun-state`; the merge bullet (2.6
and the registry reads of 2.7); the `permissions` bullet (the `rerun-state` job and its
`actions: read`).
In order: utils (5, again), blog, oriko, adx (7a); honeyglass/actions and honeyglass/skills (8);
the template (6); the four private repositories once jobs run there (7b); the private repository
of section 4 after package 9.
11c moves no pin: the person runs `setup` after it (4). Only the person moves pins (TODO #3).

Each package that changes a security measure changes SECURITY.md in the same commit: package 3
the organization's settings (done); 11c the organization's settings; 2b and the rollout each
repository's bullets.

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
- D29 to D33, by the coordinator on 2026-12-11 while package 11a was built, listed the same way:
  every version an edge names stands in its document's `packages`; step 3 without a version's
  facts lets nothing through; admitted edges to held keys alone move no version; a direct major's
  reason stands at its own importer edge; the places where 11a left 2.6, as built.
- D38, by the person on 2026-12-11 ("warten, beides"): a direct dependency's move waits when the
  old or the new version is a prerelease; built in 5f57c22 (package 11e).
- D39, by the coordinator on 2026-12-11, listed for the person to confirm at the end: the
  repository's SECURITY.md says that the merge app merges only what the check lets through.
- D41, by the coordinator after 11b's review, listed the same way: the reader takes only the value
  of `npm_config_registry`; `timeoutMs: { request, reads }`; "packument" for the registry's
  document; an error body cut to a fixed length in a refusal's cause.
- D42 and D43, by the coordinator, listed the same way: the nine answers to package 11b's questions
  and the outcome of its review.
- D44 to D46, by the coordinator during the rollout, listed the same way: the person's rule as "a
  direct dependency's major version never merges by itself"; "against the default branch" in the
  merge bullet; blog's sentence on the organization's default.
- D48, by the coordinator after package 12's review, listed the same way: the wait goes on only
  when GitHub lists every check run it counts; one page size for the changed files; at most one
  ruleset of each name `setup` writes.

Open for the person (section 9.3): D25, the publisher-change gap; D27 and D28, levers L3 and L4;
D34 to D37, the review points of package 2b; D40, whether step 3 compares the source also when only
the consumer's version has provenance; D47, raised by the person, whether an update of a GitHub
Action also merges by itself; D49, whether honeyglass/actions' SECURITY.md names the list checks of
`setup`. Nothing is built for them.

Changed in this revision (fourth, 2026-12-11):

- 2.5 holds the measured cost of the decided rule: the ladder and the person's actions per update
  line. The planner's measurement record, `automation.md` (sections 0, 8, 9), stays outside the
  repository, as it names private repositories; this plan names none.
- New 2.6 (the rule to build), 2.7 (the registry reads), 2.8 (the tests owed).
- 0, 3.6, 8, 9 and 10 follow the decisions; package 2b no longer waits for D10. D10's job runs in a
  workflow file of its own, `dependabot-rerun-state.yml` (the coordinator's decision, 3.6).
- 9.1 records D20 to D24, D26 and D29 to D33; 9.3 keeps D25, D27, D28, D34 to D37 and the
  coordinator's decisions to confirm; section 10 gives the packages' state.
- 2.6, 2.7, 2.8, 3.6 and 7.3 follow the code of packages 2b and 11a as built, after 11a's review:
  step 5 refuses a pairing with a refusal (D33), the admissions are written as what passes, and
  the step's value is `release-age`.
- 2.2, 2.6, 2.7, 2.8, 7.1, 9 and 10 record D38 as built in 5f57c22 and D39.
- 2.7, 9.1, 9.2 and 9.3 record D40 (open, measured) and D41 from 11b's review.
- 2.6, 2.7, 2.8, 7.1, 9 and 10 follow package 11b as built in f4adf17 (D42, D43); the next step is
  the rollout.
- 7.3, 7.5, 9 and 10 record the rollout at 4e2d61f (utils, oriko, adx done; blog prepared), D44 to
  D46 and the open D47.
- 7.3, 7.5, 8, 9 and 10 record package 12 (881d963, 8031f29, CI green), D48, the open D49, and
  the second pin move to 8031f29, done for utils, oriko and adx.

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
2.6 changes this rule; it is built (package 11a, b62da88; D38 in 5f57c22, package 11e), and 2.2
stays as the record of package 1. `isInCaret` and `typeOf` of this section are unchanged: they still
type `1.2.3-rc.1 → 1.2.3-rc.2` as a patch, for keys, importer edges and snapshot edges alike; D38
judges a direct dependency's prerelease at the importer edge alone (2.6).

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
merges. Package 11a, as built, gives the same 41 waits over the 105, verdict by verdict (2.6, "Two
passes"); its first reasons: 21 a direct move outside `^from`, 8 more than one commit, 7 a new name
of other maintainers younger than 14 days, 4 a version that moves down, 1 no lockfile.

### 2.6 The rule to build (decided 2026-12-11, package 11a)

Everything of 2.1, 2.2 and 2.4 stays, except what this section changes. Package 11a built it; this
section follows the built code, with the coordinator's decisions made while it was built (D29 to
D33, 9.1). The measurement behind it is `automation.md`; its steps 1 to 7 are this section's steps
1 to 5, and its section 9 is step 6. Names in `code` that the build adds are the coordinator's
(D21), for the person to confirm at the end.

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
- Passes as built: an edge that stays, or whose move is a patch or a minor by name; every other
  move type waits unless a step lets it through. An importer edge passes only as a minor or patch
  whose two versions are both releases (D38, `isReleaseMove`, `isRelease`): a release is a
  registry version without a prerelease part, as semver says; a version text that does not parse
  is no release; a build part counts for nothing, so `1.2.3+a → 1.2.4+b` merges as a patch. An
  added key passes as built when its own move is a patch or a minor.
- Admitted: an edge or an added key the rule as built refuses and a step below lets through.
  Admission is the least fixpoint: start with nothing admitted, apply the steps and "edges decide"
  again and again until nothing changes; a cycle admits nothing.
- Edges decide: an added key whose own move is major or whose name is new is admitted when at
  least one edge of C that a step let through reaches it, and every edge of C that reaches it
  passes as built or is admitted; the first such edge, in snapshot order, names it. An importer
  edge is never admitted, so a key an importer edge reaches by a major waits. A key that moves
  down, is written another way or is no registry version is never admitted.
- Same maintainers and source: the registry lists at least one maintainer for the new name, every
  maintainer account the registry lists for the new name it also lists for the consumer's name,
  and, when the registry marks the new version with `dist.attestations`, the SLSA provenance
  statement of the new version and the one of the consumer's version name the same source
  repository (`predicate.buildDefinition.externalParameters.workflow.repository`, as `owner/name`
  in lower case, the project's form, a trailing `.git` left out). A consumer's version without a
  statement then fails it, and so does a missing fact of the new version, or, when it has
  provenance, of the consumer's version (D30). The registry must also serve the new version with
  the lockfile's integrity, and, where the consumer's provenance is read, the consumer's version
  with the consumer's lockfile integrity (`isLocked`, two equal strings; `consumerIntegrity`; D42,
  answer 2); else "a new name the registry serves with another integrity than the lockfile's" or
  "a new name with provenance whose consumer's version the registry serves with another integrity
  than the lockfile's".
- Release age (pnpm's word, as in `minimumReleaseAge`): the check's clock minus the registry's
  `time[version]` of the new name's version (`publishedAt`). The clock is the runner's when the
  check runs, passed into the core as an argument, so a test sets it. It counts only when both are
  finite numbers and the publish time is not after the clock; else the new name waits, with a text
  of its own.
- Still served: the registry's `versions[version]` exists, and its `dist.integrity` equals the
  `resolution.integrity` of the added key in C's `packages`.
- Listed: every registry version an importer edge or a snapshot edge of a document names, and for
  an alias the key it names, stands as a key in that document's `packages`. A GitHub dependency
  (`github:`, a codeload tarball) names no registry version and is not judged by it.

**A property of each document (D29).** Both documents of a pair, the parent's and the commit's,
must be listed; one that is not is refused with a text of its own (order step 3 below). Why: the
worker of 11a showed by test that a parent whose snapshot named a version its `packages` lacked let
a new name merge without any registry fact, by two paths, and that under the rule as built a
commit whose snapshot or importer edge named a missing key merged it as a patch; the property
closes the cause on both sides. It holds in every real document: the 206 lockfile texts of the 105
(328 documents, 184575 edges, peer suffixes and aliases among them, and optional platform
packages, whose keys pnpm writes for every platform) and the 18 lockfiles of the local checkouts.

**The steps.** Each is a property; none names a package. A step admits an edge; the keys follow
by "edges decide".

| step | measurement | lets through | consumer |
| :-- | :-- | :-- | :-- |
| 1. held version | 1 (D11) | a new snapshot edge that reaches a held key | any |
| 2. held name | 2 | a new snapshot edge that reaches an added key of a held name whose own move is a patch or minor | any |
| 3. same maintainers and source | 3 (D13, narrowed) | a new snapshot edge that reaches an added key of a new name with the same maintainers and source as its consumer | accepted |
| 4. alias to a held key | 4 | a new snapshot edge written as an alias that reaches a held key | any |
| 5. a move outside `^from` | 5 to 7 (D12, widened) | a snapshot edge whose move (`bestOf` of 2.2) is major and none of whose paired moves is a refusal (moves down, written another way, no move between registry versions, an alias pairing); a new snapshot edge that reaches an added key of a held name whose own move is major | accepted |
| 6. a new name at 14 days | in place of 11 (D18) | a new snapshot edge that reaches an added key of a new name that step 3 does not let through, whose release age is at least 14 days (the clock and the publish time finite numbers at least 20160 minutes apart, the unit of `minimumReleaseAge`) and which is still served | accepted |

**What stays refused** (the pull request waits):

- Every refusal of 2.1 and 2.4, and of 2.2 before the edges: `pullRequestFault`, a listed file
  without its text, the documents, `lockfileVersion`, `settings` or `catalogs`, a kept key with
  another `resolution`, a lockfile that moves no version, no judged update.
- An added key that moves down (measurement step 9), is written another way or is no registry
  version, whatever reaches it; an added key no edge reaches.
- Every importer edge that does not pass as built: an importer that starts to use a dependency; a
  direct dependency's major, 0.x minor or 0.0.x move (D3, "Bei Major nicht!"; measurement step 12
  not taken); a direct move from or to a prerelease, whatever its caret type, as `1.2.3-rc.1 →
  1.2.3-rc.2`, `4.0.0-beta.0 → 4.1.1`, `2.0.0-alpha.22 → 2.0.0` or `1.2.3 → 1.2.4-rc.1` (D38); a
  move down; an alias, `link:` or tarball. A sub-dependency's prerelease is judged as before, under
  its consumer (step 5); a key that no edge reaches, only in `packages`, keeps the key rule, so the
  next prerelease of a prerelease that no importer depends on still merges as a patch.
- A snapshot edge that moves down, keeps its version written another way, or is no move between
  registry versions; an alias that reaches a key P does not hold.
- A new edge to a new name, or a move outside `^from`, under a consumer that is not accepted: one
  that stays (measurement step 10 not taken), one an importer edge reaches by a major, one whose
  own move is refused and not admitted.
- A new name of other maintainers whose version is younger than 14 days or not still served,
  whatever the name's age (measurement steps 8 and 11 not taken). Nothing runs the check again for
  it: Dependabot's next pull request on the same line is judged anew (D19). A security update with
  such a name waits for the person.
- A document that is not listed (D29), at the parent or at the commit.
- A lockfile whose only changes are new edges a step admits to held keys: it moves no version
  (D31). An admitted new name or an admitted major counts as a move.
- A consumer whose snapshot's package is neither held nor a key of C's `packages`: it is not
  accepted (`"<key>" has no entry in packages`).

**As built, where 2.6 left a choice** (D33, step 5 changed after 11a's review): the kept keys'
`resolution` and the added keys that move down, are written another way or are no registry
version are judged in one pass, in the key order of C's `packages`; `bestOf` stays as built
(unchanged, then a patch, then a minor, else the first move) for an edge that needs no step; step
5 admits a snapshot edge only when none of its paired moves is a refusal, and the reason names the
first refusal among them, so the verdict no longer depends on the key order of the parent's
snapshots; an admitted key is named by the first edge a step let through that reaches it, in
snapshot order; "edges decide" counts snapshot edges, as after D32 every importer edge that
reaches the fixpoint passes as built, and under D29 none of them reaches a key that needs a step.

**Two passes.** The check judges first without registry facts, with every new snapshot edge to a
new name under an accepted consumer let through (measurement step 11). If the pull request waits
in this pass, its verdict and its reason are final, and the registry is not read; so is a pass
that merges without any new name. Else the check reads the registry (2.7) for every new name an
accepted consumer starts to depend on and for that consumer, and judges again with steps 3 and 6
in place of the first pass's; this verdict is final. `registryReadsOf(pullRequest, commits, files,
changes)` runs the first pass and answers the reads, `{ name, version }[]`, in the order of the
lockfiles' snapshots, each once, none when the first pass waits or lets no new name through.
`verdictOf(pullRequest, commits, files, changes, registry, now)` runs the first pass again itself,
so a missing or partial `registry` can only make the pull request wait. Measured on 11a's code
over the 105, with the planner's saved registry data and each pull request's own clock: 41 wait,
equal to the planner's judge verdict by verdict; 18 read, at most 21 package keys each. Through
11b's reader from a cache of the real registry: the same 18 read, at most 21 versions, none
refused, 41 wait, no difference to 11a (2.7).

**The verdict.** `Update` is a union (D21): a move as today, or an admitted update with `allowedBy`
(the step), `consumer` (the package key that depends on it), and `releaseAge` (step 6, minutes since
the registry published the version) or `repository` (step 3, `owner/name` in lower case, when there
is one); an admitted new name or new edge has no `from` and no `updateType`. Identical updates are
named once, as today, and the edge that names an admitted key is not listed beside it, so each
appears once. `verdictOf` keeps `ALLOWED_UPDATES` for every update without `allowedBy`, with today's
text. The merge line reads as today without an admitted update; with one, "each update is a minor or
patch version, or a step named beside it lets it through: ...", each admitted update with its step,
its consumer and the consumer's own move, for step 6 the release age in whole days, for step 3 the
repository as `owner/name`, such as `"string-argv" 0.3.2 → 0.4.0 (major, consumer-move, under
"lint-staged" 17.6.2 → 17.6.3 (patch))` or `"debug" 4.4.3 (held-version, under
"follow-redirects@1.15.11", which stays)`.

**The order of the reasons.** The first reason the pull request waits, in this order:

1. `pullRequestFault` (2.1), unchanged.
2. A listed file without its text.
3. Per changed lockfile, in the order GitHub lists the files: its parse; the number of documents;
   then per document, in order: `lockfileVersion`, `settings`, `catalogs`; a document of the pair
   that is not listed, the parent's, then the commit's (D29: `the snapshot "<key>" of "<file>"[ at
   the parent] depends on "<key>", which its packages lack`, or `the importer "<path>" ...`); in one
   pass in the key order of C's `packages`, a kept key with another `resolution` and an added key
   that moves down, is written another way or is no registry version; an importer edge that starts
   to use a dependency, moves down or is no move between registry versions (importers in C's order,
   the fields in `IMPORTED`'s order, then the dependency names in C's order); then the first
   importer edge that does not pass as built: with a prerelease on either side, `"foo" 1.2.3-rc.1
   → 1.2.3-rc.2 moves from or to a prerelease, and a direct dependency merges only between two
   releases` (D38), also where its caret type is major, as `1.2.3-rc.1 → 2.0.0`; else, a move
   between two releases that is no patch or minor, today's text (`"<name>" <from> → <to> is
   "version-update:semver-major", and only minor and patch versions merge`, D32); after the
   fixpoint, a snapshot edge left unadmitted (snapshot keys in C's order,
   `dependencies` before `optionalDependencies`, then the names in C's order); an added key of a new
   name left unadmitted (key order); a lockfile that moves no version.
4. No judged update at all.
5. An update without `allowedBy` whose type `ALLOWED_UPDATES` does not hold, with today's text;
   after D32 that is only an added key that moves a major and that no edge reaches.
6. `manifestFault` (2.4).

D32 changes 14 first reasons of the 105 and no verdict: a direct major is now named by its own
importer edge, where the first build named a snapshot edge under it; a sub-dependency's major
keeps its consumer's reason. In a pull request with two lockfiles a direct major in the first is
named before a refusal in the second.

A reason of step 3 for a refused edge names the edge as today ("starts to depend on", the move)
and, when a step needed an accepted consumer, why the consumer is not accepted; for a new name of
other maintainers, its release age in whole days and "it merges from 14 days on, with a later pull
request", or "published after the check's clock", or "and its publish time or the check's clock is
no number"; for a new name without facts, "a new name the check holds no registry facts of", "a new
name whose version the registry does not serve", or "a new name the registry serves with another
integrity than the lockfile's". When step 3 fails, the reason names what the facts show: "a new
name of other maintainers", "of its consumer's maintainers from another source repository,
<owner/name>", "with provenance where its consumer's version has none", "with provenance whose
consumer's version the check holds no registry facts of", "whose consumer "<key>" the check holds
no registry facts of". When the first pass waits, its reason is the one reported.

### 2.7 The registry reads (package 11b, built in f4adf17)

**Where.** In the `check` job, after the first pass of 2.6 (D22, variant A, the coordinator's
decision; 9.1 gives the reasons); the core stays pure and takes the facts as an argument. The table
below also shows variant B, a job of its own without any token, the stricter variant the person can
still take (9.3).

**The reader.** `registryFactsOf(registry, reads, timeoutMs)` in `ci/registry.ts` answers
`RegistryFacts` or a refusal. `registry` is the value of `npm_config_registry`, the variable npm and
pnpm read for the registry, `undefined` when it is unset: the reader takes that value alone, no
environment, so no parameter brings the job's token into its scope (D41). `reads` are
`registryReadsOf`'s; `timeoutMs` is `{ request, reads }`, required (D41). In this order:

1. No reads: `{}`, and the registry's value is not looked at (D43, L1).
2. The registry's value, one trailing slash left out, must be `https://registry.npmjs.org` (also
   when unset) or `http://127.0.0.1:<port>` (`LOOPBACK`, shared with `ci/github.ts`, as a test
   runs a server on this machine); any other value is refused, kind `ask`, before any request.
   Requests are built from the value without the slash.
3. More than 50 versions to read is refused, kind `ask`, before any request (each version is one
   packument's read and one attestations read at most, so one bound holds both; measured at most
   21).
4. Each name by the supply check's `PACKAGE_NAME`, each version by `EXACT_VERSION`; another one is
   kind `bug`, as the first pass took them from a lockfile it parsed.

Then one GET at a time, nothing else: each name's packument once, in the order of the reads,
reduced before the next request to its maintainers and the read versions it serves (publish time,
`dist.integrity`, whether `dist.attestations` is marked); then the attestations of each marked
version, reduced to the repository of its one SLSA statement.

- The packument of a name (npm's word for a name's document; "document" stays the program's word
  for a YAML document of the lockfile, D41): `GET {registry}/{name}`, a scope's `/` written `%2f`.
- The attestations of a version: `GET {registry}/-/npm/v1/attestations/{name}@{version}`, only for
  a version whose packument entry carries `dist.attestations`.

Headers are a constant: `accept: application/json` and `user-agent: honeyglass-actions`, nothing
else; no `authorization`, no cookie, no token in any form. No redirect is followed
(`redirect: 'manual'`): a 3xx is an answer, kind `ask`. From `ci/github.ts` the reader imports
`STEP`, `LOOPBACK` and `bytesOf` alone, nothing that carries the token. The names and versions
leave the program in these URLs (guideline 3): only those of C's new names and their consumers,
each checked by the grammar, the ones CI's install already sends to the same registry.

**Guideline 4, line by line.**

| | A: the `check` job, as built (3.5) | A: with the registry reads | B: a job of its own |
| :-- | :-- | :-- | :-- |
| reads text from outside | the changed lockfiles and manifests at two commits, GitHub's answers, each by schema | also the registry's packuments and attestations, each by schema | the registry's packuments and attestations, each by schema; the names and versions to read, from the `check` job's output, each by grammar |
| sees secrets | no: no secret; the job token reads contents, pull requests and checks | no: the same token, which never goes to the registry | no: `permissions: {}`, no token, no secret |
| acts on the outside world | no: GET requests; its output `merge` goes to the merge job | no: GET requests only | no: GET requests only; its output, the reduced facts, goes to the job that judges |

Guideline 4 holds in each: no job does more than read text from outside. In A, the job reads the
registry's text while it holds a token that reads the repository; in B, the registry's text never
meets a token. B's cost: two more jobs in each repository's `dependabot-auto-merge.yml` (the
`check` job's first pass hands the names to the registry job, which hands the facts to a third
job that judges and waits for the required checks), the facts as a job output (GitHub limits the
size of a job's outputs; the limit was not read here; measured need: the facts of at most 21
versions), and the runner minutes of a private repository (3.7).

**The schemas**, in `ci/registry.schema.ts` (zod, as the program's other answers):

- `PackumentSchema`: `name`, which must equal the name requested; `maintainers`, at most 1000,
  each `name` of 1 to 214 characters (bounds of the check's own); `time` and `versions` as records
  of unknown, as the check parses only the entries of the versions it reads (a packument's
  `time.unpublished` is an object). A packument of another name is refused, kind `ask`.
- `VersionSchema`, one served version: `time`, a `z.iso.datetime()` (ISO 8601 in UTC) read with
  `Date.parse` into a number zod refuses when it is not finite; `entry.dist.integrity` by the supply
  check's `INTEGRITY` (sha512); an optional `entry.dist.attestations` object. A missing
  `versions[version]` is "not served": the reader leaves the version out.
- `AttestationsSchema`: at most 10 attestations (the registry served 2 per version in the
  measurement), each with `predicateType` and `bundle.dsseEnvelope`, whose `payloadType` is
  `application/vnd.in-toto+json` and whose `payload` is base64. Exactly one of them must carry
  `predicateType` `SLSA_PROVENANCE` (`https://slsa.dev/provenance/v1`); none or two is refused.
- `StatementSchema`, its decoded payload: `_type` `https://in-toto.io/Statement/v1`; the statement's
  own `predicateType`, SLSA v1 itself; exactly one subject, with a sha512 of 128 hex digits; and
  `predicate.buildDefinition.externalParameters.workflow.repository` matching
  `https://github.com/{owner}/{repo}` with an optional `.git`, reduced in the schema to
  `owner/name` in lower case. The reader then binds it to the version: the subject's name must be
  the version's purl, `pkg:npm/{name}@{version}` with a scope's `@` written `%40`, and its sha512
  the version's `dist.integrity` in hex.

The statement's signature is not verified: the check reads it as the registry serves it over TLS,
bound to the version by its subject and digest, as it trusts the registry's other facts and the
tarball (D26).

**The facts** (`RegistryFacts`, D21): `Record<name, { maintainers: string[]; versions:
Record<version, { publishedAt: number; integrity: string; repository: string | null }> }>`, built
with `Object.fromEntries`, so a name such as `__proto__` stays an own key. `maintainers`: the
account names of the packument's `maintainers`; `publishedAt`: `time[version]` as milliseconds
since the epoch; `integrity`: `dist.integrity`; `repository`: `owner/name` in lower case, or `null`
when the packument marks no `dist.attestations`. A 404 for a packument: the reader leaves the name
out; a version the packument lacks: it leaves the version out; the verdict lets neither through.

```ts
// ci/index.ts: checkLines reads env['npm_config_registry'] once and hands only the value on
// ci/check.ts: checked(api, registry, repository, event)
const reads = await registryReadsOf(pullRequest, commits, files, changes); // [] → read nothing
const facts = await registryFactsOf(registry, reads, { request: FETCH_MS, reads: READS_MS });
if (isRefusal(facts)) return facts;
const verdict = await verdictOf(pullRequest, commits, files, changes, facts, Date.now());
```

`api`, which holds the token, never reaches the reader. With `{}` as facts, as main was on b62da88
before 11b, 53 of the 105 merge and none holds a new name.

**The bounds.** At most 50 versions to read, refused before any request (above). Each answer at
most 100 MiB, read through `bytesOf(response, limit)` with the reader's own `ANSWER_BYTES`
(`vite`'s packument measured 39 MB, `wrangler`'s 30 MB); a larger one is refused, kind `ask`, its
rest unread. Each request within `timeoutMs.request`, `FETCH_MS` (30 s); all reads within
`timeoutMs.reads`, `READS_MS` (10 minutes), joined by `AbortSignal.any`; both kind `retry`.

**When the registry does not answer, or answers wrong.** Each refusal exits 2 and writes no
`merge=` line, as the program's refusals do; the merge job does not run, the auto-merge run fails,
and the pull request waits. The rerun workflow never re-runs a failed auto-merge run (3.3), so the
person re-runs it, or Dependabot's next pull request is judged anew. The part of an answer outside
2xx that a refusal keeps as its `cause` is cut to 1000 characters (`CAUSE_CHARACTERS`, D41). The
texts the bin prints (`{url}` the request; kind `retry` says "re-run the job in a few minutes",
kind `ask` "ask the person to look at the new names, which the check could not read"):

| answer | kind, exit | the reason |
| :-- | :-- | :-- |
| none within 30 s, no connection | `retry`, 2 | `GET {url} did not reach the registry or got no answer within 30 s` |
| a 5xx or a 429 | `retry`, 2 | `the registry answered 503 to GET {url}` |
| all reads over 10 minutes | `retry`, 2 | `the registry reads of the pull request took more than 600 s` |
| a 404 for a packument | none, 0, `merge=false` | the name is left out; the verdict waits on it ("a new name the check holds no registry facts of") |
| a 404 for the attestations of a marked version | `ask`, 2 | `the registry answered 404 to GET {url}, whose packument marks attestations` |
| another status outside 2xx, a 3xx included | `ask`, 2 | `the registry answered 403 to GET {url}` |
| over 100 MiB | `ask`, 2 | `GET {url} answered more than 104857600 bytes` |
| no UTF-8, no JSON, refused by a schema | `ask`, 2 | `the answer to GET {url} is no UTF-8 text`; `the answer to GET {url}: the text is no JSON`; `the answer to GET {url}: the JSON does not match its schema at maintainers.0.name` (a statement's payload: `the provenance statement in the answer to GET {url} ...`) |
| a packument of another name | `ask`, 2 | `GET {url} answered the packument of "<name>"` |
| no or two SLSA statements | `ask`, 2 | `GET {url} answered 2 SLSA provenance statements` |
| a statement whose subject is not the version | `ask`, 2 | `GET {url} answered a statement whose subject is not pkg:npm/...` |
| more than 50 versions | `ask`, 2, no request | `the pull request adds more new names than the check reads: 51 versions to read, and it reads at most 50` |
| a registry value outside the list | `ask`, 2, no request | `npm_config_registry is "https://example.com", and the check reads only https://registry.npmjs.org`, next "ask the person why npm_config_registry names another server" |
| a name or version outside the grammar | `bug`, 2 | `the registry read "<name>" "<version>" is no package name and version of the supply check's grammar` |

A loopback value with a port outside 1 to 65535 passes the list, and its request then fails as
kind `retry`, where another value is kind `ask` (D43, L2: only this machine, so no security effect;
`apiOf`'s pattern has the same gap).

Measured through the reader, from a cache of the real registry, by the worker and repeated by the
coordinator: 18 of the 105 read it, at most 21 versions each, none refused; at each pull request's
own clock 41 wait, with no difference to 11a; at the clock of 2026-12-11, 7 more would merge, their
new names having turned 14 days old.

**SECURITY.md.** honeyglass/actions' bullet "The merge app merges only what the check of
dependabot-auto-merge lets through" (D39) names the reads since f4adf17: for the packages new to a
pull request's lockfile the check reads registry.npmjs.org, as only the registry tells whether a
new package has the maintainers and source of the package that depends on it or has been public for
14 days; those reads go to registry.npmjs.org alone, as GET requests without a token that follow no
redirect, at most 50 versions, 100 MiB an answer and 10 minutes in all, because the job holds a
token that reads the repository, which must reach no other server, and an answer of the registry
decides a merge, so no other server may give it and none may stall the job. Each calling
repository's merge bullet says the same with its pin move (package 7).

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
- Built in 11a beside the rows above: the property of D29 (a parent with a patch and with a major
  after it, a commit's snapshot, a commit's alias, a commit's importer); D32 (the shape of utils-3,
  a direct major over a sub-dependency's major, and a direct 0.0.x move with a new name under it);
  D30 (a missing fact of the new version, of the consumer's version); D31 (new edges to held keys
  alone: "moves no version"); a staying consumer (a major under it, a new name under it).
- Added after 11a's review: step 6 at exactly 14 days, at 14 days less 1 ms, with a clock or a
  publish time that is no number, and with a publish time one day after the clock; step 5 with one
  pairing, a major then a move down and a move down then a major (both refused with the same
  text), and a major then an alias pairing; a chain of majors under one patch, each key listed once
  in the merge line; the consumer's version and the consumer's name missing from the facts;
  maintainers that differ only in letter case; the property of D29 on the parent's importer, on an
  `optionalDependencies` edge and on a peer-suffixed value; each reason of a failed step 3 as a
  whole text.
- Built in 11e (D38), in a block "a direct dependency's prerelease", each reason or verdict as a
  whole value: a direct patch and a direct minor between two releases merge, and so do
  `1.2.3+a → 1.2.4+b` and `1.2.3+a-b → 1.2.4+c-d` (a build part is no prerelease); waits:
  `1.2.3-rc.1 → 1.2.3-rc.2`, `4.0.0-beta.0 → 4.1.1`, `2.0.0-alpha.22 → 2.0.0`, `1.2.3 →
  1.2.4-rc.1`, `1.2.3-rc.1+build → 1.2.3-rc.2+build`, `rc.1 → rc.2` under `devDependencies` and
  under `optionalDependencies`, and `1.2.3-rc.1 → 2.0.0` with the prerelease reason; a
  sub-dependency's `1.2.3-rc.1 → 1.2.3-rc.2` under a package that moves a patch merges, as before
  (the control), and so does the existing beta of `miniflare` under a consumer's patch; "the next
  prerelease of a prerelease that no importer depends on" still merges as a patch.
- Built in 11b (857 tests in all), in the blocks "check, the npm registry" and "registryFactsOf, the
  time bounds", against a fake registry on 127.0.0.1 that records every header, cookie included, and
  may redirect or hang: each row of 2.7's failure table with its kind, exit code and whole text; no
  request carries `authorization` or `cookie`; a 302 to another origin and one within the registry,
  each kind `ask`, nothing followed; the bound at 50 and 51 versions; the registry values let
  through (registry.npmjs.org with and without one trailing slash, unset, a loopback with and
  without one) and refused (a mirror, `http://registry.npmjs.org`,
  `https://registry.npmjs.org.example.com`, `https://registry.npmjs.org@127.0.0.1:1`,
  `https://registry.npmjs.org//`, `http://localhost:<port>`); a value outside the list without a new
  name merges (D43, L1); a provenance statement that is no UTF-8, no JSON, or a JSON its schema
  refuses; a failed answer's cause keeps 1000 characters, not 1001; step 3 with another integrity of
  the new version and of the consumer's version. The time bounds run through `registryFactsOf` from
  `dist/` with small `timeoutMs`; every other row runs through the bin. Every bin run gets
  `NODE_USE_ENV_PROXY=1` with `HTTP_PROXY` and `HTTPS_PROXY` on a closed port of 127.0.0.1 and
  `NO_PROXY=127.0.0.1`, so no test can reach registry.npmjs.org or any other server (D43, L6). 20
  mutations of the built code each fail at least one test; one more, the unreachable `typeof` half
  of `isLocked`, survives.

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
and pass 2 follows, within GitHub's 30 days for a re-run. So the person turns the workflow on
first: a sign's run re-run by hand before that fails again on attempt 2, which pass 1 never takes
(`run_attempt == 1`), and the auto-merge run waits until the person re-runs the sign once more
after `gh workflow enable` (review M2 of 2b; the README's WARNING on runs re-run by hand names it).
The same holds for a sign that fails twice on a transient error. Package 2b's tests of `rerunsOf`
prove each case, the refused ones with the person's third attempt. Cost: a third workflow file per
repository, and the names below.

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
dependabot-auto-merge-rerun-state`) runs `rerun-state.sh` with `gh` alone (built in 93d710f): it
checks the form of the repository, reads `GET /repos/{repo}/actions/workflows/dependabot-rerun.yml`
with `--jq '.state'`, takes gh's stdout alone as the state (stderr goes to the message), passes only
on `active` (an allow-list of one), and fails otherwise, an empty state included, with the steps
in order: "first turn it on with: gh workflow enable dependabot-rerun.yml -R <repo>, then re-run
this job". A refused request fails too and names a step per answer: on a 403 the job's
`permissions: actions: read`, on a 404 the file `.github/workflows/dependabot-rerun.yml`; GitHub's
body and gh's stderr are only shown.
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
(review finding 5 of package 1, coordinator's decision). Since package 11e it holds a bullet of
its own on what the merge app may merge (D39); since 11b (f4adf17) that bullet also names the
registry reads, their reasons and their bounds (2.7).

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
and the third (D6). Done on 2026-12-11 at honeyglass/actions 4e2d61f, one commit each with CI green
and all four workflows `active`: utils dceb5a3, oriko e490877, adx 3a36fcd. blog is prepared as one
commit in a clone, its README's tree line included, and waits for the person's sync command; the
private repositories wait for jobs to run there (3.7). Each repository's workflow files equal the
README's blocks at 4e2d61f but for the pins; its SECURITY.md carries the texts of D44 to D46. The
pins moved once more, from 4e2d61f to 8031f29, pins only, as package 12's fix of the wait acts only
through the `check` pin (section 10): utils 9342480, oriko c6a47e5, adx 5a5bb51, CI green in each.
The twelve workflow files equal the README's blocks at 8031f29 but for the pins; the blocks are
the same at 4e2d61f and 8031f29. blog's prepared commit holds the same pins at 8031f29.

| File | Change |
| :-- | :-- |
| `.github/workflows/dependabot-auto-merge.yml` | the pins of `check` and `merge` move to a pushed commit of honeyglass/actions with green CI, 2ecfb59 or later (170ebd3 changed `rerun.sh`); all at the rollout's commit of section 10. TODO #3 is open: only the person moves the pins, now five in three files. |
| `.github/workflows/dependabot-rerun.yml` | new, the README's block at the same commit |
| `.github/workflows/dependabot-rerun-state.yml` | new (D10, A; its own file by the coordinator's decision, 3.6), the README's block at the same commit, with `actions: read` for its job alone; SECURITY.md gets the bullet below |
| `SECURITY.md` | as 7.2 |
| `.github/dependabot.yml` | no group (D8); one comment, the person's rule as D44 words it |

The SECURITY.md bullet for a repository with `dependabot-rerun-state.yml`, as package 2b worded it
(it changes with that repository's pins):

```markdown
- **A Dependabot pull request shows when its re-runs are off.** In a public repository GitHub
  turns a scheduled workflow off after 60 days without activity, and then the rerun workflow,
  which runs CI again once a young fix is three days old, re-runs nothing and cannot report it.
  On each Dependabot pull request `.github/workflows/dependabot-rerun-state.yml` runs the action
  `honeyglass/actions/dependabot-auto-merge/rerun-state`, which reads that workflow's state and
  fails unless GitHub names it `active`. Its one job's token holds `actions: read` alone, the
  right GitHub lists for reading the state. The same right also reads every workflow, run and job
  of the repository with their logs, artifacts and caches, its concurrency groups, its
  environments with their branch policies and protection rules, and the OIDC subject claim
  customization. So the right stands in a workflow of its own, whose job runs `gh` alone, and the
  check job, which runs npm code, does not get it.
```

### 7.4 The organization

The person runs `organization setup` (package 4). Its first run shows what the docs leave open:
how GitHub combines the left-out `advanced_security` with `code_security` and `secret_protection`
sent as `not_set`, whether it takes `not_set` for a feature the organization's plan lacks
(`dependabot_reachability`), and which fields its answer leaves out, which the line names. A
field GitHub holds with another value stops setup before the default.

### 7.5 Tests, as built

`pnpm test` at 2ecfb59: 707 tests pass, `dist/` equal to a fresh build (w-sp2's last run); at
4e2d61f, 857; at 8031f29, 865.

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
| A 409 from GitHub, such as "work already in progress" on the configuration's update | It reads as kind `retry`, "re-run the job in a few minutes", for every caller since package 11d (ae59712); before, kind `ask`, "check the token's permissions". | D16, `statusRefusal` in `dependabot-auto-merge/ci/github.ts`. |
| More than 100 rulesets in the organization or a repository | `setUp` goes on only with fewer than 100 rulesets in the list and at most one ruleset of each name it writes; anything else is refused before a write, kind `ask`, "Nothing was written." (881d963). | Closed by package 12, as the configuration list was in package 3. Not verified whether GitHub lets two rulesets of one owner share a name. |
| A commit with more check runs than one page lists | The wait goes on only when GitHub's `total_count` equals the runs listed; anything else is refused, kind `ask`, "Nothing was merged." (8031f29, D48). Before, an older passing run of a required check on the first page could stand for a newer failed one behind it, as the wait takes the newest run by id among what it read. | Verified against GitHub on 2026-12-11, read-only: with `filter=latest`, `total_count` counts the filtered runs (a commit with a re-run: 2 counted, 2 listed; 4 with `filter=all`); a page cut by `per_page=1` answers 18 counted, 1 listed. Not verified: whether GitHub ever lists one name twice under `filter=latest`; runs beyond the endpoint's limit of the 1000 most recent check suites stay unseen. |
| Another list of GitHub at a full page | The commits (`per_page=100`): the verdict allows one commit, so a full page waits. The changed files (`per_page` from `FILES_PAGE`, the verdict's own bound, D48): a full page waits. `find`'s open pull requests and runs: read page by page, a full tenth page refused, short pages taken as the end, which fails toward fewer re-runs, never toward a merge. `rerun.sh`: `gh api --paginate` reads every page. | Package 12's search over every list of the program organization and of dependabot-auto-merge. |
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
  Since D24 it holds for importer edges: a direct dependency's major and 0.x move stay refused,
  and since D38 a direct move from or to a prerelease.
- D24. Does "Bei Major nicht!" leave 2.6 step 5 as decided?
  - Taken (the person, 2026-12-11): yes, step 5 is in "B". Before the choice the coordinator told
    the person, in German: B means "macht ein Unterpaket einen Sprung (0.x, Major, Beta),
    entscheiden das Paket darüber und die CI"; "B ändert eine frühere Entscheidung von dir.
    Bisher galt 'ein Major wartet' auch für Unterpakete. Mit B gilt es nur noch für die Pakete,
    die du selbst in der package.json nennst."; and under "Was auch mit B weiter wartet": "dein
    eigenes Paket macht einen Major-Sprung". Then the person chose "B + 14 Tage".
  - Not taken: step 5 not built (70 of 105, 54 of 89 wait); a 0.x minor alone (53, 37).
- D38. Does a direct dependency's move with a prerelease on one side wait?
  - Taken (the person, 2026-12-11, "warten, beides"): yes, both cases: a move between two
    prereleases, as `1.2.3-rc.1 → 1.2.3-rc.2`, which the caret rule calls a patch, and a move from
    or to a prerelease, as `4.0.0-beta.0 → 4.1.1`. A sub-dependency stays as decided (step 5).
    Built in 5f57c22 (package 11e); over the 105 no verdict and no first reason changed, as the
    one such direct move, `4.0.0-beta.0 → 4.1.1` in 4 pull requests, stands where each waits for
    another reason.
  - Not taken: it merges as before, when the caret rule calls it a patch or minor.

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
    `same-maintainers`, `alias`, `consumer-move`, `release-age`; `ci/registry.ts`;
    `PackumentSchema`, `AttestationsSchema`; `NEW_NAME_RELEASE_AGE`; `npm_config_registry`. And,
    while 11a was built: `registryReadsOf`, `RegistryFacts` with `maintainers`, `versions`,
    `publishedAt`, `integrity`, `repository`; the `Update` union with `consumer` and `releaseAge`;
    `firstPassOf`; the merge line's and the new reasons' texts; the module-private names. A
    `repository` in the facts and in an update is `owner/name` in lower case, the project's form.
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
- D29. Must every version an edge names stand in its document's `packages`?
  - Taken (the coordinator, while 11a was built): yes, in both documents of a pair (2.6, "A property
    of each document"); a document that breaks it is refused with a text of its own, after
    `catalogs` and before the kept keys. Why: 11a's worker showed by test that a parent whose
    snapshot named a version its `packages` lacked let a new name merge without any registry fact,
    by two paths, and that a commit whose edge named a missing key merged it as a patch under the
    rule as built; the property closes the cause. It holds in all 328 real documents.
  - Not taken: judge the edges alone, as built.
- D30. What does step 3 do when the facts lack a version?
  - Taken (the coordinator): it lets nothing through when the facts lack the new name's version,
    or the consumer's version where the new version has provenance.
  - Not taken: decide by the name's document alone.
- D31. Does a lockfile whose only changes are admitted new edges to held keys move a version?
  - Taken (the coordinator): no; it waits ("moves no version"). An admitted new name or major is a
    move.
  - Not taken: count an admitted edge as a move.
- D32. Where does a direct major's first reason stand?
  - Taken (the coordinator): at order step 3 of its own lockfile, right after the importer
    refusals, with today's text; a sub-dependency's major keeps its consumer's reason. It changes 14
    first reasons of the 105 and no verdict.
  - Not taken: the first build's order, where a snapshot edge under the direct major was named
    first.
- D33. The places where 11a left 2.6.
  - Taken (the coordinator): as built (2.6, "As built, where 2.6 left a choice"); none contradicts
    a decision: the one pass over the keys; `bestOf` as built for an edge that needs no step; the
    first reaching edge a step let through names an admitted key; "edges decide" over snapshot
    edges, equal in verdict as D32 refuses a direct major before the fixpoint and D29 keeps
    importer edges from keys that need a step; a consumer without an entry in `packages` not
    accepted, the narrower reading.
  - Changed by the coordinator after 11a's review (M2): step 5 admits a snapshot edge only when
    none of its paired moves is a refusal (moves down, written another way, no move between
    registry versions, an alias pairing). Before, a major paired after a refusal could pass or wait
    by the key order of the parent's snapshots. No verdict of the 105 changed.
  - Not taken: two passes over the keys; a `bestOf` that prefers a major; step 5 by `bestOf`
    alone.
- D39. Does honeyglass/actions' own SECURITY.md say what the merge app may merge?
  - Taken (the coordinator, after the review M1 of package 11e): yes, a bullet "The merge app merges
    only what the check of dependabot-auto-merge lets through", right after "Only the person
    changes a default branch or a tag", which before named only the app's bypass. It says what
    passes (a pull request Dependabot opened against the default branch, one verified commit of
    its own, only `package.json` and `pnpm-lock.yaml`, every version a minor or patch or let
    through by a step of the lockfile rule, a direct dependency only between two releases, the
    required checks passed), why (the app bypasses `main: only the person`, so the check is all
    that stands between a registry package and the default branch), and links
    `dependabot-auto-merge/README.md` for the steps. Package 11b adds the registry sentence.
  - Not taken: leave it to each calling repository's SECURITY.md alone.
- D41. How does 11b's reader take its inputs, and what are its words?
  - Taken (the coordinator, after 11b's review): the reader takes only the value of
    `npm_config_registry`, not the environment, so no parameter brings the job's token into its
    scope (review M1); its time bounds are one argument `timeoutMs: { request, reads }`, the
    project's word for a time bound; the registry's document of a name is a packument everywhere,
    as "document" is the program's word for a YAML document of the lockfile; an error body goes
    into a refusal's `cause`, cut to a fixed length.
  - Not taken: the environment as a parameter; `timing: { requestMs, readsMs }`; "document" for
    the registry's answer; the whole body in the cause.
- D42. The coordinator's nine answers to package 11b's questions, built in f4adf17.
  1. One bound, at most 50 versions to read, refused before any request. Not taken: two bounds,
     50 packuments and 50 attestation reads, as 2.7 first had it.
  2. The reader binds a statement's `digest.sha512` to the version's `dist.integrity`, and step 3
     compares the served integrities with the lockfile's, the new version's and, where provenance
     is read, the consumer's (2.6). Not taken: step 3 without an integrity compare.
  3. A name or version outside the supply check's grammar is kind `bug`, as the first pass took it
     from a lockfile it parsed. Not taken: kind `ask`.
  4. A publish time is a `z.iso.datetime()`, read with `Date.parse`. Not taken: any text
     `Date.parse` reads.
  5. The statement's own `predicateType` must be SLSA v1, beside the attestation's. Not taken: the
     attestation's alone.
  6. The registry's value is checked in the reader before its first request: one trailing slash
     left out, then `https://registry.npmjs.org` or `http://127.0.0.1:<port>`; pnpm 12 sets no
     `npm_config_registry` for what it starts (measured locally). Not taken: the value as given,
     slash and all; a check when the program starts.
  7. The names of 9.2. Not taken: the other words the worker weighed there.
  8. The time rows of the tests run through `registryFactsOf` from `dist/` with small bounds, every
     other row through the bin; no new option. Not taken: a bin option for the bounds.
  9. One `bytesOf(response, limit)`, exported from `ci/github.ts`; the reader imports nothing that
     carries the token; a test asserts that no request carries `authorization` or `cookie`; no
     redirect is followed, a 302 is kind `ask`. Not taken: a body reader of the registry's own;
     following a redirect within the registry.
- D43. The outcome of 11b's review (0 high, 2 medium, 8 low), the coordinator's.
  - M1 fixed as D41; M2 open as D40 (9.3).
  - L1: the registry's value is checked only when the check reads the registry, that is for a pull
    request that adds a new name; the texts of `ci/index.ts` and `check/action.yml` say so. Not
    taken: the stricter variant, a check of the value on every run, which would fail every
    Dependabot run of a repository with a stray value.
  - L2: as built; a loopback value with a port outside 1 to 65535 passes the list and its request
    ends as kind `retry`, only on this machine. Not taken: a port bound in `LOOPBACK`.
  - L6: as built in a stronger form than asked; every bin run in the tests has a proxy on a closed
    port for every host but 127.0.0.1, so no test can reach registry.npmjs.org. Not taken: only a
    loopback `npm_config_registry` in the tests' helper.
  - L3, L4, L5, L7 and L8 fixed: the statement's payload named as the statement; the README names
    every case that waits; SECURITY.md names the reads with their reasons; the words of D41; the
    cut cause.

Decided by the coordinator during the rollout of 2026-12-11 (review of the rollout: 0 high, 1
medium, 4 low), listed for the person to confirm at the end:

- D44. How do SECURITY.md's pins bullet and the comment in `.github/dependabot.yml` state the
  person's rule, now that "only minor and patch versions merge" is false since 11a (a
  sub-dependency's move under an accepted consumer and a new package through the steps merge)?
  - Taken: "a direct dependency's major version never merges by itself, and the person raises one
    by hand when it is needed".
  - Not taken: "only minor and patch versions of a direct dependency merge", which the review (L2)
    showed reads two ways, and stood at the `github-actions` entry, where nothing merges.
- D45. Does the merge bullet's list of what passes name the target branch?
  - Taken: yes, "opened against the default branch", as the check requires and honeyglass/actions'
    SECURITY.md says (review L1).
  - Not taken: the older list without it, incomplete since utils' first pin move.
- D46. Does blog's `permissions` bullet carry the sentence on the organization's default?
  - Taken: yes, as the other three repositories' bullets do: "The organization's default for the
    token is read as well, and no repository can choose write instead, so a workflow that lacks
    the line still gets a token that cannot write" (review L3; the default is `read`).
  - Not taken: blog's older text, so that the four repositories' texts differ where their settings
    are equal.
- D48. Package 12's review (0 high, 0 medium, 5 low) found the cause of the rulesets' full page in
  places that decide a merge or a write; the coordinator took them into the package, listed for the
  person to confirm at the end.
  - Taken (L1): the wait (`checkRunsOf`, `dependabot-auto-merge/ci/wait.ts`) counts a commit's
    check runs as whole only when GitHub's `total_count` equals the runs listed; anything else is
    refused before `checksStateOf` judges them, kind `ask`, "Nothing was merged." (8031f29). A
    property: GitHub says itself how many runs there are, so no page size is trusted.
  - Taken (L2): one constant `FILES_PAGE` for the changed files' request and the verdict's bound.
  - Taken (L3): `setUp` refuses more than one ruleset of a name it writes, before any write, kind
    `ask` (881d963).
  - The other lists stay as they are (section 8, "Another list of GitHub at a full page").
  - Not taken: the first page of check runs for the whole list, as before; reading every page by
    GitHub's `Link` header, which would let `setup` go on where it now refuses.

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
`alias`, `consumer-move`, `release-age`; the module `ci/registry.ts` ("registry" as the supply
check uses it, the npm registry); `PackumentSchema` and `AttestationsSchema` ("packument" is npm's
word for a name's document); `NEW_NAME_RELEASE_AGE` = 20160 (minutes, as `minimumReleaseAge`); the
environment variable `npm_config_registry` for the tests' registry (npm's and pnpm's variable for
the registry, so it also reaches pnpm in a job that sets it; the check job sets it nowhere). Each 0
hits in honeyglass/actions at e5c2f92.

Built in 11a, the coordinator's names, not seen by the person (D21; searched at 93d710f, without
`dist/` and `plannings/`):

| Name | Where | What it names | Search |
| :-- | :-- | :-- | :-- |
| `registryReadsOf` | `core/verdict.ts`, exported | the names and versions whose registry facts the second pass reads | 0 |
| `verdictOf(..., registry, now)` | `core/verdict.ts` | the facts and the clock as arguments | `now` as in `rerunsOf`; `registry` as the supply check's npm registry |
| `RegistryFacts` with `maintainers`, `versions`, `publishedAt`, `integrity`, `repository` | `types.ts`, exported | what the registry serves of the names read | 0, except `integrity` (the lockfile's hash, same meaning) and `repository` (`owner/name`, the project's form) |
| `Update` (a union) | `types.ts` | a move as today, or an admitted update | the existing type, another shape |
| `allowedBy` and its six values, `consumer`, `releaseAge` | `Update` | the step; the package key that depends on it; minutes since publication | 0, except `alias` (npm's alias, same meaning) and `consumer` (the supply check README's, same meaning) |
| `firstPassOf` | `core/lockfile.ts`, used by `core/verdict.ts` | the first pass's judgment and its reads | 0 |
| `NEW_NAME_RELEASE_AGE` | `core/lockfile.ts` | 20160 minutes | 0 |
| the merge line "each update is a minor or patch version, or a step named beside it lets it through" and the new reasons of 2.6 | `ci/index.ts`, `core/lockfile.ts` | texts | new texts |

Its module-private names (`judgedOf`, `movesOf`, `admissionsOf`, `unlistedOf`, `registryJudge`,
`sameSourceOf`, `sourceOf`, `snapshotEdges`, `targetOf`, and the types `Added`, `Edge`,
`Admission`, `NewNameJudge`, `Moved`, `Read`, among others) are local names.

Built in 11b (f4adf17), the coordinator's names (D21, D41, D42), not seen by the person; searched
at 5f57c22 without `dist/`, `plannings/` and Markdown:

| Name | Where | What it names | Search |
| :-- | :-- | :-- | :-- |
| `ci/registry.ts`, `ci/registry.schema.ts` | modules | the registry reads; their schemas | the schema rule's `<name>.schema.ts`, as `github.schema.ts` |
| `registryFactsOf(registry, reads, timeoutMs)` | `ci/registry.ts`, exported | the reader; answers `RegistryFacts` or a refusal | 0; the project's `...Of`, as `requiredChecksOf` |
| `registry` | parameter of `registryFactsOf` and `checked` | the value of `npm_config_registry` | "registry" as the supply check uses it; npm's config key |
| `timeoutMs: { request, reads }` | the reader's third argument | how long one request and all reads may take | the project's word, as `Timing` in `ci/wait.ts` and `plugin-validate`'s `Run` |
| `PackumentSchema`, `VersionSchema`, `AttestationsSchema`, `StatementSchema` | `ci/registry.schema.ts`, exported | a name's packument; one served version (its time and entry); a version's attestations; the in-toto statement | 0 each; npm's and in-toto's words; `version` is also a version string in the module, `Version` a parsed semver in the core |
| `SLSA_PROVENANCE` | `ci/registry.schema.ts`, exported | the predicate type read | 0; `provenance` as 11a's texts use it |
| `READS`, `READS_MS` | `ci/registry.ts`, `ci/check.ts` | the bound of 50; 10 minutes | 0; `READS_MS` after `FETCH_MS` |
| `CAUSE_CHARACTERS` | `ci/registry.ts`, module constant | 1000 | 0 |
| `bytesOf(response, limit)`, `LOOPBACK` | `ci/github.ts`, now exported | a body read up to `limit` bytes; a server on this machine | the names existed, module-private; `limit` the project's word for a bound |
| `own`, `Read` | `core/lockfile.ts`, now exported | an own key's value; a name and version to read | the names existed, module-private |
| `consumerIntegrity`, `isLocked` | `core/lockfile.ts`, module-private | the consumer's lockfile integrity; two equal strings | 0 each |
| the refusals of 2.7's table, and "a new name with provenance whose consumer's version the registry serves with another integrity than the lockfile's" | `ci/registry.ts`, `core/lockfile.ts` | texts | new texts, no message keys |

Module-private in `ci/registry.ts`: `NPM_REGISTRY`, `ANSWER_BYTES`, `HEADERS`, `ASK_NEXT`,
`Signals`, `Served`, `packumentOf`, `provenanceOf`, `pathOf`, `answerOf`, `parsedOf`,
`registryRefusal`, `boundRefusal`, `grammarRefusal`, `retryRefusal`, `askRefusal`; local names.

Package 12 (881d963, 8031f29) adds no new name: `FILES_PAGE` (`core/verdict.ts`) is exported now
for `ci/check.ts`; the refusals `fullPageRefusal`, `namedRefusal` and `cutRefusal` and the constant
`PER_PAGE` are module-private, in the words of the configuration list's check; `total_count` is
GitHub's field, required in the check runs' schema as GitHub's own schema requires it.

Built in 11e (D38), the coordinator's names, not seen by the person: `isRelease` and
`isReleaseMove` in `core/lockfile.ts`, "release" in semver's sense, a version without a
prerelease part (as `minimumReleaseAge` uses "release" for a published version, the same word for
a nearby thing); the reason text "moves from or to a prerelease, and a direct dependency merges
only between two releases". Two local names renamed for it: `isSameCore` (was `isSameRelease`, in
`isInCaret`) and `withoutBuild` (the version text before `+`, in `versionOf`).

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

The review points of package 2b that go to the person (its review of 2026-12-11):

- D34. May pass 2 follow a re-run of the sign alone? A `rerun-state` run that failed on a pull
  request whose CI never failed is re-run by pass 1, and pass 2 then re-runs the auto-merge run.
  That re-judgment can merge a new name whose version turned 14 days old in between, which D19
  left to Dependabot's next pull request; it passes the decided rule at that moment, and the same
  path exists whenever CI failed once (D9).
  - Pass 2 only after a re-run of a run other than the sign: keeps D19's "nothing new judges it
    again". Cost: a change to `core/reruns.ts`, whose rule (D4, D14) is decided.
  - Leave it, as built.
- D35. Does the sign need `actions: read` in a public repository? GitHub's "Get a workflow" says
  anyone with read access can use it, and a request without a token answered 200; not verified
  whether a `GITHUB_TOKEN` with `permissions: {}` is allowed. GitHub disables a workflow for
  inactivity only in a public repository; in a private one the sign catches only
  `disabled_manually` or a missing file.
  - A one-run trial, then `permissions: {}` for the job where it is allowed: one right fewer.
    Since the rollout (review L4), it means a second pin move in every repository that carries the
    workflow.
  - Keep `actions: read` everywhere (D10 as decided), as the rollout put it into utils, oriko and
    adx.
- D36. "rerun" names two things in `dependabot-auto-merge/`: `rerun/` is the action that re-runs
  runs, `rerun-state/` the state of the rerun workflow; a reader of the `uses:` lines can take it
  as the state of the `rerun` action.
  - Another word for the new folder and file, such as `rerun-active`: keeps one word for one thing
    in one context. Cost: renaming a built folder and the workflow file, and since the rollout
    (review L4) a second pin move in every repository that carries it.
  - Keep `rerun-state` (D20), as the rollout put it into utils, oriko and adx.
- D37. The supply check's timed test of TODO #9 failed CI's first attempt on two of four pushes on
  2026-12-11 (22cf554, and the change of 2b and 11d), each green on the re-run.
  - Fix it under TODO #9 before the rollout, so a first attempt shows the change, not the clock.
  - Leave it; a failed first attempt is re-run.

From the review of package 11b (M2), for the person:

- D40. Does step 3 compare the source also when only the consumer's version has provenance? It
  changes 2.6 step 3, "same maintainers and source", decided with "B" (D13 narrowed). The gap: the
  source repositories are compared only when the registry marks the new version with
  `dist.attestations`, so the publisher decides whether the source is compared; a new version
  without provenance passes on maintainers alone, also under a consumer whose version has it. A
  second case of the same cause: a new version that has provenance but whose packument entry lacks
  the marker; the reader then never asks for its statement, and step 3 passes on maintainers. The
  review's context: who holds a maintainer's account can already publish a patch of the consumer,
  which merges without any registry fact, so the gap opens no path for an account takeover that
  the patch does not open; it loses the "same source" scope for a maintainer of many projects.
  - When the consumer's version has provenance, the new version needs it too, from the same
    repository; else the new name falls to step 6 (14 days). When neither has it, maintainers
    alone decide, as today. Measured over the 105 with the saved registry data and each pull
    request's own clock: step 3 lets one such name through today, `@isaacs/nonrecursive-glob-match`
    1.1.0 (no provenance) under `minimatch` 11.0.8 to 11.0.11 (provenance), in 11 pull requests.
    Under this variant its version passes step 6 in 10 of them (16.5 to 34.9 days public at
    Dependabot's commit); one, in a private repository, had it 11.7 days public and turns from
    merge to wait: 42 of 105 and 26 of 89 wait (decided: 41, 25). The second case cannot be
    measured from the saved data: it holds a statement only where the marker is, as the reader
    does. Tests it needs: a consumer with provenance and a new name without it (refused), both
    without it (allowed), a new version without the marker under a consumer with provenance
    (refused).
  - As built: the source is compared only when the new version carries the marker.

Raised by the person on 2026-12-11, not planned:

- D47. Should an update of a GitHub Action also merge by itself? The person's words: "ist das nicht
  eingeplant dass das auch automatisiert wird?" Today such a pull request always waits: the check
  lets through only `package.json` and `pnpm-lock.yaml` (`ALLOWED_FILES`), as an action's update
  changes a workflow or an `action.yml`, which then runs in the very CI that gates it (2.4,
  SECURITY.md). A real case: a green pull request in honeyglass/actions that moves
  `actions/setup-node` in three `action.yml` files. In the data of section 1, 11 of the 115
  Dependabot pull requests with a files list are GitHub Actions updates, in 9 repositories, each
  one `actions/setup-node` group bump (7.0.0 → 7.1.0 or 7.2.0); 4 merged, 7 closed. Nothing else
  is measured.
  - What a rule would have to check, as no lockfile and no registry facts exist for an action: that
    every changed line is a `uses:` line, or its version comment, of a workflow or an `action.yml`;
    that each moves the same action (owner, repository, path) from one full commit id to another;
    that the new commit is the one a release tag of that repository names, and how old that tag is,
    which GitHub's API shows and nothing in CI checks today; that the move is a minor or patch by
    the tags' versions; and what the new commit may reach: after the merge it runs in every
    workflow that uses it, with that workflow's token and secrets, on the default branch too.
  - What already stands: the pin by full commit id, enforced for the organization
    (`sha_pinning_required`), so a moved tag reaches nothing; Dependabot's cooldown of 3 days for
    version updates; the `ignore` of majors; the pull request's own CI runs the new commit before
    any merge, with Dependabot's read-only token. No release age applies to an action.
  - It keeps waiting, as built (recommended until such a rule is designed and measured): keeps
    SECURITY.md's rule that an update of a GitHub Action never merges without the person.
  - A rule as above: widens `ALLOWED_FILES` (only the person widens it) and needs its own
    measurement over the Actions pull requests; not designed here.

A view over all repositories that shows what failed or waits, and why, is the person's own todo,
outside this plan: the reason a pull request waits stands today only in the auto-merge job's
output.

From the review of package 12 (L4), for the person:

- D49. Does honeyglass/actions' SECURITY.md name the list checks of `setup`, the refusal of a full
  page of rulesets and of a doubled name (881d963), and the full-page refusal of the code security
  configurations from package 3? SECURITY.md says that the program `organization` writes the two
  rulesets and the configuration, not how it reads them; no sentence there is made false.
  - Name them: security.md asks that SECURITY.md name each check that limits what code or a person
    can do, and why. Cost: one sentence in the organization's paragraph.
  - Leave them out, as package 3 did for its own list.

Not verified after 11b, for the trials of 7.6 rather than for a decision:

- What the real registry serves beyond the saved data of 2026-12-11: the maintainers and
  packuments of each pull request's own day; a registry that drops an idle socket while the check
  parses a large packument (it would end as kind `retry`, the fail-closed direction).
- That `NODE_USE_ENV_PROXY`, set in the tests' bin runs, keeps every test off the network on
  another Node version or machine; it was probed with Node 24.21.0 locally.
- The trials on GitHub: `npm_config_registry` in a real job (measured for pnpm 12 locally only);
  the time bounds through the bin on a runner; a real Dependabot pull request that reads the
  registry.

To confirm at the end: the coordinator's decisions of 2026-12-11 in 9.1, D20 (D10's own workflow
and its names), D21 (the names of 2.6 and 2.7), D22 (A; the person can still take B, a job of its
own without any token, which keeps the registry's text away from every token, at the cost of two
more jobs per repository and runner minutes in the private repositories), D23 (the narrower
readings), D26 (the statement as served; the person can still take its Sigstore verification,
at the cost of a new dependency of the check), D29 to D33 (decided while 11a was built), D39
(the bullet of honeyglass/actions' SECURITY.md on what the merge app may merge), D41 (the reader's
inputs and words, after 11b's review), D42 (the nine answers to 11b), D43 (the outcome of its
review), D44 to D46 (the texts of the rollout), and D48 (the lists of package 12's review). Nothing
waits for them.

## 10. Work packages

Each package leaves main green: honeyglass/actions' CI passes, and no other repository changes
until its pins move. Packages in honeyglass/actions and in public repositories run on free
minutes; a package in a private repository waits until jobs run there again (3.7).

| # | Package | Repository | State |
| :-- | :-- | :-- | :-- |
| 1 | The lockfile judgment and the `package.json` property | honeyglass/actions | done: e5c2f92, CI green (the first attempt failed only on TODO #9's timed test) |
| 2 | The finding and the re-run actions | honeyglass/actions | done: c2df42f; fix 170ebd3 (only open Dependabot heads, `pull-requests: read`); docs 2ecfb59; CI green on 2ecfb59 |
| 2b | D10's job as an action (A) in a workflow of its own (3.6): `dependabot-auto-merge/rerun-state/` (`action.yml`, `rerun-state.sh`), reading the rerun workflow's `state` with `actions: read` and failing unless it is `active`, naming `gh workflow enable dependabot-rerun.yml -R <repo>`; the tests of 7.5, and a test of `rerunsOf` that a failed run of `dependabot-rerun-state.yml` gets pass 1 and then pass 2; the README's block of `dependabot-rerun-state.yml` and a WARNING | honeyglass/actions | done: 93d710f, after 11d's ae59712; CI green on the re-run, the first attempt failed only on TODO #9's timed test, as 22cf554's did (D37) |
| 3 | The code security configuration in `setup` | honeyglass/actions | done: 3356156, CI green |
| 4 | The person runs `organization setup` | the organization | open: waits for the person (11c is done, so the first run sends `advanced_security`); trial 4 follows |
| 5 | Pins of `check`, `merge`, `find-reruns`, `rerun`; `dependabot-rerun.yml`; SECURITY.md | honeyglass/utils | done: 38b1c62, pins 2ecfb59, CI green; again in the rollout: dceb5a3, the five pins at 4e2d61f, then 9342480, the pins at 8031f29, CI green |
| 6 | The template | the repository that holds make-repo | open: at 8031f29 or later, after trials 1 and 2 |
| 7a | blog, oriko, adx, one commit each | three public repositories | oriko e490877 then c6a47e5, adx 3a36fcd then 5a5bb51 done, pins at 8031f29, CI green, all four workflows `active`; blog prepared as one commit in a clone with the pins at 8031f29, open: waits for the person's sync command (`/astro:sync`) |
| 7b | The four private repositories with auto-merge | four private repositories | open: at 8031f29 or later, once jobs run there again (3.7) |
| 8 | honeyglass/actions and honeyglass/skills get auto-merge and the rerun workflow; the person installs the app, adds both to the secrets' `--repos` and runs `setup` with `checks (ubuntu-latest)`, `plugin-validate (ubuntu-latest)` and with `checks (ubuntu-latest)`, `skill` | two public repositories | open: waits for the person, who installs the app, adds both to the secrets and runs `setup` |
| 9 | The private repository's CI covers every lockfile and runs the supply check, then auto-merge | a private repository | open: waits for jobs to run there again (3.7) |
| 10 | Trials 3 to 7 | utils, a public test repository if the person agrees | open: trials 1 to 3 wait for a Dependabot pull request in a public repository (or a test repository the person agrees to); trial 4 for package 4; trial 5 can start, 2b is done |
| 11a | The rule of 2.6 in the core: `core/lockfile.ts`, `core/verdict.ts`, `types.ts`, `index.ts`, the merge line, the README's paragraphs on what merges and its WARNING; the tests of 2.8 with the registry's facts passed in | honeyglass/actions | done: b62da88, after its review; all six steps, D29 to D33; 41 waits over the 105, equal to the planner's judge |
| 11b | The registry reads of 2.7 and the two passes: `ci/registry.ts`, its schemas, `ci/check.ts`, `check/action.yml`; the tests of 2.8 for the reads | honeyglass/actions | done: f4adf17, on 5f57c22; review 0 high, 2 medium, 8 low; 857 tests; the 105 unchanged at 41 waits |
| 11c | D15: `advanced_security` sent as `disabled` and checked in the read-back: `organization/ci/configuration.ts`, `organization/README.md`, `tests/api/organization.api.spec.ts`, SECURITY.md (the organization's settings) | honeyglass/actions | done: a4e320a, CI green (run 48735317209) |
| 11d | D16: a 409 is kind `retry` for every caller: `statusRefusal` in `dependabot-auto-merge/ci/github.ts`; a test through the configuration's update in `tests/api/organization.api.spec.ts` (no test pins a 409's kind today) | honeyglass/actions | done: ae59712, with 2b; its tests also pin a 409 on the contents GET and the ruleset POST |
| 11e | D38: a direct dependency's move waits when the old or the new version is a prerelease (`isReleaseMove`, `isRelease` in `core/lockfile.ts`, the reason of 2.6, the README); D39: honeyglass/actions' SECURITY.md bullet on what the merge app may merge; the tests of 2.8 | honeyglass/actions | done: 5f57c22, on f1ed5b7; review 0 high, 1 medium, 4 low; 804 tests; the 105 unchanged at 41 waits |
| 12 | The first page of rulesets in `organization/ci/setup.ts:44`, refused when full as the configuration list is; TODO #11's progress; the copy of this plan in `plannings/`; `automation.md` stays outside the repository, as it names private repositories | honeyglass/actions | done: 881d963 and 8031f29 on 4e2d61f, review 0 high, 0 medium, 5 low, 865 tests, CI green (run 48771675741); this plan copy and TODO #11's progress with its commit |

The state on 2026-12-11: 11c, 11d, 2b, 11a, 11e and 11b are done (11a on main as b62da88, CI green;
11e as 5f57c22; 11b as f4adf17); package 12 is done, 881d963 and 8031f29, CI green. The rollout to
the public repositories is done for utils, oriko and adx, with the pins at 8031f29 (below), and
prepared for blog. Open after this commit: package 4 (the person runs `organization setup`), 6 (the
template, after trials 1 and 2), 7a's blog (the person's sync command), 7b and 9 (the private
repositories, once jobs run there), 8 (honeyglass/actions and honeyglass/skills: the person's app,
secrets and `setup`), 10 (the trials), and the decisions of 9.3 with its confirm-at-the-end list.
Each package rebuilds `dist/` for its own sources; after a rebase, `dist/` is rebuilt, as `pnpm
test` compares it with a fresh build.

The rollout: once 2b, 11a, 11b and 11d are on main with green CI, one commit X of
honeyglass/actions for all pins, and each repository moves its pins to X once. X is 4e2d61f (on the
plan commit b9980bd, on f4adf17; CI green, run 48766567151), not f4adf17: the rollout's review
(M1) found that two comments said the `find` job's token "can only read runs and pull requests",
while it holds `actions: read`, which reads more; 4e2d61f corrects the comment in the README's
`dependabot-rerun.yml` block and the header of `find-reruns/action.yml`, and each repository's
SECURITY.md names what that token reads. Each repository moves its pins in one commit with its
SECURITY.md: the pins of `check`, `merge`, `find-reruns` and `rerun`; the new file
`.github/workflows/dependabot-rerun-state.yml` with the pin of `rerun-state`; the merge bullet (2.6
and the registry reads of 2.7, with D45); the `permissions` bullet (the `rerun-state` job and its
`actions: read`); the pins bullet and one comment in `.github/dependabot.yml` (D44).
In order: utils (5, again), blog, oriko, adx (7a); honeyglass/actions and honeyglass/skills (8);
the template (6); the four private repositories once jobs run there (7b); the private repository
of section 4 after package 9.
11c moves no pin: the person runs `setup` after it (4). Only the person moves pins (TODO #3).

The second pin move, done: the pins of utils, oriko and adx went from 4e2d61f to 8031f29 (CI green,
run 48771675741), pins only, three files and five lines each: utils 9342480 (on dceb5a3, run
48772232779), oriko c6a47e5 (on e490877, run 48772242586), adx 5a5bb51 (on 3a36fcd, run
48772251879), CI green in each; blog's prepared commit holds the same pins. Why: package 12's fix of
the wait (D48) reaches a repository only through its `check` pin, and a repository on 4e2d61f would
judge a cut list of check runs as before. 881d963 changes the program `organization`, which no
repository pins. A repository that moves later takes 8031f29 or a later commit as the rollout's
commit.

Each package that changes a security measure changes SECURITY.md in the same commit: package 3
the organization's settings (done); 11c the organization's settings; 2b and the rollout each
repository's bullets.

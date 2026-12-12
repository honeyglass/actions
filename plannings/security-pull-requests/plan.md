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
- D25, by the person on 2026-12-11 ("ja"): a held name's new version from a publisher that
  published none of the held versions gets the same 14 days as a new name; built in eac9a23
  (package 11f), on main.
- D50, by the person on 2026-12-11: package 11f reads the publishers by small reads, one version
  manifest each, not by packuments.
- D51, by the coordinator for package 11f, listed for the person to confirm at the end: the
  manifests' bound, the rule as a gate, a held version without a readable publisher, the names.
- D27, by the person on 2026-12-11 ("ja erstmal nicht!"): version updates no longer open a pull
  request for a major in any repository; already in place, so nothing is built for it.
- D52, by the person on 2026-12-11: blog's four open alerts (css-what, postcss-selector-parser)
  get no override; the lists stay closed, and the fix waits for the maintainers.
- The person's standing word of 2026-12-11: whatever can be done deterministically is done by code
  or a GitHub setting, not by an agent's instruction; an instruction only where nothing else can.
- The person's word of 2026-12-11 for every worker and reviewer: code and commands keep the rules
  of the person's cc-safety-net as configured (9.1).
- D28, by the person on 2026-12-11 ("ja"): an organization ruleset lets only Dependabot update
  `dependabot/**` (package 13); the default branch's history is already kept by `main: only the
  person`.
- D54, by the person on 2026-12-11 ("ja"): package 11f reads a trusted publisher's configuration as
  part of the publisher's identity. D55, by the coordinator, listed for the person to confirm at the
  end: the grammar it is read by, and `approver` left out.
- D58, by the person on 2026-12-11: section 11's variant A, with a repository turning public noticed
  by code; V1 meets it, the coordinator's choice inside the requirement; V1, D60 (the
  coordinator's) and D59 (the names) on the person's list; D49 closed by package 13. Package 16
  builds A and V1 from section 11: on main in four commits (8a0baf4, 6c5a0c8, 90c8cb3, bf0c707;
  CI run 48871429903 green); the pin move that brings it to the other repositories is being
  prepared (11.9).
- D56, by the person on 2026-12-11 ("ja, entfernen"): a public repository's `find` job holds no
  right; package 14 builds it.
- D47, by the person on 2026-12-11: a strict rule for updates of GitHub Actions is designed in
  `actions-rule.md` beside this plan, and built if it keeps the rules and is worth it. Its list, by
  the person ("ja"): `actions/checkout`, `actions/setup-node`, `actions/upload-artifact`,
  `actions/download-artifact`, `actions/github-script`; `actions/create-github-app-token` stays
  with the person. While the person is away the coordinator took the rule-keeping variant of
  each other question (D63 to D67, on the person's list). Built in package 17 (77ca125, 0a55ded,
  39d3d22, 0c8c27e, 8968198, on main, CI run 48885755659 green); the pin move brought X = 8968198
  to utils, oriko, adx and blog (section 10, 7c).
- D68, by the person on 2026-12-11 ("ja"): `organization setup` may run up to five times in all,
  the refused first run counted, each from code that is reviewed, checked by the coordinator,
  pushed and green in CI. Four are used (7.4): runs 1 to 3 refused by GitHub at the
  configuration, run 2 from package 13b (ccbdb2b) and run 3 from package 13c (01119c6); run 4
  from package 13d (37fc693), which sends the twelve features run 3 named as `disabled` (D70),
  passed: the configuration, its default for new repositories and the ruleset `dependabot: only
  Dependabot` are written. 13b, 13c and 13d are on main with green CI. Run 5 from package 13e
  (14f562f) passed too. All five runs are used; a further run needs the person's word.
- D71, by the person on 2026-12-11 ("ja"): secret scanning and push protection on for every
  public repository, existing and new; private repositories stay as they are. Built in 14f562f
  (package 13e, on main, CI run 48853638393), with the coordinator's decisions (D77, D82); run 5
  put it in force: the six public repositories have secret scanning and push protection
  `enabled`.
- D34 to D37 and D40, by the person on 2026-12-11: pass 2 after the sign's re-run alone stays as
  built; the sign drops `actions: read` in a public repository and is renamed `rerun-active`
  (package 14: 54361d1, 318cbaa, 3727f71, on main, CI run 48836696210 green); the timed test is
  repaired (package 15: 055f6b5, on main, CI run 48837157965 green, TODO #9 ticked); step 3 needs
  the consumer's source when the consumer's version has provenance (package 11g, 18a6e74, on
  main).

Open for the person (section 9.3): D78, the time between two runs of `setup` in which a public
repository made private keeps the public configuration; D80, two private repositories named in
honeyglass/actions outside `plannings/`, found by the coordinator; D76, whether `find` reads a
non-empty pull request list with `Metadata: read` alone; D53, raised by the person, whether a
blocked security update can be fixed by automation; D61, whether the `rerun` job needs
`pull-requests: read` in a public repository. Nothing is built for them. Next with the person:
the coordinator's choices for D47 (D63 to D67), whose looser variants the coordinator asks on the
person's return, the confirm-at-the-end list and the names.

Changed in this revision (fourth, 2026-12-11):

- 2.5 holds the measured cost of the decided rule: the ladder and the person's actions per update
  line. The planner's measurement record, `automation.md` (sections 0, 8, 9), stays outside the
  repository, as it names private repositories; this plan names none.
- New 2.6 (the rule to build), 2.7 (the registry reads), 2.8 (the tests owed).
- 0, 3.6, 8, 9 and 10 follow the decisions; package 2b no longer waits for D10. D10's job runs in a
  workflow file of its own, `dependabot-rerun-state.yml` (the coordinator's decision, 3.6).
- 9.1 records D20 to D24, D26 and D29 to D33; 9.3 keeps the open decisions and the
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
- After 9eb8673: 2.5, 8, 9.1 and 9.3 record D25, decided by the person; package 11f builds it.
  9.1 records D50 and D51; 7.3 and section 10 record blog's rollout, done. 9.1 records D27 and
  D52, 9.3 the open D53; section 1, 3.6 and 7.6 record what blog's pull request 28 and its security
  job showed. 9.1 records the person's standing word, D28, D54 and D55; section 10 package 13.
  9.1 records D34 to D37 and D40; 9.3 the open D56 and D57; section 10 packages 11f, 11g, 14, 15.
  9.1 records D47 and 11g's approved design; section 10 the reviews of 11f and 14.
- New section 11: the design of D57, a CI check of the Dependabot workflow files; 9.1 records D57,
  D58 with the requirement's design, D49 closed, D59 and D60; section 10 packages 13 and 14.
- Section 11 rewritten for package 16's worker: A and V1 step by step, the files, the tests by
  case, the texts, the trials and the pin move. 9.1 records D56 and V1; 9.3 the open D61; section
  10 package 13 done.
- New section 12: the build of D47's rule in variant 1 as package 17. 9.1 records D47's list (the
  person's), D62 to D67 (the coordinator's) and the readings of D59 and D60; 9.2 the names of
  packages 16 and 17; section 10 packages 11f, 11g, 11h, 13b, 14 and 17.
- 9.1 records D68 (the person's word on the runs of `setup`) and D69 (13b's review, M1); D67
  takes `core/pin.ts`; section 10 packages 4, 11g and 13b.
- Runs 2 and 3 of `setup`: section 5 and 7.4 follow packages 13b and 13c as built and what the
  three runs showed; 9.1 records D69 taken back in half, D70, D72 to D74; 9.3 the first open
  question D71; 2.6 and 2.7 follow packages 11f and 11g as built (their ids follow once pushed);
  section 10 packages 4, 11f to 11i, 13b to 13d and 15.
- Run 4 of `setup` passed from 13d (37fc693): Status, section 5, 7.4, 7.6, 9.1 (D28, D68), 9.3
  (D71) and section 10 (4, 13, 13d) record it and what the coordinator read back.
- 11f, 11g and 11h on main (eac9a23, 18a6e74, 7925c8a): Status, 2.6, 2.7, 9.1, 9.2 and section 10
  name the ids; 9.1 records the person's word on cc-safety-net and D75 (package 14's second
  review); 9.3 the open D76; section 10 packages 11i, 14 and 15.
- Packages 14 and 15 on main, D71 decided by the person (package 13e), 11i's review: Status,
  section 5, 7.4, 9.1 (D35 to D37, D56, D71, D72, D75, D77, D79), 9.2, 9.3 (D78, D80), section 10
  (4, 11i, 13e, 14, 15, 16) and section 11's opening.
- 11i on main (ed1cdfb), 13e reviewed, 16 built, 17 started: 2.6 and 2.7 hold D79 as built; 9.1
  D72 and D79 built, D81 to D83; 9.2 the names of 11i, 13e and 16; 9.3 D84, D85 and a smaller
  point; section 10 11i, 13e, 16, 17 and the landing order; sections 11 and 12 their openings.
- 13e on main (14f562f) and run 5 of `setup` passed: Status, section 5 and 7.4 as built and run;
  9.1 D71, D77, D82 built, D86 (package 16's review), D89 (package 17's questions); 9.2 the names
  of 13e and 17; 9.3 D84 widened, D87, D88, a smaller point; section 10 4, 13e, 16, 17.
- Package 16 on main (8a0baf4 to bf0c707), package 17 reviewed, the pin move prepared: Status,
  9.1 (D57, D58, D83, D86 built; D90), 9.2 (the names of 16 and 17), 9.3 (D91, D92), section 10
  (13e, 16, 17, a new 7c), section 11 (its opening, 11.9, a new 11.11 as built) and section 12
  (a new 12.7).
- Package 17 on main (8968198) and the pin move to it done: Status, 7.4, 9.1 (D28, D86, D90
  shown or built; D93), 9.3 (D87, D92, D76 updated; D94; what stays open), section 10 (7c, 17),
  11.9, 11.11 and 12.7, each with what GitHub showed.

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
   security update whose only fix is a major version. GitHub's options reference states
   "`update-types` only affects *version* updates, not *security updates*." under `allow` only, and
   says nothing of it under `ignore`. One observation, no documentation: in blog, where majors are
   ignored, the security job for css-what (run 48777130525) logs "Ignored versions:" empty and
   "Latest version is 8.1.0" (read by the coordinator on 2026-12-11).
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
| decided, and a held name's new version from a new publisher at 14 days (D25) | 55 | 39 | 24 / 10 | 31 / 17 |
| the same, without the private repository of section 4 | 36 of 74 | 25 of 63 | 11 / 2 | 18 / 9 |

D25 makes 14 more of the 105 wait, each holding a held name's new version from a publisher that
published none of the held versions and younger than 14 days at Dependabot's commit, as
`minimatch` 11.0.x, `postcss` 8.5.34 or `@babel/*` 7.29.17. Outside the private repository of
section 4 the person's actions stay at 18 and 9, as these waits fall into runs that wait already;
the 5 more actions are security updates of that repository, each a line of its own, which wait
for the publisher's 14 days.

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
D33, 9.1). Package 11e added D38; packages 11f (the publisher rule: D25, D50, D51, D54, D55) and
11g (D40, D73) are written here as built, on main as eac9a23 and 18a6e74 (CI run 48833918912
green). The measurement behind it is `automation.md`; its steps 1 to 7 are this section's steps 1
to 5, and its section 9 is step 6. Names in `code` that the build adds are the coordinator's (D21),
for the person to confirm at the end.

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
- Same maintainers and source (package 11g, D40): the registry serves the new version with the
  lockfile's integrity and lists at least one maintainer for the new name, every one of them also
  listed for the consumer's name; it serves the consumer's version with the consumer's lockfile
  integrity (`isLocked`, two equal strings; `consumerIntegrity`; D42, answer 2); the provenance of
  both versions was read; and both have none, or the SLSA provenance statements of both name the
  same source repository (`predicate.buildDefinition.externalParameters.workflow.repository`, as
  `owner/name` in lower case, the project's form, a trailing `.git` left out). A new name without
  provenance where its consumer's version has it fails, as a maintainer's stolen token publishes
  without provenance (D40); so does one with provenance where the consumer's version has none, one
  of another repository, and a missing fact of either version (D30, D73).
- Release age (pnpm's word, as in `minimumReleaseAge`): the check's clock minus the registry's
  `time[version]` of the new name's version (`publishedAt`). The clock is the runner's when the
  check runs, passed into the core as an argument, so a test sets it. It counts only when both are
  finite numbers and the publish time is not after the clock; else the new name waits, with a text
  of its own.
- Still served: the registry's `versions[version]` exists, and its `dist.integrity` equals the
  `resolution.integrity` of the added key in C's `packages`.
- Publisher (package 11f, D54, D55): what the registry names as a version's `_npmUser`, read by
  `PublisherSchema` into one value of two kinds that never equal each other: for trusted
  publishing `trusted:<id>:<uuid>`, the provider's `id` and the configuration's `oidcConfigId`, a
  lower-case UUID with or without a leading `oidc:`, both read as the same configuration; else
  `account:<name>`, a name of the grammar npm-user-validate 4.0.0 defines. Any other form, and a
  missing `_npmUser`, names no publisher. Held versions: the versions P holds of a name, nearest
  first to the added one, below it from the highest down, then above it from the lowest up.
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
- A version the commit adds of a held name, direct or not, whose publisher published none of its
  held versions, each as the registry serves it with the integrity its lockfile records, while it
  is younger than 14 days or not still served (D25, below). A version whose publisher the facts do
  not name counts as one of a new publisher, and so does a held version whose publisher they do
  not name. Beside it (11i, D79): while it is younger than 14 days or not still served, a version
  of a held name of which a held version, served with its lockfile's integrity, has provenance,
  unless its SLSA provenance statement names the same source repository as that of the nearest
  such held version.
- A new name of other maintainers whose version is younger than 14 days or not still served,
  whatever the name's age (measurement steps 8 and 11 not taken). Nothing runs the check again for
  it: Dependabot's next pull request on the same line is judged anew (D19). A security update with
  such a name waits for the person.
- A document that is not listed (D29), at the parent or at the commit.
- A lockfile whose only changes are new edges a step admits to held keys: it moves no version
  (D31). An admitted new name or an admitted major counts as a move.
- A consumer whose snapshot's package is neither held nor a key of C's `packages`: it is not
  accepted (`"<key>" has no entry in packages`).

**The publisher rule (package 11f: D25, D50, D51).** A version the commit adds of a held name,
every added key but a new name's and those refused before, passes only when its publisher, as its
version manifest names it with the integrity C's lockfile records, published one of its held
versions, each as the registry serves it with the integrity P's lockfile records. Else it passes
once it has been public for 14 days (`NEW_NAME_RELEASE_AGE`, the same 20160 minutes) and is still
served, as a new name's version must. It holds for direct and indirect versions alike, and after
the steps, so an admitted major is judged by it too. The first pass lets each such version through
and names it among the publisher reads (`PublisherRead`: the name, the version, its integrity, and
the held versions with their integrities, nearest first), which `publisherReadsOf(pullRequest,
commits, files, changes)` in `core/verdict.ts` answers; the second pass judges with the facts.
Measured on 11f's and 11g's code by the coordinator over the 105, each at its own clock: 55 wait,
none differs from the planner's judge (2.5).

Beside it, package 11i (D79; ed1cdfb, on main, CI run 48845182198): when a held version of the
name, served with the integrity P's lockfile records, has provenance, as its `dist.attestations`
marks it, the version passes the publisher rule only when its SLSA provenance statement names the
same source repository as the statement of the nearest such held version; else it waits 14 days
and must be still served, as above. Provenance whose source repository the facts do not hold, on
either side, is no same source. One comparison, `isSameSource`, serves step 3 and this rule. D25
stays as it is: the publisher of any held version. The reason starts, in place of the publisher's
text, with "has no provenance where its held version <version> has it", "is from another source
repository, <owner/name>, than its held version <version>" or "has provenance whose source the
check cannot compare with that of its held version <version>" (`sourceStartOf`). Measured by 11i's
worker: of the 1959 moves of held names, 1422 compared, all of the same source; no pull request of
the 105 newly waits; at most 252 attestations and 335 version manifests per pull request. The
coordinator's acceptance run: 105, 55 wait, 0 differ, 0 refused.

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
that merges without any new name and without any version of a held name. Else the check reads the
registry (2.7) for every new name an accepted consumer starts to depend on and for that consumer,
and for the publishers of every version of a held name, and judges again with steps 3 and 6 and
the publisher rule in place of the first pass's; this verdict is final.
`registryReadsOf(pullRequest, commits, files, changes)` runs the first pass and answers the reads,
`{ name, version }[]`, in the order of the lockfiles' snapshots, each once, none when the first
pass waits or lets no new name through; `publisherReadsOf` answers the publisher reads the same
way.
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
   name left unadmitted (key order); then, per added key of a held name in key order, the publisher
   rule, `"<key>" in "<file>" is from a publisher of none of the held versions as the lockfile holds
   them, public for <n> days; it merges from 14 days on, with a later pull request`, or with "names
   no publisher the check can read" in place of the publisher's text, or ending ", and the check
   holds no registry facts of it", ", and the registry serves it with another integrity than the
   lockfile's", ", published after the check's clock", ", and its publish time or the check's clock
   is no number", or, for D79, one of `sourceStartOf`'s three starts; a lockfile that moves no
   version.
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
integrity than the lockfile's". When step 3 fails, the reason names what the facts show (11g):
"a new name whose consumer "<key>" the check holds no registry facts of", "a new name of other
maintainers", "a new name whose provenance the check holds no registry facts of", "a new name
whose consumer's version the check holds no registry facts of", "a new name whose consumer's
version the registry serves with another integrity than the lockfile's", "a new name without
provenance where its consumer's version has it", "a new name with provenance where its consumer's
version has none", "a new name of its consumer's maintainers from another source repository,
<owner/name>". When the first pass waits, its reason is the one reported.

### 2.7 The registry reads (package 11b, built in f4adf17; 11f in eac9a23, 11g in 18a6e74)

**Where.** In the `check` job, after the first pass of 2.6 (D22, variant A, the coordinator's
decision; 9.1 gives the reasons); the core stays pure and takes the facts as an argument. The table
below also shows variant B, a job of its own without any token, the stricter variant the person can
still take (9.3).

**The reader.** `registryFactsOf(registry, reads, publisherReads, timeoutMs)` in `ci/registry.ts`
answers `RegistryFacts` or a refusal. `registry` is the value of `npm_config_registry`, the
variable npm and pnpm read for the registry, `undefined` when it is unset: the reader takes that
value alone, no environment, so no parameter brings the job's token into its scope (D41). `reads`
are `registryReadsOf`'s, `publisherReads` `publisherReadsOf`'s (package 11f); `timeoutMs` is
`{ request, reads }`, required (D41). In this order:

1. No reads and no publisher reads: `{}`, and the registry's value is not looked at (D43, L1).
2. The registry's value, one trailing slash left out, must be `https://registry.npmjs.org` (also
   when unset) or `http://127.0.0.1:<port>` (`LOOPBACK`, shared with `ci/github.ts`, as a test
   runs a server on this machine); any other value is refused, kind `ask`, before any request.
   Requests are built from the value without the slash.
3. More than 50 versions to read is refused, kind `ask`, before any request (measured at most
   21). More than 600 version manifests is refused the same way, counted before the first request
   as if each version a publisher read names, and each of its held versions, of a name the reads
   leave out needed one (`VERSION_MANIFESTS`; measured at most 558). The packuments read for a new
   publisher count against the 50 as they come, refused when they pass it. Attestations reads,
   step 3's and the publisher rule's, at most 300 per pull request (`ATTESTATIONS`, D81), each
   counted before its request; measured at most 252, and over 50 in 20 of the 105.
4. Each name by the supply check's `PACKAGE_NAME`, each version by `EXACT_VERSION`, those of the
   publisher reads included; another one is kind `bug`, as the first pass took them from a
   lockfile it parsed.

Then one GET at a time, nothing else. First each name of the reads: its packument once, in the
order of the reads, reduced before the next request to its maintainers, the read versions it
serves (publish time, `dist.integrity`, whether `dist.attestations` is marked) and the publishers
of the versions its publisher reads name; then the attestations of each version a read names,
marked or not (package 11g), reduced to the repository of its one SLSA statement. Then each other
name of the publisher reads (package 11f, D50): the version manifest of each version, then those of
its held versions, nearest first, until one has the same publisher with the integrity its lockfile
records and the nearest held version with provenance is known, each read once. For either kind of
name (package 11i, D79): the attestations of a version and of the nearest held version with
provenance, when both are marked. Then, for a name of the second kind, its packument only for a
version the publisher rule holds back, for its publish time and integrity.

- The packument of a name (npm's word for a name's document; "document" stays the program's word
  for a YAML document of the lockfile, D41): `GET {registry}/{name}`, a scope's `/` written `%2f`.
- The attestations of a version: `GET {registry}/-/npm/v1/attestations/{name}@{version}`, for every
  version a read names (before 11g only for one whose packument entry carries `dist.attestations`).
  For a version whose entry marks none, a 404 or an answer without an SLSA provenance statement
  reads as none; every other answer is judged as for a marked one, so a 5xx or a timeout never
  reads as none. The same for the publisher rule's reads (11i): an answer the check cannot read is
  kind `ask`, a 429, a 5xx or a timeout kind `retry`, and a marked version without a statement
  `ask`. Each answer at most 1 MiB (`ATTESTATIONS_BYTES`; of 862 measured the largest held
  17.6 KB).
- The version manifest of a version (npm's document of one version; the word of 11f's review):
  `GET {registry}/{name}/{version}`, at most 1 MiB (`VERSION_MANIFEST_BYTES`; of 1168 measured the
  median held 2.3 KB and the largest 13 KB), read by `VersionManifestSchema`: `name` and `version`,
  which must be the ones requested, `_npmUser` by `PublisherSchema`, `dist.integrity` by the supply
  check's `INTEGRITY`, else none, and whether its `dist` marks attestations. A 404 names no
  publisher (`NO_VERSION_MANIFEST`).

Headers are a constant: `accept: application/json` and `user-agent: honeyglass-actions`, nothing
else; no `authorization`, no cookie, no token in any form. No redirect is followed
(`redirect: 'manual'`): a 3xx is an answer, kind `ask`. From `ci/github.ts` the reader imports
`STEP`, `LOOPBACK` and `bytesOf` alone, nothing that carries the token. The names and versions
leave the program in these URLs (guideline 3): only those of C's new names and their consumers,
each checked by the grammar, the ones CI's install already sends to the same registry.

**Guideline 4, line by line.**

| | A: the `check` job, as built (3.5) | A: with the registry reads | B: a job of its own |
| :-- | :-- | :-- | :-- |
| reads text from outside | the changed lockfiles and manifests at two commits, GitHub's answers, each by schema | also the registry's packuments, attestations and version manifests, each by schema | the registry's packuments and attestations, each by schema; the names and versions to read, from the `check` job's output, each by grammar |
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
Record<version, { publishedAt: number; integrity: string; repository?: string | null }>;
versionManifests: Record<version, { publisher: string | null; integrity: string | null }> }>`,
built with `Object.fromEntries`, so a name such as `__proto__` stays an own key. `maintainers`: the
account names of the packument's `maintainers`; `publishedAt`: `time[version]` as milliseconds
since the epoch; `integrity`: `dist.integrity`; `repository`: `owner/name` in lower case, `null`
when its provenance was read and there is none, left out when it was not read, as for a version
read for its release age alone (D73). `versionManifests`: of each version whose publisher was read,
its publisher (`trusted:<id>:<uuid>` or `account:<name>`) and integrity, each `null` when the
registry names none the check reads; `maintainers` and `versions` are empty for a name whose
version manifests alone were read. A 404 for a packument: the reader leaves the name out; a version
the packument lacks: it leaves the version out; the verdict lets neither through.

```ts
// ci/index.ts: checkLines reads env['npm_config_registry'] once and hands only the value on
// ci/check.ts: checked(api, registry, repository, event)
const reads = await registryReadsOf(pullRequest, commits, files, changes); // [] → read nothing
const publisherReads = await publisherReadsOf(pullRequest, commits, files, changes);
const facts = await registryFactsOf(registry, reads, publisherReads, { request: FETCH_MS, reads: READS_MS });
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
| a 404, or no SLSA statement, for the attestations of an unmarked version | none | the version has no provenance (`null`) |
| a 404 for a version manifest | none | the version names no publisher, and waits its 14 days |
| a version manifest of another name or version | `ask`, 2 | `GET {url} answered the version manifest of "<name>@<version>"` |
| more than 600 version manifests | `ask`, 2, no request | `the pull request moves more versions of held packages than the check reads: <n> version manifests to read, and it reads at most 600` |
| more than 50 packuments | `ask`, 2 | `the pull request needs more packuments than the check reads, at most 50` |
| more than 300 attestations | `ask`, 2, before the 301st request | `the pull request needs more attestations than the check reads, at most 300` |
| another status outside 2xx, a 3xx included | `ask`, 2 | `the registry answered 403 to GET {url}` |
| a packument over 100 MiB (`PACKUMENT_BYTES`, renamed from `ANSWER_BYTES` in 11i), an attestations answer or a version manifest over 1 MiB | `ask`, 2 | `GET {url} answered more than 104857600 bytes` (`1048576` for the two others) |
| no UTF-8, no JSON, refused by a schema | `ask`, 2 | `the answer to GET {url} is no UTF-8 text`; `the answer to GET {url}: the text is no JSON`; `the answer to GET {url}: the JSON does not match its schema at maintainers.0.name` (a statement's payload: `the provenance statement in the answer to GET {url} ...`) |
| a packument of another name | `ask`, 2 | `GET {url} answered the packument of "<name>"` |
| no SLSA statement for a marked version, or two for any | `ask`, 2 | `GET {url} answered 2 SLSA provenance statements` |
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
14 days. With 11g it adds that a new package without provenance under a version with provenance
counts as one of another source, as a maintainer's stolen token publishes without provenance; with
11f, that for every other version the lockfile adds the check reads who published it, and a
version whose publisher published none of the held versions, each as the registry serves it with
its lockfile's integrity, waits until it has been public for 14 days and is still so served, the
publisher being the account, by a name npm allows, or for trusted publishing the provider and its
configuration's id; with 11i, that when a held version has provenance, a held package's new version
waits 14 days too unless its SLSA provenance statement names the same source repository as that of
the nearest held version with provenance. Those reads go to registry.npmjs.org alone, as GET
requests without a token that follow no redirect, at most 50 packuments, 300 attestations and 600
version manifests, 100 MiB a packument, 1 MiB an attestations answer or a version manifest and 10
minutes in all, because the job
holds a token that reads the repository, which must reach no other server, and an answer of the
registry decides a merge, so no other server may give it and none may stall the job. Each calling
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
auto-merge run, as it knows that one by its file (README WARNING). A run Dependabot's event starts
gets `actions: read` for this job in a public repository: blog's pull request 28's `rerun-state` run
(48777388423) passed on 2026-12-11 (7.6).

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
settings by `organization/ci/index.ts`), on main at 14f562f (packages 3, 11c, 13b to 13e); runs 4
and 5 of `setup` wrote it for honeyglass (7.4):

- The body: `dependency_graph`, `dependabot_alerts`, `dependabot_security_updates` `enabled`;
  `advanced_security: disabled` (D15, package 11c); neither `code_security` nor
  `secret_protection`, as GitHub takes `advanced_security` or the two, never both (its 400 to run
  2, D69); every other feature `not_set`; `enforcement: enforced`. Enforced: the coordinator's
  decision, as GitHub's create default is `enforced`; a new repository's owner cannot switch the
  three off. The twelve features GitHub requires `disabled` while Code Security and Secret
  Protection are (its 422 to run 3) are sent as `disabled` (package 13d, D70); D71 is open.
- The fields: setup sends the fields GitHub recommended, GitHub's own configuration in the list,
  shows. One it does not show is left out only when GitHub documents it as returned only with
  access (`ONLY_WITH_ACCESS`, today `dependabot_reachability`; D69), and setup's line names it; any
  other one it does not show refuses before any write. On 2026-12-11 GitHub recommended shows
  every field but `dependabot_reachability` for honeyglass. A refused write is kind `ask`, its
  next step (`WRITE_REFUSED`) to read GitHub's answer in the cause, as a feature it names is
  decided in `CONFIGURATION`.
- The list: a full page of 100 or more is refused (kind `ask`), review finding 7;
  only two states go on, none of the name or exactly one of the organization's own; two of the
  name, or one GitHub or the enterprise owns, is refused before any write.
- After every write, created, updated or answered 204, setup reads the configuration back with
  `GET .../configurations/{id}` and compares. Review finding 1 of package 3: a 204 to the update
  skipped the comparison, so a field GitHub held otherwise reached the default. The name and the
  five fields `dependency_graph`, `dependabot_alerts`, `dependabot_security_updates`,
  `advanced_security` and `enforcement` (`REQUIRED`) must be there with the value sent; any other
  field sent stops setup only when GitHub holds another value, and one GitHub leaves out is named
  in setup's line. GitHub's answer schema holds neither `code_security` nor `secret_protection`,
  so no run shows what a new repository gets of the two products; only a repository created after
  the run shows it.
- Then the defaults (package 13e): setup reads them first; it makes the first configuration the
  default for `private_and_internal` and the second for `public`, and `GET .../defaults` must hold
  exactly those two. On a refusal after the first PUT, its own refusal included, it puts back the
  default it found when that default covered public repositories (D82).
- The first configuration is attached to no repository. GitHub applies a default to each
  repository created after it; a later run's update reaches every repository attached, those
  created since and any the person attached by hand. The second is attached to every public
  repository (below).

Package 13e (D71, the person's; the design D77 and the review's fixes D82, the coordinator's;
14f562f, on main, CI run 48853638393): a second configuration, `public: dependabot and secret
scanning`, for every public repository, existing and new. It sends no `advanced_security`,
`code_security: disabled` and `secret_protection: enabled`; secret scanning and push protection
`enabled`, free in a public repository; every other Secret Protection feature `disabled`, as they
are paid or not stated free; the three Code Security features `disabled`; Dependabot's three
`enabled`; `enforced`. `setup` writes and reads back both configurations, then the defaults as
above; then it attaches the second with `scope: public`. No configuration is written while GitHub
applies one: setup waits before the first write, after a changed update and before each attach.
A private repository that holds the second configuration is moved to the first first (variant
A2) when its status is one of `HOLDING`: `attached`, `enforced`, `removed`, `failed`; `detached`
is not moved; any other status is kind `ask`. After the attach setup polls (`--interval-ms`,
`--timeout-ms`, `timingOf` shared with the wait): `PENDING` (`attaching`, `updating`, `attached`)
waits, only `enforced` passes; at the time limit a repository still `attached` or never listed is
kind `ask`, one still applying kind `retry`. Then each public repository must show secret scanning
and push protection `enabled`; the ruleset `dependabot: only Dependabot` stays last.

Shown by run 5 (7.4), and so no longer open: GitHub takes `secret_protection: enabled` beside
`code_security: disabled` on the organization's `team` plan, and holds `advanced_security:
secret_protection` then; it takes a `public` default beside `private_and_internal`; the attach
reaches `enforced` within the default time limit. Not shown yet: the move of a repository no longer
public (D78), a 409, a refused `public` default and the restore, a repository created after the
run, whether the scan of the history raises alerts later.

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
and all four workflows `active`: utils dceb5a3, oriko e490877, adx 3a36fcd. blog followed after the
person's sync command (below); the private repositories wait for jobs to run there (3.7). Each
repository's workflow files equal the README's blocks at 4e2d61f but for the pins; its SECURITY.md
carries the texts of D44 to D46. The pins moved once more, from 4e2d61f to 8031f29, pins only, as
package 12's fix of the wait acts only through the `check` pin (section 10): utils 9342480, oriko
c6a47e5, adx 5a5bb51, CI green in each. The twelve workflow files equal the README's blocks at
8031f29 but for the pins; the blocks are the same at 4e2d61f and 8031f29. blog is done too: 8d5dcb2
on its main, with the pins at 8031f29 and its README's tree line, after the person's sync command;
run 48777098972 green, its deployment included; all four workflows `active`.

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

`organization setup` (package 4) runs by the person or, by D68, the coordinator, up to five times
in all. Four runs on 2026-12-11 showed what the docs left open. GitHub refused the first three at
the configuration's POST, after the two old rulesets and the Actions settings were written again
(the same content), and before the configuration, its default and the ruleset `dependabot: only
Dependabot`:

1. A 422 that named reachability analysis: GitHub refuses even `not_set` for a feature the
   organization has no access to. Package 13b leaves such a field out when GitHub documents it as
   returned only with access (D69).
2. From 13b (ccbdb2b), a 400: "If code_security or secret_protection are specified, then
   advanced_security should not be." Package 13c sends neither of the two.
3. From 13c (01119c6), a 422: "Invalid configuration: Code scanning, Code scanning delegated alert
   dismissal, Dependabot delegated alert dismissal must be disabled when Code Security is
   disabled, Secret scanning, Secret scanning push protection, Secret scanning delegated bypass,
   Secret scanning validity checks, Secret scanning extended metadata, Secret scanning non provider
   patterns, Secret scanning generic secrets, Secret scanning generic secrets push protection,
   Secret scanning delegated alert dismissal must be disabled when Secret Protection is disabled".
   Package 13d sends the twelve as `disabled` (D70; D71 open).

GitHub's description named none of the three refusals.

4. From 13d (37fc693, CI run 48831711940), exit 0. Its lines: both old rulesets replaced; the
   workflow token read, pull requests by GitHub Actions off; actions pinned by commit sha
   required; the code security configuration `dependabot: alerts and security updates` created,
   `dependabot_reachability` left out, which GitHub returns only to an organization with access;
   that configuration the default for new repositories; the ruleset `dependabot: only Dependabot`
   created.

Read back by the coordinator with `gh`: the ruleset (id 29298892) active, target `branch`, its one
bypass actor the Dependabot app (`Integration` 29110, `always`), refs
`refs/heads/dependabot/**/*`, every repository, the rules `creation` and `update`; the
configuration (id 310470) of target type `organization`, enforced, `advanced_security`
`disabled`, the dependency graph, Dependabot alerts and security updates `enabled`, secret
scanning and push protection `disabled`; the defaults name 310470 for `all`. So GitHub accepts
Dependabot's app as the only bypass of an organization ruleset and holds it as sent (D28).

Shown by GitHub on 2026-12-11, read by the coordinator from the rule suites: Dependabot's pushes
get through the ruleset `dependabot: only Dependabot`. In honeyglass/actions Dependabot created a
branch under `dependabot/` (rule suite 5759162360, actor `dependabot[bot]`, result `bypass`) and
deleted the old one (rule suite 5759165249, result `pass`); pull request 6 closed and pull request
7 opened. In blog, Dependabot's branch push of pull request 29 (rule suite 5759720634, result
`bypass`). After the pin move, secret scanning showed 0 open alerts in all six public
repositories.

Still open: whether "Update branch" is refused for an admin. What a repository created since run
4 holds for the two products and the twelve features; only such a repository shows it, as the
configuration's answer holds neither product. A field GitHub holds with another value stops a
later run of setup before the default.

5. From 13e (14f562f, CI run 48853638393), exit 0. Its lines: both old rulesets replaced; the
   workflow token read, pull requests by GitHub Actions off; actions pinned by commit sha
   required; the configuration `dependabot: alerts and security updates` updated and `public:
   dependabot and secret scanning` created, each leaving out `dependabot_reachability`; the first
   the default for new private and internal repositories, the second for new public ones; the
   second attached to every public repository; secret scanning and push protection enabled in
   blog, utils, actions, oriko, skills and adx; the ruleset `dependabot: only Dependabot`
   replaced.

On GitHub after run 5, read back by the coordinator: the configuration 310540 `public: dependabot
and secret scanning` (target type `organization`, enforced, `advanced_security` held as
`secret_protection`, secret scanning and push protection `enabled`, Dependabot alerts and security
updates `enabled`); 310470 with the same values, its description updated, holding no repository;
the defaults `public` → 310540 and `private_and_internal` → 310470; the six public repositories
each `enforced` under 310540, secret scanning and push protection `enabled`, no open secret
scanning alert at the read; the rulesets 29033434 (`main: only the person`), 29033435 (`tags: only
the person`) and 29298892 (`dependabot: only Dependabot`) active. All five runs of D68 are used; a
further run needs the person's word. A docs commit follows for the texts that still call these
points open.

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

Seen on 2026-12-11, checked by the coordinator with `gh`: blog's pull request 28 (`marked` 18.4.0 →
18.4.1), opened by Dependabot at 11:54Z, was merged at 11:59Z by the merge app under the pins at
8031f29. The auto-merge run 48777388634 and the `rerun-state` run 48777388423 passed on Dependabot's
branch, and the run on main, 48778133561, passed with its deployment; blog's main is at 1b678df. It
shows that a Dependabot-triggered job gets `actions: read` in a public repository, and that the
check, the wait and the merge app merge a real pull request end to end. It shows nothing of the
re-runs (trials 1 and 3) or of a security update (trial 2).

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
   enforced. Shown by runs 1 to 4 (7.4): the `advanced_security` combination (D15), `not_set` for
   a feature without access, and a configuration GitHub takes. Still to show: what a new
   repository holds for the two products and the twelve features (D71), whether names are unique
   regardless of letter case, a fine-grained token's 403.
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
| A held name's new version published by an account that published none of the held versions | It merges as any move of that name does, until package 11f is built. | D25, decided: the same 14 days as a new name. |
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
- The person's word, 2026-12-11, after a reviewer sat at a command cc-safety-net had stopped:
  "fuer die naechsten male cc safety net konforme code bauen agording den einstellungen was der
  user hat." Read by the coordinator: every command and helper script a worker or reviewer writes
  keeps the rules of the person's cc-safety-net as configured; each brief carries the rule.
- The person's standing word, 2026-12-11: "in zukunft alles was automatisiert also deteremenitsch
  gemacht werden kann so und nicht via agent. Nur im notfall wenn es nicht geht." and "ist die
  dependabot sache ein teil von actions richtig? dann sollte das nicht global sein." Read by the
  coordinator: a rule is enforced by code or a GitHub setting, and the rules of Dependabot's pull
  requests live in honeyglass/actions, not in an agent's global instructions; an instruction to
  agents only where nothing else can.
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
- D25. Does a held name's new version from a publisher that published none of the held versions
  (the registry's `_npmUser`; in the planner's measurement trusted publishing counted as one
  account, D54 reads its configuration too) wait as a new name does?
  In the 105: 170 added entries in 38 pull requests, 124 of them moves to trusted publishing, 39
  from one account to another, 7 from trusted publishing back to an account. The built rule, 2.6
  and the person's look let it through; step 6 closes the cause ("code of a party the lockfile
  never trusted") for new names only.
  - Taken (the person, 2026-12-11): the same 14 days as a new name. The coordinator recommended it
    with the measured cost (55 of 105 wait; 17 instead of 12 actions over the lines not major; five
    security updates of one private repository later) and asked "Nimmst du die 14 Tage, oder bleibt
    es wie heute?"; the answer was "ja". Built in eac9a23 (package 11f), on main.
  - Not taken: leave it, as the built rule does.
- D50. How does package 11f read the publishers D25 needs? The rule needs a read for every held
  name with an added key: up to 175 packuments, 318 MiB, for blog's largest weekly update, above
  2.7's bound of 50; 12 of the 105 exceed it, all blog's weekly updates.
  - Taken (the person, 2026-12-11): small reads, the version manifest `GET
    {registry}/{name}/{version}`, about 2.5 KB each, at most 379 requests per pull request in the
    105. The person's words: "von hand will ich nichts mergen! Ziele ist immer noch soweit wie
    moeglich zu automatisieren." and, to "Soll der Worker die Variante mit den kleinen Abfragen
    bauen?": "ja und wie gehabt vorgehen."
  - Not taken: keep the bound of 50, so those 12 fail with exit 2 each week; a bound of 200
    packuments.
- D51. The form of D25 and D50 in package 11f, decided by the coordinator alone, listed for the
  person to confirm at the end.
  - The bound: the manifests to read are counted before any request, their worst case at most 600
    (measured at most 558), else kind `ask`; packuments and attestations stay at 50.
  - "14 days public" is step 6's test, with the lockfile's integrity.
  - The rule is a gate on the moves the other steps let through, with no new `allowedBy` value.
  - A held version whose publisher the registry does not show makes the new version need its 14
    days. The planner's judge skipped the rule there; no case of the 105 has it.
  - The names `publisher` and `publishers`, and the wait reason's text.
  - Not taken: a new `allowedBy` value; a held version without a readable publisher passing.
- D27. Lever L3: do version updates still open a pull request for a major?
  - Taken (the person, 2026-12-11): no; an `ignore` of majors in every repository. The question:
    "Sollen Major-Updates in allen Repositories nicht mehr als Pull Request geöffnet werden?"; the
    answer: "ja erstmal nicht!". Already in place, checked by the coordinator with `gh api` on
    2026-12-11: every repository with a `.github/dependabot.yml` ignores majors in every entry
    (actions 2 of 2, adx 2, blog 3 of 3, oriko 2, skills 2, utils 2, and the five private
    repositories that run Dependabot, 2 of 2 each); the two repositories without security updates
    have no `dependabot.yml`. In the public ones it came in on 2026-12-10 (utils 323441c, oriko
    307f37b, adx 821950c, skills 10bcf58). So no package follows; skills keeps its older comment
    wording until package 8 brings auto-merge there. A security update is not held to it by
    GitHub's options reference for `allow` alone; for `ignore` there is one observation and no
    documentation (section 1, not verified 3).
  - Not taken: leave each repository's `ignore` as it is.
- D52. What happens to blog's four open alerts (css-what, postcss-selector-parser), whose fixed
  versions no consumer admits yet?
  - Taken (the person, 2026-12-11): "ja, kein Override, Liste bleibt zu und wir warten bis es gefixt
    von den maintainer gefixt wird." A pnpm override would fail the supply check (the workspace
    setting and the lockfile's `overrides` key stand outside its lists) and auto-merge's lockfile
    schema. Upstream, all open on 2026-12-11: svg/svgo issue 2349; tailwindlabs/tailwindcss-typography
    issue 430 with pull requests 431 and 429.
  - Not taken: an override, which widens the supply check's lists (only the person widens them).
- D28. Lever L4: no one but Dependabot pushes to a Dependabot branch, and the default branch's
  history stays as Dependabot branched from it. 8 of the 105 waited as such artifacts (7 histories
  that changed after Dependabot branched, 1 the person's merge of main).
  - Taken (the person, 2026-12-11), as a rule enforced by GitHub, not as a habit (the standing word
    above): "ja" to "Soll ein Worker dieses Ruleset in `organization` einbauen?". An organization
    ruleset lets only Dependabot update `dependabot/**` (package 13). Its first step checks whether
    GitHub allows Dependabot as the only bypass actor; run 4 of `setup` showed it: GitHub holds
    the ruleset as sent, its one bypass actor Dependabot's app (7.4). Dependabot's pushes pass it,
    shown by GitHub in honeyglass/actions and blog (7.4). The
    second half needs nothing new: `main: only the person` already holds `non_fast_forward` for
    the default branch, with a bypass only for the organization admin and for the merge app by pull
    request (read by the coordinator with `gh api`).
  - Not taken: a habit the person keeps (`@dependabot rebase` or `recreate` instead of merging
    main); leaving it.
- D54. What is a publisher's identity for D25?
  - Taken (the person, 2026-12-11): "ja" to "Soll die Regel zusätzlich die Einrichtungs-ID lesen?".
    The identity is the account's name, or, for trusted publishing, `trustedPublisher.id` with the
    configuration's UUID, as package 11f's worker found that trusted publishing reads as one account
    ("GitHub Actions"), so a move to another repository's trusted publishing passed. Measured by the
    worker: with the grammar of D55, 55 of 105 wait, as the planner's measurement of D25, none
    differs; without it 21 wait falsely, from a change in the form the registry writes; 65 of 250
    names with trusted publishing changed their configuration at least once. npm documents neither
    field.
  - Not taken: the account's name alone, trusted publishing as one account.
- D55. How is the configuration read? Decided by the coordinator, listed for the person to confirm
  at the end.
  - Taken: by a grammar, a UUID optionally preceded by `oidc:`, the two forms the registry serves;
    anything else is no publisher, so the new version needs its 14 days (D51). `approver` is left
    out.
  - Not taken: the configuration's text as given, which would make a change of form a change of
    publisher; reading `approver`.

Decided by the person on 2026-12-11, from the review points of package 2b and the review of 11b,
each with the coordinator's question:

- D34. May pass 2 follow a re-run of the `rerun-state` run alone? A run of the sign that failed on a
  pull request whose CI never failed is re-run by pass 1, and pass 2 then re-runs the auto-merge
  run; that re-judgment can merge a new name whose version turned 14 days old in between, and it
  judges the whole rule again.
  - Taken: as built. The question: "Bleibt es wie gebaut?"; the answer: "wenn du das so empfehlst
    ja! ich habe use case verstanden." Nothing is built.
  - Not taken: pass 2 only after a re-run of a run other than the sign.
- D35. Does the sign need `actions: read` in a public repository?
  - Taken: try it, and drop the right in public repositories where it works. The question: "Soll ein
    Worker das ausprobieren und das Recht in öffentlichen Repositories entfernen, wenn es ohne
    geht?"; the answer: "ja, ausprobieren". The trial passed, read by the coordinator:
    honeyglass/utils run 48811821246, a job under `permissions: {}` (its token: Metadata: read
    alone) ran the real action at 8031f29 and read the state with HTTP 200. Package 14 gives the
    README two blocks of the workflow: a public repository's with `permissions: {}`, a private
    repository's with `actions: read`. Not verified: a Dependabot-triggered run with `{}`; a private
    repository with `{}`.
  - Built in package 14 (54361d1, 318cbaa, 3727f71, on main, CI run 48836696210): a public
    repository's `rerun-active` job under `permissions: {}`; a private repository runs none (D58).
  - Not taken: `actions: read` everywhere.
- D36. Which word names the sign, as "rerun" names two things in `dependabot-auto-merge/`?
  - Taken: `rerun-active`. The question: "Soll `rerun-state` in `rerun-active` umbenannt werden?";
    the answer: "ja, umbenennen in rerun-active". Package 14 renames the folder, the script, the job
    id and the workflow file (`dependabot-rerun-active.yml`) before its review; no required status
    check names the old word (the coordinator's read of the four public repositories' rulesets).
    Built in 54361d1 (package 14), on main; until its pins are moved, the calling repositories
    still say `rerun-state`, and so does this plan where it records what they hold.
  - Not taken: keep `rerun-state` (D20).
- D37. What happens to the supply check's timed test of TODO #9, which failed CI's first attempt on
  two of four pushes?
  - Taken: repair it. The question: "Soll ein Worker den Zeit-Test so umbauen?"; the answer: "ja,
    reparieren". Package 15: the test measures the growth between two sizes, not wall time, with a
    proof both ways; TODO #9 is ticked in its commit. Built in 055f6b5, on main (CI run
    48837157965, first attempt); its review's high finding fixed: on Linux a thread's CPU time
    (`process.threadCpuUsage`) counts in ticks of about 1 ms.
  - Not taken: leave it, and re-run a failed first attempt.
- D40. Does step 3 compare the source also when only the consumer's version has provenance?
  - Taken: yes, stricter. The question: "Soll das neue Paket in diesem Fall auch einen
    Herkunftsnachweis aus demselben Repository brauchen?"; the answer: "ja, strenger". When the
    consumer's version has provenance, the new version needs it too, from the same repository;
    else the new name falls to step 6 (14 days). Package 11g built it after 11f's review, with a
    review of its own: 18a6e74, on main. Measured before D25: one name,
    `@isaacs/nonrecursive-glob-match` 1.1.0 under `minimatch` 11.0.x, in 11 pull requests, of which
    one turns from merge to wait (42 of 105, 26 of 89). With D25 that pull request waits already,
    for a held name's new version from a new publisher, so D40 adds no wait to D25's 55 of 105 and
    39 of 89.
  - Not taken: as built, the source compared only when the new version carries the marker.
  - 11g's design, approved by the coordinator: the attestations of every version a read names are
    requested, marked or not, so a statement without the marker is read too (the second case of
    D40). Measured by 11g's worker on top of 11f: the one name stands in seven of the pull
    requests (not eleven, as the planner counted before D25), 55 of 105 wait, none differs.
- D47. Should an update of a GitHub Action also merge by itself? The person raised it: "ist das
  nicht eingeplant dass das auch automatisiert wird?" Today such a pull request always waits: the
  check lets through only `package.json` and `pnpm-lock.yaml` (`ALLOWED_FILES`), as an action's
  update changes a workflow or an `action.yml`, which then runs in the very CI that gates it (2.4,
  SECURITY.md). A real case: a green pull request in honeyglass/actions that moves
  `actions/setup-node` in three `action.yml` files. In the data of section 1, 11 of the 115
  Dependabot pull requests with a files list are GitHub Actions updates, in 9 repositories, each one
  `actions/setup-node` group bump (7.0.0 → 7.1.0 or 7.2.0); 4 merged, 7 closed. Nothing else is
  measured.
  - Taken (the person, 2026-12-11): a strict rule is designed, and built if it is worth it. The
    question: "Soll der Planer den Entwurf machen?" (a strict rule by which updates of GitHub
    Actions also merge by themselves, built only after the person has seen it); the answer: "ja,
    entwerfen mit einem fable sub-agent und dann auch bauen wenn es sich lohnt um das system
    sicherer zu machen. Unser grosses ziel ist sicherheit und automatisierung." The design is
    written by a planner of its own into `actions-rule.md` beside this plan, without private
    names, and comes into this plan when the coordinator sends word. Read by the coordinator: it is
    built without another question if the design keeps the rules; an allow-list of action owners
    still goes to the person, as only the person adds to a list.
  - Taken (the person, 2026-12-11), the list at the start. The question: "Sollen
    `actions/checkout`, `setup-node`, `upload-artifact`, `download-artifact` und `github-script`
    auf die Liste, und `create-github-app-token` bleibt bei deinem Klick?"; the answer: "ja". So
    `ALLOWED_ACTIONS` holds `actions/checkout` (GitHub's repository id 197814629),
    `actions/setup-node` (189476904), `actions/upload-artifact` (192625955),
    `actions/download-artifact` (192626254) and `actions/github-script` (205262760); not
    `actions/create-github-app-token` (642580244), which receives the merge app's key. The
    coordinator read the six ids and the `immutable` flags with `gh`: they equal the design's;
    the releases `actions/setup-node` v7.2.0 and `actions/create-github-app-token` v3.4.0 are
    immutable, the other four actions' are not, so their updates wait by the release fact until
    their maintainers publish immutable releases. Built as package 17 (section 12), with D63 to D67.
  - Not taken: it keeps waiting, as built.
- D56. Do the `find` job's two reads, the open pull requests and their runs, need a right in a
  public repository? Package 14's worker raised it.
  - Taken (the person, 2026-12-11): no; the rights go. The person asked "Was empfehlst du wenn das
    ziele sicherheitund automatisierung ist?"; the coordinator recommended removing them (a token
    without rights, no change to what the job finds, the price two versions of the file, chosen by
    GitHub's visibility). The question: "Sollen die beiden Leserechte von `find` in öffentlichen
    Repositories entfernt werden?"; the answer: "ja, entfernen". The trial: honeyglass/utils run
    48812704100, a job `none` under `permissions: {}` passed, and the control the same. Built in
    3727f71 (package 14), on main: the README shows a `dependabot-rerun.yml` for each visibility.
  - Not taken: `actions: read` and `pull-requests: read` in every repository.
  - Open from it: D61 (9.3).
- D57. Does CI check a calling repository's Dependabot workflow files, their rights and pins
  included?
  - Taken (the person, 2026-12-11): the planner designs it; nothing is built before the person has
    seen the design. The question: "Soll der Planer entwerfen, wie die CI selbst prüft, dass die
    drei Dependabot-Workflow-Dateien eines Repositories der Vorlage entsprechen?"; the answer: "ja,
    entwerfen". The design is section 11; its open decisions are D58 to D60.
  - Not taken: the coordinator's helper by hand at each rollout alone.
  - Built in package 16, on main (section 11.11).
- D58. Which variant checks the three Dependabot workflow files in CI (section 11)?
  - Taken (the person, 2026-12-11): A, in the supply check, at every push, no agent and no hand. The
    question: "Soll die Workflow-Prüfung so gebaut werden, und fällt damit das Warnschild in privaten
    Repositories weg?"; the answer: "ja aber wie gesagt wenn jeman public geht muss uns das
    auffallen falls es vergessen wird". Before it, to "wann wilst du das machen? automatisiert?",
    the coordinator answered: part of the supply check, at every push. With it a private repository
    runs no `rerun-active` job (package 14's review, L4): the private template folder holds two
    files, the public one three, and package 14's README shows one block of that file. The
    requirement, a repository turning public is noticed without anyone remembering it, is met by
    V1 of section 11.4, the coordinator's choice (below). Built in package 16: A in 8a0baf4, V1 in
    6c5a0c8, on main.
  - Not taken: B to E of section 11.
- D49. Does honeyglass/actions' SECURITY.md name the list checks of `setup`?
  - Taken: yes; closed by package 13 (836bece), whose SECURITY.md names them.
  - Not taken: leave them out, as package 3 did.
- D68. May the coordinator run `organization setup` for honeyglass again, after GitHub refused its
  first run?
  - Taken (the person, 2026-12-11): yes, up to five runs in all, the refused first run counted,
    each from code that is reviewed, checked by the coordinator, pushed and green in CI. The
    question: "Darf ich `organization setup` für honeyglass ein zweites Mal laufen lassen, sobald
    der Fix reviewt, von mir geprüft, gepusht und CI grün ist?"; the answer: "ja". Then the person:
    "Wenn es dir hilft ein dritter, viertes oder funeftes mal laufen zu lassen kannst du das gerne
    machen wenn es dir hilft." A sixth run needs the person's word again.
  - Used on 2026-12-11: four of the five (7.4). Runs 1 to 3 refused by GitHub at the
    configuration's POST, after the two old rulesets and the Actions settings were written again:
    run 1 with a 422 that named reachability analysis; run 2 from 13b (ccbdb2b, CI run
    48826697212) with a 400; run 3 from 13c (01119c6, CI run 48829209539) with a 422. Run 4 from
    13d (37fc693, CI run 48831711940) passed, exit 0. One run is left, for package 13e.
- D71. A repository created since run 4 of `setup` got secret scanning, push protection and code
  scanning default setup disabled and enforced (D70), a public one too, where GitHub offers them
  free. Is that how it stays?
  - Taken (the person, 2026-12-11): the coordinator's recommended variant, a second configuration
    for public repositories. The question: "Soll ich das Paket bauen lassen, das Secret Scanning
    und Push Protection für alle öffentlichen Repositories einschaltet?"; the answer: "ja".
    Package 13e builds it for every public repository, existing and new (section 5; its design
    D77).
  - Not taken: as built by 13d; D15 taken back, with no `advanced_security` and every feature
    `not_set`.
  - Open from it: D78 (9.3).

Decided by the coordinator on 2026-12-11; each stays listed for the person to confirm at the end
(9.3), and nothing waits for them.

- D20. Where does D10's job run, and under which names?
  - Taken (the coordinator): a workflow file of its own (3.6), with the names of 9.2:
    `dependabot-rerun-state.yml` (`name: dependabot-rerun-state`), the action
    `dependabot-auto-merge/rerun-state/` (`dependabot-auto-merge-rerun-state`), `rerun-state.sh`,
    the job `rerun-state`. A file of its own keeps pass 2 for the pull request that shows the sign.
  - Not taken: the job inside `dependabot-auto-merge.yml`; the word `rerun-active`, which the
    person then chose (D36): package 14 renames the names of `rerun-state` to `rerun-active`.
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
  - M1 fixed as D41; M2 went to the person as D40, decided "ja, strenger" (package 11g).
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
- D60. Does a repository with none of the three files, and no workflow that names
  `honeyglass/actions/dependabot-auto-merge/`, pass section 11's check?
  - Taken (the coordinator, as the planner recommended, listed for the person): yes; one with some of
    them must have all its visibility's template names.
  - Not taken: every repository carries the files.
  - Its reading in section 11.3, taken by the coordinator after the section was rewritten: "no
    file runs these actions", a property of what a file runs. Not taken: the literal "none of the
    three files", which needs a second list of the names in the supply check.
- D59. The names of section 11 (`dependabot-auto-merge/workflows/public/` and `.../private/`,
  `workflowHits`, the hit reasons) are used as proposed; they stand on the person's list. Taken
  by the coordinator after the rewrite: the hit reasons say "workflow template", as "template"
  alone names the template of pnpm settings in the supply check (9.2).
- D62. Does dependabot-auto-merge's README keep copies of the workflow templates (section 11.2)?
  - Taken (the coordinator, listed for the person): no; it links each file of the two folders, so
    each text stands in one place.
  - Not taken: the blocks, kept equal to the files by a test.
- D69. Which fields may `setup`'s code security configuration leave out when GitHub's own
  configuration does not show them (package 13b's review, M1)?
  - Taken (the coordinator, listed for the person): only the fields GitHub's REST description
    documents as returned only with access, today `dependabot_reachability` alone, a definition
    from that source; any other field GitHub does not show refuses before any write; the two
    write-only fields `code_security` and `secret_protection`, which GitHub's answer never holds,
    are sent as `not_set` again. The worker amends 13b.
  - Not taken: 932681c as built, which leaves out every field GitHub does not show, and so both
    write-only fields for every organization.
  - Taken back in half after run 2 (the coordinator): GitHub answered the POST of 13b's body with
    a 400, "If code_security or secret_protection are specified, then advanced_security should not
    be." So package 13c keeps `advanced_security: disabled` (D15, in `REQUIRED`, which the
    read-back sees) and sends neither `code_security` nor `secret_protection`; the list of fields
    left out stays as taken.
- D70. What does `setup` send for the features GitHub ties to Code Security and Secret Protection
  (run 3)?
  - Taken (the coordinator, listed for the person; package 13d): it keeps D15 and sends as
    `disabled` the twelve features GitHub's 422 to run 3 named: `code_scanning_default_setup`,
    `code_scanning_delegated_alert_dismissal` and `dependabot_delegated_alert_dismissal`, which
    "must be disabled when Code Security is disabled", and `secret_scanning`,
    `secret_scanning_push_protection`, `secret_scanning_delegated_bypass`,
    `secret_scanning_validity_checks`, `secret_scanning_extended_metadata`,
    `secret_scanning_non_provider_patterns`, `secret_scanning_generic_secrets`,
    `secret_scanning_generic_secrets_push_protection` and
    `secret_scanning_delegated_alert_dismissal`, which "must be disabled when Secret Protection is
    disabled". Its consequence for a new public repository is D71, decided by the person.
  - Not taken: D71's variants 2 and 3, which are the person's.
- D72. Does a held name's new version that lacks the provenance marker its matched held version
  has wait (11g's review, M1)?
  - Taken (the coordinator, listed for the person): yes, 14 days, as D25's versions do; package
    11i, a commit of its own after 11h with a review of its own. The case: a stolen account token
    publishes a version without provenance where the held versions came from the same account
    with `--provenance`; the publisher rule (D25) sees the same account, and D40 sees missing
    provenance only where the consumer's version still has it. Measured by 11i's worker from the
    cache: no added wait over the 105; of 1959 moves of held names judged, none goes from marked to
    unmarked (1422 marked to marked, 367 unmarked to unmarked, 170 without a matched publisher).
  - Not taken: 11g as built, which reads no provenance for the publisher rule.
  - Changed by D79 after 11i's review: the marker alone no longer decides; the source repository of
    the nearest marked held version does. Built in ed1cdfb (package 11i), on main.
- D73. How do the registry facts tell "provenance not read" from "read, none" (11g's review, L1)?
  - Taken (the coordinator, listed for the person): `repository` of a version in `RegistryFacts`
    is optional: `null` means read and none, a missing field means not read, as for a version read
    for its release age alone; step 3 refuses a missing one as a missing fact. A change of the
    shape of an exported type. L2 to L5 of the same review are fixed in 11g too.
  - Not taken: `null` for both.
- D74. From which head branch may a Dependabot pull request merge (package 13's review; 11h)?
  - Taken (the coordinator, listed for the person): only from a branch under `dependabot/` in the
    repository itself, the branches the ruleset `dependabot: only Dependabot` keeps for Dependabot
    (D28); another prefix set in `dependabot.yml`, or another repository, waits for the person
    (`pullRequestFault`: "its head branch is in …, not in …", "its head branch is …, not one under
    dependabot/"). After 11h's review (L4) the rerun path (`rerun.sh`, `headsOf`) admits only such
    a head too. A breaking change: `PullRequest` requires `headBranch`, `repository` and
    `headRepository`.
  - Not taken: any head branch, as before 11h.
  - Built in 7925c8a (package 11h), on main: the check and the rerun path share one predicate,
    `headBranchFault` (`core/verdict.ts`, exported; 9.2).
- D75. Package 14's second review (0 high, 1 medium, 6 low; the first reviewer hung at a stopped
  command), the coordinator's decisions, listed for the person:
  - Taken (M1): `rerun-active` goes on only when `PRIVATE` is `false`; `true` exits 1 with the
    message to delete the file; any other value, an empty one included, exits 2 before any
    request. An allow-list of one value, where the reviewed script refused `true` alone and let an
    event without a repository payload through.
  - Taken: an `ask` refusal of `find` in a private repository keeps its own next step and gains the
    sentence on the two rights as a condition; `rightsOf` gets a name in `…Refusal`, after
    `ageRefusal` and `statusRefusal` (L5).
  - Not taken: the scripts and names as reviewed.
  - Built in package 14 (on main): `false` runs, `true` exits 1 with the delete message, any other
    value exits 2 before a request; `rightsOf` is `listRefusal`, renamed `rightsRefusal` by
    package 16.
- D77. The design of package 13e (D71), the coordinator's decisions, listed for the person:
  - Taken: a second configuration named `public: dependabot and secret scanning`, with no
    `advanced_security`, `code_security: disabled`, `secret_protection: enabled`, secret scanning
    and push protection `enabled`, the other Secret Protection features `disabled`, Dependabot's
    three `enabled`, enforced. The order: both configurations written and read back; the defaults,
    the first for `private_and_internal`, the second for `public`; `GET .../defaults` holds exactly
    those two; the second attached with `scope: public`, its read-back polled; the Dependabot
    ruleset last. Variant A2 for a repository that turned private: `setup` attaches the first
    configuration to it. New options of `setup`, `--interval-ms` and `--timeout-ms`, for the poll;
    `requested` reads a 2xx with an empty body as `null`.
  - Not taken: variant A (refuse and name such a repository); the second default before the first
    (no gap, but it rests on how GitHub resolves an overlap, not stated); the name `secret
    scanning: alerts and push protection`.
- D79. 11i's review (0 high, 2 medium, 3 low), the coordinator's decision, listed for the person;
  it changes D72. The cause of M1 and M2: the rule compares the marker of one matched held version
  alone. M1: a stolen account token that publishes with provenance from a repository of its own
  passes on the marker. M2, read from code (the reviewer's probes did not run; the worker's tests
  show it first against 039a338): only the first matched held version decides. A third case of the
  same cause, found by the worker: held 2.0.0 published by trusted publishing and marked, held
  1.4.0 by account x and unmarked, new 2.0.1 by x with provenance from the attacker's repository;
  D25 matches the unmarked 1.4.0, so M1's comparison has nothing to compare and M2 is met.
  - Taken: one rule in place of a fix per case. When any held version of the name, served with the
    lockfile's integrity, is marked, the new version passes the publisher rule only with one
    provenance statement that names the same source repository as the statement of the nearest
    such held version; else it waits 14 days. A marked version without a statement stays kind
    `ask`; a held version's statement that cannot be read never lets the version through. D25
    stays beside it. One comparison function is shared with step 3 (D40).
  - Before the build: its worker measures the rule over the 105 (about 900 attestations reads,
    GET without a token), and builds it only if no pull request turns to `ask` or refused and at
    most 3 more wait beyond the 55. The bound of attestations reads stays a named constant; its
    number is the person's.
  - Not taken: 11i as reviewed (039a338); the coordinator's first two fixes, one for M1 and one for
    M2, which let the third case through.
  - Built in ed1cdfb (package 11i), on main, CI run 48845182198 green; measured: no pull request of
    the 105 newly waits, none turns to `ask` or refused (2.6).
- D81. The bounds of 11i's reads, the coordinator's, listed for the person: at most 300
  attestations reads per pull request (`ATTESTATIONS`, was 50), counted before each request, as the
  largest of the 105 needs 252 and 20 need more than 50; 1 MiB for every attestations answer
  (`ATTESTATIONS_BYTES`); the packument's 100 MiB as `PACKUMENT_BYTES`. The number 300 is on the
  person's list, as D79 left it to them.
- D82. 13e's review (0 high, 2 medium, 4 low), the coordinator's decisions, listed for the person;
  they change D77:
  - M1: `setup` reads the defaults first, and on any refusal after the first PUT it puts the first
    configuration's default back to the value read; the order of the defaults stays.
  - M2: no configuration write while GitHub applies one: private holders of the public
    configuration are moved first, then `setup` waits, then attaches to the public repositories;
    it waits after a PATCH answered with a body too.
  - L1: the statuses that move a private holder are an allow-list, `attached`, `enforced`,
    `removed` and `failed`, a definition from GitHub's pages on configuration statuses and their
    diagnosis; `detached` is not moved; any other status is kind `ask`.
  - L2: a public repository never listed by the time limit is kind `ask`.
  - In `requested` any empty 2xx body reads as `null`; `timingOf` is exported from `ci/wait.ts`
    and shared; `setup` gains `--interval-ms` and `--timeout-ms`.
  - Built in 14f562f (package 13e), on main (section 5): the restore when the default found
    covered public repositories; the waits before the first write, after a changed update and
    before each attach; `HOLDING` and `PENDING` as the two allow-lists of statuses.
- D83. Package 16's build, the coordinator's decisions, listed for the person:
  `requestedOrMissing` in `dependabot-auto-merge/ci/github.ts`, the GET whose 404 is an answer, for
  V1; step 3 of 11.3 finds a value by its lower-cased text, as step 2 does, and requires the pin in
  lower case; an allow-list of git modes, 100644 and 100755, for a workflow file, any other mode a
  hit; `isWorkflowFile` and `workflowHits` exported from the supply-check package. A third commit
  fixes dependabot-auto-merge's `REPOSITORY` pattern, which let `owner/..` through.
- D86. Package 16's review (0 high, 2 medium, 7 low), the coordinator's decisions, listed for the
  person:
  - M1, a fourth commit: each of the five actions of `dependabot-auto-merge/` refuses unless
    `github.workflow_ref` names the repository's own workflow template file for that action, and
    A counts a workflow file as a Dependabot workflow by its name too, beside what it runs; this
    narrows the reading of D60, which counted what a file runs alone.
  - L1: an explicit YAML tag in a workflow file is refused (D84).
  - M2 goes to the person (D87); no code change now.
  - Built in bf0c707 (package 16), on main, as section 11.11 says. Shown by GitHub after the pin
    move: blog's pull request 29 ran the `check` job with `WORKFLOW_REF:
    honeyglass/blog/.github/workflows/dependabot-auto-merge.yml@refs/pull/29/merge`, so GitHub sets
    `github.workflow_ref` inside a composite action, and the guard let the workflow template
    through; `rerun-active` ran too. `merge`, `find-reruns` and `rerun` have not run yet (D92).
- D90. Package 17's review (0 high, 0 medium, 9 low; "no case merges that should not"), the
  coordinator's decisions, listed for the person: an `owner/repo@version` pinned at two commits in
  one pull request waits with no request, so a pull request makes at most 48 requests, held by a
  test; the action's age and a new name's age stay two constants, and a test ties
  `cooldown.default-days` of `.github/dependabot.yml` to `ACTION_RELEASE_AGE`; a changed workflow
  file gets a reason of its own; the names `pinJudge`, `PinJudgment`, `actionYamlOf`,
  `commitFault`, `repositoryOf` and `WORKFLOW_FOLDER` (9.2). Built in package 17, on main
  (8968198).
- D93. The pin move to 8968198, the coordinator's decisions, listed for the person: a calling
  repository's SECURITY.md does not carry honeyglass/actions' bullet "requests to GitHub follow no
  redirect", as it describes the programs of honeyglass/actions, whose SECURITY.md holds it; the
  callers' `.github/dependabot.yml` and SECURITY.md say "This repository holds no action.yml ...
  every action update waits for the person".
- D89. Package 17's questions 1 to 9, the coordinator's answers, listed for the person: no request
  to GitHub follows a redirect (a commit of its own); a used-up rate limit is kind `retry` for
  every caller (97a68b1, not yet pushed); `requestedTextOrMissing`, the raw GET whose 404 is an
  answer; the deadline checked before each request; `actions: ActionFacts` a required argument of
  `verdictOf`; `versionMove` in place of `edgeMove` (a31b7d3, not yet pushed); `releaseAgeOf`
  with its bound as a parameter; `ON_MAIN` exported; a compare that answers 404 waits; an action
  file lies outside `.github/workflows/`, a definition, which goes to the person as a possible
  narrowing (9.3).
- V1 of D58. How is a repository whose visibility changed noticed without a push?
  - Taken (the coordinator, inside the person's requirement, listed for the person): V1, the daily
    `find` job first checks that GitHub runs the workflow files of the repository's visibility
    and no other, and fails closed (section 11.4).
  - Not taken: V2 to V5 of section 11.10.

Decided by the coordinator alone on 2026-12-11 for D47, while the person is away, each the variant
of `actions-rule.md` section 11 that keeps the rules; the coordinator asks the looser variant on
the person's return, and each stays on the confirm list (9.3):

- D63. Does the Actions rule cover `action.yml` files alone, or workflow files too?
  - Taken: `action.yml` files alone (variant 1). The merge app gets no Workflows permission, and
    `merge/action.yml` is not changed.
  - Not taken: variant 2, workflow files too, with the Workflows permission for the merge app; it
    weakens SECURITY.md's "an update of a GitHub Action never merges without the person" for
    workflows and removes GitHub's expected refusal of a workflow change by the app.
- D64. How old must an action's release be?
  - Taken: 14 days (20160 minutes), and `cooldown.default-days: 14` for `github-actions` in
    `.github/dependabot.yml`.
  - Not taken: 3 days, as the cooldown is today.
- D65. What happens to an update of an action whose releases GitHub does not hold immutable?
  - Taken: it keeps waiting for the person; D19 is unchanged.
  - Not taken: variant 3, a merge 14 days after Dependabot's commit with a re-run by time, which
    changes D19.
- D66. Who moves the pins of honeyglass/actions in the other repositories?
  - Taken: a worker by hand, as today; section 7 of `actions-rule.md` is not designed further.
  - Not taken: Dependabot, by tags and releases of honeyglass/actions.
- D67. The names of `actions-rule.md` section 10.2 are used as proposed (9.2), with one change; the
  person did not see them.
  - Taken: `core/pin.ts` for the file of the property and the moves, as the planner recommended
    and 10.2 names as the alternative: in variant 1 it judges `action.yml` files alone, and
    `workflow` would stand beside package 16's `supply-check/core/workflows.ts`.
  - Not taken: `core/workflow.ts`.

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

Not built, the coordinator's names of 2026-12-11, not seen by the person (D20, D21; the person
renamed `rerun-state` to `rerun-active` with D36, which package 14 builds): for D10's own workflow
(3.6), `.github/workflows/dependabot-rerun-state.yml` (`name: dependabot-rerun-state`), the action
folder `dependabot-auto-merge/rerun-state/` with `action.yml` (`name:
dependabot-auto-merge-rerun-state`) and the script `rerun-state.sh`, and the job id `rerun-state`.
Searched in honeyglass/actions at e5c2f92: `rerun-state` 0 hits; the project uses `state` also for a
refusal's field and a check run's status (`ci/find.ts`, `ci/github.schema.ts`). For 2.6 and 2.7:
`allowedBy`, the field of an update that names the step that let it through (the project's word
"allow", as in `ALLOWED_UPDATES`), with the values `held-version`, `held-name`, `same-maintainers`,
`alias`, `consumer-move`, `release-age`; the module `ci/registry.ts` ("registry" as the supply check
uses it, the npm registry); `PackumentSchema` and `AttestationsSchema` ("packument" is npm's word
for a name's document); `NEW_NAME_RELEASE_AGE` = 20160 (minutes, as `minimumReleaseAge`); the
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

Proposed for package 16 (section 11; D59 and the coordinator's readings), not seen by the person
but D59's; searched on package 14's three commits without `dist/` and `plannings/`:

| Name | Where | What it names | Search |
| :-- | :-- | :-- | :-- |
| `dependabot-auto-merge/workflows/public/`, `.../private/` | folders | the workflow templates of each visibility | D59; `workflows/` stands only in `.github/workflows/`, the same meaning |
| `workflowHits` | `supply-check/core/workflows.ts` (new) | the hits of the Dependabot workflow files | D59; 0, after `lockfileHits`, `manifestHits` |
| "workflow template" | the hit reasons, README, SECURITY.md | a file of those folders | GitHub's word for a workflow file an organization offers to copy; "template" alone is the template of pnpm settings (`TEMPLATE`) |
| `WORKFLOWS` | `dependabot-auto-merge/core/reruns.ts` | the file names of each visibility | 0; after `AUTO_MERGE_WORKFLOW` |
| `workflowsFault` | `dependabot-auto-merge/core/reruns.ts` | the first reason the workflows do not fit the visibility, or none | 0; after `manifestFault`, `pullRequestFault` |
| `WorkflowSchema` | `dependabot-auto-merge/ci/github.schema.ts` | one workflow as GitHub answers it (`path`, `state`) | 0; after `WorkflowRunsSchema` |

Proposed for package 17 (D67, the names of `actions-rule.md` section 10.2, the coordinator's), not
seen by the person; searched by the design's planner in `dependabot-auto-merge/`,
`supply-check/` and `organization/`:

| Name | Where | What it names | Search |
| :-- | :-- | :-- | :-- |
| `ALLOWED_ACTIONS` | `core/verdict.ts` | the list of D47, each repository with its id | the form of `ALLOWED_UPDATES`, `ALLOWED_FILES` |
| `ALLOWED_USING` | `core/verdict.ts` | `node20`, `node24` | `using` is GitHub's key |
| `ACTION_RELEASE_AGE` | core | 20160 minutes | after `NEW_NAME_RELEASE_AGE`, the same number and unit |
| `ACTION_FILE` | core | the path pattern `(^\|/)action\.ya?ml$` | `ALLOWED_FILES` stays the npm kind's list; `WORKFLOW_FILE` belongs to variant 2 and is not built |
| `PinMove`, `pinMovesOf` | `core/pin.ts` (new) | one changed pin line; the moves of the changed files | "pin" as SECURITY.md uses it; "move" as `moveOf` |
| `ActionFacts`, `actionReadsOf`, `actionFactsOf` | `types.ts`, core, `ci/action.ts` (new) | what GitHub holds of each action version read; the reads; the reader | after `RegistryFacts`, `registryReadsOf`, `registryFactsOf` |
| `publishedAt`, `releaseAge`, and `sha`, `version`, `from`, `to`, `name` | fields | a release's time and age; a move | existing fields of the same meaning |
| `core/pin.ts`, `ci/action.ts`, `ci/action.schema.ts` | modules | the property and the moves; the reader; its schemas | D67: `core/pin.ts` in place of 10.2's `core/workflow.ts`, as in variant 1 it judges `action.yml` files alone and `workflow` would stand beside package 16's `supply-check/core/workflows.ts` |

Built in 11f, 11g and 11h (eac9a23, 18a6e74, 7925c8a), the coordinator's names, not seen by the
person: `PublisherRead` and `publisherReadsOf` (the versions of held names judged by their
publishers, `core/lockfile.ts` and `core/verdict.ts`), `PublisherSchema` and
`VersionManifestSchema` (`ci/registry.schema.ts`), the field `versionManifests` of
`RegistryFacts`, `headBranchFault` (the head branch's reason, which the check and the rerun path
share, `core/verdict.ts`), and the fields `headBranch`, `repository` and `headRepository` of
`PullRequest`. Module-private: `VERSION_MANIFESTS`, `VERSION_MANIFEST_BYTES`, `publishersOf`,
`versionManifestOf`, `publisherJudge`, `releaseAgeOf`, `nearestOf`, `CONFIGURATION`, `ACCOUNT`,
`BRANCH_PREFIX`.

Package 14's names, the coordinator's (its second review, L5), not seen by the person:
`PRIVATE`, the variable that carries `github.event.repository.private` into `rerun-active.sh`, and
`VisibilitySchema` in `ci/find.ts`, both after GitHub's field `private`; `listRefusal` for
`rightsOf` (D75), after `ageRefusal`; built in package 14. Package 15 built `assertSubquadratic`
for the timed test's helper (055f6b5).

Built in 11i (ed1cdfb), the coordinator's names, not seen by the person: `isSameSource`, the one
comparison of two sources (step 3 and the publisher rule); `ATTESTATIONS`, `ATTESTATIONS_BYTES`,
`PACKUMENT_BYTES` (was `ANSWER_BYTES`); `attestationsBoundRefusal`; `PublisherReads`, the publisher
rule's reads; `NO_VERSION_MANIFEST`; `sourceStartOf`, the start of a D79 reason; the fields
`isAttested` and the optional `repository` of a version manifest in `RegistryFacts`.

Built in package 16 (8a0baf4 to bf0c707, on main), the coordinator's, not seen by the person:
`requestedOrMissing` (`dependabot-auto-merge/ci/github.ts`), `isWorkflowFile` and `workflowHits`
(exported from the supply-check package), `workflowsFault` and `WorkflowSchema` of section 11;
`WORKFLOWS` moved to `supply-check/core/workflows.ts`; `OWNER_NAME`, now shared by both
programs; and after its review: `ACTION_WORKFLOWS` (the workflow file each action runs from),
`workflowYamlOf` (a workflow file's YAML, tags refused), `nodeFetch` (now exported),
`WORKFLOW_FOLDER`, `WORKFLOW_TEMPLATES`, `WORKFLOW_TEMPLATE_NAME`, `WORKFLOW_TEMPLATE_NAMES`,
`workflowTemplatesOf`, `PINNED_ACTION`, `DEPENDABOT_WORKFLOWS`, `rightsRefusal` (was
`listRefusal`), `NO_PIN`, `tagsIn`, `ANSWER_BYTES` (the supply check's GitHub reads, 10 MiB),
`workflowRefRefusal`, the step ids `merge__workflow_allowed` and `rerun__workflow_allowed`, and
the environment variable `WORKFLOW_REF`. Package 17 also names a `WORKFLOW_FOLDER` (D90), for the
same folder. Built in 13e (14f562f):
`timingOf`, exported from `ci/wait.ts`; `HOLDING` and `PENDING`, the statuses that move a private
holder and that wait after the attach. In package 17 (not yet pushed, D89):
`requestedTextOrMissing`, the raw GET whose 404 is an answer, beside package 16's
`requestedOrMissing`; `versionMove`, the new name of `edgeMove`; after its review (D90)
`pinJudge`, `PinJudgment`, `actionYamlOf`, `commitFault`, `repositoryOf` and `WORKFLOW_FOLDER`.

Proposed for package 13e (D77), the coordinator's, not seen by the person: the configuration name
`public: dependabot and secret scanning`, in the form `<scope>: <what>` of `dependabot: alerts and
security updates`; `setup`'s options `--interval-ms` and `--timeout-ms`, the words and form of
dependabot-auto-merge's `wait`; 13b's `WRITE_ONLY` again, as a definition: the request bodies'
fields the answer schema lacks.

Built in 13b and 13c (ccbdb2b, 01119c6), the coordinator's names, not seen by the person:
`ONLY_WITH_ACCESS`, the fields GitHub returns only to an organization with access, a definition
from GitHub's OpenAPI description, and `WRITE_REFUSED`, the next step of a refused write, both in
`organization/ci/configuration.ts`; `recommendedRefusal` and `hiddenRefusal` are module-private,
`recommended` and `hidden` local. 13b's `WRITE_ONLY` went with 13c.

Module-private helpers (`changesOf`, `textAt`, `movesOf`, `moveOf`, `edgeMove`, `pairedOf`,
`bestOf`, `withoutValues`, `lockfileAbove`, ...) and local constants (`ANSWER_BYTES`, `RAW_MEDIA`,
`REQUIRED`, ...) are local names; the person did not see them, and no reviewer judged each word.

### 9.3 Open decisions for the person

Open; nothing is built for them. Each with its variants, the one that keeps the rules first, and
the measured cost.

A view over all repositories that shows what failed or waits, and why, is the person's own todo,
outside this plan: the reason a pull request waits stands today only in the auto-merge job's
output.

- D78. A public repository made private keeps the public configuration, with Secret Protection
  `enabled`, until `setup` runs again and attaches the first configuration to it (D77, variant
  A2). In between, GitHub's docs say Advanced Security features are disabled for a private
  repository without a license; what happens with metered billing for Secret Protection is not
  stated (the organization's committers read 0, none purchased). Variants: accept the gap, noticed
  at the next run; a scheduled check that reads the attachments and fails when a private
  repository holds the public configuration (a new secret with `read:org` in a workflow, a new
  right; a later package).
- D80. honeyglass/actions, a public repository, names two private repositories outside
  `plannings/`: one in 76 lines, one in 5 (in `ci.yml`, `TODO.md`, `claude/plugin-validate` and
  tests). Older than this work; found by the coordinator. Variants: replace the names by a
  neutral word or a fixture, in a package of its own; leave them, as the person chose to name
  them there.
- D53. Can a security update that is blocked, as blog's four alerts are (D52), be fixed by
  automation? The person's words: "ist das was, was automatisiert gemacht werden kann?" Raised on
  2026-12-11, not planned, nothing measured. What stands today: Dependabot opens the security update
  itself once a package that depends on the vulnerable one releases a version whose range admits
  the fix, and the rule of 2.6 then judges it as any update; the alert stays visible meanwhile. An
  override is refused (D52). Nothing else is designed.

Open after D56, nothing decided:

- D61. Does the `rerun` job need `pull-requests: read` in a public repository? It lists the open
  pull requests, the same public read as D56's, and holds the right in both files of package 14.
  Untried: a trial needs a job under `actions: write` alone, and that job re-runs. Variants: try it
  and drop the right where it works (the least right; a trial and a change of both workflow
  templates, so a pin move); keep it (as package 14 builds it).
- D76. Does `find` read a non-empty pull request list with `Metadata: read` alone (D56)? The trial
  48812704100 measured `find-reruns` on an empty list only: no pull request of honeyglass/utils was
  open, so it made one request and read no run list (package 14's second review, L3). If GitHub
  answered such a token an empty list in place of a refusal, `find` would pass every day with
  nothing to re-run. Read by the coordinator today without any token: GitHub serves the non-empty
  list of a public repository (honeyglass/actions, pull request 6). The first `find` run beside an
  open Dependabot pull request shows the rest. Variants: keep D56 and read that run (no cost, and
  until then the re-runs of a public repository rest on the reading without a token); give a
  public `find` `pull-requests: read` back until the run shows it (a right again, and a change of
  the public workflow template). Still open: no `find` has run beside an open Dependabot pull
  request yet.
- D84. A workflow file with a YAML anchor, alias, merge key or explicit tag (package 16's review,
  L1) fails the supply check in every repository once its supply-check pin moves past package 16,
  as the check cannot tell what such a file runs (none holds one today). Variants: as built
  (closed; a repository that wants one asks first); read anchors and aliases as `yaml` resolves
  them, at the cost of a second YAML reading beside `yamlOf`.
- D85. A private repository that holds `dependabot-auto-merge.yml` alone is refused once its
  supply-check pin moves past package 16, as the private workflow templates hold two files; the
  private `dependabot-rerun.yml` costs runner minutes there (3.7). Variants: as built (both files);
  a third template folder for a private repository without re-runs (a new name, and V1 then has a
  set of names per kind of repository).

- D87, beside D76. V1 reads GitHub's record of a workflow, which stays `active` for a file the
  default branch no longer holds: seen in one public repository for two trial files (package 16's
  review, M2). So V1 may pass for a file that is gone. Variants: a read of the file's contents
  (`contents: read` in the private workflow template, and a trial under `permissions: {}` for a
  public one); `disabled_manually` as an exit when a file is removed; accept, as A sees a missing
  file at the next push. Shown by GitHub in utils right after the pin move: the file deleted from
  main, `dependabot-rerun-state.yml`, has no record any more, and oriko, adx and blog hold none
  either; the two trial files that only ever stood on a branch (`trial-find-permissions.yml`,
  `trial-rerun-state-permissions.yml`) still stand as `active`.
- D88. The merge app's key is a Dependabot secret of the organization, so any workflow that a
  Dependabot event starts can read it, not only the merge job. Raised by package 16's review; only
  the person changes what the key is shared with. Variants: as now, held by the workflow
  templates and package 16's check of the workflow files (only the merge job names the secrets);
  an environment with the key and a rule on which branch or workflow may use it, if GitHub offers
  one for Dependabot's runs (not verified).
- D91. On a pull request GitHub runs the head's version of a file under a workflow template's
  name, and A judges that version only in the same pull request's CI, after it ran (package 16).
  What limits it today: the ruleset `dependabot: only Dependabot` (D28), so no one else pushes to
  Dependabot's branches; a fork's pull request gets no secret; an update of an action in a
  workflow file waits for the person (D63). Variants: accept, as these hold it; a check before
  the run, which GitHub offers only through settings the organization's plan may not have (not
  verified).
- D92. `github.workflow_ref` inside a composite action: the guard of D86 reads it in each action.
  Shown by GitHub for `check` and `rerun-active` (blog's pull request 29, D86); not yet run for
  `merge`, `find-reruns` and `rerun`. A wrong reading fails closed, as the action then refuses
  (kind `fix`, exit 2, before any request). Nothing to decide unless such a run fails.
- D94. blog's pull request 29, the first real pull request on the new pins (Dependabot, wrangler
  4.171.1 → 4.172.0 in `/deploy`), waits. The verdict, word for word: `no merge, left to the
  person: "miniflare@5.20261207.0" starts to depend on "@cloudflare/workers-types" 5.20261207.1 in
  "deploy/pnpm-lock.yaml", a new name of other maintainers, public for 4 days; it merges from 14
  days on, with a later pull request`. The new name carries a dated version, and miniflare seems
  to pin the version of its release day, so each weekly wrangler pull request would bring a
  version younger than 14 days, and the name stays new until one pull request merges. If that
  holds, wrangler in blog's `/deploy` never merges by itself until the person merges once. Not
  decided, nothing changed. Variants: the person merges once; another rule for this case, which
  widens what merges without the person and is theirs to decide.

Still open after the pin move, read by the coordinator on 2026-12-11:

- The first scheduled run of `dependabot-rerun.yml` on the new pins, at 05:17 UTC: it shows V1 and
  the guard of `find-reruns` and `rerun`. No pull request was open in utils, oriko, adx, blog or
  skills right after the pushes, so neither has run yet. Starting `dependabot-rerun.yml` by hand
  (`workflow_dispatch`) would show the guard at once; that is the person's call, not done.
- Every case in a private repository (3.7).
- Package 8: honeyglass/actions has no auto-merge workflow, so nothing merges its pull request 7,
  the first real case of package 17's `action.yml` rule; the person installs the app there.

Smaller points for the person, nothing decided:

- `organization setup` does not read back its two writes of the Actions permissions (the workflow
  token's default and pull requests by GitHub Actions); 13e's review named it.
- Package 17 defines an action file as one outside `.github/workflows/` (D89), a definition that
  may narrow what the rule judges; the person sees it.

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
review), D44 to D46 (the texts of the rollout), D48 (the lists of package 12's review), D51
(the form of D25 and D50 in package 11f), D55 (the grammar of a trusted publisher's
configuration), D59 (the names of section 11, and "workflow template" in its hit reasons), D60
(a repository with none of the files, read as "no file runs these actions"), V1 of D58 (the daily
check of visibility), D62 (the README links the workflow templates), and for D47, decided while the
person is away: D63 (`action.yml` files alone; the person can still take variant 2, workflow files
with the Workflows permission for the merge app), D64 (14 days and a cooldown of 14; or 3 days),
D65 (releases GitHub does not hold immutable keep waiting; or variant 3, which changes D19), D66
(the pins of honeyglass/actions by hand; or section 7 designed), D67 (the names of package 17,
`core/pin.ts` among them), D69 (the fields `setup` may leave out, and the half taken back after
run 2), D70 (the twelve features sent as `disabled`), D72 (a held name's version that lost its
provenance marker waits), D73 (`repository` left out when not read), D74 (a head branch under
`dependabot/` of the repository itself, the rerun path included) and the names of packages 13b and
13c (9.2), D75 (package 14's second review), the names of package 14 (9.2), D77 (package 13e's
design), D79 (11i's review, which changes D72), D81 (11i's bounds, 300 attestations among them),
D82 (13e's review, which changes D77), D83 (package 16's build), D86 (package 16's review), D89
(package 17's questions), D90 (package 17's review) and D93 (the pin move's two texts). Nothing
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
| 4 | The person runs `organization setup` | the organization | done: run 4 passed from 13d (37fc693) and run 5 from 13e (14f562f), each exit 0, after runs 1 to 3 were refused by GitHub at the configuration (7.4); 310470 is the default for new private and internal repositories, 310540 for new public ones and attached to the six public repositories; the ruleset `dependabot: only Dependabot` (id 29298892) holds Dependabot's app as its one bypass; all five runs of D68 used; trial 4 follows: a new repository, and Dependabot's next push |
| 13e | D71 (the person's), D77: a second configuration for public repositories with secret scanning and push protection, attached to every public repository | honeyglass/actions, then run 5 of D68 | done: 14f562f, `feat(organization): scan public repositories for secrets`, CI green (run 48853638393, attempt 1); review (0 high, 2 medium, 4 low) fixed by D82; run 5 passed from it; its docs e022e71, `docs(organization): say what a run showed for the public configuration` (CI run 48854956585) |
| 5 | Pins of `check`, `merge`, `find-reruns`, `rerun`; `dependabot-rerun.yml`; SECURITY.md | honeyglass/utils | done: 38b1c62, pins 2ecfb59, CI green; again in the rollout: dceb5a3, the five pins at 4e2d61f, then 9342480, the pins at 8031f29, CI green |
| 6 | The template | the repository that holds make-repo | open: at 8031f29 or later, after trials 1 and 2 |
| 7a | blog, oriko, adx, one commit each | three public repositories | oriko e490877 then c6a47e5, adx 3a36fcd then 5a5bb51 done, pins at 8031f29, CI green, all four workflows `active`; blog done: 8d5dcb2, pins at 8031f29, run 48777098972 green with its deployment, all four workflows `active` |
| 7b | The four private repositories with auto-merge | four private repositories | open: at 8031f29 or later, once jobs run there again (3.7) |
| 7c | The pin move of packages 14, 16 and 17 (11.9): the supply-check pins, the Dependabot pins at one commit, the workflow templates' files and the sentences of 11.7 and 12.4 | utils, oriko, adx, blog | done at X = 8968198, each on main with CI green, attempt 1: utils 83fc5ad (run 48888646959), oriko faaaefd (run 48888799600), adx ef6a4ab (run 48889896966), blog 03f95c9 (run 48890482230; the push the person's "ja" covered; its deploy job ran, the site's content unchanged); `cooldown.default-days: 14` for actions in each; no caller holds an `action.yml`; every honeyglass/actions pin is X, no old id and no `dependabot-rerun-state.yml` left; D93 |
| 8 | honeyglass/actions and honeyglass/skills get auto-merge and the rerun workflow; the person installs the app, adds both to the secrets' `--repos` and runs `setup` with `checks (ubuntu-latest)`, `plugin-validate (ubuntu-latest)` and with `checks (ubuntu-latest)`, `skill` | two public repositories | open: waits for the person, who installs the app, adds both to the secrets and runs `setup` |
| 9 | The private repository's CI covers every lockfile and runs the supply check, then auto-merge | a private repository | open: waits for jobs to run there again (3.7) |
| 10 | Trials 3 to 7 | utils, a public test repository if the person agrees | open: trials 1 to 3 wait for a Dependabot pull request in a public repository (or a test repository the person agrees to); trial 4 for package 4; trial 5 can start, 2b is done |
| 11a | The rule of 2.6 in the core: `core/lockfile.ts`, `core/verdict.ts`, `types.ts`, `index.ts`, the merge line, the README's paragraphs on what merges and its WARNING; the tests of 2.8 with the registry's facts passed in | honeyglass/actions | done: b62da88, after its review; all six steps, D29 to D33; 41 waits over the 105, equal to the planner's judge |
| 11b | The registry reads of 2.7 and the two passes: `ci/registry.ts`, its schemas, `ci/check.ts`, `check/action.yml`; the tests of 2.8 for the reads | honeyglass/actions | done: f4adf17, on 5f57c22; review 0 high, 2 medium, 8 low; 857 tests; the 105 unchanged at 41 waits |
| 11c | D15: `advanced_security` sent as `disabled` and checked in the read-back: `organization/ci/configuration.ts`, `organization/README.md`, `tests/api/organization.api.spec.ts`, SECURITY.md (the organization's settings) | honeyglass/actions | done: a4e320a, CI green (run 48735317209) |
| 11d | D16: a 409 is kind `retry` for every caller: `statusRefusal` in `dependabot-auto-merge/ci/github.ts`; a test through the configuration's update in `tests/api/organization.api.spec.ts` (no test pins a 409's kind today) | honeyglass/actions | done: ae59712, with 2b; its tests also pin a 409 on the contents GET and the ruleset POST |
| 11e | D38: a direct dependency's move waits when the old or the new version is a prerelease (`isReleaseMove`, `isRelease` in `core/lockfile.ts`, the reason of 2.6, the README); D39: honeyglass/actions' SECURITY.md bullet on what the merge app may merge; the tests of 2.8 | honeyglass/actions | done: 5f57c22, on f1ed5b7; review 0 high, 1 medium, 4 low; 804 tests; the 105 unchanged at 41 waits |
| 12 | The first page of rulesets in `organization/ci/setup.ts:44`, refused when full as the configuration list is; TODO #11's progress; the copy of this plan in `plannings/`; `automation.md` stays outside the repository, as it names private repositories | honeyglass/actions | done: 881d963 and 8031f29 on 4e2d61f, review 0 high, 0 medium, 5 low, 865 tests, CI green (run 48771675741); this plan copy and TODO #11's progress with its commit |
| 13 | D28: an organization ruleset that lets only Dependabot update `dependabot/**`, written by `organization setup`; its first step checks whether GitHub allows Dependabot as the only bypass actor | honeyglass/actions | done: 836bece, CI green (run 48818755075); written for honeyglass by run 4 of `setup` (package 4) (the ruleset with `creation` and `update`, written last; the read-back with GitHub's own top-level fields as a definition; `rulesetsOf({ merge, dependabot })`; 887 tests); its SECURITY.md names `setup`'s list checks (D49); TODO.md #12 holds the person's steps in two rounds (bf71dea) |
| 13b | A fix of the code security configuration step of `organization setup` | honeyglass/actions | done: ccbdb2b, `fix(organization): leave out reachability GitHub does not return`, CI green (run 48826697212); reviewed (0 high, 2 medium, 4 low), amended by D69 |
| 13c | `setup` sends neither `code_security` nor `secret_protection` beside `advanced_security: disabled`, after run 2's 400 (D69) | honeyglass/actions | done: 01119c6, `fix(organization): send no code_security or secret_protection`, review 0 high, 1 medium, 2 low (texts, fixed), CI green (run 48829209539) |
| 13d | `setup` sends the twelve features of run 3's 422 as `disabled`, keeping D15 (D70) | honeyglass/actions | done: 37fc693, `fix(organization): disable the features of the two paid products`, review 0 high, 1 medium, 2 low (texts), CI green (run 48831711940); run 4 passed from it |
| 11f | D25, D50, D51, D54, D55: a held name's new version from a new publisher waits 14 days; the publishers read by version manifests | honeyglass/actions | done: eac9a23, `feat(dependabot-auto-merge)!: hold a new publisher's version for 14 days`, CI green (run 48833918912, with 11g and 11h); the coordinator's checks pass (954 tests); acceptance 105, 55 wait, 0 differ, 0 refused; it holds the fixes of its review on 491f39f (0 high, 2 medium, 6 low): an account name by npm's account-name grammar, the same-publisher branch tied to the lockfile's integrity of the new and the matched held version, "version manifest" as the word for the registry's per-version document, the wait reason saying "publisher" |
| 11g | D40: when the consumer's version has provenance, a new name needs it from the same repository | honeyglass/actions | done: 18a6e74, `fix(dependabot-auto-merge): require provenance where the consumer has it`; every version a read names gets its attestations requested, marked or not; reviewed (0 high, 1 medium, 5 low): L1 to L5 fixed in the commit (D73), M1 becomes 11i (D72); the coordinator's checks pass (974 tests); acceptance 105, 55 wait, 0 differ |
| 11h | D74: the check, and the rerun path, admit only a head branch under `dependabot/` of the repository itself | honeyglass/actions | done: 7925c8a, `fix(dependabot-auto-merge)!: merge only from branches under dependabot/`; reviewed (0 high, 0 medium, 4 low), all fixed in the commit, L4 among them (the rerun path); one predicate, `headBranchFault`; the coordinator's checks pass (992 tests); acceptance 105, 55 wait, 0 differ, 0 refused |
| 11i | D72: a held name's new version without the provenance marker its matched held version has waits 14 days (11g's review, M1) | honeyglass/actions | done: ed1cdfb, `fix(dependabot-auto-merge)!: require held versions' provenance source`, CI green (run 48845182198, attempt 1); D79's one rule, bounds by D81; measured: no new wait over the 105, at most 252 attestations; acceptance 105, 55 wait, 0 differ, 0 refused |
| 14 | D35 and D36: the README's two blocks of the sign's workflow (public `permissions: {}`, private `actions: read`) and the rename to `rerun-active` | honeyglass/actions, then a pin move | done: 54361d1 (the rename), 318cbaa (`rerun-active` in public repositories alone, without a right), 3727f71 (`find` without rights in public repositories, D56), CI green (run 48836696210); its second review's fixes by D75 in them; D76 open for the person; its README shows a `dependabot-rerun.yml` for each visibility and `dependabot-rerun-active.yml` for public repositories alone; the pin move waits for package 16 (11.9) |
| 15 | D37: the timed test of TODO #9 measures growth between two sizes, with a proof both ways; TODO #9 ticked in its commit | honeyglass/actions | done: 055f6b5, CI green on ubuntu-latest (run 48837157965, first attempt, the checks job 1 min 43 s); TODO #9 ticked; review (1 high, 1 medium, 3 low) all fixed, the high one a thread's CPU time on Linux in ticks of about 1 ms |
| 16 | D57, D58: section 11's variant A in the supply check, and V1, the daily check of visibility in `find-reruns` | honeyglass/actions, then a pin move | done: four commits on e022e71, CI green (run 48871429903, attempt 1): 8a0baf4 `feat(supply-check)!: hold Dependabot workflows to the workflow templates`, 6c5a0c8 `feat(dependabot-auto-merge)!: check the visibility's workflows daily`, 90c8cb3 `fix(dependabot-auto-merge): refuse repository names of dots alone`, bf0c707 `feat(dependabot-auto-merge)!: refuse actions run from other workflows`; review (0 high, 2 medium, 7 low); D83, D86; D84, D85, D87, D88, D91 and D92 for the person; its pin move is 7c (11.9) |
| 17 | D47 with D63 to D67: the Actions rule of section 12 in variant 1, `action.yml` files alone, with `ALLOWED_ACTIONS` of five; `cooldown.default-days: 14` for `github-actions` | honeyglass/actions; each repository's cooldown and SECURITY.md at its next pin move | done: 77ca125, 0a55ded, 39d3d22, 0c8c27e, 8968198 on bf0c707, CI green (run 48885755659, attempt 1); the coordinator's tests 1261, 1261, 1265, 1270 and 1356, each all passing; acceptance 105, 55 wait, 0 differ, 0 refused; review (0 high, 0 medium, 9 low) fixed; D89, D90; it merges nothing before package 8 gives honeyglass/actions its auto-merge workflow (pull request 7 waits) |

The landing order from 2026-12-11 evening: 11i and 13e (done), 16, 17.

The state on 2026-12-11: 11c, 11d, 2b, 11a, 11e and 11b are done (11a on main as b62da88, CI green;
11e as 5f57c22; 11b as f4adf17); package 12 is done, 881d963 and 8031f29, CI green. The rollout to
the public repositories is done for utils, oriko, adx and blog, with the pins at 8031f29 (below).
Open after this commit: package 4 (`organization setup`, by D68 also the coordinator), 6 (the
template, after trials 1 and 2), 7b and 9 (the private repositories, once jobs run there), 8
(honeyglass/actions and honeyglass/skills: the person's app, secrets and `setup`), 10 (the
trials), and the decisions of 9.3 with its confirm-at-the-end list. Each package rebuilds `dist/`
for its own sources; after a rebase, `dist/` is rebuilt, as `pnpm test` compares it with a fresh
build.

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
48772251879), CI green in each; blog took the same pins with its rollout commit, 8d5dcb2. Why:
package 12's fix of the wait (D48) reaches a repository only through its `check` pin, and a
repository on 4e2d61f would judge a cut list of check runs as before. 881d963 changes the program
`organization`, which no repository pins. A repository that moves later takes 8031f29 or a later
commit as the rollout's commit.

Each package that changes a security measure changes SECURITY.md in the same commit: package 3
the organization's settings (done); 11c the organization's settings; 2b and the rollout each
repository's bullets.

## 11. The Dependabot workflow files in CI (D57, D58; package 16)

Decided on 2026-12-11. D57, the person's ("ja, entwerfen"): the planner designs how CI itself
checks that a repository's Dependabot workflow files equal honeyglass/actions' workflow templates.
D58, the person's: variant A, with the requirement that a repository turning public is noticed
("ja aber wie gesagt wenn jeman public geht muss uns das auffallen falls es vergessen wird"); V1
meets the requirement, the coordinator's choice inside it, listed for the person. D59, the names,
and D60, the coordinator's, are on the person's list. Package 16 builds A and V1 from this section;
its worker started on 3727f71, as it rests on package 14's files, on main since then: the rename to
`rerun-active`, a `dependabot-rerun.yml` for each visibility with a public repository's `find`
without rights (D56), and `dependabot-rerun-active.yml` in public repositories alone. Built on
055f6b5, not yet pushed (A 7739a22, V1 3fb19d1, and a third commit; section 10), with the
coordinator's decisions of D83; D84 and D85 are open for the person.

### 11.1 The problem

After package 14 a public repository holds three Dependabot workflow files:
`dependabot-auto-merge.yml`, `dependabot-rerun.yml` with `find` under `permissions: {}`, and
`dependabot-rerun-active.yml`. A private repository holds two: `dependabot-auto-merge.yml`, and
`dependabot-rerun.yml` with `find` under `actions: read` and `pull-requests: read`. Each must equal
honeyglass/actions' file for its visibility at the commit it pins, rights and pins included. Today
only the coordinator's helper compares them, by hand at a rollout. Nothing in CI sees a widened
right, a public repository with the private `dependabot-rerun.yml` (package 14's WARNING), a
leftover file (as `dependabot-rerun-state.yml` after D36), a missing file, or pins at two commits.
Nothing at all sees a private repository made public: it lacks `dependabot-rerun-active.yml`, so
GitHub turning its rerun workflow off after 60 days without activity goes unseen, and a quiet
repository may get no push or pull request for months.

### 11.2 The workflow templates in honeyglass/actions

- `dependabot-auto-merge/workflows/public/` holds `dependabot-auto-merge.yml`,
  `dependabot-rerun.yml` and `dependabot-rerun-active.yml`; `dependabot-auto-merge/workflows/private/`
  holds `dependabot-auto-merge.yml` and `dependabot-rerun.yml`. Each file is the text of package
  14's README block of that name and visibility, `<commit>` where the pin goes;
  `dependabot-auto-merge.yml` is the same text in both folders.
- dependabot-auto-merge's README keeps its text and replaces each YAML block by a link to its file,
  so each text stands in one place. Not taken: the blocks stay beside the files, with a test that
  each equals its file byte for byte (the earlier text of this section); it keeps a second copy
  and a test to hold it equal.
- The files fall under `prettier --check .` in honeyglass/actions' CI, so a caller copies the
  formatted text, as it copies the README blocks today.
- Dependabot does not open them: honeyglass/actions' `.github/dependabot.yml` names `/` (the
  `.github/workflows` folder) and five action folders, none of them this one (not verified beyond
  the configuration's text).
- Tests hold three rules of the folders (11.6): every `uses` of `honeyglass/actions/` in a file ends
  in `@<commit>`; V1's `WORKFLOWS` names exactly each folder's files; the two folders hold different
  names, as V1 sees a change of visibility by the names alone.

### 11.3 A: the check in the supply check (`workflowHits`)

Where: the supply check's `check` mode, called from `trackedHits` (`supply-check/ci/tracked.ts`),
in CI alone. `supplyHits`, which a commit tool calls with `formOnly`, and the modes
`staged` and `links` stay as they are. The supply check runs in every repository's CI, in a
required job, with the job's read-only token, and already asks GitHub's API whether a pin lies on a
source's main (`supply-check/core/github.ts`); a step of its own would be a second place for the
same kind of check.

What it reads, in order; each step runs only when the one before passed:

1. The workflow files: every top-level entry of `.github/workflows/` in the index whose name,
   lower-cased, ends in `.yml` or `.yaml`, as GitHub runs both, with its bytes as the index holds
   them. Lower-cased, as reading more files only refuses more.
2. Which of them run the Dependabot actions: each file is read with `yamlOf`
   (`supply-check/core/parse.ts`, the supply check's one YAML reader), and runs them when a string
   value of its document, lower-cased, contains `honeyglass/actions/dependabot-auto-merge/`. The
   parsed values decide, not the text, so an escape in a quoted string names the action as GitHub
   reads it; GitHub resolves an owner and a repository regardless of case. A file `yamlOf`
   refuses is a hit, whose reason names a workflow file (`yamlOf`'s reasons name pnpm).
   When no file runs them, the check reads nothing and passes (D60). D60 says "none of the three
   files"; this reads it as "no file runs these actions", as a file under a template's name that
   runs none of them runs nothing a template covers. The literal reading would need the names
   without a read: a second list of them in the supply check.
3. The pin X: every value of those files that contains `honeyglass/actions/` has the form
   `honeyglass/actions/<path>@<40 lower-case hex digits>`, and all name one commit X. Else a hit,
   and no read.
4. The visibility: `GET /repos/{GITHUB_REPOSITORY}` with the job's token, its field `visibility`,
   an allow-list of `public` and `private`; an `internal` repository is refused. The name is the
   runner's `GITHUB_REPOSITORY`, which a workflow cannot override (GitHub's docs on default
   variables; not tried), checked by the owner/name grammar before it goes into the URL; when it
   is missing, the check refuses. Not the input `repository`, which selects the exceptions and
   which a caller may set.
5. X on main: the compare `main...X` of honeyglass/actions, as the supply check reads it for a git
   source (`ON_MAIN`: `identical`, `behind`). A 404 or another status is the hit
   `offMain('honeyglass/actions')`.
6. The folder: `GET /repos/honeyglass/actions/contents/dependabot-auto-merge/workflows/{visibility}?ref=X`.
   Every entry must be of type `file`, with a name of the grammar `^[a-z0-9-]+\.yml$`, before the
   name goes into a URL; else the check refuses. A 404 is a hit: honeyglass/actions at X holds no
   workflow templates (a commit before package 16), so the pins move to one that does.
7. Each file of the folder, raw (`Accept: application/vnd.github.raw`), at X.

The hits, each a `SupplyHit` with the file's path and field `''`; the worker writes the texts in
the style of `core/reasons.ts`:

- missing: each name of the folder that `.github/workflows/` lacks;
- differs: each file of that name whose bytes differ from the folder's file with every `<commit>`
  replaced by X (a widened right, a changed comment, CRLF line ends, the other visibility's
  `dependabot-rerun.yml`);
- not a workflow template: each file of step 2 whose name the folder lacks (a leftover, a `.yaml`
  twin, a renamed copy, `dependabot-rerun-active.yml` in a private repository, a `ci.yml` that runs
  `dependabot-auto-merge/check`).

Every text names the folder and X. None says "template" alone, which in the supply check names
the template of pnpm settings (`TEMPLATE`, `UNKNOWN_SETTING`); they say "workflow template".

Each read fails closed as the compare does: `FETCH_MS` (30 s) each; a limit or a 5xx is kind
`retry`, any other answer kind `ask`; CI is re-run. Six reads per run in a public repository, five
in a private one, none in a repository without these files. No new right: `contents: read` reads
the repository's own metadata and honeyglass/actions' public contents.

A checks at each push and pull request, so it sees a change of visibility only at the next one.

### 11.4 V1: the daily check in `find-reruns`

Where: `found` in `dependabot-auto-merge/ci/find.ts`, before it reads the open pull requests; the
judgment is a pure function in `core/reruns.ts`.

1. The visibility: `GET /repos/{repository}`, read once a run. Package 14's `VisibilitySchema`
   reads `private`; package 16 makes it read `visibility`, `public` or `private`, as A does, so
   both read one field. Package 14's `rightsOf` then takes the value read here instead of reading
   it a second time.
2. `WORKFLOWS` in `core/reruns.ts`, beside `AUTO_MERGE_WORKFLOW`: the file names of each
   visibility, `public` the three, `private` the two, held as code and kept equal to the folders by
   a test (11.6). A test, not a read of the folder at run time: the program runs from `dist/`, at
   another depth than its source, and the action would have to pass its own folder's path.
3. For each name of `WORKFLOWS[visibility]`: `GET /repos/{repository}/actions/workflows/{name}`
   must answer 200 with `path` `.github/workflows/{name}` and `state` `active`. For each name that
   only the other visibility holds (in a private repository `dependabot-rerun-active.yml`): 404, or
   200 with `state` `deleted`, an allow-list of two answers; which of them GitHub gives for a file
   deleted from the default branch is not verified.
4. On any other answer `found` refuses before any list, kind `ask`, state "Nothing was re-run.",
   and `rerun`, which needs `find`, is skipped that day. The refusal says:
   - for a missing name or a name that must not stand: the repository is {visibility}, and its
     Dependabot workflows are the files of `dependabot-auto-merge/workflows/{visibility}/` of
     honeyglass/actions at the commit they pin. In a private repository a 404 for a name that must
     stand also says that `find` may lack `actions: read`, which the private file gives; a public
     repository's text names no right, as package 14's `rightsOf` does;
   - for a state other than `active`: the state, and `gh workflow enable {name} -R {repository}`;
   - for a status other than 200 and 404: as `requested` refuses it (a 5xx and a 409 `retry`, else
     `ask`).

Rights: none new. A public repository's `find` holds none (D56); the single workflow read passed
under `permissions: {}` (D35's trial, run 48811821246), and a public repository's metadata is
public. A private repository's `find` holds `actions: read`. Cost: four requests in a job that
runs anyway, so no new job and no new runner minute. The longest time without notice: from the
change to the next daily run at 05:17 UTC plus GitHub's delay of a scheduled run (not verified,
trial 3), so about a day; GitHub tells the person who last changed the cron line that the run
failed (section 1). It fails closed: no re-run until the files fit.

V1 sees: a private repository made public (it lacks `dependabot-rerun-active.yml`); a public
repository made private (`dependabot-rerun-active.yml` stands, or every read answers 404 to the
public `find` without `actions: read`); a missing or turned-off file. It does not see a file's
content (A's, at the next push), nor a change of visibility if the two folders ever held the same
names, which a test of 11.6 keeps from happening.

### 11.5 The files a worker changes

In honeyglass/actions, A and V1 each in a commit of its own, each with its SECURITY.md sentences
(11.7) and `dist/` rebuilt:

- A: the two folders of 11.2 (new); dependabot-auto-merge's `README.md` (the blocks become links,
  the WARNING on the private `dependabot-rerun.yml`); `supply-check/core/workflows.ts` (new,
  `workflowHits`), `supply-check/core/github.ts` (the visibility, folder and file reads beside the
  compare), `supply-check/core/reasons.ts`, `supply-check/ci/tracked.ts`; `supply-check/README.md`
  (a paragraph); `tests/api/supplycheck.api.spec.ts`.
- V1: `dependabot-auto-merge/ci/find.ts`, `core/reruns.ts` (`WORKFLOWS`, `workflowsFault`),
  `ci/github.schema.ts` (`WorkflowSchema`: `path`, `state`); `find-reruns/action.yml`'s header
  (what the job reads); dependabot-auto-merge's `README.md` (the WARNING on a private repository
  made public); `tests/api/dependabotrerun.api.spec.ts`.

### 11.6 The tests, by case

A, in `tests/api/supplycheck.api.spec.ts` with a fake GitHub as the compare's tests have:

- Allowed: a public repository with the three files equal to the folder at X on main; a private one
  with the two; a repository without such files, with no request; a `ci.yml` that runs
  `honeyglass/actions/supply-check@…` alone, which is not one of them.
- Refused, each with a second case of the same cause:
  - a widened right (`find` with `actions: write`); second: the same file with CRLF line ends.
  - the other visibility's files: a public repository with the private `dependabot-rerun.yml`
    (differs) and no `dependabot-rerun-active.yml` (missing); second: a private repository with
    the public three.
  - a leftover: `dependabot-rerun-state.yml` that runs `rerun-state@X`; second:
    `dependabot-rerun-active.yaml` beside the `.yml`; further: `rerun-state.yml` without the
    prefix, `uses: HoneyGlass/Actions/dependabot-auto-merge/check@X` in `ci.yml`, the action
    named through an escape in a double-quoted string.
  - a missing file: a public repository without `dependabot-rerun.yml`; second: a private one
    without `dependabot-auto-merge.yml`.
  - the pins: two files at X and Y; second: one file at two commits; the form: `@v1`, a short id,
    upper-case hex.
  - X off main: the compare answers `diverged`; second: `ahead`, and a 404.
  - no workflow templates at X: the folder answers 404; second: an entry of type `dir` or
    `symlink`, a name outside the grammar.
  - the visibility: `internal`; second: no field; `GITHUB_REPOSITORY` unset or of another form.
  - a file `yamlOf` refuses: an anchor; second: a YAML error.
  - GitHub, for each of the four kinds of read: a 5xx and a limit `retry`; a 403 without a limit
    `ask`; no answer within `FETCH_MS` `retry`.

V1, in `tests/api/dependabotrerun.api.spec.ts` with its fake GitHub:

- Allowed: a public repository with the three names `active`; a private one with the two `active`
  and `dependabot-rerun-active.yml` 404; second: that name 200 `deleted`.
- Refused before any list (the fake gets no request for `/pulls`):
  - a public repository without `dependabot-rerun-active.yml` (a private repository made public);
    second: without `dependabot-auto-merge.yml`.
  - a private repository with `dependabot-rerun-active.yml` `active` (a public repository made
    private); second: every name 404, the public `find` without rights, whose text names
    `actions: read`. No public repository's text names a right.
  - a state `disabled_manually`; second: a state GitHub's list does not hold.
  - a `path` other than `.github/workflows/{name}`; second: the visibility `internal` or missing.

honeyglass/actions itself, in `tests/api/dependabotrerun.api.spec.ts`: `WORKFLOWS` equals the
names of each folder; the two folders' names differ; every `uses` of `honeyglass/actions/` in a
folder's file ends in `@<commit>`; the README links each file of both folders.

### 11.7 The texts

honeyglass/actions' SECURITY.md:

- In "No secrets.", the supply check's sentence becomes: "The supply check gets the job's
  read-only token alone, and only in `check` mode, to ask GitHub's API about a pinned commit, the
  repository's visibility, and honeyglass/actions' workflow templates at the commit its Dependabot
  workflows pin."
- A new bullet after the merge app's: "**A repository's Dependabot workflows are honeyglass/actions'
  workflow templates.** The supply check finds every workflow file in `.github/workflows/` that runs
  an action of `honeyglass/actions/dependabot-auto-merge/`. When there is one, the files must be
  exactly those of `dependabot-auto-merge/workflows/public/` or `.../private/`, by the visibility
  GitHub names for the repository, byte for byte, with every pin one commit that GitHub places on
  honeyglass/actions' main. So a widened right, the other visibility's file, a leftover, a missing
  file or pins at two commits fail the required job, and nothing merges with them. Once a day,
  before it reads any pull request, the rerun workflow's `find` job checks that GitHub runs the
  files of the repository's visibility and no other: a repository whose visibility changed fails
  that run within about a day, without a push, and gets no re-run until its files fit."

dependabot-auto-merge's README: package 14's WARNING after `dependabot-rerun.yml` ("… so it cannot
refuse the larger right") becomes "A public repository with the private `dependabot-rerun.yml`
fails the supply check at its next push or pull request, as the file is not the public workflow
template"; the WARNING after `dependabot-rerun-active.yml` ("… nothing shows when GitHub later
turns its rerun workflow off …") becomes "A private repository made public lacks this file; its
next daily `find` fails, names the public folder and re-runs nothing until the file stands."
Package 14's sentence that `find-reruns` asks for the visibility only after GitHub refuses a list
says that it reads the visibility first.

Each calling repository's SECURITY.md, at its pin move: the supply check's box adds "It also
requires the Dependabot workflows to be honeyglass/actions' workflow templates for this
repository's visibility, byte for byte, at one commit that GitHub places on honeyglass/actions'
main"; the rerun bullet adds "Before it reads any pull request, `find` checks that GitHub runs the
Dependabot workflows of this repository's visibility and no other, and fails otherwise, so a change
of visibility shows within a day."

### 11.8 What only a trial shows

- A: that a private repository's job token reads its own `visibility` and honeyglass/actions'
  contents at a commit (once jobs run there, 3.7); a red required job on a pull request that widens
  a right, in a public repository, on a branch of the person's; the reads' time on a runner; that a
  workflow cannot override `GITHUB_REPOSITORY`.
- V1: under `permissions: {}` in a public repository, `GET /repos/{repository}` and a 404 for a
  workflow that does not exist (D35's trial read only a 200); what GitHub answers for a workflow
  whose file was deleted from the default branch; a private repository's `find` with
  `actions: read` (3.7); a red daily run in a test repository whose visibility the person changes,
  if the person agrees to one.
- Both: GitHub's delay of a scheduled run (trial 3).

### 11.9 The pin move

A supply check at package 16 finds no workflow templates at a Dependabot pin before package 16 and
fails. So each repository moves, in one commit, the supply check's pins in `ci.yml` and its
Dependabot pins to commits at or after package 16, replaces its files by the workflow templates at
X, and adds the sentences of 11.7. Package 14's pin move and package 16's are then one commit per
repository, once package 16 is on main with green CI. A repository without these files, as
honeyglass/actions and honeyglass/skills before package 8, passes at any pin. The coordinator's
local helper that compared the files by hand is then no longer needed.

Done on 2026-12-11 (section 10, 7c): each of utils, oriko, adx and blog moved once for packages
14, 16 and 17, to X = 8968198, CI green in each; blog with the person's word. Shown by GitHub: the
supply check at X with its workflow-template check (A) passes in a caller's real CI (utils, run
48888646959, and the three others).

### 11.10 The variants, the rule-keeping one first

| variant | where the expected text comes from | keeps | costs | cannot see |
| :-- | :-- | :-- | :-- | :-- |
| A (taken, D58) | honeyglass/actions at the files' own pin X, read after the compare places X on main | one place for the check of files against honeyglass/actions' workflow templates; facts (visibility, on main) from GitHub; the names in honeyglass/actions, changed only by the person | six reads per run; two folders in honeyglass/actions; a supply-check pin move in each repository | below |
| B | the supply check's own code at its pin S, with X required to equal S | no read of the workflow templates | every Dependabot pin move moves the supply-check pins too, and back; not verified that a composite action's step knows its own commit (`GITHUB_ACTION_REF`) | as A |
| C | a step of its own, an action of `dependabot-auto-merge` at X carrying the workflow templates | no read of them | a second place for the same kind of check; a sixth pin in each `ci.yml`, which must equal X | as A |
| D | the auto-merge `check` job at X, refusing a merge while the files differ | checks where a merge is decided | sees only Dependabot's pull requests, never the person's pushes; adds nothing to A, as A's red required job already holds the merge app back | the person's pushes |
| E | a GitHub setting: an organization ruleset that requires a central workflow, or restricts file paths | GitHub enforces it | not verified for the organization's plan; acts on pull requests, and the person bypasses rulesets | the person's pushes |

For the person's requirement, beside V1 (taken): V2, the same check as a job of its own in
`dependabot-rerun.yml`, which keeps the re-runs going while the files are wrong, at about one
runner minute a day in each private repository (3.7); V3, a daily run of the supply check, at a
checkout and an install a day in each repository; V4, the person's `organization setup` listing
each repository's visibility and files, only when the person runs it; V5, a GitHub setting beside
any of them, by which only the organization's owners change a repository's visibility, which
limits who and notices nothing (not verified on the organization's plan).

What A and V1 cannot see: a change the person pushes to main is checked only by the CI run of that
push, after it, so a widened right acts until the person reads the red run; a repository setting
outside the files (secrets, the Actions settings); a workflow template at X that is itself wrong;
a YAML text GitHub reads otherwise than the `yaml` package does.

**Names.** D59, on the person's list, searched in honeyglass/actions at 51907de: the folders
`dependabot-auto-merge/workflows/public/` and `.../private/` (`workflows/` stands only in the paths
`.github/workflows/`, the same meaning; `public/` and `private/` 0); `workflowHits` (0; after
`lockfileHits`, `manifestHits`, `workspaceHits`); the hit reasons; the placeholder `<commit>`, as
the README writes it. New with this design, proposed, each 0 hits on package 14's three commits without
`dist/` and `plannings/`: `WORKFLOWS` (after `AUTO_MERGE_WORKFLOW`); `workflowsFault` (after
`manifestFault` and `pullRequestFault`, the first reason or none); `WorkflowSchema` (after
`WorkflowRunsSchema`); the module `supply-check/core/workflows.ts`; "workflow template", GitHub's
own word for a workflow file an organization offers to copy, as "template" alone is taken in the
supply check by the template of pnpm settings (`TEMPLATE`, `templates/repo`) and in `find.ts`, which
imports `TEMPLATE`. D59's reason text said "template" alone; it says "workflow template" now.

### 11.11 As built (package 16)

On main in four commits on e022e71, CI run 48871429903 green: 8a0baf4 (A), 6c5a0c8 (V1), 90c8cb3
(a repository name of dots alone refused) and bf0c707 (the guard of D86). Where the build differs
from 11.3 and 11.4, after the review (D83, D86):

- A counts a workflow file as a Dependabot workflow by its text or by its name: a file under any
  workflow template's name, of either visibility, in any letter case, must equal its template; one
  without a pin gets the hit `NO_PIN`. This narrows D60's reading of 11.3, step 2.
- The guard `ACTION_WORKFLOWS`: `check` and `merge` run only from `dependabot-auto-merge.yml`,
  `find-reruns` and `rerun` only from `dependabot-rerun.yml`, `rerun-active` only from
  `dependabot-rerun-active.yml`. Each `action.yml` passes `github.workflow_ref` as `WORKFLOW_REF`;
  the program refuses another workflow, kind `fix`, and the scripts exit 2, before any request.
  Whether GitHub fills `github.workflow_ref` inside a composite action as read is untried (D92).
- An explicit YAML tag in a workflow file is refused (`workflowYamlOf`), beside anchors, aliases
  and merge keys (D84).
- A 403 to a workflow record in a private repository names the rights the private template gives.
- The supply check's GitHub reads take at most 10 MiB an answer (`ANSWER_BYTES`).
- `WORKFLOWS` lives in `supply-check/core/workflows.ts`, and `OWNER_NAME` is shared by both
  programs.

Shown by GitHub after the pin move (7c): A passes in each caller's CI; `github.workflow_ref` is
set inside a composite action, seen for `check` and `rerun-active` (D92); each caller holds a new
`active` record of `dependabot-rerun-active.yml` and none of `dependabot-rerun-state.yml` (D87).

## 12. The Actions rule (D47; package 17)

Decided on 2026-12-11. D47, the person's: a strict rule by which a Dependabot update of a GitHub
Action merges by itself is designed and built. Its list, the person's: five actions of `actions/`.
D63 to D67, the coordinator's while the person is away, each the variant that keeps the rules:
`action.yml` files alone, 14 days, releases GitHub does not hold immutable wait, the pins of
honeyglass/actions by hand, the design's names. The design is `actions-rule.md` beside this plan;
it holds no private repository's name and goes into `plannings/` with this plan's copy. A worker
builds package 17 from this section and that file; its worker started on ed1cdfb, with 11h and
11i on main, as both change `core/verdict.ts`, `ci/check.ts`, `ci/github.ts` and `types.ts`. It
lands after 13e and 16. Where the two differ, this section holds.

### 12.1 What package 17 builds

`actions-rule.md` sections 2 (the rule), 3 (the list's form) and 5 (the token, the schemas, the
bounds, the refusals), in variant 1:

- A pull request is an npm update (every changed file is a `package.json` or `pnpm-lock.yaml`,
  judged as today) or an Actions update (every changed file is a modified `action.yml` or
  `action.yaml`, `ACTION_FILE`: `(^|/)action\.ya?ml$`). Anything else waits: a pull request with
  files of both kinds, and one that changes a workflow file under `.github/workflows/`. As no
  workflow file passes, the workflow the check runs in can never be among the changed files:
  variant 1 reads no `GITHUB_WORKFLOW_REF` and builds no `WORKFLOW_FILE`.
- The property of 2.1 in both views: the text (equal line counts, each changed line a pin line
  `<spaces>[- ]uses: <owner>/<repo>[/<path>]@<40 lower-case hex> # v<major>.<minor>.<patch>`, the
  part before `@` equal) and the documents (both texts read by `yamlOf` into one document each,
  equal once each step's `uses` is cut at `@`; a step's `uses` is `runs.steps[*].uses` of an
  `action.yml`; the changed step values exactly the changed lines).
- The moves of 2.2: the action stands on `ALLOWED_ACTIONS`, compared as written; the new version
  lies in `^old` and above it (a minor or a patch).
- The facts of 2.3, six reads per move with the job's token to `api.github.com`: the repository's
  `id` and `full_name` equal the list's; the tags `v<old>` and `v<new>` name the old and the new
  commit (an annotated tag resolved once); the new commit is `identical` or `behind` the
  repository's default branch; `runs.using` of the `action.yml` at the new commit stands on
  `ALLOWED_USING` (`node20`, `node24`); the release of `v<new>` has that `tag_name`, is no draft and
  no prerelease, is `immutable`, and `published_at` lies at least 20160 minutes
  (`ACTION_RELEASE_AGE`) before the check's clock, both finite, the publish time not after it.
- The two passes and the order of the reasons of 2.5, without the reason of the workflow the check
  runs in; the merge line of 2.5, such as `"actions/setup-node" 7.0.0 → 7.2.0 (minor, 8fccf15,
  immutable release, 38 days public)`.
- The reader of section 5: its schemas in `ci/action.schema.ts`; at most 10 distinct pairs of
  action and version, refused before the first request; at most 8 requests a move; `FETCH_MS`
  (30 s) a request, 10 minutes in all, 100 MiB an answer; a 404 for a tag ref, the release or the
  `action.yml` is a fact (the pull request waits, `merge=false`); a used-up rate limit and a 5xx are
  kind `retry`, every other failure kind `ask`, a move outside the pin grammar at the reader kind
  `bug`; a refusal writes no `merge=` line.

`ALLOWED_ACTIONS`, each entry written out, no owner wildcard; only the person adds to it:

| Repository | GitHub's id | Release immutable on 2026-12-11 |
| :-- | :-- | :-- |
| `actions/checkout` | 197814629 | no: its updates wait by the release fact |
| `actions/setup-node` | 189476904 | yes, v7.2.0 |
| `actions/upload-artifact` | 192625955 | no: waits |
| `actions/download-artifact` | 192626254 | no: waits |
| `actions/github-script` | 205262760 | no: waits |

Not on it: `actions/create-github-app-token` (642580244), which receives the merge app's key, and
every other action. Not built: variant 2 (workflow files, `merge/action.yml`'s
`permission-workflows: write`), variant 3 and `actions-rule.md` section 7.

What it merges at the start: only an update of `actions/setup-node` in an `action.yml` of
honeyglass/actions, once package 8 gives that repository its auto-merge workflow. The other
repositories pin their actions in workflow files, so their updates keep waiting for the person.
Measured in `actions-rule.md` section 8: 2 of the 12 pull requests that update an action change an
`action.yml`; at 14 days both waited for the age at their own time.

### 12.2 The files

In honeyglass/actions, one commit, its SECURITY.md in it (12.4):

- `dependabot-auto-merge/core/pin.ts` (new, D67): the property of 2.1 and the moves of 2.2, pure
  (`PinMove`, `pinMovesOf`).
- `dependabot-auto-merge/core/verdict.ts`: the two kinds, `ALLOWED_ACTIONS`, `ALLOWED_USING`,
  `ACTION_FILE`, `ACTION_RELEASE_AGE`, `actionReadsOf`, the second pass with the facts and the
  clock; the comment on `ALLOWED_FILES`, which stays the npm kind's list.
- `dependabot-auto-merge/types.ts`, `index.ts`: `ActionFacts`, the action member of `Update`, the
  exports.
- `dependabot-auto-merge/ci/action.ts` (new, `actionFactsOf`), `ci/action.schema.ts` (new).
- `dependabot-auto-merge/ci/check.ts`, `ci/index.ts`: the reads between the passes; the merge line.
- `dependabot-auto-merge/ci/github.ts`: a 403 or 429 with `x-ratelimit-remaining: 0` or
  `retry-after` is kind `retry`, as the supply check's `isLimited` decides; a read whose 404 is an
  answer. Package 16's V1 needs the same read: one implementation, built by the package that comes
  first.
- `dependabot-auto-merge/check/action.yml`: its head comment names the new reads.
- `dependabot-auto-merge/README.md`, `SECURITY.md`: 12.4.
- `.github/dependabot.yml`: `cooldown.default-days: 14` in the `github-actions` entry, and the
  comments of 12.4; the npm entry keeps 3.
- `tests/api/dependabotautomerge.api.spec.ts`: 12.5; `dist/` rebuilt.
- Not changed: `dependabot-auto-merge/merge/action.yml`, the rerun workflow, the npm rule.

In each other repository, at its next pin move: `cooldown.default-days: 14` with its comment in the
`github-actions` entry of `.github/dependabot.yml`, and the two sentences of 12.4 in its
SECURITY.md. Its action updates stand in workflow files and keep waiting, so there the cooldown
gives the person's click the same 14 days. The make-repo template (package 6) takes the same
cooldown.

### 12.3 What the worker checks before the build

Against the project's own checks, on the tree with 11h:

1. The supply check and the cooldown: the supply check reads no `.github/dependabot.yml`
   (`checkOf` in `supply-check/core/files.ts` reads `package.json`, `pnpm-workspace.yaml`,
   `pnpm-lock.yaml` and `.npmrc`, and refuses branch lockfiles, other manifest forms and pnpmfiles
   by name); no test pins a cooldown (searched on package 14's tree: only `.github/dependabot.yml`
   holds `default-days`); package 16's check reads `.github/workflows/` alone; the npm entry and
   `minimumReleaseAge` (4320) keep their three days, as `pnpm-workspace.yaml`'s comment says. The
   worker confirms each on its own tree.
2. `pnpm test` (the build compared with `dist/`, every API spec), `pnpm typecheck` (sources and
   tests), `pnpm format:check` (prettier over every file, the YAML too) and the supply check of the
   repository's own CI pass. The one-second timed test of TODO #9 may fail under load until
   package 15 is on main; a failure of that test alone is run once more.
3. The imports across packages: `yamlOf` from `supply-check/core/parse.ts` and `CompareSchema`
   from `supply-check/core/supply.schema.ts`, as `ci/find.ts` imports from
   `supply-check/core/template.ts`. `yamlOf`'s reasons name pnpm, so the Actions rule's wait reason
   names an action file.
4. The project's schema rule: schemas in a `<name>.schema.ts`, as `github.schema.ts` and
   `registry.schema.ts`.
5. Every npm test stays green unchanged, and the 105 pull requests of the coordinator's acceptance
   run give the same verdicts as before the package.
6. No private repository's name in code, tests, texts or the commit message.

### 12.4 The texts, variant 1

SECURITY.md of honeyglass/actions, in the bullet "The merge app merges only what the check of
dependabot-auto-merge lets through": its first sentence names both kinds (only `package.json` and
`pnpm-lock.yaml`, or only `action.yml` files), and after the npm sentences:

> The check also passes an update of a GitHub Action when the pull request changes only
> `action.yml` files, each only in lines that pin a step's action to a commit id with its
> version. The action's repository must stand on the check's list with GitHub's numeric id, as a
> name alone does not say whose repository it is, and only the person adds to that list. The move
> must be a minor or patch. For both versions the check reads GitHub: the tag of each version must
> name its commit, the new commit must lie on the repository's default branch, the action must be
> a JavaScript action at that commit, as a composite or Docker action can load code its commit id
> does not fix, and GitHub must hold the release immutable and have published it at least 14 days
> ago, as only an immutable release's tag cannot move, so only its publish time dates the commit.
> The 14 days are those a new package of other maintainers gets, because an action bundles its
> packages where the lockfile rule does not see them. Those reads are GET requests with the job's
> token to api.github.com alone, at most 10 versions, 8 requests each and 10 minutes in all.
> `actions/create-github-app-token` is not on the list: it receives the merge app's key, so its
> update waits for the person. An update in a workflow file always waits for the person: the
> workflow runs in the very CI that gates it, and the merge app holds no Workflows permission.

In "Dependabot moves the pins forward weekly": Dependabot proposes an action's release once it is
14 days old (`cooldown.default-days: 14`), the age the check requires before the merge app merges
one; an npm version keeps three days. In "Dependencies install frozen and three days late", the
last sentence: a `github:` dependency and an action are held by their commit id, and an action the
merge app merges also by its immutable release's 14 days.

README of dependabot-auto-merge: the first paragraph adds the second kind (only `action.yml` files
whose pins move by the Actions rule) and names among what waits "an update of a GitHub Action in a
workflow file or one the Actions rule does not let through"; the WARNING "An update of a GitHub
Action changes a workflow … never merges without the person" says that an update in a workflow
file never merges without the person, and that an `action.yml` merges by the Actions rule alone; a
paragraph beside the lockfile rule's names the rule, the list with its ids, the two `using`
values and why `actions/create-github-app-token` waits.

`.github/dependabot.yml`: the head comment's three days speak of npm versions; the `github-actions`
entry's comment says that an action's release waits 14 days, the age the check of
dependabot-auto-merge requires before the merge app merges an update of an `action.yml`.

Each other repository at its pin move: the same comment in its `.github/dependabot.yml`; in its
SECURITY.md the cooldown's 14 days for actions, and that an update of an action in its workflows
waits for the person.

### 12.5 The tests, by case

From `actions-rule.md` section 10.3 without variant 2's rows; each cause has an allowed case, a
refused case and a second refused case of the same cause:

| Cause | Allowed | Refused | Second case |
| :-- | :-- | :-- | :-- |
| the files | one modified `action.yml`; three in three folders | a `package.json` beside it | an added `action.yml`; a workflow under `.github/workflows/`; `.github/workflows/sub/x.yml` |
| the text | one pin line changes; three do | a changed `with:` line | a changed comment; a new line; CRLF on one line; a pin without its comment; `# v7` |
| the documents | a step's `uses` in a composite `action.yml` | a pin line inside a step's `run: \|` | a line of the pin form as an input's `default`; an anchor; two documents; a document nested past the stack |
| the same action | two lines at two old versions move to one new version | the repository's name changes on the line | the path below the repository changes |
| the list | `actions/setup-node`; each of the five | `actions/create-github-app-token` | a listed name under another owner; another case of letters |
| the move | 7.0.0 → 7.2.0; 7.1.0 → 7.1.1 | 7.2.0 → 8.0.0 | 0.3.1 → 0.4.0; 7.2.0 → 7.1.0; the same version at another commit |
| the repository | `id` and `full_name` as listed | another `id` | another `full_name`, as a renamed repository answers |
| the tags | a lightweight tag; an annotated tag | the new tag names another commit | no such tag (404); the old tag names another commit; a tag that names a tag |
| the default branch | `behind`; `identical` | `ahead` | `diverged`; a status the check does not know |
| `using` | `node24`; `node20` | `composite` | `docker`; `node26`; no `action.yml` at the path; an `action.yml` with an anchor |
| the release | immutable, 14 days and one minute | `immutable: false` | no release (404); a draft; a prerelease; `tag_name` of another tag |
| the age | 20160 minutes | 20159 minutes | a publish time after the clock; a clock that is no number |
| the reads | 10 pairs | 11 pairs, before any request | a 403 with a used-up limit is `retry`; a 500; no answer in time; a redirect; a schema mismatch |
| the passes | | a pull request that waits in the first pass sends no request to another repository | an npm pull request sends none |

### 12.6 What only a trial shows

From `actions-rule.md` section 10.5, for variant 1:

1. That the merge app merges a pull request that changes only `action.yml` files without a new
   permission. Variant 1 stands on it. The first case: honeyglass/actions' pull request 6, which
   moves `actions/setup-node` in three `action.yml` files, once package 8 gives honeyglass/actions
   its auto-merge workflow and Dependabot pushes to the pull request again.
2. That the job token of a run Dependabot started reads another repository's tag refs, release,
   compare and contents, and that the release's answer holds `immutable` for that token.
3. Which date Dependabot's cooldown counts from, and so whether a pull request opened at a cooldown
   of 14 days passes the check's 14 days at once.
4. The requests against the token's 1000 an hour, which the supply check and the rerun workflow
   share in a repository.
5. A real update end to end: an immutable release of a listed action, 14 days old, merged by the
   app, and the push to main that follows.
6. That Dependabot accepts the cooldown of 14 beside `ignore` and `groups` (no error for the file in
   the repository's Dependabot log after the push).
7. honeyglass/actions' group `all-actions` may put an update of a workflow and one of an
   `action.yml` into one pull request, which then waits whole in variant 1. Whether Dependabot opens
   them apart is not verified.

### 12.7 As built

Package 17 is on main of honeyglass/actions: 77ca125, 0a55ded, 39d3d22, 0c8c27e and 8968198 on
bf0c707, CI run 48885755659 green, attempt 1. The coordinator's run of each commit in a fresh
clone: 1261, 1261, 1265, 1270 and 1356 tests, each all passing, with format, typecheck, the build,
the supply check, the links and the search for private names clean; the acceptance run at 8968198:
105 pull requests, 55 wait, 0 differ, 0 refused, 14 with the same verdict and another first
reason. Its review (0 high, 0 medium, 9 low; "no case merges that should not") is fixed; the
coordinator's answers to its nine questions are D89, the review's decisions D90. The push of
8968198 started three "Dependabot Updates" runs, as `.github/dependabot.yml` changed; all three
succeeded.

The first real case: right after the push Dependabot closed pull request 6 of honeyglass/actions
and opened pull request 7, one commit of `dependabot[bot]` that changes
`claude/plugin-validate/action.yml`, `dependabot-auto-merge/check/action.yml` and
`dependabot-auto-merge/find-reruns/action.yml`. honeyglass/actions has no auto-merge workflow
(package 8), so nothing merges it; it is left as it is.

The pin move (7c) brought X = 8968198 to utils, oriko, adx and blog, each with
`cooldown.default-days: 14` for actions; none of them holds an `action.yml`, so their action
updates wait for the person (D93).

## 13. Addendum of 2026-12-12: what followed package 17

A short record by the coordinator. The sections above are not revised for it.

- **Package 8 is done.** honeyglass/actions (ee1820d) and honeyglass/skills (067a553) hold the
  three public workflow templates. The person installed the merge app on both and shared the two
  Dependabot secrets with them, and `dependabot-auto-merge setup` wrote `main: required checks`
  in both: `checks (ubuntu-latest)` and `plugin-validate (ubuntu-latest)` in actions,
  `checks (ubuntu-latest, 24)`, `checks (ubuntu-latest, lts/*)` and `skill` in skills. Before the
  ruleset stood, the check on pull request 7 failed closed ("no ruleset requires a check on main
  of honeyglass/actions, so a merge would wait for none"). After it, one re-run merged pull
  request 7 (`actions/setup-node` 7.0.0 → 7.1.0, immutable release, 65 days public; merge commit
  d7d5449): the first real merge by the Actions rule of section 12.
- **D94 is decided** (the person, "ja"): blog's npm entry of `/deploy` waits 14 days (2a5f538),
  so a wrangler version brings only versions of that age. Dependabot closed pull request 29
  itself after the change.
- **Package 18** (the person: "auf der CI nur linux", the variant that enforces it): the supply
  check refuses a workflow job whose runner is not on `ALLOWED_RUNNERS`, which holds
  `ubuntu-latest` alone (1a6544e); supply-check/README.md names the forms. Measured before: 67
  jobs in 35 workflow files of 13 repositories, all on `ubuntu-latest`. No reviewer read it; the
  coordinator read the diff and ran 22 forms of its own through the build. Its limit: the rule
  holds where the supply check step runs, so a pull request that removes the step from its own
  `ci.yml` is not held.
- **The pins moved to 1a6544e** in the six public repositories (actions 85212b5, adx 0fb6bf0,
  blog c185e33, oriko f5cce6d, skills 77a49a6, utils 9937729), CI green in each.
- **The private repositories with the auto-merge workflow**, four, moved to 1a6544e with the
  private workflow templates, by a script of the coordinator, after the person raised the budget
  for GitHub Actions; CI green in each. Dependabot rebased its open pull requests there, and the
  merge app merged two under the new check; in one, the step consumer-move let a
  sub-dependency's move to a major prerelease through under its consumer's patch update.
- **Shown by GitHub since 12.7:** `github.workflow_ref` reaches the action `merge` too; the check
  fails closed in a repository without a required-checks ruleset; a re-run started by another
  account keeps Dependabot's secrets; the private workflow templates pass the supply check in
  real CI, and the check and the merge run in a private repository.
- **Still open:** the first scheduled `find` run on the new pins (GitHub had started none by
  07:34 UTC on 2026-12-12, for a cron of 05:17); the questions of 9.3 the person has not
  answered; the decisions taken alone, which the person confirms.

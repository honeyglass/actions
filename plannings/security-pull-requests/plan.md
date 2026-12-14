# Plan: Dependabot's security pull requests reach main without the person

What is left of the plan of 2026-12-10 to 2026-12-12: the questions nobody answered, the
trials nobody watched and the packages nobody built. Everything that is built went out of this
file, since the code and the docs of honeyglass/actions now say it. The full plan stands at
[836619f](https://github.com/honeyglass/actions/blob/836619fdc983e5d0f7dad89effcbcd86b7982000/plannings/security-pull-requests/plan.md).
The lines below are copied from it unrevised, so a state they name is the state of 2026-12-12.
A section, a package or a decision (D1 to D94) that this file names and does not hold stands
in the full plan.

## 1. Facts this plan stands on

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

## 4. The three repositories without auto-merge

| Repository | CI today | Required checks to name | Risk |
| :-- | :-- | :-- | :-- |
| a private repository | no supply check; installs and tests the root lockfile only. Dependabot also updates a second lockfile in a subfolder, which CI never installs; 16 of its 17 open Dependabot pull requests of 2026-12-11 change only the subfolder's files. Its root `pnpm-workspace.yaml` holds `ignorePnpmfile: true` since 9acc239. No job runs there while the minutes are out (3.7). | to define after its CI changes | Auto-merge would merge lockfile changes no check ran on. CI first: the supply check, and an install and test of every lockfile. |

## 7. What changes

### 7.2 The make-repo template (`templates/repo/`)

`.github/workflows/dependabot-auto-merge.yml` with the new pins;
`.github/workflows/dependabot-rerun-state.yml` (D10, 3.6); the new rerun workflow, as the
README's block; `SECURITY.md`, as package 5 words it for
utils: the alert bullet, the merge bullet (the lockfile and `package.json` rule and what waits), a
rerun bullet (what it re-runs and leaves, its jobs and rights, the full list of `actions: write`,
the 60 days), and the `permissions` bullet naming the two jobs' own rights.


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

## 9. Decisions

### 9.3 Open decisions for the person

Open; nothing is built for them. Each with its variants, the one that keeps the rules first, and
the measured cost.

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

| # | Package | Repository | State |
| :-- | :-- | :-- | :-- |
| 6 | The template | the repository that holds make-repo | open: at 8031f29 or later, after trials 1 and 2 |
| 9 | The private repository's CI covers every lockfile and runs the supply check, then auto-merge | a private repository | open: waits for jobs to run there again (3.7) |
| 10 | Trials 3 to 7 | utils, a public test repository if the person agrees | open: trials 1 to 3 wait for a Dependabot pull request in a public repository (or a test repository the person agrees to); trial 4 for package 4; trial 5 can start, 2b is done |

## 13. Addendum of 2026-12-12: what followed package 17

- **Shown by GitHub since 12.7:** `github.workflow_ref` reaches the action `merge` too; the check
  fails closed in a repository without a required-checks ruleset; a re-run started by another
  account keeps Dependabot's secrets; the private workflow templates pass the supply check in
  real CI, and the check and the merge run in a private repository.
- **Still open:** the first scheduled `find` run on the new pins (GitHub had started none by
  07:34 UTC on 2026-12-12, for a cron of 05:17); the questions of 9.3 the person has not
  answered; the decisions taken alone, which the person confirms.

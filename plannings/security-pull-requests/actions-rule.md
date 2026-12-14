# Design: when an update of a GitHub Action merges by itself

What is left of the design of 2026-12-11 for the Actions rule: what was not verified, the
variants the person can still take and the questions the coordinator answered alone. The rule
is built in variant 1, so its design went out of this file. The full design stands at
[836619f](https://github.com/honeyglass/actions/blob/836619fdc983e5d0f7dad89effcbcd86b7982000/plannings/security-pull-requests/actions-rule.md).
The lines below are copied from it unrevised. A section that this file names and does not hold
stands in the full design.

## 1. Facts this design stands on

### Not verified

1. Whether GitHub refuses the merge app's merge of a pull request that changes a file under
   `.github/workflows/` while the app lacks the Workflows permission. The docs name the permission
   for editing such files and say nothing about a merge. Reports of the refusal "refusing to allow
   a GitHub App to create or update workflow [...] without `workflows` permission" on a merge are
   widely known; none was read here. The merge app never merged such a pull request. Trial 1.
2. Which date Dependabot's cooldown counts from for an action: the release's `published_at`, the
   tag's commit or another one. The docs say "after its release".
3. Whether a release's `published_at` can change after publication, and whether `immutable: true`
   can stand on a release published before the setting was on. The docs say that immutability
   applies to future releases only, and list what stays editable; `published_at` is not on that
   list, and the REST page gives it no description. Whether GitHub refuses a new `tag_name` for an
   immutable release through "Update a release" is not stated either; the concept page says the
   tag is locked.
4. Whether `sha_pinning_required` also refuses an action that a composite action of another
   repository uses by tag.
5. Whether a runner holds a job's secret before the step that names it. The tj-actions code read
   secrets from the runner's memory.
6. The sentences marked "as a page reader quoted it": a page reader read the changelog and the
   REST reference, and the coordinator forwarded its report. This design did not read those pages
   itself; the API fields above come from real answers. No decision here rests on one of those
   sentences alone.
7. Whether the token of a job Dependabot started in a private repository reads another public
   repository's tags, releases, compare and contents. The supply check's compare of a public git
   source does so today with the job's token.

## 7. Could Dependabot also move the pins of honeyglass/actions?

Short answer: yes with tags, but not now.

**What it would need.**

- Version tags `vX.Y.Z` in honeyglass/actions, which only the person creates (`tags: only the
  person`), each with a release, and immutable releases turned on for the repository.
- A version comment on every pin in the callers, which carry none today, so Dependabot reads a
  version. Today 5 different commits are pinned across the repositories.
- `honeyglass/actions` on `ALLOWED_ACTIONS`, and `composite` allowed for it alone, with a property
  for its own steps: each `uses` in its `action.yml` files a commit id of a listed action.
- Variant 2: every pin of it stands in a workflow file.
- An age for the organization's own releases. 14 days would hold every fix back; less is a
  second number in the rule.

**What it would risk.**

- The pull request that moves the pin in `dependabot-auto-merge.yml` runs the new check and the
  new merge action on itself. The rule of 2.1 refuses that file for this reason. Lifting it means
  that only the tag stands between a release and all 12 repositories: a release whose check lets
  too much through merges itself everywhere within a day.
- The person's tag becomes a deployment to every repository. Today a worker moves each pin after
  CI was green on that commit.
- A release that needs a changed workflow block, such as a new permission, cannot move by a pin
  alone. It must be a major, which waits.

Recommended: keep the pin moves by hand until the rule has run on third-party actions for a while,
then design it on its own.

## 9. The variants, ranked

| # | Variant | Keeps or weakens | Cost, or what it exposes |
| :-- | :-- | :-- | :-- |
| 0 | Do not build it | keeps every rule and measure | The person keeps clicking: 12 pull requests in 8 weeks for one action, 4 merged by the person, 7 closed, 1 open; more once the other six release. The click checks none of the facts of 2.3, and pins wait (41 days measured). |
| 1 | The rule on `action.yml` files alone; no new right for the merge app | keeps every rule and every measure GitHub holds | It covers honeyglass/actions' own action files, 2 of the 12 measured, and merges nothing before that repository has its auto-merge workflow. The 10 workflow updates still wait for the person. |
| 2 | Variant 1, and workflow files, with the Workflows permission for the merge app | weakens SECURITY.md's "an update of a GitHub Action never merges without the person" for workflows, and removes GitHub's refusal of a workflow change by the app | A stolen key or a wrong verdict can put a workflow change on a default branch. Covers 10 of 12. The person grants the permission in the app's settings and accepts it per installation. |
| 3 | Variant 2, and releases GitHub does not hold immutable, by a clock of the organization's own: 14 days since GitHub verified Dependabot's commit (`verified_at`), and the tag still names the commit | changes the plan's D19 (no re-run by time) | The rerun workflow re-runs each waiting auto-merge run once by time; `rebase-strategy: disabled` for actions, as a rebase restarts the clock; each update sits open for 14 days. Covers `actions/checkout` and the other four. |
| 4 | Trust `published_at` of any release | weakens "check facts, not text" | A moved tag passes as old: measured on a release of 2025 whose tag names a commit of 2026. |
| 5 | No list: every action on a default branch may move | weakens "only a list opens something, and only the person adds to it" | A commit that adds an action opens automatic updates for it. |
| 6 | 3 days in place of 14 | keeps the rules; gives the bundle less than the npm rule gives a new package | 10 of 12 merge at their own time without a change to the cooldown. A bad release has 3 days to be found. |
| 7 | Leave out fact 4 or fact 5 | keeps the list; opens a cause each | Without 4: a release cut from a commit outside the default branch. Without 5: an action that loads another by tag, the reviewdog case. |

**One recommendation.** Build variant 1 now: it keeps every rule, the code is the same as for
variant 2, and it is what honeyglass/actions needs for its own files. Take variant 2 by the
person's word alone. It is the variant that removes the clicks, and it is safer than the click
against a bad release, but it takes away a wall GitHub holds, which is the person's decision.
Variant 3 only after variant 2 has run.

**Not a variant today: GitHub's workflow lockfile.** It would give the repository's identity and
the reachability of each commit at run time, transitive actions included. Its how-to names
GitHub Enterprise Cloud; the organization is on Team. Should it reach the plan, the rule would
judge `actions.lock` in place of comments, and facts 1, 3 and 4 would be GitHub's own.

## 10. For the build

### 10.6 Extra work noticed, not designed

- The organization's `allowed_actions` could name the allowed actions, enforced by GitHub at run
  time (section 3).

## 11. Open decisions for the person

Each is one question; the variant that keeps the rules stands first.

1. SECURITY.md says that an update of a GitHub Action never merges without the person, and today
   GitHub is expected to refuse the merge app's merge of a workflow change; lifting both lets a
   stolen key or a wrong verdict put a workflow on a default branch. Should the rule cover
   `action.yml` files alone (variant 1), or workflow files too, with the Workflows permission for
   the merge app (variant 2)?
2. Which actions stand on the list at the start: `actions/checkout`, `actions/setup-node`,
   `actions/upload-artifact`, `actions/download-artifact` and `actions/github-script`, with
   `actions/create-github-app-token` and the composite installer action of one private repository
   left to the person's click, or also those two?
3. Does an action's release need 14 days, with Dependabot's cooldown for actions raised to 14, or
   3 days as the cooldown is today?
4. Do actions whose releases GitHub does not hold immutable keep waiting for the person
   (`actions/checkout` in 12 repositories among them), or do they merge 14 days after Dependabot's
   own commit, with a re-run by time, which changes D19 (variant 3)?
5. Do the pins of honeyglass/actions stay moved by hand, or is section 7 designed next?
6. Are the names of 10.2 the ones to build with?

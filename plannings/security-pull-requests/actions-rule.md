# Design: when an update of a GitHub Action merges by itself

Date: 2026-12-11. Answers the open decision D47 of the plan
"Dependabot's security pull requests reach main without the person".
A design and a measurement. Nothing is built, and nothing on GitHub was changed.

## 0. In short

**Recommendation.** Build the rule of section 2 in honeyglass/actions, and start it on `action.yml`
files alone, which needs no new right for the merge app. Widen it to workflow files only with the
person's word, as that step needs the merge app's Workflows permission, which removes a wall
GitHub holds today (section 9, variants 1 and 2).

**The rule.** A Dependabot pull request that updates a GitHub Action merges by itself only when all
of this holds:

1. Every refusal the check has today stays: Dependabot opened and pushed it against the default
   branch, with one verified commit of its own that has one parent.
2. Every changed file is a modified `action.yml` (variant 2: or a workflow under
   `.github/workflows/`), and the workflow file the check runs in is not among them.
3. The two versions of each file are equal except for lines of the form
   `uses: <owner>/<repo>[/<path>]@<40 hex> # v<X.Y.Z>`, each a step's `uses`, each naming the same
   action before and after.
4. The action's repository stands on the list `ALLOWED_ACTIONS`, with GitHub's numeric id.
5. The move is a minor or patch between two releases, by the versions of the two comments.
6. GitHub's tag `v<X.Y.Z>` of that repository names the old commit and the new commit, each for
   its version.
7. The new commit lies on the default branch of that repository.
8. At the new commit the action is a JavaScript action (`runs.using` is `node20` or `node24`).
9. GitHub holds the release of the new tag immutable, it is no draft and no prerelease, and it has
   been published for at least 14 days.
10. The checks the default branch requires pass, as today.

**Measured.** 12 Dependabot pull requests that update an action exist in the 13 repositories (the
11 of the plan and the open one in honeyglass/actions). All 12 move `actions/setup-node` from
7.0.0 to 7.1.0 or 7.2.0. By the facts of the rule 10 hold and 2 wait (more than one commit). At
each pull request's own time, with 14 days: 5 merge, 5 wait for the age, 2 wait for their commits.
With 3 days: 10 merge. Only 2 of the 12 change an `action.yml`; 10 change a workflow.

**What stays open.** Whether the merge app gets the Workflows permission (variant 2), which
actions stand on the list, 14 or 3 days, and what happens to actions whose releases GitHub does
not hold immutable: `actions/checkout`, used by 12 repositories, is one of them. Section 11 lists
each as one question.

## 1. Facts this design stands on

GitHub's documentation was read from its source, the repository github/docs, on 2026-12-11. The
link names the page the source renders. The API facts were read with `gh`, read-only.

| Fact | Source |
| :-- | :-- |
| "**Git tags cannot be moved**: Once an immutable release is published, its associated Git tag is locked to a specific commit, cannot be changed, and cannot be deleted while the release exists. If you delete the immutable release, you can delete the tag, but you cannot reuse the same tag name." | [Immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases) |
| "Only the assets and tag are locked. You can still edit the title and release notes of a published immutable release, and change whether it is marked as a pre-release or as the latest release." | the same page |
| "Even if you delete a repository and create a new one with the same name, you cannot reuse tags that were associated with immutable releases in the original repository." | the same page |
| "creating an immutable release automatically generates a **release attestation**, which is a cryptographically verifiable record of a release containing the release tag, commit SHA, and release assets." It is verified with `gh release verify RELEASE-TAG`. | the same page; [Verifying the integrity of a release](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/verify-release-integrity) |
| A repository or an organization turns immutable releases on. "Be aware that immutability will only apply to future releases." | [Preventing changes to your releases](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/establish-provenance-and-integrity/prevent-release-changes) |
| "Disabling immutability doesn't affect releases created while it was enabled. They remain immutable." | [Changelog, 2025-10-28](https://github.blog/changelog/2025-10-28-immutable-releases-are-now-generally-available/), as a page reader quoted it |
| The answer of `GET /repos/{owner}/{repo}/releases/tags/{tag}` holds `immutable`, `draft`, `prerelease`, `published_at`, `created_at`, `tag_name`, `author`. | read from `actions/setup-node`, 2026-12-11 |
| "The created_at attribute is the date of the commit used for the release, and not the date when the release was drafted or published." "Update a release" accepts `tag_name` and `target_commitish`; the page does not say that an immutable release refuses them. | [REST: releases](https://docs.github.com/en/rest/releases/releases), as a page reader quoted it |
| A release that is not immutable keeps its `published_at` while its tag moves: the release `v31` of the composite installer action that one private repository uses says `published_at` 2025-03-10, and its tag names a commit of 2026-11-11. | read with `gh`, 2026-12-11 |
| `GET /repos/{owner}/{repo}/git/ref/tags/{tag}` answers the one ref of that name, or 404; a prefix does not match (`tags/v7.2` is 404, `tags/v7.2.0` is found). `object.type` is `commit` for a lightweight tag and `tag` for an annotated one, which `GET .../git/tags/{sha}` resolves to its commit. "If the :ref doesn't match an existing ref, a 404 is returned." | read from `actions/setup-node` and `actions/github-script`; [REST: git references](https://docs.github.com/en/rest/git/refs), as a page reader quoted it |
| "When selecting a SHA, you should verify it is from the action's repository and not a repository fork." | [Secure use reference](https://docs.github.com/en/actions/reference/security/secure-use) |
| "a compromise of a single action within a workflow can be very significant, as that compromised action would have access to all secrets configured on your repository, and may be able to use the `GITHUB_TOKEN` to write to the repository." | the same page |
| "Dependabot only creates alerts for vulnerable actions that use semantic versioning and will not create alerts for actions pinned to SHA values." | the same page |
| "When you enable **Require actions to be pinned to a full-length commit SHA**, all actions must be pinned to a full-length commit SHA to be used. [...] Reusable workflows can still be referenced by tag." "The policy will check for a full commit SHA, and any workflow that attempts to use an action that isn't pinned will fail." | [Disabling or limiting GitHub Actions for your organization](https://docs.github.com/en/organizations/managing-organization-settings/disabling-or-limiting-github-actions-for-your-organization); [Changelog, 2025-08-15](https://github.blog/changelog/2025-08-15-github-actions-policy-now-supports-blocking-and-sha-pinning-actions/), as a page reader quoted it |
| The organization: `sha_pinning_required` is true, `allowed_actions` is `all`. | `GET /orgs/honeyglass/actions/permissions` |
| `runs.using` is `node20` or `node24` for a JavaScript action, `composite` for a composite action, `docker` for a Docker container action. | [Metadata syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax) |
| A `pull_request` run uses the "Last merge commit on the `GITHUB_REF` branch". `pull_request_target` "runs in the context of the default branch of the base repository, rather than in the context of the merge commit, as the `pull_request` event does." That a `pull_request` run takes its workflow file from the merge commit is this design's reading; the page does not say it in those words. | [Events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows); the second sentence as a page reader quoted it |
| In a run Dependabot starts: "`GITHUB_TOKEN` has read-only permissions by default. Secrets are populated from Dependabot secrets. GitHub Actions secrets are not available." | [Dependabot on GitHub Actions](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-on-actions) |
| "For GitHub Actions, alerts are only generated for actions that use semantic versioning, not SHA versioning." | [About Dependabot alerts](https://docs.github.com/en/code-security/dependabot/dependabot-alerts/about-dependabot-alerts), as a page reader quoted it |
| `cooldown` "is only available for _version_ updates, not _security_ updates"; GitHub Actions supports `default-days`. "A new version is not considered for a version update until 3 days after its release." | [Dependabot options reference](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference) |
| Dependabot rebases an open pull request when it detects a change, and it checks when "Your schedule runs to check for version updates" and when the pull request "is in conflict after a recent push to the target branch". | the same page, `rebase-strategy` |
| "The rate limit for `GITHUB_TOKEN` is 1,000 requests per hour per repository." "The primary rate limit for unauthenticated requests is 60 requests per hour." | [Rate limits for the REST API](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) |
| "If you exceed your primary rate limit, you will receive a `403` or `429` response, and the `x-ratelimit-remaining` header will be `0`." A secondary limit answers `403` or `429` too, with `retry-after` when GitHub names a wait. | the same page |
| "If your app specifically needs to access or edit Actions files in the `.github/workflows` directory, request the "Workflows" repository permission." | [Choosing permissions for a GitHub App](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app) |
| tj-actions/changed-files, March 2025: "Attackers retroactively modified multiple version tags to reference a malicious commit", and the code "extracted secrets from the Runner Worker process memory". "The vulnerability was active between **March 14 and March 15, 2025**." | [GHSA-mrrh-fwg8-r2c3](https://github.com/advisories/GHSA-mrrh-fwg8-r2c3) |
| reviewdog/action-setup: "compromised March 11, 2025, between 18:42 and 20:31 UTC". "Other reviewdog actions that use `reviewdog/action-setup@v1` would also be compromised, regardless of version or pinning method". GitHub published the advisory on 2025-03-19. | [GHSA-qmg3-hpqr-gqvc](https://github.com/advisories/GHSA-qmg3-hpqr-gqvc) |
| GitHub documents a workflow dependency lockfile, `.github/workflows/actions.lock`: it records the commit of every action a workflow uses, "including transitive dependencies", with `owner_id` and `repo_id`, and "A commit that exists only in a fork, or that's no longer reachable from that branch or tag, is rejected when the workflow runs." Its how-to names GitHub Enterprise Cloud as the product; the organization's plan is Team. | [Workflow dependency lockfiles](https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles); [Locking action dependencies](https://docs.github.com/en/actions/how-tos/secure-your-work/lock-workflow-dependencies); `GET /orgs/honeyglass` |
| Dependabot's commit carries GitHub's own time of the signature check: `commit.verification.verified_at`, "The date the signature was verified by GitHub.", one second after the commit's date on the open pull request in honeyglass/actions. | `GET /repos/honeyglass/actions/pulls/6/commits`; [REST: commits](https://docs.github.com/en/rest/commits/commits), as a page reader quoted it |
| A compare's `status` is one of `diverged`, `ahead`, `behind`, `identical`. | the same page, as a page reader quoted it |
| The diff of `actions/setup-node` from v7.0.0 to v7.2.0: 28 commits, 32 files, 191326 changed lines, 188477 of them under `dist/`. | `GET /repos/actions/setup-node/compare/v7.0.0...v7.2.0` |
| The four merged pull requests were merged by a person. Three of them, in three repositories, within 21 seconds (2026-12-10, 19:23:49 to 19:24:10 UTC); the fourth 5 minutes after Dependabot's commit. | `GET .../pulls/{n}`, the 12 pull requests |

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

## 2. The rule

The check `dependabot-auto-merge` gets a second kind of pull request. A pull request is an npm
update (every changed file is a `package.json` or `pnpm-lock.yaml`, judged as today) or an Actions
update (every changed file is an action file). A pull request that holds both kinds waits.

### 2.1 What a pull request may change

**The files.** Each changed file is `modified`, and its path is an action file:

- `action.yml` or `action.yaml` in any folder: `(^|/)action\.ya?ml$`;
- in variant 2 also a workflow: `^\.github/workflows/[^/]+\.ya?ml$`, which leaves out a file in a
  folder below `workflows/`.

The workflow file the check itself runs in is never among them. The check takes its path from
`GITHUB_WORKFLOW_REF`, which the runner sets. A `pull_request` run uses the pull request's version
of that file (section 1), so a pull request that changes it would be judged by the steps it brings.

**How the files are read.** As today: the check job checks out nothing. It reads each changed file
at the commit's parent and at the commit through the contents API, as raw UTF-8 text
(`changesOf` in `ci/check.ts`). No file of the pull request runs.

**The property.** It holds per file, in two views of the same two texts, and both must hold.

1. The text. Both texts have the same number of lines, split at `\n`. Each pair of lines is equal,
   or both lines are pin lines that differ only in the commit id and the version. A pin line is

   ```text
   <spaces>[- ]uses: <owner>/<repo>[/<path>]@<40 lower-case hex> # v<major>.<minor>.<patch>
   ```

   with the three version parts as digits alone, and no path segment `.` or `..`. Everything
   before the `@` is equal in both lines. At least one line of the file changes.
2. The documents. Both texts parse with the supply check's `yamlOf` into one document each, which
   refuses an anchor, an alias and a merge key. The two documents are equal once each step's
   `uses` value is cut at its `@`. A step's `uses` is `runs.steps[*].uses` in an `action.yml` and
   `jobs.<id>.steps[*].uses` in a workflow. The changed step values are exactly the changed lines:
   the same count, and each value is the line's `<owner>/<repo>[/<path>]@<commit>`.

The text view says that nothing else changed, comments and spacing included. The document view
says that each changed line is a step's `uses`, the value the runner resolves, and not a line of
the same form inside a script or at another key.

**What the property does with a case nobody planned.**

| Case | What happens |
| :-- | :-- |
| a new `uses:` line, a removed step, a new file, a renamed file | waits: the line count differs, or the file is not `modified` |
| a changed `with:`, `run:`, `permissions:` or `on:` line, a changed comment | waits: the changed line is no pin line |
| a `uses:` to a Docker image (`docker://...`), a local path (`./...`, `$/...`), a branch or a tag | waits when its line changes: no 40 hex digits, or no version comment |
| a reusable workflow at `jobs.<id>.uses`, pinned by commit id with a version comment | waits: its line is a pin line, but the documents differ outside a step's `uses` |
| a line of the pin form inside a `run: |` script | waits: the documents differ at `run` |
| YAML anchors, aliases, merge keys, two documents, a CRLF that comes or goes | waits: `yamlOf` refuses the file, or the line is no pin line |
| the action's name changes on a line (`actions/checkout` becomes another repository) | waits: the part before `@` differs |
| a pin without a version comment, or with `# v7`, `# 7.2.0`, `# v3.4.0-beta` | waits: no pin line |
| the same action at two versions in one file, both moved to one new version | each line is one move, judged alone; both may pass |
| a line that stays at an old version beside a moved one | not judged: it does not change |
| a quoted value, a flow mapping, a tab | waits: no pin line |
| a pull request that changes a workflow and a `package.json` | waits: neither kind |

### 2.2 The moves

Each changed line is one move: the action (`<owner>/<repo>`), the path below it, and for the old
and the new side the commit id and the version. A move passes this step only when:

- the action stands on `ALLOWED_ACTIONS`, compared as written;
- by npm's caret rule, as the lockfile rule uses it, the new version lies in `^old` and above the
  old one: a minor or a patch. A major, a 0.x minor, a 0.0.x move, a move down and the same
  version at another commit wait. The person's rule holds: a direct major never merges by itself.

The pin form admits no prerelease, so a move from or to one waits by section 2.1.

### 2.3 The facts of GitHub

The comment `# v7.2.0` is text. The check reads what GitHub holds for it, and decides by that.
For each move, with R the action's repository, O and N the old and the new commit:

| # | Fact | Read | Passes only when |
| :-- | :-- | :-- | :-- |
| 1 | R is the repository the list names | `GET /repos/R` | `full_name` equals the list's name and `id` equals the list's id |
| 2 | the old version is O | `GET /repos/R/git/ref/tags/v<old>`; for `object.type` `tag`, `GET /repos/R/git/tags/<sha>` once | the ref names O as a commit, or an annotated tag that names O as a commit |
| 3 | the new version is N | the same for `v<new>` | the same for N |
| 4 | N lies on R's default branch | `GET /repos/R/compare/<default_branch>...N` | `status` is `identical` or `behind`, the supply check's `ON_MAIN` |
| 5 | the runner starts only files of N | `GET /repos/R/contents[/<path>]/action.yml?ref=N`, raw | it parses with `yamlOf`, and `runs.using` stands on `ALLOWED_USING`: `node20`, `node24` |
| 6 | the release is held and old enough | `GET /repos/R/releases/tags/v<new>` | `tag_name` is `v<new>`, `draft` and `prerelease` are false, `immutable` is true, and the check's clock minus `published_at` is at least 20160 minutes, both finite numbers, the publish time not after the clock |

Why each fact stands, and a second case of the same cause that it also refuses:

- Fact 1: a name alone does not say whose repository it is. A repository that was renamed, moved
  or deleted and registered again answers under the old name with another id. GitHub's own
  lockfile records `owner_id` and `repo_id` for the same reason (section 1).
- Facts 2 and 3: the move's type comes from two versions, so both must be facts. A tag ref is
  read in R's own refs, so the commit it names belongs to R: a commit that exists only in a
  fork's network (the imposter commit) has no tag ref in R. Second cases: a branch named `v7.2.0`
  (not read: only `refs/tags/` is), a tag that names another tag (refused after one step).
- Fact 4: where R protects its default branch, a token that can push a tag may not be able to
  change that branch. The malicious commit of tj-actions/changed-files was named by moved tags.
  A commit on the default branch passed whatever R requires for that branch. Cost today: none;
  all 8 third-party commits pinned in the 13 repositories are `identical` or `behind`.
- Fact 5: a commit id fixes the action's own files, and nothing an action loads by a movable
  name. The reviewdog advisory names five actions that were compromised "regardless of version
  or pinning method", as each used `reviewdog/action-setup@v1` inside. A JavaScript action names
  only files of its own commit (`runs.main`, `pre`, `post`). A composite action and a Docker
  action wait, and so does a value GitHub adds later, such as a `node26`, until the person adds it.
- Fact 6: section 2.4.

Each read is a GET with the job's token to `api.github.com`, through `requested` and
`requestedText` of `ci/github.ts`. The values in a path are the list's own name, a version of
digits and dots, 40 hex digits, and path segments of the pin grammar.

### 2.4 The age, and which clock counts

Nothing in the rule reads the action's code. Age is what stands against a release that is bad by
its content: time in which someone else finds it and the maintainers or GitHub pull it.

- **A commit date is the author's word.** It is not read.
- **`published_at` of a release GitHub does not hold immutable dates nothing.** The tag can move
  and the release keeps its time (measured, section 1). Such a release waits.
- **`published_at` of an immutable release dates the commit.** GitHub locks the tag to its commit
  from publication on, and the tag name cannot be used again. A release flagged as prerelease
  afterwards waits, which gives a maintainer a way to warn.
- **The release attestation is not verified.** The check reads `immutable` as GitHub's API serves
  it, as it reads the npm registry's provenance statement without checking its signature. The
  person can still take the verification, at the cost of a Sigstore dependency in the check or of
  `gh release verify` in a step of its own.

**14 days.** The npm rule gives a package of other maintainers that is new to the lockfile 14
days, and every version 3 days through pnpm's `minimumReleaseAge`. A JavaScript action bundles
its npm dependencies in `dist/`, where the npm rule never sees them: the measured update of
`actions/setup-node` changes 188477 lines there. Every bundled version was published before the
release. So 14 days of the release are a lower bound for the age of everything bundled, and the
bundle gets what the npm rule gives a new package. With 3 days it gets less. Nothing else enforces
an age for an action: pnpm installs none, and Dependabot's cooldown is a setting of the same
repository. The cost of 14 days is small: Dependabot raises no alert for an action pinned by
commit id, so no fix of an action is urgent by an alert, and the person merged the measured
updates 20 to 41 days after the pull request opened.

**Dependabot's cooldown follows.** `cooldown.default-days` of the `github-actions` entry becomes
14 in each repository, so a pull request opens when it can merge. The cooldown is a convenience;
the check enforces the age. A pull request that is judged too early waits, and Dependabot's next
commit on it is judged anew, as the plan decided for the npm rule (D19). A rebase is such a
commit: three of the measured pull requests carry a commit of a Sunday, 10:03 UTC, the time of
Dependabot's schedule.

### 2.5 Two passes, and the order of the reasons

As for the npm rule. The first pass judges without GitHub's facts: `pullRequestFault` as today,
the files, the property of 2.1, the moves of 2.2. A pull request that waits there costs no read
of another repository. Else the check reads the facts of 2.3 for each distinct action, version and
path, and judges again; that verdict is final. The core stays pure and takes the facts as an
argument, with the clock.

The first reason a pull request waits, in this order: `pullRequestFault`; a file of neither kind,
or of both kinds; the workflow the check runs in; per file in GitHub's order, the parse, the line
count, the first line that is no pin line, the documents; then per move in file and line order:
the list, the move's type; then the facts in the order of 2.3.

The merge line names each move once, with its facts:
`"actions/setup-node" 7.0.0 → 7.2.0 (minor, 8fccf15, immutable release, 38 days public)`.

### 2.6 What stays as it is

- The required checks still gate the merge. For an Actions update their green says only that the
  workflows still run: the new commit runs inside the very CI that reports them. The rule takes no
  trust in the new commit from CI. It takes it from the list and the facts.
- The rerun workflow is not changed.
- An npm pull request is judged as today.

## 3. Who vouches: the list

**A list is needed.** The property of 2.1 lets no new action in, so the actions that can move are
those on a default branch already. That is not the person's word for automatic updates: a commit
that adds an action to a workflow would open them for it. By the person's rule only a list opens
something, and only the person adds to it. An entry says: the person trusts this repository's
release process enough to run its minor and patch releases without reading them.

**Its form.** `ALLOWED_ACTIONS` in the check's core: the repository as `owner/name` with GitHub's
numeric repository id, each entry written out, no owner wildcard. A new repository of the same
owner is not on the list.

**What the repositories use today** (default branches, 2026-12-11; 12 repositories hold
workflows, one private repository holds none):

| Action | Pinned | Public repositories | Private | Release immutable | `using` | On the list at the start |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| `actions/checkout` (id 197814629) | v7.0.1 | utils, blog, actions, adx, oriko, skills | 6 | no | node24 | yes; waits by fact 6 |
| `actions/setup-node` (189476904) | v7.2.0, and v7.0.0 in three `action.yml` of actions | blog, actions, oriko, skills | 1 | yes, since v6.5.0 and v7.0.0 | node24 | yes |
| `actions/upload-artifact` (192625955) | v7.0.2 | blog | 1 | no | node24 | yes; waits by fact 6 |
| `actions/download-artifact` (192626254) | v8.0.2 | blog | 1 | no | node24 | yes; waits by fact 6 |
| `actions/github-script` (205262760) | v9.0.0 | blog | 0 | no | node24 | yes; waits by fact 6 |
| `actions/create-github-app-token` (642580244) | v3.4.0 | actions (`dependabot-auto-merge/merge/action.yml`) | 0 | yes, since v3.1.1 | node24 | no: the person decides (below) |
| a composite installer action of another owner | v32.1.0 | none | 1 | no | composite | no: it waits by facts 5 and 6 anyway |
| `honeyglass/actions` | 5 commits, no version comment | utils, blog, adx, oriko, skills, actions | 6 | no releases | composite | no: section 7 |

All 8 pinned third-party commits lie on their default branch. Two of the seven third-party actions
have releases GitHub holds immutable today.

**`actions/create-github-app-token` stays off the list at the start.** It is the one action that
receives the merge app's private key. A wrong update there reaches every repository the app is
installed on, as section 4 shows. It released four minor or patch versions in 2026, so the
person's click costs little there. The person can add it.

**Related, outside this design.** The organization's setting `allowed_actions` is `all`. GitHub
can enforce a list of the actions that may run at all ("Allow or block specified actions"). That
setting would close, at run time, an action that reaches a workflow without the person. The
program `organization` writes the neighbouring settings. It is listed as extra work, not designed.

## 4. What the new commit can reach

Before the merge, the pull request's own runs already start the new commit, with Dependabot's
read-only token and the Dependabot secrets a workflow names. Only the merge job names secrets, and
it runs the actions of honeyglass/actions at their pinned commit, not the pull request's. That
exposure exists today, before any click, and the rule does not change it.

After the merge, the new commit runs on every push to the default branch and in every later pull
request. In the public repositories:

| Repository | Jobs that run third-party actions | Third-party actions | Token | Secrets |
| :-- | :-- | :-- | :-- | :-- |
| utils, adx | `ci`: `checks` | `actions/checkout`; `actions/setup-node` inside the supply check, at the commit honeyglass/actions pins | `contents: read` | none |
| oriko | `ci`: `checks`, `install`, `quickstart`, `skill` | `actions/checkout`, `actions/setup-node` | `contents: read` | none |
| skills | `ci`: `checks`, `skill` | `actions/checkout`, `actions/setup-node` | `contents: read` | none |
| actions | `ci`: `checks`, `plugin-validate`; its own `action.yml` files in every caller | `actions/checkout`; `actions/setup-node` in four `action.yml`; `actions/create-github-app-token` in the merge action | `contents: read` in its own CI | none in its own CI; in a caller, see below |
| blog | `ci`: `format`, `lint`, `typecheck`, `build`, `test`, `local-tooling`, `deploy-dry-run` | `actions/checkout`, `actions/setup-node`, `actions/upload-artifact`, `actions/download-artifact` | `contents: read` | none; `build` makes the `dist/` that `deploy` publishes |
| blog | `ci`: `comment` (a pull request with failed tests) | `actions/checkout`, `actions/download-artifact`, `actions/github-script` | `contents: read`, `pull-requests: write` | none |
| blog | `ci`: `deploy` (a push to main) | `actions/checkout`, `actions/download-artifact`; `actions/setup-node` inside the supply check | `contents: read` | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, named by the deploy step |

The three Dependabot workflows of each repository name only actions of honeyglass/actions.

**blog's deployment is the sharpest case of a workflow.** The merge is a push to main, so the
updated `actions/checkout` and `actions/download-artifact` run in `deploy` minutes after the merge.
The Cloudflare token is named by the last step alone. The actions run before it on the same
machine: they can change the files that step runs (wrangler in `deploy/node_modules`), and the
tj-actions code read secrets from the runner's memory. An updated action in `build` can change the
`dist/` that is published, with no secret at all.

**The merge app's key is the sharpest case of all.** `actions/create-github-app-token` in the merge
action receives the private key in every calling repository. With the key, a token for contents
and pull requests of every repository the app is installed on can be made, and the app bypasses
`main: only the person` through a pull request. `actions/setup-node` in the check action runs
inside the job that answers `merge`. Both reach a caller only when the caller's pin of
honeyglass/actions moves, which a worker does by hand today.

### The person's click against the rule

| | The click today | The rule |
| :-- | :-- | :-- |
| reads the action's diff | no: 191326 changed lines for the measured update; three merges within 21 seconds | no |
| the tag names the pinned commit | not checked | checked, old and new |
| the commit belongs to the repository, on its default branch | not checked | checked |
| the release's age | Dependabot's cooldown of 3 days, a setting; in fact 6 to 9 days after the release for 7.2.0 | 14 days, enforced, by a time GitHub holds |
| no major | Dependabot's `ignore`, a setting | enforced by the check |
| the diff changes only pins | a look at the pull request | enforced, line by line |
| can stop when news of a compromise is out | yes | no |
| how long a fixed version waits | up to 41 days (measured) | it merges when Dependabot proposes it |

**Where the system gets less safe than today.**

1. Workflow files get a way to the default branch without the person. Today the check refuses
   every such file, and GitHub is expected to refuse the merge app's merge of one (not verified,
   item 1). After variant 2 the property of 2.1 is the only wall for them. A bug in it is a
   workflow change on a default branch.
2. The merge app's key can do more: with the Workflows permission, a stolen key can also change a
   workflow's triggers and token rights. The key can already put any other file on a default
   branch through a pull request.
3. Nobody can hold an update back because of news. The age, a pulled release and a release
   flagged as prerelease stand in for it. The person can still suspend the merge app's
   installation, which stops every merge at once.
4. The check grows: a second rule, a YAML read of workflow texts and up to 8 reads of another
   repository per move, in the job that answers `merge`.
5. A release that is bad and stays unnoticed for 14 days reaches every repository on the same
   schedule. The person's clicks did the same within seconds.

**Where it gets safer.**

1. The facts of 2.3 are checked. Today nobody checks one of them.
2. The age is enforced by the check, by a time GitHub holds. Today it is a setting of Dependabot.
3. A major cannot merge by a missing `ignore` line.
4. A fixed version of an action reaches every repository when Dependabot proposes it. Measured,
   a pin waited up to 41 days, and seven pull requests were closed unmerged.
5. A pull request the rule refuses says why. A tag that no longer names the pinned commit is a
   warning the person does not get today.

## 5. Where the check runs, and with which token

**In the `check` job, with the job's token** (as the plan decided for the registry reads, D22).

| | The `check` job today | With the reads of 2.3 |
| :-- | :-- | :-- |
| reads text from outside | the changed files at two commits, GitHub's answers, the npm registry, each by schema | also the changed workflows and `action.yml` files, and of the action's repository: its id, two tag refs, a compare, a release, one `action.yml`, each by schema |
| sees secrets | no secret; the job token reads contents, pull requests and checks | the same token |
| acts on the outside world | no: GET requests; its output goes to the merge job | no: GET requests only |

No job does all three. The token goes to `api.github.com` alone, as `apiOf` enforces today, so no
new server receives it. Unlike the registry reader, this reader takes `api` with the token: a
request without a token is limited to 60 an hour for the runner's address, which other jobs share.

**The schemas** (zod, in a file of their own): the repository (`id`, `full_name`,
`default_branch`); a tag ref (`ref`, `object.type` as `commit` or `tag`, `object.sha` as 40 hex);
an annotated tag (`object.type`, `object.sha`); the compare (`status`, the supply check's
`CompareSchema`); the release (`tag_name`, `draft`, `prerelease`, `immutable`, `published_at` as
an ISO time read into a finite number); the metadata file (`runs.using`, a string of at most 20
letters and digits). Every other field is dropped. The `action.yml` of another repository is the
one free text; the check keeps `runs.using` of it and prints nothing else.

**The bounds.** At most 10 distinct pairs of action and version per pull request, refused before
the first request (measured: 2). At most 8 requests per move. Each request within `FETCH_MS`
(30 s), all within 10 minutes, each answer at most the 100 MiB `ci/github.ts` already holds.

**When GitHub does not answer, or answers wrong.** As the registry reader: a refusal exits 2 and
writes no `merge=` line, so the merge job does not run.

| Answer | Kind, exit | What happens |
| :-- | :-- | :-- |
| none within 30 s, a 5xx, all reads over 10 minutes | `retry`, 2 | the run fails; the person re-runs it, or Dependabot's next commit is judged anew |
| a 403 or 429 with `x-ratelimit-remaining: 0` or `retry-after` | `retry`, 2 | the same; the text names the reset time. Today `ci/github.ts` reports every 403 as `ask`; the build changes that for a used-up limit |
| a 404 for the tag ref, the release or the `action.yml` | none, 0, `merge=false` | a fact: GitHub holds no such tag, release or file; the pull request waits with that reason |
| another status outside 2xx, a redirect | `ask`, 2 | the run fails |
| no UTF-8, no JSON, refused by a schema, over 100 MiB | `ask`, 2 | the run fails |
| more than 10 pairs to read | `ask`, 2, no request | the run fails |
| a move outside the pin grammar reaches the reader | `bug`, 2 | the first pass took it from a line it parsed |

**The stricter variant** (as B of the plan's 2.7): a job of its own with `permissions: {}` reads
the facts and hands them to the job that judges. Whether a token without rights reads a public
repository's data from a private one at the token's rate is not verified. It costs two more jobs
per repository. Not recommended here, for the reasons of D22.

## 6. honeyglass/actions itself

The rule works there the same way. Its pull requests change `action.yml` files (the open pull
request moves `actions/setup-node` in three of them), which the rule judges as any action file and
which need no Workflows permission. Dependabot reaches those files because the repository's
`.github/dependabot.yml` names each action's folder under `directories`, beside `/`; by GitHub's
page a `directory` of `/` covers the workflows and the root's `action.yml` alone. The rule does
not depend on that: it judges an `action.yml` at any path.

Three things are particular:

1. It has no auto-merge workflow yet. Until that later package, the rule merges nothing there.
2. That workflow must name its own check and merge actions by a pushed commit id, as `ci.yml`
   names the supply check, never by `./` or `$/`. A local path runs the pull request's own
   `action.yml`: the open pull request changes `dependabot-auto-merge/check/action.yml`, so the
   new `actions/setup-node` would run inside the job that judges it, before the verdict. With a
   commit id the judging job loads nothing of the pull request.
3. An update merged there changes what runs in every caller's check, find and merge job, but only
   once the caller's pin moves. With `actions/create-github-app-token` off the list, the merge
   action's update waits for the person.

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

## 8. The measurement

The 12 pull requests, each judged by section 2 with the list of section 3, the files of variant 2,
and the clock at its commit's time. The facts of GitHub were read on 2026-12-11; both releases are
immutable, so their tags named the same commits then. The verdicts assume the repository had the
auto-merge workflow. P1 to P5 are private repositories; the record that names them stays outside
this repository.

| Pull request | Today | File | Move | Age at its commit | At 14 days | At 3 days |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| utils #1 | closed | workflow | 7.0.0 → 7.1.0 | 38 days | merge | merge |
| actions #1 | merged | `action.yml` | 7.0.0 → 7.2.0 | 8 days | waits: 8 days public, merges from 14 on | merge |
| actions #6 | open | three `action.yml` | 7.0.0 → 7.2.0 | 8 days | waits: 8 days public | merge |
| oriko #1 | closed | workflow | 7.0.0 → 7.1.0 | not read | waits: 3 commits, and Dependabot writes one | waits |
| oriko #6 | merged | workflow, three lines | 7.0.0 → 7.2.0 | 6 days | waits: 6 days public | merge |
| skills #1 | merged | workflow | 7.0.0 → 7.2.0 | 8 days | waits: 8 days public | merge |
| P1 #1 | closed | workflow | 7.0.0 → 7.1.0 | 45 days | merge | merge |
| P2 #1 | merged | workflow | 7.0.0 → 7.2.0 | 8 days | waits: 8 days public | merge |
| P3 #4 | closed | 320 files | 7.0.0 → 7.1.0 | not read | waits: 109 commits; its base was rewritten | waits |
| P3 #5 | closed | workflow | 7.0.0 → 7.1.0 | 38 days | merge | merge |
| P4 #1 | closed | workflow | 7.0.0 → 7.1.0 | 49 days | merge | merge |
| P5 #1 | closed | workflow | 7.0.0 → 7.1.0 | 38 days | merge | merge |

Counts:

| | Facts hold | Merge at 14 days | Merge at 3 days |
| :-- | :-- | :-- | :-- |
| variant 2 (workflows and `action.yml`) | 10 of 12 | 5 | 10 |
| variant 1 (`action.yml` alone) | 2 of 2 | 0 | 2 |

For each of the 10: one commit of Dependabot, verified, one parent; one to three changed lines,
each a pin line and a step's `uses`; `actions/setup-node` on the list; a minor; both tags name
their commits; the new commit is `behind` main; `runs.using` is `node24`; the release is immutable.

What waits and why:

- 2 wait for their commits, whatever the rule: an npm pull request gets the same refusal.
- 5 wait at 14 days only because Dependabot proposed 7.2.0 after 6 to 8 days, with its cooldown at
  3. With the cooldown at 14 Dependabot would have opened them from 2026-12-16 on, and they merge.
- No pull request waits for the list, the tag, the default branch, `using` or immutability. The
  data holds one action only. An update of `actions/checkout`, which 12 repositories use, would
  wait: its releases are not immutable.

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

### 10.1 Files that change in honeyglass/actions

| File | Change |
| :-- | :-- |
| `dependabot-auto-merge/core/workflow.ts` (new) | the property of 2.1 and the moves of 2.2, pure |
| `dependabot-auto-merge/core/verdict.ts` | the two kinds of pull request, the workflow the check runs in, `ALLOWED_ACTIONS`, `ALLOWED_USING`, the second pass with the facts; the comment on `ALLOWED_FILES` |
| `dependabot-auto-merge/types.ts`, `index.ts` | `ActionFacts`; the action member of `Update`; the exports |
| `dependabot-auto-merge/ci/action.ts`, `ci/action.schema.ts` (new) | the reader of 2.3 and its schemas |
| `dependabot-auto-merge/ci/check.ts`, `ci/index.ts` | the reads between the passes; `GITHUB_WORKFLOW_REF`; the merge line |
| `dependabot-auto-merge/ci/github.ts` | a used-up rate limit is kind `retry` |
| `dependabot-auto-merge/check/action.yml` | its head comment |
| `dependabot-auto-merge/merge/action.yml` (variant 2) | `permission-workflows: write` for the token |
| `dependabot-auto-merge/README.md`, `SECURITY.md` | section 10.4 |
| `.github/dependabot.yml` | `cooldown.default-days: 14` in the `github-actions` entry, and its comment |
| `tests/api/dependabotautomerge.api.spec.ts`, `dist/` | section 10.3; the committed build |

In each calling repository: the pin move, `cooldown.default-days: 14` for `github-actions` in
`.github/dependabot.yml`, and the merge bullet of its SECURITY.md. The make-repo template gets the
same cooldown. On GitHub, by the person, for variant 2: the app's Workflows permission.

### 10.2 Names

Each is new and waits for the person's word. Searched in `dependabot-auto-merge/`,
`supply-check/` and `organization/`.

| Name | For | What the search met |
| :-- | :-- | :-- |
| `ALLOWED_ACTIONS` | the list of 3 | `ALLOWED_UPDATES`, `ALLOWED_FILES`: the same form. `ACTIONS_APP_ID` is GitHub Actions' app id, another thing. |
| `ALLOWED_USING` | the values of `runs.using` that pass | `using` is GitHub's key; the code has neither `using` nor `runtime`. |
| `ACTION_RELEASE_AGE` | 20160 minutes | `NEW_NAME_RELEASE_AGE` in `core/lockfile.ts`, the same number and unit; "release age" is pnpm's word. |
| `ACTION_FILE`, `WORKFLOW_FILE` | the two path patterns of 2.1 | `ALLOWED_FILES` holds file names and stays the npm kind's list. |
| `PinMove`, `pinMovesOf` | one changed pin line; the moves of the changed files | "pin" is the project's word for an action at a commit id (SECURITY.md) and for a git source (`Pin`, `pinsOf`, `PINNED` in the supply check, another shape in another package). "move" is the lockfile rule's word (`moveOf`). |
| `sha`, `version`, `from`, `to`, `name` | the fields of a move | `Commit.sha`, `Pin.sha`; `Update.name`, `from`, `to`. |
| `ActionFacts`, `actionReadsOf`, `actionFactsOf` | what GitHub holds of each action version read; the reads; the reader | `RegistryFacts`, `registryReadsOf`, `registryFactsOf`: the same three roles. "release" alone is taken: `isRelease` means a version without a prerelease part. |
| `publishedAt`, `releaseAge` | the release's time and age | both exist with these meanings in `RegistryFacts` and `Update`. |
| `core/workflow.ts`, `ci/action.ts` | the files | `core/lockfile.ts` and `core/manifest.ts` are named after the file they judge; an `action.yml` is no workflow, so the person may prefer `core/pin.ts`. |

### 10.3 Tests by case

Each cause has an allowed case, a refused case, and a second refused case of the same cause.

| Cause | Allowed | Refused | Second case |
| :-- | :-- | :-- | :-- |
| the files | one modified `action.yml`; three in three folders | a `package.json` beside it | an added `action.yml`; `.github/workflows/sub/x.yml`; in variant 1 a workflow |
| the judging workflow | another workflow changes | the file `GITHUB_WORKFLOW_REF` names changes | the same file under another name in that variable |
| the text | one pin line changes; three do | a changed `with:` line | a changed comment; a new line; CRLF on one line; a pin without its comment; `# v7` |
| the documents | a step's `uses` in a workflow and in a composite action | a reusable workflow's pin at `jobs.<id>.uses` | a pin line inside `run: |`; an anchor; two documents; a document nested past the stack |
| the same action | two lines at two old versions move to one new version | the repository's name changes on the line | the path below the repository changes |
| the list | `actions/setup-node` | an action not on it | the listed name under another owner; another case of letters |
| the move | 7.0.0 → 7.2.0; 7.1.0 → 7.1.1 | 7.2.0 → 8.0.0 | 0.3.1 → 0.4.0; 7.2.0 → 7.1.0; the same version at another commit |
| the repository | `id` and `full_name` as listed | another `id` | another `full_name`, as a renamed repository answers |
| the tags | a lightweight tag; an annotated tag | the new tag names another commit | no such tag (404); the old tag names another commit; a tag that names a tag |
| the default branch | `behind`; `identical` | `ahead` | `diverged`; a status the check does not know |
| `using` | `node24`; `node20` | `composite` | `docker`; `node26`; no `action.yml` at the path; an `action.yml` with an anchor |
| the release | immutable, 14 days and one minute | `immutable: false` | no release (404); a draft; a prerelease; `tag_name` of another tag |
| the age | 20160 minutes | 20159 minutes | a publish time after the clock; a clock that is no number |
| the reads | 10 pairs | 11 pairs, before any request | a 403 with a used-up limit is `retry`; a 500; no answer in time; a redirect; a schema mismatch |
| the passes | | a pull request that waits in the first pass sends no request to another repository | an npm pull request sends none |

Every npm test stays green unchanged: an npm pull request takes no new path.

### 10.4 SECURITY.md and README

SECURITY.md of honeyglass/actions, in the bullet "The merge app merges only what the check of
dependabot-auto-merge lets through", after the npm sentences:

> The check also passes an update of a GitHub Action, when the pull request changes only
> `action.yml` files [variant 2: and workflows], each only in lines that pin a step's action to a
> commit id with its version, and never the workflow the check runs in. The action's repository
> must stand on the check's list with GitHub's numeric id, as a name alone does not say whose
> repository it is, and only the person adds to that list. The move must be a minor or patch. For
> both versions the check reads GitHub: the tag of each version must name its commit, the new
> commit must lie on the repository's default branch, the action must be a JavaScript action at
> that commit, as a composite or Docker action can load code its commit id does not fix, and
> GitHub must hold the release immutable and have published it at least 14 days ago, as only an
> immutable release's tag cannot move, so only its publish time dates the commit. The 14 days are
> those a new package of other maintainers gets, because an action bundles its packages where the
> lockfile rule does not see them. Those reads are GET requests with the job's token to
> api.github.com alone, at most 10 versions, 8 requests each and 10 minutes in all.
> `actions/create-github-app-token` is not on the list: it receives the merge app's key, so its
> update waits for the person.

For variant 2, one more sentence there, and in the bullet on the merge app's bypass:

> The merge app holds the Workflows permission, which GitHub requires to merge a change to a
> workflow file. With it the app's key can change a workflow through a pull request, so the check
> of the changed lines is all that stands between a workflow and the default branch.

In "Dependabot moves the pins forward weekly": the cooldown for actions is 14 days, and why. In
"Dependencies install frozen and three days late": the sentence "an action [is] held by [its]
commit id alone" names the 14 days of an update the app merges.

README of `dependabot-auto-merge`: the first paragraph and the warning "An update of a GitHub
Action [...] never merges without the person" say what merges and what waits; the rule gets a
paragraph beside the lockfile rule's; the list and the two `using` values are named.

### 10.5 What only a trial on GitHub can show

1. Whether the merge app merges a pull request that changes only `action.yml` files without a new
   permission, and whether GitHub refuses one that changes a workflow until the app holds the
   Workflows permission. The whole split of variants 1 and 2 stands on this.
2. That the job token of a run Dependabot started reads another repository's refs, release,
   compare and contents, in a public and in a private calling repository, and that the release's
   answer holds `immutable` for that token.
3. Which date Dependabot's cooldown counts from, and so whether a pull request opened at a
   cooldown of 14 days passes the check's 14 days at once.
4. That `GITHUB_WORKFLOW_REF` names the workflow file in a run Dependabot started, in the form
   the check parses.
5. The requests against the token's 1000 an hour, which the supply check and the rerun workflow
   share in a repository.
6. A real update end to end: an immutable release of a listed action, 14 days old, merged by the
   app, and the push to main that follows.

### 10.6 Extra work noticed, not designed

- The organization's `allowed_actions` could name the allowed actions, enforced by GitHub at run
  time (section 3).
- Nothing checks that the auto-merge workflow of a calling repository names only actions of
  honeyglass/actions. A third-party step in its check or merge job would run inside the judging
  run of any pull request that updates it. The plan's open decision D57, that nothing in CI checks
  a calling repository's workflow rights, is the neighbouring gap.
- The reason a pull request waits stands only in the auto-merge job's output; the plan already
  notes it as the person's own todo.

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

# Security

Six documented supply chain attacks on GitHub Actions between 2024 and 2026 follow one
pattern. Something the workflow depends on is replaced, and the workflow hands it a
token. These are the rules this repository follows. A rule that acts at one line of a
workflow, of `supply-check/action.yml`, of `claude/plugin-validate/action.yml`, of
`pnpm-workspace.yaml` or of `.github/dependabot.yml` also stands there as a comment.
The settings of the organization honeyglass act on GitHub, not in a file of this repository:
the three rulesets, the workflow token's default, the pinning by commit id, pull requests by
GitHub Actions, Dependabot alerts and security updates for new repositories, and secret scanning
with push protection for public repositories. The program
`organization` of
[honeyglass/actions](https://github.com/honeyglass/actions/tree/main/organization) writes them,
and its README lists them; its REFERENCE.md holds the steps only the person does in the browser.

- **Every dependency is pinned.** `package.json` names each package at an exact version,
  and a package from GitHub at a full 40-character commit sha. No range, no tag and no
  branch reaches an install.
- **Every third party action is pinned to a full commit id, never to a tag.** That holds
  for the workflows and for the steps `supply-check/action.yml` and
  `claude/plugin-validate/action.yml` run. A tag can be moved to another commit by anyone
  who gains write access to the action's repository, and every workflow that names that
  tag then runs their code on its next run. That is how `tj-actions/changed-files` was
  compromised in March 2025. A commit id addresses the content and cannot be moved. A
  caller pins this repository's actions the same way, and so does this repository's own
  CI, which runs the supply check of a pushed commit.
  The organization honeyglass has GitHub enforce this with `sha_pinning_required`: an action
  from another repository that a workflow names runs only when a full commit id names it.
  A reusable workflow is not covered and can still be named by a tag, so its pin stays the
  author's rule.
- **`permissions: contents: read` stands at the top of every workflow.** A token that
  cannot write cannot push, tag or publish a release.
  The organization's default for the token is read as well, and no repository can choose
  write instead, so a workflow that lacks the line still gets a token that cannot write.
  A job's own `permissions` replace the line for that job, and one job's token can write: in
  `dependabot-rerun.yml` the job `rerun` holds `actions: write` and `pull-requests: read`, for
  the reason the bullet on that workflow below gives. In the same workflow the job `find`, and in
  `dependabot-rerun-active.yml` the job `rerun-active`, hold no right beyond `Metadata: read`
  (`permissions: {}`), as GitHub shows this public repository's pull requests, runs and workflow
  state to such a token. In `dependabot-auto-merge.yml` the job `check` reads contents, pull
  requests and checks (`contents: read`, `pull-requests: read`, `checks: read`).
- **No workflow token opens or approves a pull request.** The organization honeyglass does not
  let GitHub Actions create or approve pull requests, not even for a workflow that asks for
  `pull-requests: write`. No workflow here needs either, so both stay closed: code that runs in
  a job cannot put a change up for merge, or approve one, in the name of GitHub Actions.
  A workflow that must open a pull request uses a GitHub App of its own, installed on that
  repository alone, whose key is shared with that repository only. A stolen key then opens
  no pull request anywhere else.
- **`pull_request`, never `pull_request_target`.** The second one runs in the context
  of the target repository, with a writable token and the secrets in reach, while it
  checks out the fork's code. That is the pattern known as Pwn Request.
- **`actions/checkout` runs with `persist-credentials: false`.** Otherwise the job's
  token stays in `.git/config`, and every later step, including anything a dependency
  runs, can read it and use it.
- **No secrets.** No job gets a secret but the merge app's key, which the job `merge` of
  `dependabot-auto-merge.yml` gets (below). The supply check gets the job's read-only token
  alone, and only in `check` mode, to ask GitHub's API about a pinned commit, the repository's
  visibility, and honeyglass/actions' workflow templates at the commit its Dependabot workflows
  pin. The step of the plugin-validate action that runs the check gets no token. In both actions,
  `actions/setup-node` keeps its default and gets the job's token, to download Node.
- **The requests to GitHub follow no redirect.** No request of the programs
  dependabot-auto-merge, organization and supply-check to GitHub's API follows a redirect: each
  sends its token to GitHub's API alone and takes only the answer of the address it asked, as the
  registry reads do. GitHub's description of its API documents two redirects for their reads: a
  contents read answered 302, and a repository read answered 301, as a renamed or transferred
  repository answers. Each is left to the person and not followed with the token, so no answer of
  another address decides a merge, a setting or a pass of the supply check.
- **Only the person changes a default branch or a tag.** Two rulesets of the organization
  honeyglass cover every repository, a new one included: `main: only the person` refuses a push,
  a force push and a deletion on the default branch, and `tags: only the person` refuses
  creating, moving and deleting a tag. Only an organization admin bypasses them; the GitHub App
  honeyglass-dependabot-auto-merge bypasses the first one through a pull request only, in the
  repositories the person installed it on. Otherwise a stolen token with write access, or a
  workflow whose token can write, could put code on the default branch or move a tag to other
  code, and every workflow that pins it would run that code.
- **Only Dependabot creates or updates a Dependabot branch.** A third ruleset of the
  organization, `dependabot: only Dependabot`, covers every branch under `dependabot/` in every
  repository and refuses creating one and pushing to one, a force push and the "Update branch"
  button included, from anyone but Dependabot's GitHub App, an organization admin included. The
  merge app merges a pull request only when its one commit is Dependabot's, so a commit of anyone
  else would hold the pull request for the person; GitHub refuses that push instead. The check of
  dependabot-auto-merge passes only a pull request whose head branch lies under `dependabot/` in
  the repository itself, so the ruleset and the check hold the same branches: a Dependabot branch
  outside `dependabot/`, as another `separator`, `prefix` or `template` of
  `pull-request-branch-name` in `.github/dependabot.yml` gives it, which the ruleset does not
  cover, waits for the person. The rerun workflow re-runs only the runs of a pull request from
  such a branch too, so a run an older check judged, which read no head branch, is never re-run.
  Deleting such a branch stays open, as the merge app deletes one after the merge and holds no
  bypass there, which would let it push too.
  `setup` reads each ruleset back after it writes it and stops when GitHub holds a field other
  than sent, so a bypass GitHub did not keep as sent, which would refuse Dependabot's pushes
  without a sign, shows when `setup` runs. Before it writes, it takes GitHub's list of rulesets
  as whole only when the list holds fewer than a full page of 100, as a ruleset of a name it
  writes could stand on the next page and get a second one beside it, and it refuses a name
  GitHub lists twice, as it could not tell which of the two to replace; either refusal writes
  nothing.
- **The merge app merges only what the check of dependabot-auto-merge lets through.** The check
  passes a pull request Dependabot opened against the default branch from a branch under
  `dependabot/` of the same repository, with one verified commit of its own that changes only
  `package.json` and `pnpm-lock.yaml`, when every version it moves is a minor or patch or one a
  step of the lockfile rule lets through and a direct dependency moves only between two releases,
  or only `action.yml` files by the Actions rule below, and the required checks passed. The app
  bypasses `main: only the person`, so this check is all that stands between a package of the
  registry or an action and the default branch. For
  the packages new to a pull request's lockfile the check reads registry.npmjs.org, as only the
  registry tells whether a new package has the maintainers and source of the package that depends
  on it or has been public for 14 days. A new package without provenance under a version with
  provenance counts as one of another source, as a maintainer's stolen token publishes without
  provenance. For every other version the lockfile adds it reads who published it: a version
  whose publisher published none of the held versions of its package, each version as the
  registry serves it with the integrity its lockfile records, waits until it has been public for
  14 days and the registry still serves it with the lockfile's integrity, as code of a party the
  lockfile never trusted. The publisher is the account, by a name npm allows an account, or for
  trusted publishing the provider and the id of its configuration, so a release from another
  configuration waits as well. When a held version has provenance, a held package's new version
  waits 14 days too unless its SLSA provenance statement names the same source repository as that
  of the nearest held version with provenance: a stolen account token publishes without
  provenance, or with provenance from another repository. Those reads go to registry.npmjs.org
  alone, as GET requests without a token that follow no redirect, at most 50 packuments, 300
  attestations and 600 version manifests, 100 MiB a packument, 1 MiB an attestations answer or a
  version manifest and 10 minutes in all: the job holds a token that reads the repository, which
  must reach no other server, and an answer of the registry decides a merge, so no other server
  may give it and none may stall the job.
  The check also passes an update of a GitHub Action when the pull request changes only
  `action.yml` files outside `.github/workflows/`, each only in lines that pin a step's action to a
  commit id with its version. The action's repository must stand on the check's list with GitHub's
  numeric id, as a name alone does not say whose repository it is, and only the person adds to
  that list. The move must be a minor or patch, and each version of a repository must stand at one
  commit in all the pull request's pins, as its tag names one. For both versions the check reads
  GitHub: the tag of each version must name its commit, the new commit must lie on the
  repository's default branch, the action must be a JavaScript action at that commit, as a
  composite or Docker action can load code its commit id does not fix, and GitHub must hold the
  release immutable and have published it at least 14 days ago, as only an immutable release's tag
  cannot move, so only its publish time dates the commit. The 14 days give a bad release time to be
  found, as an action bundles its packages where the lockfile rule does not see them. Those reads
  are GET requests with the job's token to api.github.com alone: at most 10 pairs of an action and
  a version, refused before the first request, which with one commit for each version bound them
  to 48 requests, 30 s a request, and no request starts after 10 minutes.
  `actions/create-github-app-token` is not on the list: it receives the merge app's key, so its
  update waits for the person. An update in a workflow file always waits for the person: the merge
  app holds no Workflows permission, and a workflow sets the triggers, rights and secrets of its
  jobs. An `action.yml` runs in the CI that gates the pull request too when a workflow of the same
  repository uses it by a local path, so the check takes no trust in the new commit from that CI.
  In this repository `dependabot-auto-merge.yml` runs two jobs, and only the second gets a secret:
  the key of the GitHub App honeyglass-dependabot-auto-merge, a Dependabot secret that only a
  workflow Dependabot starts can read. The job `check` runs the check's npm code with the job's
  read-only token and no secret. The job `merge` runs on a machine of its own, where no npm code
  ran, and merges with `gh` alone the head commit `check` judged. The key stays safe this way:
  neither job checks out or runs code of the pull request, and the app's token `merge` makes can
  write only this repository's contents and pull requests, after the checks passed, and is
  revoked when the job ends.
  The steps, the rule and what waits stand in
  [dependabot-auto-merge/REFERENCE.md](dependabot-auto-merge/REFERENCE.md).
- **A repository's Dependabot workflows are honeyglass/actions' workflow templates.** The supply
  check finds every workflow file in `.github/workflows/` under the name of a workflow template,
  in any letter case, and every one whose YAML names an action of
  `honeyglass/actions/dependabot-auto-merge/`. When there is one, the files must be exactly those
  of `dependabot-auto-merge/workflows/public/` or `.../private/`, by the visibility GitHub names
  for the repository, byte for byte, with every pin one commit that GitHub places on
  honeyglass/actions' main. So a widened right, the other visibility's file, a leftover, a missing
  file or pins at two commits fail the required job, and nothing merges with them. A workflow file
  the check cannot read, one tracked as a symlink or YAML with an anchor, an alias, a merge key or
  an explicit tag, fails in every repository, as it may run one. The check reads a file by its
  name and by what it names: a workflow that runs the actions without naming them, through an
  action of the repository or a reusable workflow, passes it. Each of its reads of GitHub's API
  takes at most 30 seconds and 10 MiB. Once a day, before it reads any pull request, the rerun
  workflow's `find` job reads GitHub's record of each Dependabot workflow and fails unless the
  records fit the repository's visibility: a private repository made public, of which GitHub holds
  no record of `dependabot-rerun-active.yml`, fails that run within about a day, without a push,
  and gets no re-run until its files fit. Where it was measured, a file deleted from the default
  branch had no record after that push, so `find` sees it as the supply check does, while a file
  that ran only on another branch keeps a record GitHub names `active`.
- **Only a workflow template runs an action of dependabot-auto-merge.** Each of the five actions
  refuses to run, before any request, unless `github.workflow_ref`, which its `action.yml` passes
  from the context so that no caller sets it, names the one workflow template that uses it, in the
  repository the job runs in: `check` and `merge` `dependabot-auto-merge.yml`, `find-reruns` and
  `rerun` `dependabot-rerun.yml`, `rerun-active` `dependabot-rerun-active.yml`. So a workflow
  that runs an action through an action of the repository, a reusable workflow or under any other
  name is refused, and the supply check holds a file under such a name to its workflow template.
  This does not hold the merge app's key: the key is a Dependabot secret of the organization, and
  any workflow file that a Dependabot event starts can read it and use it without any action of
  honeyglass/actions; neither the supply check nor the actions see such a use.
- **CI runs on Linux only.** The supply check fails every workflow file with a job whose runner
  is not on `ALLOWED_RUNNERS` in `supply-check/core/runners.ts`, which holds `ubuntu-latest`
  alone; only the person adds a runner to it. A macOS runner minute costs about ten times a Linux
  one, and one runner image keeps CI the same in every repository; macOS runs stay on the
  developer's machine. The forms a job's runner may take stand in
  [supply-check/REFERENCE.md](supply-check/REFERENCE.md#the-runners).
- **A failed run of a Dependabot pull request runs again once, after three days.**
  `dependabot-rerun.yml` is scheduled once a day and can be started by hand, and runs two jobs,
  neither with a secret. In a public repository such as this one, GitHub disables a scheduled
  workflow after 60 days without activity; then no re-run comes until the person turns it on
  again with `gh workflow enable dependabot-rerun.yml -R honeyglass/actions`.
  The job `find` runs npm code and reads every open pull request of the repository, one from a
  fork included, with a token that holds no right beyond `Metadata: read` (`permissions: {}`),
  as this repository's pull requests and runs are public. Before it reads any pull request,
  `find` checks that GitHub runs the Dependabot workflows of this repository's visibility and no
  other, and fails otherwise, so a change of visibility shows within a day.
  Every version in a commit was published before the commit reached GitHub, which is when its
  first run was created, so three days later the release age can no longer refuse it. At its
  first daily run after that, `find` names each run of an open Dependabot pull request against
  the default branch from a branch under `dependabot/` of this repository that concluded
  `failure` on its first attempt, started before that moment, and was created in the last 30
  days. Once every other run of the commit passed, one of them on a re-run after the auto-merge
  run, it names the auto-merge run, which succeeded on its first attempt without a merge, so the
  check reads the checks as they now stand. No log text decides, so a failure of another cause
  runs again once too. A run that ended otherwise, such as cancelled or timed out, an auto-merge
  run that failed, and a run someone already re-ran by hand are not re-run; they wait for the
  person.
  The job `rerun` holds `actions: write`, the right GitHub requires to re-run, and
  `pull-requests: read`, to list the open pull requests. GitHub's table of the permissions of
  apps gives `actions: write` more: re-run any run of the repository, any of its jobs or its
  failed jobs; approve, cancel, force-cancel and delete a run; delete a run's logs, an artifact
  and caches; disable and enable a workflow; create a `workflow_dispatch` event; set the OIDC
  subject claim customization. So the job runs on a machine of its own, where no npm code ran,
  and runs `gh` alone. It takes run ids alone and re-runs a run only when GitHub, asked in that
  job, names it a `pull_request` run of `dependabot[bot]` on this repository's own branch whose
  commit is the head of an open pull request `dependabot[bot]` opened against the default
  branch from a branch under `dependabot/` of this repository. So a run of a merged pull
  request, of an earlier head, or of a branch the check refuses is never re-run, whatever `find`
  named. `gh`'s `--jq` keeps the logins, events and commit ids alone, so no title, branch name
  or text from outside reaches the shell. A re-run keeps its run's actor, event and commit, so it
  runs with Dependabot's privileges and `check` judges the same commit again. It also runs the
  workflow and its pins as they stood at its first run: a pull request opened before a pin moved
  is judged by the code it was first judged by.
- **A Dependabot pull request shows when its re-runs are off.** In a public repository GitHub
  turns a scheduled workflow off after 60 days without activity, and then the rerun workflow,
  which runs CI again once a young fix is three days old, re-runs nothing and cannot report it.
  On each Dependabot pull request `.github/workflows/dependabot-rerun-active.yml` runs the action
  `honeyglass/actions/dependabot-auto-merge/rerun-active`, which reads that workflow's state and
  fails unless GitHub names it `active`, naming the `gh workflow enable` that turns it on again.
  Its one job holds no right beyond `Metadata: read` (`permissions: {}`), as GitHub shows a
  public repository's workflow state to such a token, and runs `gh` alone, with no npm code. A
  private repository has no such file: there the job fails before any request and says to
  delete it.
- **Dependabot moves the pins forward, within their major version.** A pin nobody
  updates rots, and a rotten pin is an action that no longer gets its fixes. Dependabot proposes
  updates of actions monthly and of packages weekly: an update of an action in a workflow file
  waits for the person, and monthly keeps those pull requests few. `ignore` in
  `.github/dependabot.yml` keeps the version updates of actions and packages from proposing a
  major version, because a direct dependency's major version never merges by itself and the
  person raises one by hand when it is needed. A security update comes only for an npm package
  and is not held to this: GitHub raises no alert for an action pinned by commit id. Dependabot
  proposes an action's release once it is 14 days old (`cooldown.default-days: 14`): an update
  of a listed action in an `action.yml` of this repository merges once its release is 14 days
  old and the check lets it through, and an update in a workflow file always waits for the
  person; an npm version keeps three days.
- **Dependabot answers an alert with a pull request at once.** With Dependabot alerts and
  security updates, two settings of each repository on GitHub, Dependabot
  opens a pull request as soon as GitHub reports a known vulnerability in an npm package of
  `pnpm-lock.yaml` and a fixed version exists, outside the weekly schedule and without the
  three days a version update waits, so the fix does not wait for the week. CI's frozen
  install still refuses a version younger than three days, so a fix that young fails CI, and
  `dependabot-rerun.yml` runs CI again once, at its first daily run after three days have
  passed since the commit reached GitHub. `dependabot-auto-merge.yml` judges it by its lockfile,
  as it judges a version update.
  The organization's code security configurations turn both settings on in every new
  repository, the first in a private or internal one and the public one (below) in a public one,
  so none starts without them, and enforce them, so the repository's owner cannot switch them off;
  only an organization admin or security manager changes a configuration.
  The person turns on alerts and security updates in a repository made before the
  configuration, or transferred into the organization.
  The configuration also holds GitHub Advanced Security disabled, the value GitHub creates it
  with, so a run of `setup` restores it as it restores every other feature it sends. It leaves
  out reachability analysis when GitHub does not return it to the organization, as GitHub's docs
  return and take it only with access and one run got GitHub's 422 for it; any other feature
  GitHub's configuration does not show stops `setup` before the write. The configuration sends
  neither of GitHub's paid Code Security and Secret Protection, as GitHub takes them or Advanced
  Security, never both (its 400 to one run); `setup` keeps Advanced Security, which GitHub's answer
  holds and the read-back sees. Beside Advanced Security disabled GitHub takes the features of both
  products only disabled (its 422 to one run), so the configuration holds them disabled and
  enforced, and by GitHub's docs on configuration enforcement "repository owners cannot change the
  enablement status of features that are enabled or disabled by the configuration": a new private
  or internal repository has secret scanning, push protection and code scanning default setup off,
  and its owner cannot switch them on. No repository created after a run has shown it yet;
  switching one on is a change of the configuration in `setup`'s code.
- **Secret scanning and push protection guard every public repository.** A second code security
  configuration of the organization, `public: dependabot and secret scanning`, is the default for
  new public repositories, and `setup` attaches it to every existing public one. It enables secret
  scanning, which reports a credential found anywhere in a repository's history, and push
  protection, which refuses a push that brings one, so a leaked token is found and a new leak is
  stopped before it is public. Both are free in a public repository by GitHub's docs ("Public
  repository without GitHub Secret Protection": secret scanning and push protection), and the
  configuration enables Secret Protection, which secret scanning needs there and which GitHub bills
  only in private and internal repositories. Every other feature of Secret Protection and all of
  Code Security stay disabled, as they are paid or not stated as free. Enabling secret scanning
  scans the whole history and may raise alerts for old secrets; push protection acts on new pushes
  only. `setup` reads the configuration back, then the defaults (the first for private and
  internal, this one for public repositories, nothing else), then waits until each public
  repository holds it enforced and shows both features enabled. A refusal from the first default
  on sets the first back to the default it held before the run when that covered public
  repositories, so no refusal leaves a new public repository with less than it had. A repository
  that holds it but is
  no longer public gets the first configuration on the next run, before the attachment, so Secret
  Protection does not stay enabled where it is paid; between two runs it does, and a repository
  made public keeps secret scanning off until the next run. `setup` sends an update or an
  attachment only while GitHub applies neither configuration, as GitHub refuses one during its
  work. Private repositories stay without secret scanning. The run of 2026-12-11 showed GitHub
  taking this configuration and the public default on the organization's plan, holding
  `advanced_security: secret_protection` for it, and every public repository enforced with both
  features enabled. Not shown by a run yet: the move of a repository that is no longer public, a
  refused public default and the first set back after it, a 409 while GitHub applies a
  configuration, and the alerts of the history scan.
- **The package manager is pinned by hash.** `packageManager` in `package.json` names
  pnpm with the sha512 of its tarball, and Corepack, which ships with Node, refuses a
  download whose hash differs. No action installs pnpm: the one that would reads the
  version and drops the hash.
- **Dependencies install frozen and three days late.** `pnpm install --frozen-lockfile`
  refuses when the lockfile and `package.json` disagree, and every package in the
  lockfile carries its integrity hash. `minimumReleaseAge` in `pnpm-workspace.yaml`
  keeps pnpm from resolving a version younger than three days, and Dependabot waits the
  same three days before it opens a pull request for an npm version update, because a
  compromised release is usually found and pulled within hours. `blockExoticSubdeps` lets
  only a dependency named in `package.json` come from a git repository or a tarball URL,
  and `trustPolicy: no-downgrade` fails the install when a version carries weaker proof of
  its origin than the versions before it, which is what a stolen npm token looks like.
  The three days hold only for versions from the npm registry: a `github:` dependency
  and an action are held by their commit id, and an action the merge app merges also by its
  immutable release's 14 days.
- **No dependency runs an install script, and no pnpmfile loads.** pnpm blocks the
  lifecycle scripts of dependencies, the allow list `allowBuilds` in
  `pnpm-workspace.yaml` stays empty, and `strictDepBuilds` turns a script that would
  have been skipped into an install that fails. `ignorePnpmfile: true` keeps pnpm from
  loading a `.pnpmfile.cjs`, whose code would run at every install, and the supply check
  refuses a `pnpm-workspace.yaml` without it. The supply-check and plugin-validate actions
  install with `--ignore-scripts` and `--ignore-pnpmfile` as well.
- **The supply-check and plugin-validate actions install in their own folder.** Each
  installs its own dependencies, without the dev ones, from this repository's lockfile
  before it reads the caller's files, so no file of the caller decides what it installs
  or runs. Its Node comes without a cache, so no store another run saved reaches that
  install.
- **No bundle.** The committed `dist/` is this repository's own TypeScript, compiled by
  `tsc` file by file; `pnpm test` fails when it differs from a fresh build. Every
  dependency comes from its own package, pinned as above.

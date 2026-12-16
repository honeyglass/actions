# Organization

`setup` writes the security settings of your GitHub organization in one run: who may change
a default branch or a tag, what the token of a GitHub Actions workflow may do, and which of
GitHub's security features are on. You run it as an organization admin, and each run restores a
setting it writes that was changed by hand.

Its three rulesets, GitHub's rules for who may change a branch or a tag, cover every repository of
the organization, a new one included, so no repository waits for a setup of its own.

## Requirements

Two kinds of points stand here: what `setup` needs to run, and what you check before the first run.

To run, `setup` needs:

- **The token of an organization admin**: `setup` writes the organization's settings with it.
  `gh`'s token needs the scopes `admin:org` and `repo`.
- **The app id of the merge app**, the GitHub App that
  [dependabot-auto-merge](../dependabot-auto-merge/README.md), the tool of this repository that
  merges the pull requests of Dependabot, GitHub's bot that proposes updates, merges with: `setup` names it in the
  ruleset of the default branch, so the app may merge into that branch through a pull request.
  `setup` refuses a command without the id.

Before the first run, you check every repository's workflows, the files GitHub Actions runs.
`setup` runs without these checks, but two settings it writes then stop a workflow that is not
ready:

- **Every workflow names each action by a full commit sha.** `setup` switches on "Require actions
  to be pinned to a full-length commit SHA", and GitHub then refuses to run a workflow that uses
  an action by tag or branch.
- **Every workflow that opens a pull request does so with a GitHub App's token.** `setup` switches
  off "Allow GitHub Actions to create and approve pull requests", and a workflow's own
  `GITHUB_TOKEN` then may no longer open or approve one. The setting limits only that token: an
  app's token still opens pull requests.

## Install

You set an organization up once, in three steps:

1. **Merge app**: create the app in the browser, as code cannot create a GitHub App; step 3 needs
   its app id ([Done by you in the browser](REFERENCE.md#done-by-you-in-the-browser)).
2. **Workflows**: make the two checks of "Requirements" in every repository.
3. **`setup`**: run it in a checkout of honeyglass/actions, after
   `pnpm install --frozen-lockfile --ignore-scripts` ([The command](REFERENCE.md#the-command)):

```sh
GITHUB_TOKEN=$(gh auth token) node dist/organization/ci/index.js setup <org> <app id>
```

Run it again after a change to a setting it writes, and after a repository's visibility changes
([When a repository's visibility changes](REFERENCE.md#when-a-repositorys-visibility-changes)).

`setup` also comes as the program `organization` of the package `@honeyglass/actions`, which
exports the three rulesets as data ([As a package](REFERENCE.md#as-a-package)).

## An example

An admin of the organization honeyglass runs `setup` for the first time, with the merge app's id:

```sh
GITHUB_TOKEN=$(gh auth token) node dist/organization/ci/index.js setup honeyglass 6112728
```

1. `setup` writes each setting, then prints one line per setting and exits 0.
2. The first line reads `honeyglass: ruleset "main: only the person" created`. The person is an
   organization admin: you.
3. A later run prints `replaced` there.

Had GitHub listed two rulesets of that name, `setup` would write nothing, print a refusal, its
message when it stops, that says so, and exit 2.

## What `setup` writes

| Setting                                                      | After a run                                                                                                                                              |
| :----------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Ruleset](REFERENCE.md#the-rulesets) `main: only the person` | GitHub refuses an update, a deletion and a force push of a default branch, except by an organization admin, and by the merge app through a pull request. |
| Ruleset `tags: only the person`                              | GitHub refuses the creation, update and deletion of a tag, except by an organization admin.                                                              |
| Ruleset `dependabot: only Dependabot`                        | GitHub refuses the creation and update of a branch under `dependabot/`, except by Dependabot.                                                            |
| [GitHub Actions](REFERENCE.md#github-actions)                | A workflow's token writes only where its file asks for it under `permissions:`, and the two settings of "Requirements" hold.                             |

## The two code security configurations

A code security configuration is a named set of GitHub's security features. Secret scanning finds keys and tokens pushed to a repository; push protection blocks a push that
holds one.

| Configuration                          | `dependabot: alerts and security updates`                               | `public: dependabot and secret scanning`                          |
| :------------------------------------- | :---------------------------------------------------------------------- | :---------------------------------------------------------------- |
| Holds for                              | each private or internal repository created after it became the default | every repository that is public at a run, and each new public one |
| Dependabot alerts and security updates | enabled                                                                 | enabled                                                           |
| Secret scanning, push protection       | disabled                                                                | enabled                                                           |
| Generic patterns, such as private keys | disabled                                                                | enabled                                                           |
| Private vulnerability reporting        | as each repository has it                                               | enabled                                                           |
| A repository's owner changes these     | no: enforced                                                            | no: enforced                                                      |

A private or internal repository that existed before keeps its own settings, unless it still holds
the public configuration
([Dependabot alerts and security updates](REFERENCE.md#dependabot-alerts-and-security-updates)).
Enabling secret scanning scans a repository's entire Git history, so the first run may raise
alerts for secrets pushed before it
([Secret scanning in public repositories](REFERENCE.md#secret-scanning-in-public-repositories)).

## The three numbers

| Number                | Holds for                                                                                                                                                              | Changed by      |
| :-------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------- |
| 5000 ms (5 seconds)   | the time between two checks while `setup` waits for GitHub                                                                                                             | `--interval-ms` |
| 300000 ms (5 minutes) | each single wait, not the whole run, which has several                                                                                                                 | `--timeout-ms`  |
| 100                   | 100 or more rulesets, configurations (GitHub's own included), public repositories or repositories of one configuration: `setup` refuses, as a later page may hold more | no option       |

## The flow

```text
 1 protect          2 restrict          3 configure         4 attach            5 reserve

 rulesets for ──▶   GitHub        ──▶   two code      ──▶   public        ──▶   ruleset for
 the default        Actions             security            configuration       Dependabot's
 branch and tags    settings            configurations      to every public     branches
                                                            repository
```

1. **Protect**: `setup` writes the rulesets for the default branch and for tags.
2. **Restrict**: it writes the settings of GitHub Actions.
3. **Configure**: it creates or updates both configurations and makes each the default for new
   repositories of its visibility.
4. **Attach**: it attaches the public configuration to every public repository and waits until
   GitHub enforces it in each.
5. **Reserve**: it writes the ruleset for Dependabot's branches last, so a refusal of it holds
   back no setting before it.

After each ruleset and configuration, `setup` checks that GitHub holds what it sent. Each step in
detail: [How setup writes](REFERENCE.md#how-setup-writes).

## When something fails

A refusal is what `setup` prints on stderr when it stops. The line that starts with `Refused` says
why, `Next:` says what to do, the line after it, where present, names the settings written before,
and `Cause:`, where present, holds GitHub's answer or the error. The settings after the refusal are
not written, and a run again writes them all. After `Refused (bug)` without the line of written
settings, it is unknown which were written.

| You see …                             | Do this                                                                                                                   |
| :------------------------------------ | :------------------------------------------------------------------------------------------------------------------------ |
| `Refused (fix)`                       | An argument is wrong: run the command as `Next:` shows it.                                                                |
| `Refused (retry)`                     | Run `setup` again when `Next:` says, such as once GitHub finished applying a configuration.                               |
| `Refused (ask)` and `GitHub answered` | Read `Cause:` and `Next:`; for a 401, 403 or 404, check first that the token is an organization admin's with both scopes. |
| any other `Refused (ask)`             | Do what `Next:` names.                                                                                                    |
| `Refused (bug)`                       | Report it at honeyglass/actions with the `Cause:`.                                                                        |

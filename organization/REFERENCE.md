# Organization: reference

The details behind the [README](README.md). Read the README first. Each section here answers one
question and can be read alone.

- [The rulesets](#the-rulesets)
- [GitHub Actions](#github-actions)
- [Dependabot alerts and security updates](#dependabot-alerts-and-security-updates)
- [Secret scanning in public repositories](#secret-scanning-in-public-repositories)
- [When a repository's visibility changes](#when-a-repositorys-visibility-changes)
- [The command](#the-command)
- [How setup writes](#how-setup-writes)
- [When setup stops](#when-setup-stops)
- [Done by you in the browser](#done-by-you-in-the-browser)
- [As a package](#as-a-package)

`<org>` stands for the login of your organization. A run is one execution of `setup`.

## The rulesets

A ruleset is GitHub's set of rules for who may change a branch or a tag. A bypass is someone
GitHub lets skip the rules. `setup` writes three rulesets for the whole organization, so they
cover every repository, a new one included.

| Ruleset                       | Covers                           | Refuses                    | Bypass                                                              |
| :---------------------------- | :------------------------------- | :------------------------- | :------------------------------------------------------------------ |
| `main: only the person`       | the default branch               | push, deletion, force push | every organization admin; the merge app through a pull request only |
| `tags: only the person`       | every tag                        | creation, move, deletion   | every organization admin                                            |
| `dependabot: only Dependabot` | every branch under `dependabot/` | creation, push, force push | Dependabot only                                                     |

"The person" in the names is an organization admin: you. The merge app is the GitHub App
[dependabot-auto-merge](../dependabot-auto-merge/README.md) merges with. Why no one else changes a default branch or a tag stands in
[SECURITY-REFERENCE.md](../SECURITY-REFERENCE.md#rulesets).

The third ruleset keeps everyone but Dependabot off its branches, as dependabot-auto-merge merges
only a pull request whose one commit is Dependabot's. To change a Dependabot pull request, comment
`@dependabot recreate` on it, or close it.

Not covered by the third ruleset:

- **Deleting a branch**: the merge app deletes the branch after the merge.
- **A branch outside `dependabot/`**: a repository whose `.github/dependabot.yml` changes
  `pull-request-branch-name` gets such branches. dependabot-auto-merge leaves their pull requests
  to you.

If GitHub refuses Dependabot as the bypass, `setup` stops at the third ruleset on every run;
every setting before it is written.

> [!WARNING]
> When the third ruleset refuses a push of Dependabot's, the pull request shows no sign of it:
> Dependabot then opens or updates none.

A run that passes shows that GitHub holds Dependabot as the bypass, not that Dependabot's push
passes.

You see such a refused push under the repository's Settings → Rules → Insights, or with:

```sh
gh api 'repos/<org>/<repository>/rulesets/rule-suites?rule_suite_result=fail'
```

The organization's own list of rule suites needs GitHub Enterprise, so look per repository.

> [!WARNING]
> A repository's own ruleset of the same name stays beside the organization's, and GitHub applies
> both. Delete the repository's copy once the organization's is active.

The rulesets stand in [`core/rulesets.ts`](core/rulesets.ts).

## GitHub Actions

GitHub Actions runs a repository's workflows, the files under `.github/workflows/`. `setup` writes
three settings that hold for every workflow of the organization:

| Setting                                                  | After a run                                                                  |
| :------------------------------------------------------- | :--------------------------------------------------------------------------- |
| Workflow permissions                                     | read: a workflow writes only where its file asks for it under `permissions:` |
| Allow GitHub Actions to create and approve pull requests | off: a workflow's own `GITHUB_TOKEN` opens and approves no pull request      |
| Require actions to be pinned to a full-length commit SHA | on: GitHub refuses to run a workflow that names an action by tag or branch   |

Which repositories may run Actions, and which actions they may use, stay as you set them.

> [!WARNING]
> The second and the third setting stop a workflow that is not ready for them. Check the two points
> of [Requirements](README.md#requirements) in every repository before the first run.

You see the settings under your organization's Settings → Actions → General. They stand in
[`ci/permissions.ts`](ci/permissions.ts).

## Dependabot alerts and security updates

A code security configuration is a named set of GitHub's security features. `setup` writes two.
GitHub gives the first, `dependabot: alerts and security updates`, to every new private or internal
repository:

| Feature                                         | Value |
| :---------------------------------------------- | :---- |
| Dependency graph                                | on    |
| Dependabot alerts                               | on    |
| Dependabot security updates                     | on    |
| Secret scanning, push protection, code scanning | off   |

The features that are off need a paid license of
[GitHub Advanced Security](https://docs.github.com/en/billing/concepts/product-billing/github-advanced-security)
in a private or internal repository. The configuration leaves three features as each repository
has them: automatic dependency submission, reachability analysis and private vulnerability
reporting, which GitHub offers in public repositories alone.

So from its first push, GitHub reports a known vulnerability in a dependency of a new repository,
and Dependabot opens a pull request with the fixed version.

The configuration is enforced: a repository's owner cannot switch any of these features. To turn
secret scanning or code scanning on for private repositories, change `CONFIGURATION` in
[`ci/configuration.ts`](ci/configuration.ts) and run `setup` again. No repository created after a
run has shown the configuration yet.

Nothing happens by itself for these:

- **A private or internal repository that existed before** keeps its own settings.
- **A repository transferred into the organization** gets no configuration. Attach the one of its
  visibility in the browser, or run `setup` for a public one.

> [!WARNING]
> Both configurations are enforced. A repository that should differ from its configuration needs
> you to detach the configuration from it first. The next run attaches a public one again.

You see the configurations under your organization's Settings → Advanced Security →
Configurations.

## Secret scanning in public repositories

Secret scanning reports a key or a token it finds in a repository. Push protection refuses a push
that holds one. The second configuration, `public: dependabot and secret scanning`, adds both to the
Dependabot features of the first, for every public repository. It also turns on generic patterns,
so both cover secrets that no service issues, such as private keys and connection strings with a
password. Code scanning and the other paid features stay off,
as GitHub's [docs](https://docs.github.com/en/billing/concepts/product-billing/github-advanced-security)
do not name them free for public repositories. The docs name no price for generic patterns either,
but GitHub bills Secret Protection only for the active committers of private and internal
repositories.

It also turns on private vulnerability reporting, so anyone can report a vulnerability to you in
private, as a draft security advisory.

The configuration is enforced: a repository's owner cannot switch secret scanning, push
protection or private vulnerability reporting off.

| Repository                   | Gets the configuration                                 |
| :--------------------------- | :----------------------------------------------------- |
| public at a run              | from that run, which waits until GitHub has applied it |
| new and public               | from GitHub at once                                    |
| made public between two runs | from the next run                                      |

> [!WARNING]
> The first run scans the whole Git history of each public repository. It may raise alerts on the
> repository's Security tab for secrets pushed long before. No run has shown such alerts yet.

Push protection acts only on new pushes. It changes nothing that was pushed before.

## When a repository's visibility changes

Each configuration fits one visibility. GitHub bills secret scanning in a private or internal
repository, so a repository that leaves the public side has to leave the public configuration too.

| When               | Made private or internal                           | Made public                               |
| :----------------- | :------------------------------------------------- | :---------------------------------------- |
| Until the next run | keeps the public configuration, secret scanning on | keeps the first, secret scanning off      |
| At the next run    | `setup` attaches the first configuration           | `setup` attaches the public configuration |

> [!WARNING]
> Between two runs nothing moves such a repository. Run `setup` after a visibility changes.

A repository no longer public that you detached yourself stays as it is. A public one you
detached gets the public configuration again at the next run. `setup` prints a
line for each repository it moves back to the first configuration. No run has shown such a move
yet.

## The command

`setup` is the one command of the program `organization`. You run it in a checkout of
honeyglass/actions:

```sh
pnpm install --frozen-lockfile --ignore-scripts
GITHUB_TOKEN=$(gh auth token) node dist/organization/ci/index.js setup <org> <app id> \
  [--interval-ms <ms>] [--timeout-ms <ms>]
```

`--frozen-lockfile` stops the install when the lockfile and `package.json` disagree, and
`--ignore-scripts` runs no install script of a package.

| Input                | What it is                                                                         |
| :------------------- | :--------------------------------------------------------------------------------- |
| `<org>`              | your organization's login                                                          |
| `<app id>`           | the id of the merge app, a whole number                                            |
| `--interval-ms <ms>` | the time between two checks while `setup` waits for GitHub; 5000 unless given      |
| `--timeout-ms <ms>`  | the longest time of one wait; 300000 (5 minutes) unless given                      |
| `GITHUB_TOKEN`       | the token of an organization admin, with the scopes `admin:org` and `repo`         |
| `GITHUB_API_URL`     | leave it unset; `setup` refuses any server but GitHub's, and a local one for tests |

`setup` refuses any other argument, and an input that does not fit its row.

When it is done, `setup` prints one line per setting and exits 0. A run in honeyglass printed:

```text
honeyglass: ruleset "main: only the person" replaced
honeyglass: ruleset "tags: only the person" replaced
honeyglass: workflow token read, pull requests by GitHub Actions off
honeyglass: actions pinned by commit sha required
honeyglass: code security configuration "dependabot: alerts and security updates" updated; setup leaves out dependabot_reachability, which GitHub returns only to an organization with access and does not return to honeyglass
honeyglass: code security configuration "public: dependabot and secret scanning" created; setup leaves out dependabot_reachability, which GitHub returns only to an organization with access and does not return to honeyglass
honeyglass: code security configuration "dependabot: alerts and security updates" default for new private and internal repositories
honeyglass: code security configuration "public: dependabot and secret scanning" default for new public repositories
honeyglass: code security configuration "public: dependabot and secret scanning" attached to every public repository
honeyglass: secret scanning, its generic patterns and push protection enabled in blog, utils, actions, oriko, skills, adx
honeyglass: ruleset "dependabot: only Dependabot" replaced
```

`; setup leaves out …` names a feature your organization lacks, so `setup` does not set it.
`; GitHub answers no …` names features `setup` set but cannot check.

The command stands in [`ci/index.ts`](ci/index.ts).

## How setup writes

`setup` writes in five steps, in the order of [The flow](README.md#the-flow). After it writes a ruleset
or a configuration, it reads it back from GitHub and stops when GitHub holds something else.

| Step        | What `setup` writes                                                                                      | It also stops when                                                                   |
| :---------- | :------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| 1 Protect   | the rulesets `main: only the person` and `tags: only the person`                                         | two rulesets carry a name it writes                                                  |
| 2 Restrict  | the three settings of GitHub Actions                                                                     | no further case                                                                      |
| 3 Configure | both configurations, and each as the default for new repositories of its visibility                      | two configurations carry one of its names, or GitHub's or an enterprise's carries it |
| 4 Attach    | the first configuration to repositories no longer public, then the public one to every public repository | a public repository is not enforced when the wait ends                               |
| 5 Reserve   | the ruleset `dependabot: only Dependabot`                                                                | as in step 1                                                                         |

When a step stops, the steps after it write nothing. A run again writes everything again.

> [!WARNING]
> A ruleset that GitHub holds other than `setup` sent stays on GitHub that way. It stays so until
> you disable or delete it in the browser.

**The waits**: while GitHub applies a configuration, `setup` waits, each time up to the timeout.
A run may wait several times. If setting a default fails, `setup` tries to make the first configuration the default again where it was before; the refusal says whether that
worked. No run has shown this yet.

**The limit of 100**: `setup` reads at most 100 entries of a list and stops when a list holds 100
or more. The list of configurations counts GitHub's own and an enterprise's
too. With 100 or more, delete unused rulesets or configurations until fewer remain.

> [!WARNING]
> With 100 or more public repositories, or 100 or more under one configuration, `setup` stops on
> every run before it attaches the public configuration. Only a change of its code helps.

The steps stand in [`ci/setup.ts`](ci/setup.ts) and [`ci/configuration.ts`](ci/configuration.ts).

## When setup stops

When `setup` stops, it prints a refusal on stderr and exits 2. An example: GitHub lists two
rulesets named `main: only the person`, so `setup` writes nothing.

```text
::stop-commands::<random token>
Refused (ask) at organization: GitHub lists 2 rulesets of honeyglass named "main: only the person", and setup writes a single one of each name.
Next: ask the person to keep at most one ruleset of honeyglass named "main: only the person", and to rename or delete the others, then run setup again.
Nothing was written.
::<random token>::
```

The first and the last line only matter when `setup` runs in a workflow; ignore them.

| Line                   | Says                                                                                                            |
| :--------------------- | :-------------------------------------------------------------------------------------------------------------- |
| `Refused (<kind>) …`   | the kind, and why `setup` stopped                                                                               |
| `Next: …`              | what you do; "ask the person" means the decision is yours                                                       |
| the line after `Next:` | where present, what was written before: `Nothing was written.`, or the list under `Written before the failure:` |
| `Cause: …`             | where present, GitHub's answer or the error                                                                     |

What you do for each kind stands in [When something fails](README.md#when-something-fails).

| Kind    | Comes when                                                                                                                                    |
| :------ | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| `fix`   | an argument is wrong; `Next:` names the program `organization`, which is `node dist/organization/ci/index.js`                                 |
| `retry` | GitHub did not answer, was busy, or still applied a configuration when the wait ended                                                         |
| `ask`   | GitHub refused a request, or a check of `setup`'s failed                                                                                      |
| `bug`   | `setup` threw, or GitHub's answer has a form `setup` does not expect; without a line after `Next:`, it is unknown which settings were written |

## Done by you in the browser

A GitHub App acts under its own name, in the repositories you install it on. Code cannot create
an app or its key, and the key never passes through `setup`, so you do this. Two apps take part:

| App                                           | Needed by                                                            | Its secrets                                                                          |
| :-------------------------------------------- | :------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| the merge app                                 | dependabot-auto-merge, and `setup`, which takes its app id           | Dependabot secrets ([why](../dependabot-auto-merge/REFERENCE.md#the-workflow-files)) |
| an app for workflows that open a pull request | each such workflow, as its own `GITHUB_TOKEN` may no longer open one | Actions secrets                                                                      |

In honeyglass, as an example:

| App                                | App id  | Installation                                                                              | Secrets                                                                |
| :--------------------------------- | :------ | :---------------------------------------------------------------------------------------- | :--------------------------------------------------------------------- |
| `honeyglass-dependabot-auto-merge` | 6112728 | [190376848](https://github.com/organizations/honeyglass/settings/installations/190376848) | `DEPENDABOT_AUTO_MERGE_CLIENT_ID`, `DEPENDABOT_AUTO_MERGE_PRIVATE_KEY` |
| `honeyglass-baseline-update`       | 6120786 | [190564996](https://github.com/organizations/honeyglass/settings/installations/190564996) | `BASELINE_UPDATE_CLIENT_ID`, `BASELINE_UPDATE_PRIVATE_KEY`             |

The steps, once per app:

1. [Create the app](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app)
   under your organization's Settings → Developer settings → GitHub Apps → New GitHub App: webhook
   off, installable only on this account, repository permissions Contents and Pull requests, both
   read and write.
2. [Install it](https://docs.github.com/en/apps/using-github-apps/installing-your-own-github-app)
   from the app's settings → Install App → your organization → Only select repositories. Pick the
   repositories that need it. A repository it is not installed on gives it no token.
3. [Generate its private key](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps)
   under the app's settings → Credentials → Key pairs. The browser downloads it as a `.pem` file.
4. Set the secrets from the app's client id and the `.pem`, for the repositories of the
   installation, comma-separated. `rm` deletes the key only after the upload worked. For the
   second app, use the names your workflow reads:

```sh
gh secret set DEPENDABOT_AUTO_MERGE_CLIENT_ID --org <org> --app dependabot \
  --visibility selected --repos '<repositories>' --body '<client id>'
gh secret set DEPENDABOT_AUTO_MERGE_PRIVATE_KEY --org <org> --app dependabot \
  --visibility selected --repos '<repositories>' < ~/Downloads/<key>.pem && rm ~/Downloads/<key>.pem

gh secret set BASELINE_UPDATE_CLIENT_ID --org <org> --app actions \
  --visibility selected --repos '<repositories>' --body '<client id>'
gh secret set BASELINE_UPDATE_PRIVATE_KEY --org <org> --app actions \
  --visibility selected --repos '<repositories>' < ~/Downloads/<key>.pem && rm ~/Downloads/<key>.pem
```

A repository you add to an app later needs steps 2 and 4 again: the installation, and the
repository in `--repos` of each secret.

## As a package

The package `@honeyglass/actions` exports the three rulesets as data, in the form GitHub's API takes
them. It writes nothing itself.

```ts
import { rulesetsOf } from '@honeyglass/actions/organization';

const [main, tags, dependabot] = rulesetsOf({ merge: mergeAppId, dependabot: dependabotAppId });
```

`merge` is the merge app's id, and `dependabot` the id of Dependabot's GitHub App. Beside
`rulesetsOf`, the package exports `ORGANIZATION_ADMIN`, the bypass of the role organization admin,
and `Ruleset`, the type of a ruleset. The exports stand in [`index.ts`](index.ts).

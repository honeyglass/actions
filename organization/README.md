# organization

The settings of the organization honeyglass, each with its reason: the ones `setup` writes, and
the ones only the person can make in the browser. `setup` writes every setting it knows, so a run
restores a setting changed by hand.

## The rulesets

Three rulesets cover every repository of the organization, a new one included, so no repository
waits for a setup of its own: two let only the person change a default branch or a tag, the third
lets only Dependabot create and push to a branch of its own.

| Ruleset | Covers | Refuses | Bypass |
| :-- | :-- | :-- | :-- |
| `main: only the person` | the default branch | update, deletion, force push | organization admin always; the merge app through a pull request only |
| `tags: only the person` | every tag | creation, update, deletion | organization admin always |
| `dependabot: only Dependabot` | every branch under `dependabot/` | creation, update, a force push included | Dependabot always |

A tag names a commit that someone may run, so whoever moves it changes what runs. The merge app
is the GitHub App [`dependabot-auto-merge`](../dependabot-auto-merge/README.md) merges with; it
acts only in the repositories the person installed it on. The checks it waits for are a ruleset
of each repository, as their list differs per repository.

dependabot-auto-merge merges a pull request only when its one commit is Dependabot's, so a push
of anyone else to a Dependabot branch, the person's "Update branch" included, would hold the pull
request for the person. `dependabot: only Dependabot` refuses that push on GitHub, and the
creation of such a branch by anyone else too. Deleting one stays open, as the merge app deletes
the branch after the merge and holds no bypass here, which would let it push too. `setup` reads
the id of Dependabot's GitHub App from GitHub, as the app of the slug `dependabot` that GitHub
owns, and names it as the only bypass. The ruleset covers Dependabot's branches under the default
prefix `dependabot/`; a repository whose `.github/dependabot.yml` sets another `separator`,
`prefix` or `template` of `pull-request-branch-name` has branches outside it, which it does not
cover, and [dependabot-auto-merge](../dependabot-auto-merge/README.md) leaves their pull requests
to the person, as it merges only from a branch under `dependabot/` of the repository itself.

`setup` writes this ruleset last, after every other setting. Whether GitHub takes Dependabot as
the bypass of an organization's ruleset shows only when `setup` runs: if GitHub refuses it, as a
422 to the ruleset's request, `setup` stops at this ruleset on every run, and every setting before
it is written and restored as before.

> [!WARNING]
> `setup` checks that GitHub holds Dependabot as the only bypass, not that GitHub lets Dependabot's
> push pass by it. A push of Dependabot's that the ruleset refuses fails without a sign in the
> pull request: Dependabot then opens or updates none. Each repository's rule insights, under its
> Settings → Rules → Insights
> ([GitHub's docs](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/managing-rulesets-for-a-repository#viewing-insights-for-rulesets)),
> show it, the organization's rulesets included:
> `gh api 'repos/honeyglass/<repository>/rulesets/rule-suites?rule_suite_result=fail'`. The
> organization's own list of rule suites needs GitHub Enterprise. To change a Dependabot pull
> request, comment `@dependabot recreate` on it, or close it.

> [!WARNING]
> A ruleset of the same name in a repository stays beside the organization's, and GitHub applies
> both. Delete the repository's copy once the organization's is active.

## GitHub Actions

| Setting | Value | Why |
| :-- | :-- | :-- |
| Workflow permissions | read | A workflow's token writes only where its file asks for it under `permissions:`. |
| Allow GitHub Actions to create and approve pull requests | off | No workflow opens a pull request or approves one, which counts as a review; a pull request comes from the person or from an app the person installed. |
| Require actions to be pinned to a full-length commit SHA | on | A tag can move to other code, a commit sha cannot; GitHub refuses to run a workflow that uses an action by tag or branch. A reusable workflow may still be named by tag. |
| Which repositories run Actions, which actions they may use | unchanged | Not decided here; `setup` reads both and sends them back. |

The pinning lives in one request with the last row, and GitHub's
[REST docs](https://docs.github.com/en/rest/actions/permissions#set-github-actions-permissions-for-an-organization)
do not say whether that request keeps a field it leaves out, so `setup` sends back what it read.
The browser shows all four under
[Settings → Actions → General](https://github.com/organizations/honeyglass/settings/actions).

## Dependabot alerts and security updates

The code security configuration `dependabot: alerts and security updates` is the default for every
new private and internal repository, and `public: dependabot and secret scanning` (below) the
default for every new public repository and attached to every existing one. So from its first push
GitHub reports a known vulnerability in a dependency of any new repository, and Dependabot opens a
pull request with the fixed version.

| Feature | Value | Why |
| :-- | :-- | :-- |
| Dependency graph | enabled | Alerts and security updates read the dependencies from it. |
| Dependabot alerts | enabled | GitHub reports a known vulnerability in a dependency. |
| Dependabot security updates | enabled | Dependabot opens the pull request with the fix at once, outside the weekly schedule. |
| GitHub Advanced Security (`advanced_security`) | disabled | It takes no not set; disabled is the value GitHub creates it with, so a run restores it as it restores the rows above. |
| The features of Code Security (code scanning default setup, the delegated alert dismissal of code scanning and of Dependabot) and of Secret Protection (secret scanning, its push protection, delegated bypass, validity checks, extended metadata, non provider patterns, generic secrets and their push protection, delegated alert dismissal) | disabled | GitHub takes them only disabled beside Advanced Security disabled (below). |
| Every other feature that takes not set, Code Security and Secret Protection aside (below) | not set | Each stays as GitHub sets it in a new repository. |
| Enforcement | enforced | A repository's owner can switch off none of the first three and switch on neither Advanced Security nor a feature of Code Security or Secret Protection; an organization admin or security manager changes the configuration. |

`setup` sends every feature of the table but one: reachability analysis (`dependabot_reachability`),
which GitHub's [REST docs](https://docs.github.com/en/rest/code-security/configurations) return
"only for organizations and enterprises with access to reachability analysis" and take only from
them. `setup` leaves it out when "GitHub recommended", GitHub's configuration in the list it reads
before the write, does not show it, and names it at the end of its line; one run in this
organization got GitHub's 422 for it sent as not set. A new configuration then holds GitHub's
documented default for it, `disabled`, which changes nothing in an organization without the
feature. Any other field GitHub recommended does not show, or a list without exactly one
configuration of target type global, stops `setup` before it writes the configuration: such a field
is decided by a change of `CONFIGURATION` in `organization/ci/configuration.ts`. Should GitHub refuse
the configuration's request, its answer stands in the refusal's `Cause`, and the refusal's `Next`
sends the reader there: a feature GitHub names is decided in `CONFIGURATION`, a missing right is the
token's.

`setup` sends neither Code Security (`code_security`) nor Secret Protection (`secret_protection`),
GitHub's paid products: GitHub takes them or Advanced Security, never both ("If code_security or
secret_protection are specified, then advanced_security should not be.", GitHub's 400 to one run).
GitHub's REST docs say Advanced Security `enabled` "will enable both" and call the two fields the
preferred way; `setup` keeps Advanced Security, as GitHub's answer holds it and the read-back sees
it, while it holds neither of the two.

Beside Advanced Security disabled, GitHub takes no not set for a feature of Code Security or Secret
Protection: "Code scanning, Code scanning delegated alert dismissal, Dependabot delegated alert
dismissal must be disabled when Code Security is disabled, Secret scanning, … must be disabled when
Secret Protection is disabled", its 422 to one run. So the configuration holds them disabled, and
enforced, and GitHub's docs on
[configuration enforcement](https://docs.github.com/en/code-security/reference/security-at-scale/configuration-enforcement)
say "repository owners cannot change the enablement status of features that are enabled or disabled
by the configuration": a private or internal repository created after a run of `setup` has secret
scanning, its push protection and code scanning default setup disabled, and its owner cannot switch
them on. No repository created after a run has shown it yet. Switching one on is a change of
`CONFIGURATION` in `organization/ci/configuration.ts`.

`setup` attaches this configuration to no repository but one that holds the public configuration
and is no longer public (below). GitHub attaches it to each private and internal repository created
after it became their default, and a run's update reaches every repository attached to it. GitHub's
own configuration "GitHub recommended" stays as it is. The browser shows all three under
[Settings → Advanced Security → Configurations](https://github.com/organizations/honeyglass/settings/security_products).

`setup` reads back each configuration GitHub holds after its write: a field with another value than
it sent, or a required one left out (the first four rows and the enforcement here; the first three,
secret scanning, push protection and the enforcement in the public one), stops it before any default.
"GitHub answers no …" at the end of its line names every other field it sent that GitHub's answer
leaves out, so its value is unchecked.

### Secret scanning in public repositories

The code security configuration `public: dependabot and secret scanning` adds secret scanning and
push protection to Dependabot's three features, for every public repository:

| Feature | Value | Why |
| :-- | :-- | :-- |
| Dependency graph, Dependabot alerts, Dependabot security updates | enabled | As in the first configuration. |
| Code Security (`code_security`) | disabled | Paid; GitHub takes it or Advanced Security, so the body names this field and sends no `advanced_security`. |
| Secret Protection (`secret_protection`) | enabled | GitHub takes secret scanning only with it: "Secret scanning, … must be disabled when Secret Protection is disabled". |
| The features of Code Security | disabled | "must be disabled when Code Security is disabled". |
| Secret scanning, push protection | enabled | Free in a public repository. |
| Every other feature of Secret Protection | disabled | Paid in a public repository too, or not stated as free (below). |
| Every other feature that takes not set | not set | Each stays as the repository has it. |
| Enforcement | enforced | A repository's owner cannot switch secret scanning or push protection off. |

What is free, by GitHub's docs: in
[About GitHub Advanced Security](https://docs.github.com/en/get-started/learning-about-github/about-github-advanced-security),
a "Public repository without GitHub Secret Protection" has secret scanning and push protection,
and no AI-detected secrets, custom patterns or delegated bypass;
[GitHub Advanced Security billing](https://docs.github.com/en/billing/concepts/product-billing/github-advanced-security)
says "All public repositories have access to code scanning, secret scanning, and dependency review"
and "Use of Advanced Security features in all other repositories requires a license"; and a
custom configuration's Secret Protection is "a paid feature for private and internal repositories".
The docs do not state validity checks, extended metadata, non provider patterns or delegated alert
dismissal as free in a public repository, so they stay disabled. GitHub's answer holds neither
product field. For `advanced_security` in this configuration it holds `secret_protection`, which
its docs do not document and the run of 2026-12-11 showed; the read-back does not compare it.

After both configurations, `setup` reads the defaults GitHub holds, makes the first the default for
new private and internal repositories, then this one the default for new public repositories, and
reads the defaults back: GitHub must hold exactly these two. A refusal from the first default on
leaves the first no narrower than `setup` found it: when it was the default for every new
repository, or for new public ones, `setup` makes it so again. The refusal's state then names the
defaults GitHub holds, and says so when a new public repository gets no configuration. Then it
attaches this configuration to every public repository (`scope: public`), reads the configuration's
repositories every interval until each public one stands `enforced`, for at most the timeout, and
reads each public repository's own settings, which must show secret scanning and push protection
enabled. An attachment GitHub reports as `failed`, `detached` or anything but `attaching`,
`updating`, `attached` or `enforced` stops it; `attached` waits, as GitHub's docs do not say an
enforced configuration skips it. At the timeout, one still applying stops it as a later run's to
finish, and one still `attached`, or a public repository GitHub never lists under the
configuration, as the person's to look at, since a re-run attaches it no differently.

GitHub refuses the update or the attachment of a configuration while it applies one ("security
configuration work is already in progress", a 409 in its
[REST docs](https://docs.github.com/en/rest/code-security/configurations)). So `setup` sends them
only once GitHub applies neither configuration: before its first write, after an update GitHub
answers with the changed configuration, and before each attachment, it reads both configurations'
repositories every interval until none is `attaching` or `updating`, for at most the timeout each
time.

Enabling secret scanning scans "your entire Git history on all branches of your repository"
([Secret scanning](https://docs.github.com/en/code-security/concepts/secret-security/secret-scanning)),
so the first run may raise alerts on the repositories' Security tab for secrets pushed long ago.
Push protection "blocks pushes that contain secrets before they reach your repository"
([Push protection](https://docs.github.com/en/code-security/concepts/secret-security/push-protection)):
it acts on each new push, and blocks or changes nothing pushed before.

A repository that holds this configuration but is no longer public gets the first configuration
from `setup`, before the attachment and with a line that names it, as Secret Protection is paid in a
private repository. `setup` gives it back when GitHub lists the repository under this configuration
as `attached`, `enforced`, `removed` or `failed` (of which GitHub's docs say "only some settings
are applied"), leaves one `detached`, and stops before any attachment at
any other status, such as one an enterprise decides. A repository made public gets this
configuration from the next run's attachment.

> [!WARNING]
> Between two runs of `setup`, nothing moves a repository whose visibility changed: one made private
> keeps this configuration, with Secret Protection enabled, until the next run, and one made public
> keeps the first, with secret scanning off. GitHub's billing docs say "If you change the visibility
> of a public repository to private and don't pay for Advanced Security, Advanced Security features
> will be disabled for that repository". Run `setup` after a repository's visibility changes.

The run of 2026-12-11 showed that GitHub takes Secret Protection enabled with Code Security
disabled on this organization's plan, holds `advanced_security: secret_protection` for this
configuration, takes a `public` default beside `private_and_internal`, answers the attachment, and
holds this configuration `enforced` in each public repository, with both features enabled, within
the default timeout. Not shown by a run yet: the move of a repository that is no longer public, a
409 while GitHub applies a configuration, a refused public default (GitHub's REST docs name a 422
"a public default is not supported in the current environment") and the first set back after it,
a repository created after a run, and the alerts of the history scan.

> [!WARNING]
> Both configurations are enforced: a new repository that should run without alerts or security
> updates, a private one with secret scanning or code scanning, or a public one without secret
> scanning, needs the person to detach its configuration first. A repository transferred into the
> organization is no new repository and gets no default: attach the configuration of its visibility
> to it, or run `setup` for a public one.

## The command

Once per organization, again after a change to a setting here, and after a repository's visibility
changes, with the token of an organization admin; `gh`'s token needs the scope `admin:org`, which
includes the `write:org` the code security configurations need, and `repo`, to read a repository's
security settings. The app id is the merge app's; `--interval-ms` and `--timeout-ms` set how often
it reads the attachments and how long it waits each time GitHub applies a configuration, 5000 and
300000 unless given:

```sh
GITHUB_TOKEN=$(gh auth token) node dist/organization/ci/index.js setup honeyglass 6112728
```

It answers one line per setting:

```
honeyglass: ruleset "main: only the person" replaced
honeyglass: ruleset "tags: only the person" replaced
honeyglass: workflow token read, pull requests by GitHub Actions off
honeyglass: actions pinned by commit sha required
honeyglass: code security configuration "dependabot: alerts and security updates" updated; setup leaves out dependabot_reachability, which GitHub returns only to an organization with access and does not return to honeyglass
honeyglass: code security configuration "public: dependabot and secret scanning" created; setup leaves out dependabot_reachability, which GitHub returns only to an organization with access and does not return to honeyglass
honeyglass: code security configuration "dependabot: alerts and security updates" default for new private and internal repositories
honeyglass: code security configuration "public: dependabot and secret scanning" default for new public repositories
honeyglass: code security configuration "public: dependabot and secret scanning" attached to every public repository
honeyglass: secret scanning and push protection enabled in blog, utils, actions, oriko, skills, adx
honeyglass: ruleset "dependabot: only Dependabot" replaced
```

It creates a ruleset, or replaces the one of the same name, so each name has one writer, and
refuses to write any when two rulesets carry a name it writes, or GitHub lists a full page of 100
rulesets, behind which one of such a name may stand. After each write it reads the ruleset back
and stops when GitHub holds a field other than sent, such as another bypass, or a field beside
GitHub's own that it did not send; it compares lists in any order and leaves out the id of the
role organization admin, which GitHub ignores. Such a ruleset stands on GitHub as GitHub holds it
until the person sets its enforcement to disabled or deletes it. It creates
each code security configuration, or updates the one of the same name with every field it sends,
and refuses to write either when two carry a name, the one that does is GitHub's or the
enterprise's, or GitHub lists a full page of 100 configurations, behind which one of a name may
stand; it refuses a full page of 100 public repositories or attachments as well. A refusal stops `setup` at the request GitHub refused, or at a check of its own, and names
the settings written before it; the ones after it were not written, and a run of `setup` writes
them all again. A refusal from the first default on names the defaults GitHub then holds instead
(above).

> [!WARNING]
> Two settings break workflows that are not ready for them, so the first run waits until:
>
> - every workflow of every repository pins each action by a full commit sha, as GitHub refuses
>   to run one that does not;
> - every workflow that opens a pull request does so with an app's token, such as the baseline
>   update with `honeyglass-baseline-update`, as the job's `GITHUB_TOKEN` may no longer.

## Done by the person in the browser

Code cannot create a GitHub App, install it or make its private key, and the key never passes
through code, so the person does these steps. Both apps exist today:

| App | App id | Installation | Secrets |
| :-- | :-- | :-- | :-- |
| `honeyglass-dependabot-auto-merge` | 6112728 | [190376848](https://github.com/organizations/honeyglass/settings/installations/190376848) | `DEPENDABOT_AUTO_MERGE_CLIENT_ID`, `DEPENDABOT_AUTO_MERGE_PRIVATE_KEY`, Dependabot secrets |
| `honeyglass-baseline-update` | 6120786 | [190564996](https://github.com/organizations/honeyglass/settings/installations/190564996) | `BASELINE_UPDATE_CLIENT_ID`, `BASELINE_UPDATE_PRIVATE_KEY`, Actions secrets |

An installation's page lists the repositories the app is installed on; only the organization's
owners can open it.

The merge app's are Dependabot secrets for the reason
[dependabot-auto-merge](../dependabot-auto-merge/REFERENCE.md#the-workflow-files) names; the baseline
update runs in an ordinary workflow, so its are Actions secrets.

1. [Create the app](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app)
   under [Settings → Developer settings → GitHub Apps → New GitHub App](https://github.com/organizations/honeyglass/settings/apps/new):
   webhook off, installable only on this account, and the repository permissions Contents and
   Pull requests, both read and write; Metadata read comes with them.
2. [Install it](https://docs.github.com/en/apps/using-github-apps/installing-your-own-github-app)
   from the app's settings → Install App → honeyglass → Only select repositories, and pick the
   repositories that need it: the merge app every repository whose workflows run
   dependabot-auto-merge, the baseline app every repository with a workflow that opens a pull
   request, today the baseline update. A repository it is not installed on gives it no token.
3. [Generate its private key](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps)
   under the app's settings → Credentials → Key pairs. The browser downloads it as a `.pem` file.
4. Set the organization's secrets from the app's client id, which its settings show, and the
   `.pem`, with `<repositories>` the repositories of its installation, comma-separated; `rm`
   runs only after the secret was set, so a failed upload keeps the key:

```sh
REPOS='<repositories>'
gh secret set DEPENDABOT_AUTO_MERGE_CLIENT_ID --org honeyglass --app dependabot \
  --visibility selected --repos "$REPOS" --body '<client id>'
gh secret set DEPENDABOT_AUTO_MERGE_PRIVATE_KEY --org honeyglass --app dependabot \
  --visibility selected --repos "$REPOS" < ~/Downloads/<key>.pem && rm ~/Downloads/<key>.pem

gh secret set BASELINE_UPDATE_CLIENT_ID --org honeyglass --app actions \
  --visibility selected --repos '<repositories>' --body '<client id>'
gh secret set BASELINE_UPDATE_PRIVATE_KEY --org honeyglass --app actions \
  --visibility selected --repos '<repositories>' < ~/Downloads/<key>.pem && rm ~/Downloads/<key>.pem
```

A repository added to an app later needs both steps 2 and 4: the installation, and the
repository in `--repos` of each secret.

## As a package

```ts
import { rulesetsOf } from '@honeyglass/actions/organization';
```

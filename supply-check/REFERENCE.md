# Supply-check: reference

The details behind the [README](README.md). Read the README first. Each section here answers one
question and can be read alone.

- [The dependency values](#the-dependency-values)
- [The lockfile](#the-lockfile)
- [The pnpm settings](#the-pnpm-settings)
- [What never passes](#what-never-passes)
- [The workflow files](#the-workflow-files)
- [The runners](#the-runners)
- [After the install](#after-the-install)
- [The action](#the-action)
- [As a package](#as-a-package)

"The person" stands for whoever keeps the lists in honeyglass/actions. Only the person adds to a
list: a git source, an exception, a runner or a Node version.

## The dependency values

A dependency value is what `package.json` names beside a package, such as `^1.3.0`. The check
reads every tracked `package.json` and lets a value pass only in these forms:

| Form                                      | Example                                      |
| :---------------------------------------- | :------------------------------------------- |
| a registry version or range               | `1.3.0`, `^1.3.0`, `>=1 <2`                  |
| an npm: alias with a range                | `npm:string-width@^4`                        |
| `workspace:` with `^`, `~` or a range     | `workspace:^`                                |
| `catalog:` with a name                    | `catalog:`, `catalog:react`                  |
| `link:` to a folder the repository tracks | `link:../shared`                             |
| a full commit of a git source on the list | `github:honeyglass/utils#<40-character sha>` |

Every other value fails, such as `latest`, `file:../x`, `github:a/b`, `git+https://…`, a tarball
URL, `jsr:`, an absolute `link:` or a `link:` to a file.

**Git sources**: `GIT_SOURCES` in [`core/grammar.ts`](core/grammar.ts) names, per repository,
each package name and the one repository it may pin under that name. In honeyglass, as an example:

| Repository          | Package name                           | May pin                          |
| :------------------ | :------------------------------------- | :------------------------------- |
| honeyglass/oriko    | `@honeyglass/utils`, `@honeyglass/adx` | honeyglass/utils, honeyglass/adx |
| honeyglass/adx      | `@honeyglass/utils`                    | honeyglass/utils                 |
| honeyglass/actions  | `@honeyglass/utils`                    | honeyglass/utils                 |
| honeyglass/speclint | `@honeyglass/utils`                    | honeyglass/utils                 |

A repository the list does not name may use no git source. A pinned commit passes only when
GitHub's API places it on the main branch of the repository it pins, so a fork's commit fails.
A check passes one commit per pinned repository.

## The lockfile

`pnpm-lock.yaml` records the exact version of every package pnpm installs. The check reads every
tracked one and lets pass:

- each version as a registry version, as a `link:` to a folder the repository tracks, or as a git source on the list at the commit its key names
- each package name as an npm package name, which no part starts with a dot
- each peer range as registry ranges and dist-tags, an npm: alias, or a git source on the list
- each integrity as a `sha512` hash, by which pnpm checks the bytes it downloaded

A lockfile of another name, such as `pnpm-lock.<branch>.yaml`, fails
([What never passes](#what-never-passes)).

## The pnpm settings

The template is the set of pnpm settings every repository holds. Each tracked `pnpm-workspace.yaml`
holds every setting of the template, with the template's value:

| Setting              | Value          | What it does                                                          |
| :------------------- | :------------- | :-------------------------------------------------------------------- |
| `minimumReleaseAge`  | `4320`         | pnpm installs no version younger than 3 days                          |
| `allowBuilds`        | `{}`           | pnpm runs no package's build script                                   |
| `strictDepBuilds`    | `true`         | a package with a build script that is not listed fails the install    |
| `blockExoticSubdeps` | `true`         | no git source deep in the tree                                        |
| `trustPolicy`        | `no-downgrade` | pnpm refuses a version with weaker publish checks than the one before |
| `ignorePnpmfile`     | `true`         | pnpm loads no pnpmfile, whose code would run at every install         |

`package.json` names the template's `packageManager`, `pnpm@12.31.0` with its sha512, or none; one in a `templates/repo` folder names it. Each
key of a `pnpm` field in `package.json` fails: pnpm settings belong in `pnpm-workspace.yaml`.

**Exceptions**: `EXCEPTIONS` in [`core/template.ts`](core/template.ts) widens a setting for one
repository. In honeyglass, honeyglass/blog may run the build scripts of `esbuild`, `sharp` and
`workerd`, and hoists `cookie`. Only the person adds an exception.

An `allowBuilds` entry `false`, which tells pnpm never to run that package's build script, passes
in every repository. Only a file in a `templates/repo` folder holds the template exactly, without
exceptions and without such entries.

The template stands in [`core/template.ts`](core/template.ts).

## What never passes

| File                                        | Why                                                                                                     |
| :------------------------------------------ | :------------------------------------------------------------------------------------------------------ |
| a pnpmfile, such as `.pnpmfile.cjs`         | its code runs at every install                                                                          |
| a `.npmrc` with a key                       | it may send the install to another registry; a hit shows the key, never its value, which may be a token |
| `pnpm-lock.<branch>.yaml`                   | only the refused setting `gitBranchLockfile` writes it                                                  |
| `package.yaml` or `package.json5`           | pnpm reads it in place of `package.json`, and the check does not                                        |
| a dependency file tracked as a symlink      | the check does not read its target                                                                      |
| any tracked file in a `node_modules` folder | it fails by its path, unread                                                                            |

A `.npmrc` of comments and blank lines alone passes. Move a setting from `.npmrc` to
`pnpm-workspace.yaml`.

## The workflow files

The check reads each workflow file directly in `.github/workflows/` that ends in `.yml` or
`.yaml`. A Dependabot workflow is one that names an action of
`honeyglass/actions/dependabot-auto-merge/`, or one under a workflow template's name.

When your repository has a Dependabot workflow, its Dependabot workflows must be exactly the
workflow templates of [dependabot-auto-merge](../dependabot-auto-merge/README.md), byte for byte:

| Your repository | Workflow templates                                                                 |
| :-------------- | :--------------------------------------------------------------------------------- |
| public          | `dependabot-auto-merge.yml`, `dependabot-rerun-active.yml`, `dependabot-rerun.yml` |
| private         | `dependabot-auto-merge.yml`, `dependabot-rerun.yml`                                |

Every `<commit>` in them is the same full commit of honeyglass/actions, on its main branch. A
missing template, a changed one, or a Dependabot workflow under another name fails. So does
a workflow file tracked as a symlink, in every repository.

> [!WARNING]
> Write every workflow without YAML anchors, aliases, merge keys and explicit tags. The check
> cannot read them, so such a file fails in every repository.

What the check does not see: a workflow that runs the actions without naming them, through an
action of your repository or a reusable workflow. The actions themselves refuse to run from any
workflow but their template
([dependabot-auto-merge's reference](../dependabot-auto-merge/REFERENCE.md#the-workflow-files)).

## The runners

Every job of every workflow file runs on a runner of `ALLOWED_RUNNERS` in
[`core/runners.ts`](core/runners.ts), which holds `ubuntu-latest` alone. CI runs on Linux only;
macOS runs stay on your machine. A job passes in two forms:

```yaml
runs-on: ubuntu-latest
```

```yaml
runs-on: ${{ matrix.os }}
strategy:
  matrix:
    os: [ubuntu-latest]
```

Every other form fails, in every repository: another label such as `macos-latest`, a list, a
`group` or `labels` object, another expression, a missing `runs-on`, an `include` that sets `os`,
and a job that calls a reusable workflow, whose runner the check does not see. A workflow file that is
not one YAML document with a map of jobs fails too. Only the person adds a runner.

## After the install

With `mode: links`, the check follows every symlink in the checkout outside `.git`, the ones in `node_modules`
included. A symlink fails when it points to nothing, or to a path outside the checkout.

## The action

[`action.yml`](action.yml) runs the check in your job:

- **`mode`**: `check` or `links`; any other value fails the step before the check runs.
- **`repository`**: selects the exceptions and git sources; `check` refuses to run without it.
- **Node and pnpm**: the action sets up Node 24 and turns on Corepack, and the check itself always
  runs on Node 24. Then the action sets up the version of the input `node-version`, 24 by default.
  That version and pnpm stay on for the steps after it, so your `pnpm install` runs the pnpm that
  `package.json` names. Give both calls of the action the same `node-version`, as each call sets up
  Node anew. The input takes `24` or `26`. Any other value fails the step before the check runs, an
  empty one from a matrix key that does not exist included. Only the person adds a version.
- **The token**: `check` gets the job's token. Give the job `contents: read`. Without a token,
  GitHub allows 60 requests an hour.

How the action installs and runs the check stands in
[SECURITY-REFERENCE.md](../SECURITY-REFERENCE.md#the-actions-supply-check-and-plugin-validate).

## As a package

The package `@honeyglass/actions` holds the check as a program, for a commit tool or your own
script:

```json
{
  "dependencies": {
    "@honeyglass/actions": "github:honeyglass/actions#<40-character commit sha>",
    "@honeyglass/utils": "github:honeyglass/utils#<the commit its peerDependency names>"
  }
}
```

With `blockExoticSubdeps: true`, as the template sets it, name `@honeyglass/utils` yourself, at the
commit this package's `peerDependencies` names. Without it pnpm stops with
`ERR_PNPM_EXOTIC_SUBDEP`, as a git source deep in the tree is not allowed.

Your repository's own supply check refuses both values until the person adds them for your
repository to `GIT_SOURCES`.

Run the program in the checkout to check:

```sh
node_modules/.bin/supply-check check <owner/name>
node_modules/.bin/supply-check links
node_modules/.bin/supply-check staged <owner/name> -- <path>...
node_modules/.bin/supply-check staged --no-repository --tree <tree> -- <path>...
```

| Command  | Reads                                                                                                                                                 | Exit                                  |
| :------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------ |
| `check`  | every tracked dependency file, symlink and workflow file; asks GitHub's API with `GITHUB_TOKEN`, and reads `GITHUB_REPOSITORY` for the workflow files | 0 nothing found, 1 a hit or a refusal |
| `links`  | every symlink in the checkout outside `.git`                                                                                                          | 0 nothing found, 1 a hit or a refusal |
| `staged` | the paths a commit stages, from the index or `--tree`, with no network                                                                                | 0 nothing found, 1 hits, 2 a refusal  |

`staged` prints one JSON line per hit, with `file`, `field`, `value` and `reason`, or one line for
a refusal. Paths are named from the top of the repository, and a folder stands for every file below it. A path neither the index nor the tree holds counts as deleted, so a misspelled path passes. `staged` checks only the form of a pinned commit, asks GitHub nothing and reads no workflow file: CI's `check` decides those. `--no-repository` applies no exceptions and
allows no git source. The check follows no redirect of GitHub's API: a renamed or transferred
repository is refused for you to look at.

> [!WARNING]
> Exit 1 without a line is no answer: Node failed before the program ran, such as on a missing
> module. Treat it as a refusal, never as a pass.

> [!WARNING]
> As a package the check exists only after your install, so it is no gate before it: whatever the
> install ran has run. The gate before the install is the action.

`@honeyglass/actions/supply-check` exports the check's functions, listed in [`index.ts`](index.ts).

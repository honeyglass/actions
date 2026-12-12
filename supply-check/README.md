# supply-check

The supply check keeps local links and unsafe pnpm settings out of a repository. It is an
allow-list: a dependency value passes only as a registry version or range, an npm: alias,
`workspace:`, `catalog:`, a `link:` to a folder the repository tracks, or a full commit of a
git source the checked repository may use, which GitHub's API places on the main branch of the
repository it pins, one commit per repository. `GIT_SOURCES` in
[`core/grammar.ts`](core/grammar.ts) names, per checked repository, each package name and the
one repository it may pin under that name; a repository the list does not name, and
`staged --no-repository`, may use no git source. In `pnpm-lock.yaml` a peer suffix names such a
commit's tarball only where the value itself is one, on the first level of an importer's
version or a snapshot key. A package's own peer range there passes only as registry ranges and
dist-tags, an npm: alias to a registry range or such a commit, the name of an importer's, a
snapshot's or a peer dependency only as an npm package name whose parts start with no dot, and
a package's integrity only as a sha512. A pnpm setting passes only as lean-code's template sets
it, widened by the exceptions the person approved for a repository; an `allowBuilds` entry
`false`, which tells pnpm never to run that package's build script, passes in every repository
outside lean-code's `templates/repo`, which holds the template exactly. Every
`pnpm-workspace.yaml` holds each setting of the template, `ignorePnpmfile: true` among them. A
pnpmfile, a `.npmrc` key, a dependency file tracked as a symlink and a tracked path in a
`node_modules` folder never pass.

In `check` mode the check also reads each workflow file directly in `.github/workflows/` whose
name ends in `.yml` or `.yaml`, in any letter case. A Dependabot workflow is one under the name of
a workflow template, in any letter case, or one with a string value that names an action of
`honeyglass/actions/dependabot-auto-merge/`, in any letter case. When one stands, the workflow
files must be exactly the workflow templates of
[`dependabot-auto-merge/workflows/public/`](../dependabot-auto-merge/workflows/public/) or
[`dependabot-auto-merge/workflows/private/`](../dependabot-auto-merge/workflows/private/), by the
visibility GitHub names for the repository the job runs in, `GITHUB_REPOSITORY`, byte for byte,
with every `<commit>` the one commit of honeyglass/actions that every value naming
`honeyglass/actions/` in them pins, as a full commit sha that GitHub places on its main. A
workflow template the repository lacks, a file of other bytes under a workflow template's name,
and a Dependabot workflow under another name each fail, and so does a file under a workflow
template's name while no Dependabot workflow pins a commit. A workflow file that is no regular
file, or that the check cannot read as YAML without anchors, aliases, merge keys and explicit
tags, fails in every repository, as it may run one. A repository without a Dependabot workflow
passes without a read; one with them costs six reads of GitHub's API in a public repository, five
in a private one, each read at most 10 MiB within 30 seconds.

In `check` mode every job of every workflow file must also run on a runner of
`ALLOWED_RUNNERS` in [`core/runners.ts`](core/runners.ts), which holds `ubuntu-latest` alone: CI
runs on Linux only, and macOS runs stay on the developer's machine. A job passes with
`runs-on: ubuntu-latest`, or with `runs-on: ${{ matrix.os }}` where `strategy.matrix.os` is a
list of listed runners and no `include` sets `os`. Every other form fails, in public and private
repositories alike and without a read of GitHub's API: another label such as `macos-latest`, a
list, a `group` or `labels` object, any other expression, a job without `runs-on`, a job that
calls a reusable workflow, whose runner the check does not see, and a file that is not one YAML
document with a map of jobs. The hit names the file, the job's field and its value. Only the
person adds a runner to `ALLOWED_RUNNERS`.

The check sees a file by its name and by what it names. A workflow that runs the actions without
naming them, through an action of the repository or a reusable workflow, passes it; the actions
themselves refuse to run from any workflow but their workflow template, as
[dependabot-auto-merge's README](../dependabot-auto-merge/README.md#as-an-action) says.

> [!WARNING]
> GitHub reads YAML anchors and aliases in a workflow, and may read an explicit tag otherwise than
> the check; the supply check reads none of them: a workflow file with one fails the check in every
> repository, with or without Dependabot workflows. Write each workflow without anchors, aliases,
> merge keys and explicit tags.

## As an action

Run it before the install, and with `mode: links` after it. Pin the action to a full commit sha:

```yaml
- uses: honeyglass/actions/supply-check@<40-character commit sha>
- run: pnpm install --frozen-lockfile
- uses: honeyglass/actions/supply-check@<40-character commit sha>
  with:
    mode: links
```

| Input        | Default                    | Meaning                                                                                                                     |
| :----------- | :------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| `mode`       | `check`                    | `check` reads every tracked dependency file before the install; `links` refuses a symlink that leaves the checkout after it |
| `repository` | `${{ github.repository }}` | the owner/name whose approved exceptions and git sources apply                                                              |

A hit prints one line and fails the step. The action sets up Node 24 and enables Corepack, and
both stay on for the steps after it, so the job's `pnpm install` runs the pnpm that `package.json`
pins. How the action installs and runs the check stands in [SECURITY.md](../SECURITY.md).

## As a package

```json
{
  "dependencies": {
    "@honeyglass/actions": "github:honeyglass/actions#<40-character commit sha>",
    "@honeyglass/utils": "github:honeyglass/utils#<the commit its peerDependency names>"
  }
}
```

The package names `@honeyglass/utils` as a dependency and as a peerDependency. A consumer whose
`pnpm-workspace.yaml` sets `blockExoticSubdeps: true`, as lean-code's template does, names
`@honeyglass/utils` itself, at the commit this package's `peerDependencies` names; without it pnpm
stops with `ERR_PNPM_EXOTIC_SUBDEP`, as a git source deep in the tree is not allowed.

`@honeyglass/actions/supply-check` exports the check's functions, listed in
[`index.ts`](index.ts).
The package's bin `supply-check` runs the check as a process, in the checkout to check:

```sh
node_modules/.bin/supply-check check <owner/name>
node_modules/.bin/supply-check links
node_modules/.bin/supply-check staged <owner/name> -- <path>...
node_modules/.bin/supply-check staged --no-repository --tree <tree> -- <path>...
```

`check` and `links` exit 0 when nothing is refused and 1 for a hit or a refusal. `check` reads
`GITHUB_TOKEN` from the environment when set, for GitHub's API, and `GITHUB_REPOSITORY`, which it
needs only for the workflow files above. It follows no redirect of GitHub's API: a 3xx answer,
such as the 301 of a renamed or transferred repository, is refused for the user to look at.

`staged` is for a commit tool. Each path is one the commit stages, as git names it from the top
level, read as the index holds it or as the tree `--tree` names; a path neither lists counts as
deleted, and a folder stands for every file below it. A staged `.gitattributes` widens the check
to every tracked supply file, whose attributes git is asked about. The target of a `link:` or a
symlink is looked up in the index or the tree, never in the worktree. The check reads the form
alone, with no network and no token, and `--no-repository` applies no repository's exceptions
and allows no git source. A path in a `node_modules` folder is refused by its path, its blob
unread.

It prints one JSON object per line on stdout:

| Exit | Lines                                                                                         |
| :--- | :-------------------------------------------------------------------------------------------- |
| 0    | none: nothing found                                                                           |
| 1    | one hit per line: `file`, `field`, `value`, `reason`                                          |
| 2    | one refusal: `kind`, `step`, `reason`, `next`, and `state` and `cause` (as text) where set    |

A throw inside the check is a refusal of kind `bug`.

> [!WARNING]
> Exit 1 without a line is no answer: Node failed before the program ran, such as on a missing
> module. A caller treats it as a refusal, never as a pass.

> [!WARNING]
> As a package the check exists only after the consumer's install, so it runs after that install
> and is no gate before it: whatever the install ran has run. The gate before the install is the
> action.

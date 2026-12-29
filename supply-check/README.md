# Supply-check

The supply check stops a CI job before `pnpm install` when a dependency file of your repository
holds a form that could bring in code nobody approved: a local link, a git source that is not on
the list, or a pnpm setting outside the template, the set of pnpm settings every repository
holds. After the install, it stops the job when a symlink points to nothing or outside the
checkout.

It lets pass only what the lists allow, and refuses everything else.

## Requirements

- **pnpm**: the repository installs with pnpm and tracks a `pnpm-workspace.yaml` at its root.
- **The template's pnpm settings**: that `pnpm-workspace.yaml` holds each setting of the template
  ([The pnpm settings](REFERENCE.md#the-pnpm-settings)).
- **Linux runners**: every job of every workflow runs on `ubuntu-latest`
  ([The runners](REFERENCE.md#the-runners)).
- **A token to read**: the job's token with `contents: read`, so the check can ask GitHub's API.

## Install

Add the check to your CI job twice: before the install, and with `mode: links` after it. Pin the
action to a full commit sha:

```yaml
- uses: honeyglass/actions/supply-check@<40-character commit sha>
- run: pnpm install --frozen-lockfile
- uses: honeyglass/actions/supply-check@<40-character commit sha>
  with:
    mode: links
```

| Input          | Default                    | What it is                                                                                                                            |
| :------------- | :------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| `mode`         | `check`                    | `check` before the install, `links` after it; any other value fails the step                                                          |
| `repository`   | `${{ github.repository }}` | the repository whose approved exceptions and git sources apply                                                                        |
| `node-version` | `24`                       | the Node version for the steps after the action, `24` or `26`; any other value fails the step ([The action](REFERENCE.md#the-action)) |

To run the check outside a workflow, such as in a commit tool, install it as a package
([As a package](REFERENCE.md#as-a-package)).

## An example

Your `package.json` names a local copy of a package:

```json
{ "dependencies": { "left-pad": "file:../left-pad" } }
```

1. The check reads `package.json` before the install.
2. `file:` is no form the list allows, so it prints one line and fails the step:

```text
package.json dependencies.left-pad "file:../left-pad" (neither a registry version or range, an npm: alias, workspace:, catalog:, a link: inside the repository nor a full commit of a git source)
```

3. The install does not run.

With `"left-pad": "^1.3.0"` the check prints nothing, and the install runs.

## What the check checks

Each row names an attack on your install and what the check lets pass instead.

| When               | What                                                                      | Protects against                                                                                                                                  | Passes only when                                                                                                                      |
| :----------------- | :------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------ |
| before the install | [dependency values](REFERENCE.md#the-dependency-values) in `package.json` | code from outside the registry and the repository: a folder the repository does not track, a URL, or a git branch someone can move                | a registry version or range, an npm: alias, `workspace:`, `catalog:`, a `link:` to a tracked folder, or a git source on the list      |
| before the install | [git sources](REFERENCE.md#the-dependency-values)                         | a fork's commit, which GitHub serves under the original repository's URL too                                                                      | the list names the package for your repository, and the pinned commit lies on main                                                    |
| before the install | [`pnpm-lock.yaml`](REFERENCE.md#the-lockfile)                             | a lockfile changed to download from outside the registry and the listed git sources, to drop or weaken a hash, or to write outside `node_modules` | every version, name and peer range has an allowed form, and every hash is a sha512                                                    |
| before the install | [`pnpm-workspace.yaml`](REFERENCE.md#the-pnpm-settings)                   | settings that weaken the install: brand-new versions, build scripts that run, git sources deep in the tree                                        | it holds every setting of the template with its value                                                                                 |
| before the install | [`packageManager`](REFERENCE.md#the-pnpm-settings) in `package.json`      | a `package.json` that names another pnpm than the template                                                                                        | it names the template's pnpm, or nothing                                                                                              |
| before the install | [other dependency files](REFERENCE.md#what-never-passes)                  | code at every install (pnpmfile), another registry (`.npmrc`), files pnpm reads but the check does not                                            | never: a `.npmrc` with a key, a pnpmfile, a branch lockfile, `package.yaml`, a dependency file as a symlink, a file in `node_modules` |
| before the install | [Dependabot workflows](REFERENCE.md#the-workflow-files)                   | a changed copy that runs the auto-merge with other steps, or the actions at a commit that is not on honeyglass/actions' main                      | they are exactly the workflow templates of dependabot-auto-merge                                                                      |
| before the install | [the form of a workflow](REFERENCE.md#the-workflow-files)                 | a workflow GitHub reads differently than the check                                                                                                | it has no YAML anchors, aliases, merge keys or explicit tags                                                                          |
| before the install | [workflow runners](REFERENCE.md#the-runners)                              | no attack: it keeps CI on Linux, as macOS minutes cost about ten times more                                                                       | every job runs on `ubuntu-latest`                                                                                                     |
| after the install  | [symlinks](REFERENCE.md#after-the-install) in the checkout                | a package that links to files outside the checkout, such as your home folder                                                                      | each points to a path inside the checkout                                                                                             |

## The flow

```text
 1 read             2 compare           3 ask               4 install           5 links

 the check    ──▶   the check     ──▶   the check     ──▶   your job      ──▶   the check
 reads the          compares each       asks GitHub         runs pnpm           follows every
 tracked files      value with          about pinned        install             symlink
                    the lists           commits
```

1. **Read**: the check reads every tracked dependency file and every workflow file.
2. **Compare**: it compares each value with its lists and with the template.
3. **Ask**: it asks GitHub whether each pinned commit lies on main. It also reads the workflow
   templates of dependabot-auto-merge when your repository runs it
   ([The workflow files](REFERENCE.md#the-workflow-files)).
4. **Install**: your job runs `pnpm install`, only when steps 1 to 3 found nothing.
5. **Links**: with `mode: links`, the check fails the job when a symlink points to nothing or
   outside the checkout.

## When something fails

A hit is one line: the file, the field, the value, and in brackets why it fails.

| You see                                                                                  | Do this                                                                                                            |
| :--------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------- |
| `(neither a registry version or range, …)`                                               | Write the value in an allowed form ([The dependency values](REFERENCE.md#the-dependency-values)).                  |
| `(a git source …)`                                                                       | Use a registry version, or ask the person who keeps the list to add the source.                                    |
| `(a commit GitHub's API does not place on the main branch …)`                            | Pin a commit of the source's main branch.                                                                          |
| `(a pnpm setting the template does not hold)` or `(a value the template does not allow)` | Set the value as the template does, or ask for an exception ([The pnpm settings](REFERENCE.md#the-pnpm-settings)). |
| `(a .npmrc key …)`                                                                       | Move the setting to `pnpm-workspace.yaml` and delete the `.npmrc`.                                                 |
| `(a runner not on …)`                                                                    | Run the job on `ubuntu-latest` ([The runners](REFERENCE.md#the-runners)).                                          |
| a line that starts with `Refused`                                                        | Do what its `Next:` line says.                                                                                     |

"The person" in the lists is whoever may change them in honeyglass/actions: only they add a git
source, an exception, a runner or a Node version.

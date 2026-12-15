# Claude/plugin-validate

The check runs `claude plugin validate <target> --strict --json` on each plugin root and fails on
every error and on every warning, except a warning about a file the plugin lists as ignored. That
is validate's `--strict`, minus the listed files. validate's exit must agree with the parts of the
report the check reads: an exit 1 whose manifest and files hold neither an error nor a warning, or
an exit 0 whose parts hold one, is refused, as validate and the check then judged different parts.

On each root it validates `.claude-plugin/plugin.json`, which covers the plugin manifest and every
file of the plugin, and `.claude-plugin/marketplace.json` where the root holds one, which covers
the marketplace manifest alone.

## Why

`claude plugin validate` type-checks a plugin's TypeScript, but reads no plugin file over 1048576
bytes (1 MiB). Claude Code writes its own API types into a plugin as `types/claude-code.d.ts`, and
in 2.1.336 that file is 1,050,109 bytes. validate then skips it and warns `not type-checked: … is
over 1048576 bytes and was not read`, so `--strict`, which validate's help recommends for CI, fails
on Claude Code's own file. The warning's `code` is null, so the report offers no stable way to
accept this one warning. The ignore list below lets a plugin accept it for the file it names, and
every other warning still fails. Once Claude Code fixes the limit, the check stays and only the
entry `types/claude-code.d.ts` can go:
[anthropics/claude-code#114001](https://github.com/anthropics/claude-code/issues/114001).

## The ignore list

A plugin lists the files whose warnings the check ignores in its `package.json`, relative to the
plugin root:

```json
{
  "claude-plugin-validate": { "ignore": ["types/claude-code.d.ts"] }
}
```

The list is an allow-list with the empty default: without the key nothing is ignored. Only the
person adds an entry. An entry is a plain relative path: no leading `/`, no `.` or `..` segment,
no empty segment. The file it names must exist and resolve inside the plugin root, through every
symlink on its way, and so must `package.json` itself. A list that breaks one of these rules fails
the check and ignores nothing.

A warning is ignored only when its `code` is null and its text has one of the exact shapes listed
in [`core/shapes.ts`](core/shapes.ts), which name one file, and that file is the plugin root joined
with an entry. A warning validate cut (`… [+N chars]`), or one of any other shape, always fails.
Two shapes are known, both from Claude Code 2.1.336:

| Warning path | Message                                                                 | The file it names                                           |
| :----------- | :---------------------------------------------------------------------- | :---------------------------------------------------------- |
| `modules.…`  | `not type-checked: <folder>: <file> is over <N> bytes and was not read` | `<file>`, absolute                                          |
| `root`       | `<name> at the plugin root is not loaded as project context. <advice>`  | `<name>` at the root, when validate reports it as that file |

## As an action

Run it after the step that installs Claude Code, which puts `claude` on PATH. Pin the action to a
full commit sha:

```yaml
- uses: honeyglass/actions/claude/plugin-validate@<40-character commit sha>
```

| Input     | Default | Meaning                                                  |
| :-------- | :------ | :------------------------------------------------------- |
| `targets` | `.`     | the plugin roots, one per line, relative to the checkout |

```yaml
- uses: honeyglass/actions/claude/plugin-validate@<40-character commit sha>
  with:
    targets: |
      plugins/compactor
      plugins/todo
```

The action sets up Node 24, installs its own dependencies frozen in its own folder, and gets no
token. How it installs and runs stands in [SECURITY.md](../../SECURITY.md), as for supply-check.

## As a package

Install `@honeyglass/actions` as [supply-check's README](../../supply-check/REFERENCE.md#as-a-package)
says. `@honeyglass/actions/claude/plugin-validate` exports the check's functions, listed in
[`index.ts`](index.ts). The bin `claude-plugin-validate` runs the check as a process:

```sh
node_modules/.bin/claude-plugin-validate -- <plugin root>...
node_modules/.bin/claude-plugin-validate --claude <claude binary> --timeout-ms <ms> -- <plugin root>...
```

Each validate run may take 60000 ms unless `--timeout-ms` names another limit.
It prints one line per finding on stdout: each error, each failing warning, each ignored warning
with the entry that allowed it, and each problem of an ignore list.

| Exit | Meaning                                                                                                                                                                           |
| :--- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | every warning was ignored, and no error                                                                                                                                           |
| 1    | an error, a warning no entry allows, or an ignore list the check refuses                                                                                                          |
| 2    | a refusal on stderr: other arguments, a validate that did not run, ran past its limit or exited other than 0 or 1, or a report the check cannot read or whose exit it contradicts |

> [!WARNING]
> Exit 1 without a line is no answer: Node failed before the program ran, such as on a missing
> module. A caller treats it as a refusal, never as a pass.

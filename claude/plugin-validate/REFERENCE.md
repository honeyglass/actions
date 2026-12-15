# Claude/plugin-validate: reference

The details behind the [README](README.md). Read the README first. Each section here answers one
question and can be read alone.

- [What validate checks](#what-validate-checks)
- [Why the ignore list exists](#why-the-ignore-list-exists)
- [The ignore list](#the-ignore-list)
- [Which warnings can be ignored](#which-warnings-can-be-ignored)
- [The action](#the-action)
- [As a package](#as-a-package)

"The person" stands for whoever keeps the ignore lists. Only the person adds an entry.

## What validate checks

On each plugin root the check runs `claude plugin validate <target> --strict --json` twice at most:

| Target                                                      | Covers                                           |
| :---------------------------------------------------------- | :----------------------------------------------- |
| `.claude-plugin/plugin.json`                                | the plugin manifest and every file of the plugin |
| `.claude-plugin/marketplace.json`, where the root holds one | the marketplace manifest alone                   |

Every error fails, and every warning that the ignore list does not allow. That is validate's
`--strict`, minus the listed files.

validate's exit must agree with the parts of its report the check reads: the manifest and each
file. An exit 1 whose parts hold neither an error nor a warning, or an exit 0 whose parts hold one,
is refused, as validate and the check then judged different things. Other parts of the report,
such as the directory's findings, decide nothing.

The check stands in [`ci/index.ts`](ci/index.ts) and [`core/verdict.ts`](core/verdict.ts).

## Why the ignore list exists

`claude plugin validate` type-checks a plugin's TypeScript, but reads no file over 1048576 bytes
(1 MiB). Claude Code writes its own API types into a plugin as `types/claude-code.d.ts`, and in
2.1.336 that file is 1,050,109 bytes. validate then skips it and warns
`not type-checked: … is over 1048576 bytes and was not read`, so `--strict` fails on Claude Code's
own file. The warning's `code` is null, so the report offers no stable way to accept this one
warning.

The ignore list lets a plugin accept it for the file it names, and every other warning still
fails. Once Claude Code fixes the limit, the entry `types/claude-code.d.ts` can go:
[anthropics/claude-code#114001](https://github.com/anthropics/claude-code/issues/114001).

## The ignore list

A plugin lists the files whose warnings the check ignores in its `package.json`, relative to the
plugin root:

```json
{
  "claude-plugin-validate": { "ignore": ["types/claude-code.d.ts"] }
}
```

The list is an allow-list and empty by default: without the key, nothing is ignored. Only the person
adds an entry. An entry passes only when:

- it is a plain relative path: no leading `/`, no `.` or `..` segment, no empty segment
- the path it names exists and lies inside the plugin root, also after following every symlink on
  its way
- `package.json` itself lies inside the plugin root the same way

A list that breaks one of these rules fails the check and ignores nothing.

The list stands in [`core/ignore.ts`](core/ignore.ts).

## Which warnings can be ignored

A warning is ignored only when all of these hold:

- its `code` is null
- its text has one of the exact shapes below, which names one file
- that file is the plugin root joined with an entry of the list

| Warning path | Message                                                                 | The file it names                                           |
| :----------- | :---------------------------------------------------------------------- | :---------------------------------------------------------- |
| `modules.…`  | `not type-checked: <folder>: <file> is over <N> bytes and was not read` | `<file>`, absolute                                          |
| `root`       | `<name> at the plugin root is not loaded as project context. <advice>`  | `<name>` at the root, when validate reports it as that file |

Both shapes come from Claude Code 2.1.336. A warning that validate cut (`… [+N chars]`), or one
of any other shape, always fails. The shapes stand in [`core/shapes.ts`](core/shapes.ts).

## The action

[`action.yml`](action.yml) runs the check in your job:

- **`targets`**: the plugin roots, one per line, relative to the checkout; empty lines are dropped.
- **Node**: the action sets up Node 24 and installs its own dependencies, frozen, in its own
  folder, never in your checkout.
- **No token**: the step that runs the check gets no token. `actions/setup-node` keeps its default
  and gets the job's token, to download Node.

How the action installs and runs stands in
[SECURITY-REFERENCE.md](../../SECURITY-REFERENCE.md#the-actions-supply-check-and-plugin-validate), as for
supply-check.

## As a package

Install `@honeyglass/actions` as
[supply-check's reference](../../supply-check/REFERENCE.md#as-a-package) says.
`@honeyglass/actions/claude/plugin-validate` exports the check's functions, listed in
[`index.ts`](index.ts). The bin `claude-plugin-validate` runs the check as a process:

```sh
node_modules/.bin/claude-plugin-validate -- <plugin root>...
node_modules/.bin/claude-plugin-validate --claude <claude binary> --timeout-ms <ms> -- <plugin root>...
```

| Option         | Default  | What it is                         |
| :------------- | :------- | :--------------------------------- |
| `--claude`     | `claude` | the Claude Code binary to run      |
| `--timeout-ms` | `60000`  | how long one validate run may take |

It prints one line per finding on stdout: each error, each failing warning, each ignored warning
with the entry that allowed it, and each problem of an ignore list.

| Exit | What it means                                                                                                                                                                     |
| :--- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | no error, and every warning was ignored                                                                                                                                           |
| 1    | an error, a warning no entry allows, or an ignore list the check refuses                                                                                                          |
| 2    | a refusal on stderr: other arguments, a validate that did not run, ran past its limit or exited other than 0 or 1, or a report the check cannot read or whose exit it contradicts |

> [!WARNING]
> Exit 1 without a line is no answer: Node failed before the program ran, such as on a missing
> module. Treat it as a refusal, never as a pass.

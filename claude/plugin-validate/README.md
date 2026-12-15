# Claude/plugin-validate

The check runs `claude plugin validate --strict` on each of your Claude Code plugins in CI and
fails on every error and every warning. A plugin may list files whose warnings the check ignores,
for a warning of a known shape about that file, such as the one Claude Code causes with its own
types file.

## Requirements

- **Claude Code in the job**: a step before the check installs Claude Code, so `claude` is on
  `PATH`.
- **A plugin root**: each folder you check holds `.claude-plugin/plugin.json`.

## Install

Add the check after the step that installs Claude Code. Pin the action to a full commit sha:

```yaml
- uses: honeyglass/actions/claude/plugin-validate@<40-character commit sha>
  with:
    targets: |
      plugins/compactor
      plugins/todo
```

| Input     | Default | What it is                                               |
| :-------- | :------ | :------------------------------------------------------- |
| `targets` | `.`     | the plugin roots, one per line, relative to the checkout |

To run the check outside a workflow, install it as a package
([As a package](REFERENCE.md#as-a-package)).

## An example

Your plugin holds `types/claude-code.d.ts`, the API types Claude Code writes into a plugin. In
Claude Code 2.1.336 that file is larger than validate reads, so validate warns about it. The limit is
reported to Claude Code as [anthropics/claude-code#114001](https://github.com/anthropics/claude-code/issues/114001); once it is fixed, the entry
below can go.

1. Without an ignore list, the check prints the warning and fails the step.
2. With this entry in the plugin's `package.json`, the check prints the warning as ignored, names
   the entry, and passes:

```json
{ "claude-plugin-validate": { "ignore": ["types/claude-code.d.ts"] } }
```

Every other warning still fails ([The ignore list](REFERENCE.md#the-ignore-list)).

## What the check checks

| What                                            | Protects against                                                                                              | Passes only when                                                                                            |
| :---------------------------------------------- | :------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------- |
| errors of validate                              | a broken plugin manifest or plugin file                                                                       | never: every error fails                                                                                    |
| warnings of validate                            | a plugin that loads with a problem nobody looked at                                                           | the warning names a file on the ignore list, in a [known shape](REFERENCE.md#which-warnings-can-be-ignored) |
| the [ignore list](REFERENCE.md#the-ignore-list) | a list that hides warnings about files outside the plugin                                                     | each entry is a plain relative path that exists inside the plugin                                           |
| validate itself                                 | a validate that crashed, hung, or whose exit says something else than the parts of its report the check reads | it exits 0 or 1 in time, and the manifest and file parts of its report agree with that exit                 |
| `marketplace.json`                              | a broken marketplace manifest, where the root holds one                                                       | it has no error, and no warning the ignore list does not allow                                              |

## When something fails

Each finding is one line: the file validate checked, the kind, where, and the message.

| You see                           | Do this                                                                                                                                                                          |
| :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `error at …`                      | Fix the plugin as the message says.                                                                                                                                              |
| `warning at …`                    | Fix the plugin. For a warning of a known shape you accept on purpose, such as Claude Code's own types file, ask the person to add the file to the ignore list.                   |
| `ignored warning at …`            | Nothing: the ignore list allows it.                                                                                                                                              |
| a line about the ignore list      | Fix what the line names: an entry is a plain relative path that exists inside the plugin, the key has the form `{ "ignore": [...] }`, and `package.json` lies inside the plugin. |
| a line that starts with `Refused` | Do what its `Next:` line says.                                                                                                                                                   |

"The person" is whoever keeps the ignore lists: only they add an entry.

# @honeyglass/actions

I always took security seriously, but the
[Shai-Hulud attacks](https://blog.github.com/security/supply-chain-security/our-plan-for-a-more-secure-npm-supply-chain/)
of September 2025 made me take it more seriously still: a worm spread through hijacked npm
packages, stole the tokens and keys of the developers who installed them, and published itself
into their other packages. Since then I have added, step by step, the protections this
repository holds. The goal is to make my organization, honeyglass, safer, and to show others how
to protect theirs.

Such attacks hit not only npm but every package ecosystem. The tools cover npm and GitHub Actions
today; I will add others step by step, and an issue or a pull request that helps is welcome.

Four tools, for anyone to use: three guard against supply chain attacks, in which code a
repository depends on is replaced by an attacker's; the fourth checks a Claude Code plugin for
errors. The details stand in each tool's own README.

## Why @honeyglass/actions?

- 🛡️ **[Stops a hijacked package before it installs](#stops-a-hijacked-package-before-it-installs)**:
  supply-check runs before and after `pnpm install` in CI.
- 🤖 **[Updates that merge automatically, with care](#updates-that-merge-automatically-with-care)**:
  Dependabot pull requests merge once their check passes.
- 🏛️ **[One command for the whole organization](#one-command-for-the-whole-organization)**:
  `setup` writes the security settings and restores hand changes.
- 🔑 **[Secrets stay out](#secrets-stay-out)**: public repositories block a push that brings one.
- 📌 **[Nothing moves under you](#nothing-moves-under-you)**: GitHub runs only actions pinned to a
  commit id.
- 🧩 **[Checks Claude Code plugins too](#checks-claude-code-plugins-too)**: plugin-validate runs
  `claude plugin validate --strict` in CI.

## Features

### Stops a hijacked package before it installs

[supply-check](supply-check/README.md) runs before `pnpm install`, and after it with `mode: links`.

- refuses URLs, movable git branches and links outside the tracked folders
- allows a git source only from its list, pinned to a commit on its main branch
- refuses a lockfile with foreign sources, weak hashes or paths outside `node_modules`
- refuses pnpm settings outside the template and the approved exceptions
- refuses every pnpmfile and every `.npmrc` that sets a key
- after the install, refuses symlinks that point nowhere or outside the checkout

### Updates that merge automatically, with care

[dependabot-auto-merge](dependabot-auto-merge/README.md) merges once the required checks pass and
its own check allows it.

- only patch and minor merge; 0.x minors, 0.0.x and prereleases wait like majors
- it checks every version the lockfile gains, dependencies of dependencies too
- pnpm installs no version younger than 3 days; supply-check keeps that setting
- a new publisher, missing provenance or a foreign new package: only at 14 days old, else it waits
- a pull request not from Dependabot, or with other files, waits for you
- npm security fixes open at once, majors too, and merge by the same rules
- failed CI reruns once after 3 days; a failed auto-merge run waits for you

### One command for the whole organization

An organization admin runs `setup` of [organization](organization/README.md); each run writes these
settings and restores hand changes.

- only admins change the default branch or tags; the merge app only through a pull request
- only Dependabot writes branches under `dependabot/`
- workflow tokens write only where the file asks, and open or approve no pull request
- public repositories get Dependabot, secret scanning, push protection and private vulnerability
  reports
- new private and internal repositories get Dependabot alerts and updates

### Secrets stay out

In every public repository, after `setup`:

- secret scanning finds service tokens, private keys and connection strings with a password
- push protection blocks it; anyone with write access can bypass it with a reason, raising an alert
- turning it on scans the whole history and may report old secrets
- private repositories are not scanned

### Nothing moves under you

- after `setup`, GitHub refuses actions pinned by tag or branch
- reusable workflows are not covered; supply-check fails every job that calls one
- with this repository's `dependabot.yml`, Dependabot proposes new pins in the same major
- supply-check allows template workflows only as exact copies

### Checks Claude Code plugins too

[plugin-validate](claude/plugin-validate/README.md) runs `claude plugin validate --strict` on each
named plugin, once Claude Code is installed.

- fails on every error and on every warning outside its ignore list

## Security

The rules every repository of honeyglass follows against supply chain attacks, and how to report
a vulnerability: [SECURITY.md](SECURITY.md). The details and limits of each rule stand in
[SECURITY-REFERENCE.md](SECURITY-REFERENCE.md).

## The four tools

| Tool                                                       | What it is for                                                                                                                                             |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [supply-check](supply-check/README.md)                     | Checks a repository in CI before it installs its dependencies, and keeps local links and unsafe pnpm settings out.                                         |
| [dependabot-auto-merge](dependabot-auto-merge/README.md)   | Merges the pull requests of Dependabot, GitHub's bot that proposes updates, when CI is green and the packages you name move only a patch or minor version. |
| [organization](organization/README.md)                     | Writes an organization's settings on GitHub, such as who may change a default branch or a tag.                                                             |
| [claude/plugin-validate](claude/plugin-validate/README.md) | Runs `claude plugin validate` on a Claude Code plugin in CI, and fails on its errors and on the warnings the plugin does not list as ignored.              |

Each tool's README says how to install and use it: as a GitHub Action, a step a workflow runs in
CI, as a program you run yourself, or as a package.

## Development

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build       # writes dist/, which is committed
pnpm run typecheck
pnpm test            # dist/ must match a fresh build, then the api tests
pnpm run test:e2e    # the program in temporary git repositories
```

`dist/` is committed, as Node does not strip types from a file in `node_modules`.

## License

MIT, see [LICENSE](LICENSE).

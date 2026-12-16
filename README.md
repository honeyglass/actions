# @honeyglass/actions

Four tools that protect a repository on GitHub, for anyone to use. Three of them guard against
supply chain attacks, in which code a repository depends on is replaced by an attacker's. The
fourth checks a Claude Code plugin for errors.

This page says what each one is for; the details stand in each tool's own README.

## Why @honeyglass/actions?

- 🛡️ **Stops a hijacked package before it installs**: supply-check runs in CI before `pnpm install`.
  - refuses a local link, a URL, or a git branch someone can move
  - refuses a lockfile that downloads from elsewhere or drops a hash
  - refuses pnpm settings that let brand-new versions or build scripts in
- 🤖 **Updates that merge automatically, with care**: dependabot-auto-merge merges Dependabot's
  pull requests.
  - only when CI is green and the move is a patch or minor version
  - no version younger than 3 days installs
  - a new publisher, a new maintainer or a new action release waits 14 days
- 🏛️ **One command for the whole organization**: `setup` writes the settings, and each run
  restores what was changed by hand.
  - only an organization admin changes `main` or a tag
  - workflow tokens can read, not write
  - private vulnerability reports in every public repository
- 🔑 **Secrets stay out**: public repositories refuse a push that brings one.
  - tokens of known services
  - private keys and connection strings with a password
- 📌 **Nothing moves under you**: every action is pinned to a full commit id.
  - GitHub refuses to run an action pinned by tag or branch
  - Dependabot proposes new pins, within the same major version
- 🧩 **Checks Claude Code plugins too**: plugin-validate fails CI on a plugin's errors and on
  warnings it does not list as ignored.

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

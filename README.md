# @honeyglass/actions

Four tools that protect a repository on GitHub, for anyone to use. Three of them guard against
supply chain attacks, in which code a repository depends on is replaced by an attacker's. The
fourth checks a Claude Code plugin for errors.

This page says what each one is for; the details stand in each tool's own README.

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

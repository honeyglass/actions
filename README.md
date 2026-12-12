# @honeyglass/actions

GitHub Actions of the honeyglass repositories. Each action is also a package, so a tool can run
the same code outside CI.

## supply-check

Keeps local links and unsafe pnpm settings out of a repository: before its install it allows a
dependency only from an allow-list, Dependabot workflows only as this repository's workflow
templates, and a workflow job only on a runner of an allow-list, `ubuntu-latest`; after the
install it refuses a symlink that leaves the checkout. How to run it as an
action or a package: [supply-check/README.md](supply-check/README.md).

## claude/plugin-validate

Runs `claude plugin validate` on each plugin root and fails on every error and on every warning,
except a warning about a file the plugin's `package.json` lists as ignored: validate's `--strict`,
minus the listed files. How to run it as an action or a package:
[claude/plugin-validate/README.md](claude/plugin-validate/README.md).

## dependabot-auto-merge

Merges a Dependabot pull request, a security update included, whose lockfile moves only minor or
patch versions, or what the steps of its lockfile rule let through, or whose `action.yml` files
move only the pins of listed actions that the Actions rule lets through, once the required checks
pass;
a GitHub App of its own merges, as the default branch's ruleset lets no one else. A daily workflow
re-runs the failed runs of an open Dependabot pull request once, at its first run after the
install's release age has passed since the commit reached GitHub, then the auto-merge run.
How to run them, and the repository settings they need:
[dependabot-auto-merge/README.md](dependabot-auto-merge/README.md).

## organization

Writes the organization's settings: three rulesets, which let only the person change a default
branch or a tag and only Dependabot create or push to a branch of its own, in every repository, a
new one included, a read-only workflow token, no pull requests by GitHub Actions, actions pinned
by commit sha, Dependabot alerts and security updates for every new repository, and secret scanning
with push protection for every public repository. How to run it, and what the person sets in the
browser: [organization/README.md](organization/README.md).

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

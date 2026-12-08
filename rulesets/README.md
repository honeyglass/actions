# rulesets

The organization's two rulesets, which let only the person change a default branch or a tag, in
every repository of the organization, a new one included, so no repository waits for a setup of
its own.

| Ruleset | Covers | Refuses | Bypass |
| :-- | :-- | :-- | :-- |
| `main: only the person` | the default branch | update, deletion, force push | organization admin always; the merge app through a pull request only |
| `tags: only the person` | every tag | creation, update, deletion | organization admin always |

A tag names a commit that someone may run, so whoever moves it changes what runs. The merge app
is the GitHub App [`dependabot-auto-merge`](../dependabot-auto-merge/README.md) merges with; it
acts only in the repositories the person installed it on. The checks it waits for are a ruleset
of each repository, as their list differs per repository.

## The organization's settings

Once per organization, and again after a change to a ruleset here, with the token of an
organization admin:

```sh
GITHUB_TOKEN=$(gh auth token) node dist/rulesets/ci/index.js setup honeyglass <app id>
```

It creates both rulesets, or replaces a ruleset of the same name, so each name has one writer.

> [!WARNING]
> A ruleset of the same name in a repository stays beside the organization's, and GitHub applies
> both. Delete the repository's copy once the organization's is active.

## As a package

```ts
import { rulesetsOf } from '@honeyglass/actions/rulesets';
```

# Design: when an update of a GitHub Action merges by itself

What is left of the design of 2026-12-11 for the Actions rule: what was not verified, and one
idea nobody designed. The rule is built in variant 1 (`action.yml` files alone, a release of 14
days, a release GitHub does not hold immutable waits, the pins of honeyglass/actions move by
hand), and the person confirmed it on 2026-12-14, so its design, its variants and its questions
went out of this file. The full design stands at
[836619f](https://github.com/honeyglass/actions/blob/836619fdc983e5d0f7dad89effcbcd86b7982000/plannings/security-pull-requests/actions-rule.md).
The lines below are copied from it. A section that this file names and does not hold stands in
the full design.

## 1. Facts this design stands on

### Not verified

1. Which date Dependabot's cooldown counts from for an action: the release's `published_at`, the
   tag's commit or another one. The docs say "after its release".
2. Whether a release's `published_at` can change after publication, and whether `immutable: true`
   can stand on a release published before the setting was on. The docs say that immutability
   applies to future releases only, and list what stays editable; `published_at` is not on that
   list, and the REST page gives it no description. Whether GitHub refuses a new `tag_name` for an
   immutable release through "Update a release" is not stated either; the concept page says the
   tag is locked.
3. Whether `sha_pinning_required` also refuses an action that a composite action of another
   repository uses by tag.
4. Whether a runner holds a job's secret before the step that names it. The tj-actions code read
   secrets from the runner's memory.
5. The sentences marked "as a page reader quoted it": a page reader read the changelog and the
   REST reference, and the coordinator forwarded its report. This design did not read those pages
   itself; the API fields above come from real answers. No decision here rests on one of those
   sentences alone.
6. Whether the token of a job Dependabot started in a private repository reads another public
   repository's tags, releases, compare and contents. The supply check's compare of a public git
   source does so today with the job's token.

## 10. For the build

### 10.6 Extra work noticed, not designed

- The organization's `allowed_actions` could name the allowed actions, enforced by GitHub at run
  time (section 3).

/**
 * The two rulesets on the default branch that let the merge app merge only what the checks passed.
 *
 * ACTIONS_APP_ID: the id of the GitHub Actions app, the only app whose checks count.
 * rulesetsOf: the bodies of both rulesets for a repository, by the merge app's id and its checks.
 *
 * GitHub lets a bypass actor skip every rule of the ruleset that names it. The first ruleset lets
 * only an organization admin and, through a pull request, the merge app change the default
 * branch; the second requires the checks and names no app, so the merge app waits for them too.
 *
 * @example const [person, checks] = rulesetsOf(1234567, ['checks (ubuntu-latest)'])
 */
import type { Ruleset } from '../types.ts';

/** GitHub Actions' app id; a check that another app reports under the same name does not count. */
export const ACTIONS_APP_ID = 15368;

// GitHub's actor id for the role OrganizationAdmin, which names no single user.
const ORGANIZATION_ADMIN = { actor_id: 1, actor_type: 'OrganizationAdmin', bypass_mode: 'always' };
const DEFAULT_BRANCH = { ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] } };

/**
 * The ruleset 'main: only the person', with the merge app as a bypass for pull requests only,
 * and the ruleset 'main: required checks', with each check bound to GitHub Actions.
 *
 * The checks need not be up to date with the default branch, so one merge does not hold back
 * every other Dependabot pull request until Dependabot rebases it.
 *
 * @param appId - the merge app's id
 * @param checks - the names of the checks the default branch requires, as GitHub names each job
 * @returns both rulesets
 */
export const rulesetsOf = (appId: number, checks: readonly string[]): Ruleset[] => [
  {
    name: 'main: only the person',
    target: 'branch',
    enforcement: 'active',
    conditions: DEFAULT_BRANCH,
    rules: [{ type: 'update' }, { type: 'deletion' }, { type: 'non_fast_forward' }],
    bypass_actors: [
      ORGANIZATION_ADMIN,
      { actor_id: appId, actor_type: 'Integration', bypass_mode: 'pull_request' },
    ],
  },
  {
    name: 'main: required checks',
    target: 'branch',
    enforcement: 'active',
    conditions: DEFAULT_BRANCH,
    rules: [
      {
        type: 'required_status_checks',
        parameters: {
          strict_required_status_checks_policy: false,
          do_not_enforce_on_create: false,
          required_status_checks: checks.map(context => ({
            context,
            integration_id: ACTIONS_APP_ID,
          })),
        },
      },
    ],
    bypass_actors: [ORGANIZATION_ADMIN],
  },
];

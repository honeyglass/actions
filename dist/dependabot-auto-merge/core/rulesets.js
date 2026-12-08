/**
 * The ruleset on the default branch that holds the merge app back until the checks passed.
 *
 * ACTIONS_APP_ID: the id of the GitHub Actions app, the only app whose checks count.
 * rulesetsOf: the body of the ruleset 'main: required checks' for a repository, by its checks.
 *
 * GitHub lets a bypass actor skip every rule of the ruleset that names it. The organization's
 * ruleset 'main: only the person', which the program organization writes, lets only an
 * organization admin and, through a pull request, the merge app change the default branch; this
 * one requires the checks and names no app, so the merge app waits for them too.
 *
 * @example const [checks] = rulesetsOf(['checks (ubuntu-latest)'])
 */
import { ORGANIZATION_ADMIN } from "../../organization/core/rulesets.js";
/** GitHub Actions' app id; a check that another app reports under the same name does not count. */
export const ACTIONS_APP_ID = 15368;
/**
 * The ruleset 'main: required checks', with each check bound to GitHub Actions.
 *
 * The checks need not be up to date with the default branch, so one merge does not hold back
 * every other Dependabot pull request until Dependabot rebases it.
 *
 * @param checks - the names of the checks the default branch requires, as GitHub names each job
 * @returns the rulesets a repository needs: this one
 */
export const rulesetsOf = (checks) => [
    {
        name: 'main: required checks',
        target: 'branch',
        enforcement: 'active',
        conditions: { ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] } },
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

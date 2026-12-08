import type { Ruleset } from '../../organization/types.ts';
/** GitHub Actions' app id; a check that another app reports under the same name does not count. */
export declare const ACTIONS_APP_ID = 15368;
/**
 * The ruleset 'main: required checks', with each check bound to GitHub Actions.
 *
 * The checks need not be up to date with the default branch, so one merge does not hold back
 * every other Dependabot pull request until Dependabot rebases it.
 *
 * @param checks - the names of the checks the default branch requires, as GitHub names each job
 * @returns the rulesets a repository needs: this one
 */
export declare const rulesetsOf: (checks: readonly string[]) => Ruleset[];

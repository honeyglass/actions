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
export declare const ACTIONS_APP_ID = 15368;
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
export declare const rulesetsOf: (appId: number, checks: readonly string[]) => Ruleset[];

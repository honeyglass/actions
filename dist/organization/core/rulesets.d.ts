/**
 * The three rulesets of the organization, in every repository, a new one included: two let only
 * the person change a default branch or a tag, the third lets only Dependabot push to a branch of
 * its own.
 *
 * ORGANIZATION_ADMIN: the bypass of the role OrganizationAdmin, which names no single user.
 * rulesetsOf: the bodies of the three rulesets, by the ids of the merge app and of Dependabot.
 *
 * GitHub lets a bypass actor skip every rule of the ruleset that names it, so the merge app's
 * bypass stands in 'main: only the person' itself, in mode pull_request. The app acts only in the
 * repositories the person installed it on; the checks it waits for are a ruleset of each
 * repository, as dependabot-auto-merge's setup writes it.
 *
 * @example const [main, tags, dependabot] = rulesetsOf({ merge: 1234567, dependabot: 29110 })
 */
import type { Ruleset } from '../types.ts';
/** GitHub's bypass of the role OrganizationAdmin; its actor id stands for the role, not a user. */
export declare const ORGANIZATION_ADMIN: {
    actor_id: number;
    actor_type: string;
    bypass_mode: string;
};
/**
 * The ruleset 'main: only the person', with the merge app as a bypass for pull requests only,
 * the ruleset 'tags: only the person', which no app bypasses, and the ruleset
 * 'dependabot: only Dependabot', which Dependabot alone bypasses.
 *
 * @param appIds - the GitHub App ids: merge, the merge app's; dependabot, Dependabot's
 * @returns the three rulesets, in this order
 */
export declare const rulesetsOf: (appIds: {
    merge: number;
    dependabot: number;
}) => [main: Ruleset, tags: Ruleset, dependabot: Ruleset];

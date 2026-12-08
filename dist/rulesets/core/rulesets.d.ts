/**
 * The two rulesets of the organization that let only the person change a default branch or a tag,
 * in every repository, a new one included.
 *
 * ORGANIZATION_ADMIN: the bypass of the role OrganizationAdmin, which names no single user.
 * rulesetsOf: the bodies of both rulesets, by the merge app's id.
 *
 * GitHub lets a bypass actor skip every rule of the ruleset that names it, so the merge app's
 * bypass stands in 'main: only the person' itself, in mode pull_request. The app acts only in the
 * repositories the person installed it on; the checks it waits for are a ruleset of each
 * repository, as dependabot-auto-merge's setup writes it.
 *
 * @example const [main, tags] = rulesetsOf(1234567)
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
 * and the ruleset 'tags: only the person', which no app bypasses.
 *
 * @param appId - the merge app's id
 * @returns both rulesets
 */
export declare const rulesetsOf: (appId: number) => Ruleset[];

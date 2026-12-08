/**
 * The public names of the rulesets, at the package's subpath './rulesets'.
 *
 * rulesetsOf, ORGANIZATION_ADMIN: the two rulesets of the organization, as GitHub's API takes them.
 * Ruleset: a ruleset's body.
 *
 * @example import { rulesetsOf } from '@honeyglass/actions/rulesets'
 */
export type { Ruleset } from './types.ts';
export { ORGANIZATION_ADMIN, rulesetsOf } from './core/rulesets.ts';

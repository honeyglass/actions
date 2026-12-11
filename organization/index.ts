/**
 * The public names of the organization's rulesets, at the package's subpath './organization'.
 *
 * rulesetsOf, ORGANIZATION_ADMIN: the three rulesets of the organization, as GitHub's API takes them.
 * Ruleset: a ruleset's body.
 *
 * @example import { rulesetsOf } from '@honeyglass/actions/organization'
 */
export type { Ruleset } from './types.ts';
export { ORGANIZATION_ADMIN, rulesetsOf } from './core/rulesets.ts';

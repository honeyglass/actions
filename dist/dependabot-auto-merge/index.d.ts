/**
 * The public names of the Dependabot auto-merge check, at the package's subpath
 * './dependabot-auto-merge'.
 *
 * verdictOf, DEPENDABOT, ALLOWED_UPDATES: whether a pull request merges without the person.
 * updatesOf: the dependencies a Dependabot commit message names.
 * rulesetsOf, ACTIONS_APP_ID: the two rulesets a repository needs, as GitHub's API takes them.
 * PullRequest, Commit, Update, Verdict, Ruleset: what the check reads and answers.
 *
 * @example import { rulesetsOf } from '@honeyglass/actions/dependabot-auto-merge'
 */
export type { Commit, PullRequest, Ruleset, Update, Verdict } from './types.ts';
export { ALLOWED_UPDATES, DEPENDABOT, verdictOf } from './core/verdict.ts';
export { updatesOf } from './core/metadata.ts';
export { ACTIONS_APP_ID, rulesetsOf } from './core/rulesets.ts';

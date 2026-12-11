/**
 * The public names of the Dependabot auto-merge check, at the package's subpath
 * './dependabot-auto-merge'.
 *
 * verdictOf, DEPENDABOT, ALLOWED_UPDATES, ALLOWED_FILES, ALLOWED_ACTIONS, ALLOWED_USING: whether a
 * pull request merges without the person.
 * registryReadsOf, publisherReadsOf, RegistryFacts: what the verdict reads of the npm registry,
 * and its answer.
 * actionReadsOf, ActionFacts: what the verdict reads of GitHub for the actions a pull request's
 * pins move, and its answer.
 * updatesOf: the versions a pull request's lockfiles move, each with its update type or the step
 * that lets it through.
 * rulesetsOf, ACTIONS_APP_ID: the ruleset a repository needs, as GitHub's API takes it.
 * rerunsOf, WorkflowRun, Reruns: the runs of Dependabot's open pull requests the rerun workflow
 * re-runs.
 * PullRequest, Commit, ChangedFile, ChangedFileContent, Update, Verdict: what the check reads and
 * answers.
 * Ruleset: a ruleset's body, the type of the package's subpath './organization'.
 *
 * @example import { rulesetsOf } from '@honeyglass/actions/dependabot-auto-merge'
 */
export type {
  ActionFacts,
  ChangedFile,
  ChangedFileContent,
  Commit,
  PullRequest,
  RegistryFacts,
  Reruns,
  Update,
  Verdict,
  WorkflowRun,
} from './types.ts';
export type { Ruleset } from '../organization/types.ts';
export {
  actionReadsOf,
  ALLOWED_ACTIONS,
  ALLOWED_FILES,
  ALLOWED_UPDATES,
  ALLOWED_USING,
  DEPENDABOT,
  publisherReadsOf,
  registryReadsOf,
  verdictOf,
} from './core/verdict.ts';
export { updatesOf } from './core/lockfile.ts';
export { ACTIONS_APP_ID, rulesetsOf } from './core/rulesets.ts';
export { rerunsOf } from './core/reruns.ts';

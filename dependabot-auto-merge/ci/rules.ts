/**
 * The checks the rulesets in force on a branch require, read from GitHub.
 *
 * requiredChecksOf: the names of the required checks, or a refusal when no ruleset requires one.
 *
 * The merge waits for exactly these checks, so a branch that requires none is refused: the merge
 * would then wait for nothing.
 *
 * @example const required = await requiredChecksOf(api, 'honeyglass/oriko', 'main')
 */
import { isRefusal } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { requested, STEP } from './github.ts';
import type { Api } from './github.ts';
import { BranchRulesSchema } from './github.schema.ts';

/**
 * The name of each check a status check rule in force on the branch requires, at least one.
 *
 * @param api - the base URL and the job's token
 * @param repository - the repository as owner/name
 * @param branch - the branch the pull request targets
 * @returns the names, or the refusal
 */
export const requiredChecksOf = async (
  api: Api,
  repository: string,
  branch: string,
): Promise<string[] | Refusal> => {
  const path = `/repos/${repository}/rules/branches/${encodeURIComponent(branch)}`;
  const rules = await requested(api, 'GET', path, BranchRulesSchema);
  if (isRefusal(rules)) return rules;
  const required = rules
    .filter(({ type }) => type === 'required_status_checks')
    .flatMap(({ parameters }) => parameters?.required_status_checks ?? [])
    .map(({ context }) => context);
  if (required.length > 0) return [...new Set(required)];
  return {
    kind: 'ask',
    step: STEP,
    reason: `no ruleset requires a check on ${branch} of ${repository}, so a merge would wait for none`,
    next: "ask the person to run 'dependabot-auto-merge setup' for the repository",
    state: 'Nothing was merged.',
  };
};

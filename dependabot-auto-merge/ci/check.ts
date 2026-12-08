/**
 * The check a pull request event runs: the verdict, and that the default branch requires checks.
 *
 * checked: the verdict on the pull request the event names, or a refusal.
 *
 * A merge waits only for the checks a ruleset requires, so the check refuses to answer merge on a
 * default branch that requires none: the merge would then wait for nothing.
 *
 * @example const verdict = await checked(api, 'honeyglass/oriko', eventText)
 */
import { isRefusal, parseJson } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { verdictOf } from '../core/verdict.ts';
import type { Commit, Verdict } from '../types.ts';
import { requested, STEP } from './github.ts';
import type { Api } from './github.ts';
import { BranchRulesSchema, CommitsSchema, EventSchema } from './github.schema.ts';

/**
 * The verdict on the event's pull request, checked against its commits; a merge only once the
 * default branch is known to require a check.
 *
 * @param api - the base URL and the job's token
 * @param repository - the repository as owner/name
 * @param eventText - the text of the event file
 * @returns the verdict, or the refusal
 */
export const checked = async (
  api: Api,
  repository: string,
  eventText: string,
): Promise<Verdict | Refusal> => {
  const event = await parseJson(eventText, EventSchema);
  if (isRefusal(event)) return { ...event, step: STEP, reason: `the event file: ${event.reason}` };
  const { pull_request: pr, repository: repo } = event;
  const commits = await commitsOf(api, repository, pr.number);
  if (isRefusal(commits)) return commits;
  const pullRequest = {
    author: pr.user.login,
    base: pr.base.ref,
    head: pr.head.sha,
    defaultBranch: repo.default_branch,
  };
  const verdict = verdictOf(pullRequest, commits);
  if (verdict.merge === false) return verdict;
  const required = await requiresChecks(api, repository, pullRequest.base);
  return isRefusal(required) ? required : verdict;
};

// The pull request's commits as the verdict reads them.
const commitsOf = async (
  api: Api,
  repository: string,
  number: number,
): Promise<Commit[] | Refusal> => {
  const path = `/repos/${repository}/pulls/${number}/commits?per_page=100`;
  const commits = await requested(api, 'GET', path, CommitsSchema);
  if (isRefusal(commits)) return commits;
  return commits.map(({ sha, author, commit }) => ({
    sha,
    author: author?.login ?? null,
    verified: commit.verification.verified,
    message: commit.message,
  }));
};

// True when a rule in force on the branch requires at least one check, else the refusal.
const requiresChecks = async (
  api: Api,
  repository: string,
  branch: string,
): Promise<true | Refusal> => {
  const path = `/repos/${repository}/rules/branches/${encodeURIComponent(branch)}`;
  const rules = await requested(api, 'GET', path, BranchRulesSchema);
  if (isRefusal(rules)) return rules;
  const isRequired = rules.some(
    ({ type, parameters }) =>
      type === 'required_status_checks' && (parameters?.required_status_checks ?? []).length > 0,
  );
  if (isRequired) return true;
  return {
    kind: 'ask',
    step: STEP,
    reason: `no ruleset requires a check on ${branch} of ${repository}, so a merge would wait for none`,
    next: "ask the person to run 'dependabot-auto-merge setup' for the repository",
    state: 'Nothing was merged.',
  };
};

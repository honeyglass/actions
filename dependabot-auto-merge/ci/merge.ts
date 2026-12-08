/**
 * The merge of the pull request's head commit through GitHub's API, with the merge app's token.
 *
 * merged: the lines that name the merge commit and the deleted branch, or a refusal.
 *
 * The API merges only the head commit it names, so a commit pushed after the check never merges,
 * and GitHub refuses the merge while a check the second ruleset requires has not passed. After the
 * merge the branch goes, as Dependabot leaves some behind; only a branch under 'dependabot/' does.
 *
 * @example const line = await merged(api, 'honeyglass/oriko', event)
 */
import { isRefusal, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { deleted, requested, STEP } from './github.ts';
import type { Api } from './github.ts';
import { MergedSchema } from './github.schema.ts';
import type { Event } from './github.schema.ts';

/**
 * Squashes the pull request's head commit into its base branch, then deletes its branch.
 *
 * @param api - the base URL and the merge app's token
 * @param repository - the repository as owner/name
 * @param event - the pull request event
 * @returns the lines, or the refusal
 */
export const merged = async (
  api: Api,
  repository: string,
  event: Event,
): Promise<string[] | Refusal> => {
  const { number, head } = event.pull_request;
  const path = `/repos/${repository}/pulls/${number}/merge`;
  const body = { merge_method: 'squash', sha: head.sha };
  const answer = await requested(api, 'PUT', path, MergedSchema, body);
  if (isRefusal(answer)) return { ...answer, state: 'Nothing was merged.' };
  if (answer.merged) {
    const branch = await branchDeleted(api, repository, head.ref);
    return isRefusal(branch) ? branch : [`merged ${head.sha} as ${answer.sha}`, branch];
  }
  return {
    kind: 'ask',
    step: STEP,
    reason: `GitHub answered the merge of ${head.sha} without merging it`,
    next: 'ask the person to look at the pull request',
    state: 'Nothing was merged.',
  };
};

// The line on the pull request's branch once it went, or the refusal; a branch outside
// 'dependabot/' stays, as the app deletes only what Dependabot made.
const branchDeleted = async (
  api: Api,
  repository: string,
  branch: string,
): Promise<string | Refusal> => {
  if (branch.startsWith(DEPENDABOT_BRANCHES) === false) return `kept the branch ${quoted(branch)}`;
  const path = `/repos/${repository}/git/refs/heads/${branch.split('/').map(encodeURIComponent).join('/')}`;
  const answer = await deleted(api, path);
  if (isRefusal(answer))
    return { ...answer, state: `The pull request was merged; its branch ${quoted(branch)} stays.` };
  return `deleted the branch ${quoted(branch)}`;
};

const DEPENDABOT_BRANCHES = 'dependabot/';

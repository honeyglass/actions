/**
 * The merge of the pull request's head commit through GitHub's API, with the merge app's token.
 *
 * merged: the line that names the merge commit, or a refusal.
 *
 * The API merges only the head commit it names, so a commit pushed after the check never merges,
 * and GitHub refuses the merge while a check the second ruleset requires has not passed.
 *
 * @example const line = await merged(api, 'honeyglass/oriko', event)
 */
import { isRefusal } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { requested, STEP } from './github.ts';
import type { Api } from './github.ts';
import { MergedSchema } from './github.schema.ts';
import type { Event } from './github.schema.ts';

/**
 * Squashes the pull request's head commit into its base branch.
 *
 * @param api - the base URL and the merge app's token
 * @param repository - the repository as owner/name
 * @param event - the pull request event
 * @returns the line, or the refusal
 */
export const merged = async (
  api: Api,
  repository: string,
  event: Event,
): Promise<string | Refusal> => {
  const { number, head } = event.pull_request;
  const path = `/repos/${repository}/pulls/${number}/merge`;
  const body = { merge_method: 'squash', sha: head.sha };
  const answer = await requested(api, 'PUT', path, MergedSchema, body);
  if (isRefusal(answer)) return { ...answer, state: 'Nothing was merged.' };
  if (answer.merged) return `merged ${head.sha} as ${answer.sha}`;
  return {
    kind: 'ask',
    step: STEP,
    reason: `GitHub answered the merge of ${head.sha} without merging it`,
    next: 'ask the person to look at the pull request',
    state: 'Nothing was merged.',
  };
};

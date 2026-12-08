/**
 * The check a pull request event runs: the verdict, and that the default branch requires checks.
 *
 * checked: the verdict on the pull request the event names, or a refusal.
 *
 * @example const verdict = await checked(api, 'honeyglass/oriko', event)
 */
import { isRefusal } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { verdictOf } from '../core/verdict.ts';
import type { ChangedFile, Commit, Verdict } from '../types.ts';
import { requested } from './github.ts';
import type { Api } from './github.ts';
import { CommitsSchema, FilesSchema } from './github.schema.ts';
import type { Event } from './github.schema.ts';
import { requiredChecksOf } from './rules.ts';

/**
 * The verdict on the event's pull request, checked against its commits; a merge only once the
 * default branch is known to require a check.
 *
 * @param api - the base URL and the job's token
 * @param repository - the repository as owner/name
 * @param event - the pull request event
 * @returns the verdict, or the refusal
 */
export const checked = async (
  api: Api,
  repository: string,
  event: Event,
): Promise<Verdict | Refusal> => {
  const { pull_request: pr, repository: repo, sender } = event;
  const commits = await commitsOf(api, repository, pr.number);
  if (isRefusal(commits)) return commits;
  const files = await filesOf(api, repository, pr.number);
  if (isRefusal(files)) return files;
  const pullRequest = {
    author: pr.user.login,
    sender: sender.login,
    base: pr.base.ref,
    head: pr.head.sha,
    defaultBranch: repo.default_branch,
  };
  const verdict = verdictOf(pullRequest, commits, files);
  if (verdict.merge === false) return verdict;
  const required = await requiredChecksOf(api, repository, pullRequest.base);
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

// The pull request's changed files as the verdict reads them, from GitHub's first page.
const filesOf = async (
  api: Api,
  repository: string,
  number: number,
): Promise<ChangedFile[] | Refusal> => {
  const path = `/repos/${repository}/pulls/${number}/files?per_page=100`;
  const files = await requested(api, 'GET', path, FilesSchema);
  if (isRefusal(files)) return files;
  return files.map(({ filename, status }) => ({ path: filename, status }));
};

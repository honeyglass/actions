/**
 * The check a pull request event runs: the verdict, and that the default branch requires checks.
 *
 * checked: the verdict on the pull request the event names, or a refusal.
 *
 * @example const verdict = await checked(api, process.env['npm_config_registry'], 'honeyglass/oriko', event)
 */
import { isRefusal } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { landing } from '../../supply-check/core/paths.ts';
import {
  actionReadsOf,
  FILES_PAGE,
  publisherReadsOf,
  pullRequestFault,
  registryReadsOf,
  verdictOf,
} from '../core/verdict.ts';
import type { ChangedFile, ChangedFileContent, Commit, Verdict } from '../types.ts';
import { actionFactsOf } from './action.ts';
import { FETCH_MS, requested, requestedText } from './github.ts';
import type { Api } from './github.ts';
import { CommitsSchema, FilesSchema } from './github.schema.ts';
import type { Event } from './github.schema.ts';
import { registryFactsOf } from './registry.ts';
import { requiredChecksOf } from './rules.ts';

// Ten minutes for all registry reads of one pull request, as a packument may be tens of megabytes;
// the same ten minutes before the last request of GitHub's facts of the actions starts.
const READS_MS = 600_000;

/**
 * The verdict on the event's pull request, checked against its commits, the text of its changed
 * manifests and lockfiles or action files, what the npm registry serves of the names its lockfiles
 * add, and what GitHub holds of the actions its pins move; a merge only once the default branch is
 * known to require a check.
 *
 * @param api - the base URL and the job's token
 * @param registry - the value of npm_config_registry, undefined when it is unset
 * @param repository - the repository as owner/name
 * @param event - the pull request event
 * @returns the verdict, or the refusal
 */
export const checked = async (
  api: Api,
  registry: string | undefined,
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
    headBranch: pr.head.ref,
    repository: repo.full_name,
    headRepository: pr.head.repo?.full_name ?? null,
    defaultBranch: repo.default_branch,
  };
  // A pull request the verdict leaves to the person whatever its texts hold costs no request.
  const isRead = pullRequestFault(pullRequest, commits, files) === undefined;
  const changes = isRead ? await changesOf(api, repository, commits, files) : [];
  if (isRefusal(changes)) return changes;
  // The registry is read only for what a first pass lets through: its new names, and its versions
  // of held names for their publishers. The reader gets the registry's value alone, not `api`,
  // which holds the token, and builds its headers from a constant.
  const reads = await registryReadsOf(pullRequest, commits, files, changes);
  const publisherReads = await publisherReadsOf(pullRequest, commits, files, changes);
  const timeoutMs = { request: FETCH_MS, reads: READS_MS };
  const facts = await registryFactsOf(registry, reads, publisherReads, timeoutMs);
  if (isRefusal(facts)) return facts;
  // GitHub is asked about an action's repository only for the pins a first pass lets through.
  const actionReads = await actionReadsOf(pullRequest, commits, files, changes);
  const actions = await actionFactsOf(api, actionReads, READS_MS);
  if (isRefusal(actions)) return actions;
  const verdict = await verdictOf(pullRequest, commits, files, changes, facts, actions, Date.now());
  if (verdict.merge === false) return verdict;
  const required = await requiredChecksOf(api, repository, pullRequest.base);
  return isRefusal(required) ? required : verdict;
};

/**
 * The text of each changed file at the commit's parent and at the commit, for a pull request
 * whose one commit has one parent and changes only modified manifests and lockfiles.
 *
 * GitHub's files list may leave out the patch of a large lockfile, so the check reads both files
 * whole. A path that does not stay as it is below the contents URL, which git never writes, is
 * not read, and the verdict leaves its pull request to the person.
 */
const changesOf = async (
  api: Api,
  repository: string,
  commits: Commit[],
  files: ChangedFile[],
): Promise<ChangedFileContent[] | Refusal> => {
  const [commit] = commits;
  const [parent] = commit?.parents ?? [];
  if (commit === undefined || parent === undefined) return [];
  const changes: ChangedFileContent[] = [];
  for (const { path } of files) {
    if (landing('', path) !== path) continue;
    const before = await textAt(api, repository, path, parent);
    if (isRefusal(before)) return before;
    const after = await textAt(api, repository, path, commit.sha);
    if (isRefusal(after)) return after;
    changes.push({ path, before, after });
  }
  return changes;
};

// A file's text at a commit, through the contents API.
const textAt = (api: Api, repository: string, path: string, sha: string) => {
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  return requestedText(
    api,
    `/repos/${repository}/contents/${encoded}?ref=${encodeURIComponent(sha)}`,
  );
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
  return commits.map(({ sha, author, commit, parents }) => ({
    sha,
    author: author?.login ?? null,
    verified: commit.verification.verified,
    parents: parents.map(parent => parent.sha),
  }));
};

// The pull request's changed files as the verdict reads them, from GitHub's first page, whose size
// the verdict holds them to.
const filesOf = async (
  api: Api,
  repository: string,
  number: number,
): Promise<ChangedFile[] | Refusal> => {
  const path = `/repos/${repository}/pulls/${number}/files?per_page=${FILES_PAGE}`;
  const files = await requested(api, 'GET', path, FilesSchema);
  if (isRefusal(files)) return files;
  return files.map(({ filename, status }) => ({ path: filename, status }));
};

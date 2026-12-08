/**
 * Whether a pull request may merge without the person: an allow-list of what Dependabot opens.
 *
 * DEPENDABOT: the GitHub login of Dependabot.
 * ALLOWED_UPDATES: the update types that merge without the person.
 * ALLOWED_FILES: the file names a pull request may change and still merge without the person.
 * verdictOf: merge, or the first reason the pull request is left to the person.
 *
 * Everything the lists do not name is left to the person: another author or sender, another target
 * branch, a second commit, a commit GitHub did not verify, a file beside the manifests and the
 * lockfile, a major version, an update without a type.
 *
 * @example const verdict = verdictOf(pullRequest, commits, files)
 */
import { quoted, shown } from '@honeyglass/utils/ts';
import type { ChangedFile, Commit, PullRequest, Verdict } from '../types.ts';
import { updatesOf } from './metadata.ts';

export const DEPENDABOT = 'dependabot[bot]';

/** Minor and patch versions; a major one, and an update Dependabot gives no type, wait for the person. */
export const ALLOWED_UPDATES: readonly string[] = [
  'version-update:semver-minor',
  'version-update:semver-patch',
];

/**
 * The manifests and the lockfile, in any folder of a pnpm workspace. An update of a GitHub Action
 * changes a workflow, which then runs in the very CI that gates it, so it waits for the person.
 */
export const ALLOWED_FILES: readonly string[] = ['package.json', 'pnpm-lock.yaml'];

// GitHub lists at most this many files on one page; a pull request with as many may hold more.
const FILES_PAGE = 100;

/**
 * Merge when Dependabot opened the pull request against the default branch and pushed its head,
 * with one commit of its own that GitHub verified, that changes only manifests and the lockfile,
 * and every dependency it updates moves a minor or patch version.
 *
 * The author of a commit is the email its writer chose, so the sender of the event, whom GitHub
 * names, decides who pushed. Dependabot writes one commit and replaces it on a rebase, so a
 * second commit is someone else's. The commit must be the head the event names, so the merge
 * merges the commit judged here.
 *
 * @param pullRequest - the pull request as the event names it
 * @param commits - its commits, as GitHub's API lists them
 * @param files - its changed files, as GitHub's API lists them
 * @returns the verdict
 */
export const verdictOf = (
  pullRequest: PullRequest,
  commits: Commit[],
  files: ChangedFile[],
): Verdict => {
  const { author, sender, base, head, defaultBranch } = pullRequest;
  if (author !== DEPENDABOT) return left(`it was opened by ${shown(author)}, not ${DEPENDABOT}`);
  if (sender !== DEPENDABOT)
    return left(`its event was sent by ${shown(sender)}, not ${DEPENDABOT}`);
  if (base !== defaultBranch)
    return left(`it targets ${shown(base)}, not the default branch ${shown(defaultBranch)}`);
  const [commit] = commits;
  if (commit === undefined || commits.length > 1)
    return left(`it holds ${commits.length} commits, and Dependabot writes one`);
  if (commit.sha !== head) return left('its commit is not the head commit the event names');
  if (commit.author !== DEPENDABOT)
    return left(`its commit is by ${shown(commit.author ?? 'no GitHub user')}, not ${DEPENDABOT}`);
  if (commit.verified === false) return left("GitHub did not verify its commit's signature");
  const outsideFile = fileOutside(files);
  if (outsideFile !== undefined) return left(outsideFile);
  const updates = updatesOf(commit.message);
  if (typeof updates === 'string') return left(updates);
  const outside = updates.find(({ updateType }) => !ALLOWED_UPDATES.includes(updateType ?? ''));
  if (outside !== undefined) {
    const type = outside.updateType === undefined ? 'no update type' : quoted(outside.updateType);
    return left(`${quoted(outside.name)} has ${type}, and only minor and patch versions merge`);
  }
  return { merge: true, updates };
};

// Why a changed file is not one the list allows, or undefined when each is: a manifest or the
// lockfile, modified in place, on a list GitHub gave whole.
const fileOutside = (files: ChangedFile[]) => {
  const allowed = ALLOWED_FILES.join(' or ');
  if (files.length === 0 || files.length >= FILES_PAGE)
    return `GitHub listed ${files.length} changed files, and only 1 to ${FILES_PAGE - 1} merge`;
  const outside = files.find(
    ({ path, status }) =>
      status !== 'modified' || !ALLOWED_FILES.includes(path.split('/').at(-1) ?? ''),
  );
  if (outside === undefined) return undefined;
  const { path, status } = outside;
  return `${quoted(path)} is ${quoted(status)}, and only a modified ${allowed} merges`;
};

const left = (reason: string): Verdict => ({ merge: false, reason });

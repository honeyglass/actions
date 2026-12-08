/**
 * Whether a pull request may merge without the person: an allow-list of what Dependabot opens.
 *
 * DEPENDABOT: the GitHub login of Dependabot.
 * ALLOWED_UPDATES: the update types that merge without the person.
 * verdictOf: merge, or the first reason the pull request is left to the person.
 *
 * Everything the list does not name is left to the person: another author, another target branch,
 * a second commit, a commit GitHub did not verify, a major version, an update without a type.
 *
 * @example const verdict = verdictOf(pullRequest, commits)
 */
import { quoted, shown } from '@honeyglass/utils/ts';
import type { Commit, PullRequest, Verdict } from '../types.ts';
import { updatesOf } from './metadata.ts';

export const DEPENDABOT = 'dependabot[bot]';

/** Minor and patch versions; a major one, and an update Dependabot gives no type, wait for the person. */
export const ALLOWED_UPDATES: readonly string[] = [
  'version-update:semver-minor',
  'version-update:semver-patch',
];

/**
 * Merge when Dependabot opened the pull request against the default branch, with one commit of
 * its own that GitHub verified, and every dependency it updates moves a minor or patch version.
 *
 * Dependabot writes one commit and replaces it on a rebase, so a second commit is someone else's.
 * The commit must be the head the event names, so the merge step merges the commit judged here.
 *
 * @param pullRequest - the pull request as the event names it
 * @param commits - its commits, as GitHub's API lists them
 * @returns the verdict
 */
export const verdictOf = (pullRequest: PullRequest, commits: Commit[]): Verdict => {
  const { author, base, head, defaultBranch } = pullRequest;
  if (author !== DEPENDABOT) return left(`it was opened by ${shown(author)}, not ${DEPENDABOT}`);
  if (base !== defaultBranch)
    return left(`it targets ${shown(base)}, not the default branch ${shown(defaultBranch)}`);
  const [commit] = commits;
  if (commit === undefined || commits.length > 1)
    return left(`it holds ${commits.length} commits, and Dependabot writes one`);
  if (commit.sha !== head) return left('its commit is not the head commit the event names');
  if (commit.author !== DEPENDABOT)
    return left(`its commit is by ${shown(commit.author ?? 'no GitHub user')}, not ${DEPENDABOT}`);
  if (commit.verified === false) return left("GitHub did not verify its commit's signature");
  const updates = updatesOf(commit.message);
  if (typeof updates === 'string') return left(updates);
  const outside = updates.find(({ updateType }) => !ALLOWED_UPDATES.includes(updateType ?? ''));
  if (outside !== undefined) {
    const type = outside.updateType === undefined ? 'no update type' : quoted(outside.updateType);
    return left(`${quoted(outside.name)} has ${type}, and only minor and patch versions merge`);
  }
  return { merge: true, updates };
};

const left = (reason: string): Verdict => ({ merge: false, reason });

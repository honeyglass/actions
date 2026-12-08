import type { Commit, PullRequest, Verdict } from '../types.ts';
export declare const DEPENDABOT = "dependabot[bot]";
/** Minor and patch versions; a major one, and an update Dependabot gives no type, wait for the person. */
export declare const ALLOWED_UPDATES: readonly string[];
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
export declare const verdictOf: (pullRequest: PullRequest, commits: Commit[]) => Verdict;

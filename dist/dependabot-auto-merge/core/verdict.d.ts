import type { ChangedFile, Commit, PullRequest, Verdict } from '../types.ts';
export declare const DEPENDABOT = "dependabot[bot]";
/** Minor and patch versions; a major one, and an update Dependabot gives no type, wait for the person. */
export declare const ALLOWED_UPDATES: readonly string[];
/**
 * The manifests and the lockfile, in any folder of a pnpm workspace. An update of a GitHub Action
 * changes a workflow, which then runs in the very CI that gates it, so it waits for the person.
 */
export declare const ALLOWED_FILES: readonly string[];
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
export declare const verdictOf: (pullRequest: PullRequest, commits: Commit[], files: ChangedFile[]) => Verdict;

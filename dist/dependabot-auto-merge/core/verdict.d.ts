import type { ChangedFile, ChangedFileContent, Commit, PullRequest, Verdict } from '../types.ts';
export declare const DEPENDABOT = "dependabot[bot]";
/** Minor and patch versions, as the lockfile shows them; a major one waits for the person. */
export declare const ALLOWED_UPDATES: readonly string[];
/**
 * The manifests and the lockfile, in any folder of a pnpm workspace. An update of a GitHub Action
 * changes a workflow, which then runs in the very CI that gates it, so it waits for the person.
 */
export declare const ALLOWED_FILES: readonly string[];
/**
 * Merge when Dependabot opened the pull request against the default branch and pushed its head,
 * with one commit of its own that GitHub verified, that changes only manifests and lockfiles,
 * every version its lockfiles add moves a minor or patch version, and each package.json changes
 * only the values its lockfile records.
 *
 * The author of a commit is the email its writer chose, so the sender of the event, whom GitHub
 * names, decides who pushed. Dependabot writes one commit and replaces it on a rebase, so a
 * second commit is someone else's. The commit must be the head the event names, so the merge
 * merges the commit judged here. Its one parent is the state the texts of `changes` start from.
 *
 * @param pullRequest - the pull request as the event names it
 * @param commits - its commits, as GitHub's API lists them
 * @param files - its changed files, as GitHub's API lists them
 * @param changes - each changed file's text at the commit's parent and at the commit
 * @returns the verdict
 */
export declare const verdictOf: (pullRequest: PullRequest, commits: Commit[], files: ChangedFile[], changes: ChangedFileContent[]) => Promise<Verdict>;
/**
 * Why the pull request is left to the person before the texts of its files count, or undefined
 * when its author, sender, branch, commit and changed files are the ones Dependabot writes.
 *
 * A caller reads the texts only when this answers undefined, so a pull request it leaves to the
 * person costs no request.
 *
 * @param pullRequest - the pull request as the event names it
 * @param commits - its commits, as GitHub's API lists them
 * @param files - its changed files, as GitHub's API lists them
 * @returns the reason, or undefined
 */
export declare const pullRequestFault: (pullRequest: PullRequest, commits: Commit[], files: ChangedFile[]) => string | undefined;

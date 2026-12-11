import type { ChangedFile, ChangedFileContent, Commit, PullRequest, RegistryFacts, Verdict } from '../types.ts';
import type { PublisherRead } from './lockfile.ts';
export declare const DEPENDABOT = "dependabot[bot]";
/**
 * Minor and patch versions, as the lockfile shows them. Any other update waits for the person,
 * unless a step of './lockfile.ts' let it through: a sub-dependency's move outside `^from`, a 0.x
 * minor and a 0.0.x move among them, under a package whose own move is a minor or patch or one a
 * step let through.
 */
export declare const ALLOWED_UPDATES: readonly string[];
/**
 * The manifests and the lockfile, in any folder of a pnpm workspace. An update of a GitHub Action
 * changes a workflow, which then runs in the very CI that gates it, so it waits for the person.
 */
export declare const ALLOWED_FILES: readonly string[];
/**
 * How many changed files the check asks GitHub for on one page, and the bound the verdict holds
 * them to: a pull request with as many may hold more.
 */
export declare const FILES_PAGE = 100;
/**
 * Merge when Dependabot opened the pull request against the default branch from a branch under
 * `dependabot/` of the same repository and pushed its head, with one commit of its own that GitHub
 * verified, that changes only manifests and lockfiles, every version its lockfiles add moves a
 * minor or patch version or a step of the rule in './lockfile.ts' lets it through, and each
 * package.json changes only the values its lockfile records.
 *
 * The author of a commit is the email its writer chose, so the sender of the event, whom GitHub
 * names, decides who pushed. Dependabot writes one commit and replaces it on a rebase, so a
 * second commit is someone else's. The commit must be the head the event names, so the merge
 * merges the commit judged here. Its one parent is the state the texts of `changes` start from.
 *
 * The verdict comes in two passes. The first lets each new name an accepted consumer starts to
 * depend on, and each version of a held name, through; when it leaves the pull request to the
 * person, that verdict and its reason stand. Else the second judges those names by the registry's
 * facts, and those versions by their publishers, at the moment `now`.
 *
 * @param pullRequest - the pull request as the event names it
 * @param commits - its commits, as GitHub's API lists them
 * @param files - its changed files, as GitHub's API lists them
 * @param changes - each changed file's text at the commit's parent and at the commit
 * @param registry - what the npm registry serves of the names registryReadsOf and
 *   publisherReadsOf name; a name it lacks is left to the person
 * @param now - the time in milliseconds since the epoch
 * @returns the verdict
 */
export declare const verdictOf: (pullRequest: PullRequest, commits: Commit[], files: ChangedFile[], changes: ChangedFileContent[], registry: RegistryFacts, now: number) => Promise<Verdict>;
/**
 * The package names and versions whose registry facts the second pass of verdictOf judges by:
 * each new name an accepted consumer starts to depend on, and that consumer, in the order of the
 * lockfiles. None when the first pass leaves the pull request to the person, or lets no new name
 * through, so the registry is read only for a pull request that would merge.
 *
 * @param pullRequest - the pull request as the event names it
 * @param commits - its commits, as GitHub's API lists them
 * @param files - its changed files, as GitHub's API lists them
 * @param changes - each changed file's text at the commit's parent and at the commit
 * @returns the names and versions to read
 */
export declare const registryReadsOf: (pullRequest: PullRequest, commits: Commit[], files: ChangedFile[], changes: ChangedFileContent[]) => Promise<{
    name: string;
    version: string;
}[]>;
/**
 * The versions of held names whose publishers the second pass of verdictOf judges by: each version
 * the lockfiles add of a name the parent holds, direct or not, with the versions the parent holds
 * of that name, nearest first, each with the integrity its lockfile records, in the key order of
 * the lockfiles. None when the first pass leaves the pull request to the person.
 *
 * @param pullRequest - the pull request as the event names it
 * @param commits - its commits, as GitHub's API lists them
 * @param files - its changed files, as GitHub's API lists them
 * @param changes - each changed file's text at the commit's parent and at the commit
 * @returns the versions to read, each with its integrity and its held versions
 */
export declare const publisherReadsOf: (pullRequest: PullRequest, commits: Commit[], files: ChangedFile[], changes: ChangedFileContent[]) => Promise<PublisherRead[]>;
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
/**
 * Why the pull request's head branch is not one Dependabot alone pushes, or undefined when it is:
 * a branch under `dependabot/` in the repository itself, as the organization's ruleset
 * `dependabot: only Dependabot` covers it. The check and the rerun workflow's finding both admit
 * only such a pull request.
 *
 * @param pullRequest - the pull request's head branch, its repository and its head's
 * @returns the reason, or undefined
 */
export declare const headBranchFault: ({ headBranch, repository, headRepository, }: Pick<PullRequest, "headBranch" | "repository" | "headRepository">) => string | undefined;

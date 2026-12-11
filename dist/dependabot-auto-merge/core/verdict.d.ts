import type { ActionFacts, ChangedFile, ChangedFileContent, Commit, PullRequest, RegistryFacts, Verdict } from '../types.ts';
import type { PublisherRead } from './lockfile.ts';
import type { PinMove } from './pin.ts';
export declare const DEPENDABOT = "dependabot[bot]";
/**
 * Minor and patch versions, as the lockfile shows them. Any other update waits for the person,
 * unless a step of './lockfile.ts' let it through: a sub-dependency's move outside `^from`, a 0.x
 * minor and a 0.0.x move among them, under a package whose own move is a minor or patch or one a
 * step let through.
 */
export declare const ALLOWED_UPDATES: readonly string[];
/**
 * The manifests and the lockfile, in any folder of a pnpm workspace: the files of an npm update.
 * An Actions update changes action files alone, by the Actions rule; an update of a GitHub Action
 * in a workflow waits for the person, as the merge app holds no Workflows permission and a
 * workflow sets the triggers, rights and secrets of its jobs.
 */
export declare const ALLOWED_FILES: readonly string[];
/**
 * The GitHub Actions whose pins may move without the person, each repository as owner/name with
 * GitHub's numeric id, as a name alone does not say whose repository it is. An entry says the
 * person trusts that repository's releases. Only the person adds to it.
 * `actions/create-github-app-token` is not on it: it receives the merge app's key.
 */
export declare const ALLOWED_ACTIONS: ReadonlyMap<string, number>;
/**
 * The `runs.using` of a JavaScript action, which runs only files of its own commit. A composite or
 * Docker action can load code its commit id does not fix, and a value GitHub adds later waits until
 * the person adds it.
 */
export declare const ALLOWED_USING: readonly string[];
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
 * package.json changes only the values its lockfile records. Or, by the Actions rule, that changes
 * only action files, each only in pins of a step's action, every pin's action on ALLOWED_ACTIONS
 * and moved a minor or patch, and GitHub's facts of each move hold.
 *
 * The author of a commit is the email its writer chose, so the sender of the event, whom GitHub
 * names, decides who pushed. Dependabot writes one commit and replaces it on a rebase, so a
 * second commit is someone else's. The commit must be the head the event names, so the merge
 * merges the commit judged here. Its one parent is the state the texts of `changes` start from.
 *
 * The verdict comes in two passes. The first lets each new name an accepted consumer starts to
 * depend on, each version of a held name, and each pin's move, through; when it leaves the pull
 * request to the person, that verdict and its reason stand. Else the second judges those names by
 * the registry's facts, those versions by their publishers, and those moves by GitHub's facts, at
 * the moment `now`.
 *
 * @param pullRequest - the pull request as the event names it
 * @param commits - its commits, as GitHub's API lists them
 * @param files - its changed files, as GitHub's API lists them
 * @param changes - each changed file's text at the commit's parent and at the commit
 * @param registry - what the npm registry serves of the names registryReadsOf and
 *   publisherReadsOf name; a name it lacks is left to the person
 * @param actions - what GitHub holds of the pins actionReadsOf names; a fact it lacks is left to
 *   the person
 * @param now - the time in milliseconds since the epoch
 * @returns the verdict
 */
export declare const verdictOf: (pullRequest: PullRequest, commits: Commit[], files: ChangedFile[], changes: ChangedFileContent[], registry: RegistryFacts, actions: ActionFacts, now: number) => Promise<Verdict>;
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
 * The pins whose facts of GitHub the second pass of verdictOf judges by: each pin an Actions update
 * moves, of an action on ALLOWED_ACTIONS, by a minor or patch, in the order of the files and their
 * lines, each once. None when the first pass leaves the pull request to the person, or it is an npm
 * update, so GitHub is asked about another repository only for a pull request that would merge.
 *
 * @param pullRequest - the pull request as the event names it
 * @param commits - its commits, as GitHub's API lists them
 * @param files - its changed files, as GitHub's API lists them
 * @param changes - each changed file's text at the commit's parent and at the commit
 * @returns the pins to read
 */
export declare const actionReadsOf: (pullRequest: PullRequest, commits: Commit[], files: ChangedFile[], changes: ChangedFileContent[]) => Promise<PinMove[]>;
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

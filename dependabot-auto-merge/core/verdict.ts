/**
 * Whether a pull request may merge without the person: an allow-list of what Dependabot opens.
 *
 * DEPENDABOT: the GitHub login of Dependabot.
 * ALLOWED_UPDATES: the update types that merge without the person.
 * ALLOWED_FILES: the file names a pull request may change and still merge without the person.
 * FILES_PAGE: the page size of the changed files, which a pull request must stay below.
 * verdictOf: merge, or the first reason the pull request is left to the person.
 * registryReadsOf: the package names and versions whose registry facts the verdict judges by.
 * publisherReadsOf: the versions of held names whose publishers the verdict judges by.
 * pullRequestFault: the first such reason that the texts of its files take no part in.
 *
 * Everything the lists do not name is left to the person: another author or sender, another target
 * branch, a head branch outside `dependabot/` or in another repository, a second commit, a commit
 * GitHub did not verify, a file beside the manifests and the lockfile, a commit with another
 * number of parents than one, a major version no step of the rule of './lockfile.ts' lets through,
 * a version or lockfile change that rule does not name, a package.json change beyond the values
 * its lockfile records.
 *
 * @example const verdict = await verdictOf(pullRequest, commits, files, changes, registry, Date.now())
 */
import { quoted, shown } from '@honeyglass/utils/ts';
import type {
  ChangedFile,
  ChangedFileContent,
  Commit,
  PullRequest,
  RegistryFacts,
  Verdict,
} from '../types.ts';
import { firstPassOf, updatesOf } from './lockfile.ts';
import type { PublisherRead } from './lockfile.ts';
import { manifestFault } from './manifest.ts';

export const DEPENDABOT = 'dependabot[bot]';

/**
 * Minor and patch versions, as the lockfile shows them. Any other update waits for the person,
 * unless a step of './lockfile.ts' let it through: a sub-dependency's move outside `^from`, a 0.x
 * minor and a 0.0.x move among them, under a package whose own move is a minor or patch or one a
 * step let through.
 */
export const ALLOWED_UPDATES: readonly string[] = [
  'version-update:semver-minor',
  'version-update:semver-patch',
];

/**
 * The manifests and the lockfile, in any folder of a pnpm workspace. An update of a GitHub Action
 * changes a workflow, which then runs in the very CI that gates it, so it waits for the person.
 */
export const ALLOWED_FILES: readonly string[] = ['package.json', 'pnpm-lock.yaml'];

/**
 * How many changed files the check asks GitHub for on one page, and the bound the verdict holds
 * them to: a pull request with as many may hold more.
 */
export const FILES_PAGE = 100;

// The prefix of the branches Dependabot pushes, the ones the organization's ruleset
// `dependabot: only Dependabot` lets no one else create or update, in the repository itself.
const BRANCH_PREFIX = 'dependabot/';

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
export const verdictOf = async (
  pullRequest: PullRequest,
  commits: Commit[],
  files: ChangedFile[],
  changes: ChangedFileContent[],
  registry: RegistryFacts,
  now: number,
): Promise<Verdict> => {
  const first = await passOf(pullRequest, commits, files, changes, firstPassOf);
  const isFinal = first.reads.length === 0 && first.publisherReads.length === 0;
  if (first.verdict.merge === false || isFinal) return first.verdict;
  const judged = async (read: ChangedFileContent[]) => {
    const updates = await updatesOf(read, registry, now);
    return typeof updates === 'string' ? updates : { updates, reads: [], publisherReads: [] };
  };
  const second = await passOf(pullRequest, commits, files, changes, judged);
  return second.verdict;
};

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
export const registryReadsOf = async (
  pullRequest: PullRequest,
  commits: Commit[],
  files: ChangedFile[],
  changes: ChangedFileContent[],
): Promise<{ name: string; version: string }[]> => {
  const first = await passOf(pullRequest, commits, files, changes, firstPassOf);
  return first.verdict.merge ? first.reads : [];
};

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
export const publisherReadsOf = async (
  pullRequest: PullRequest,
  commits: Commit[],
  files: ChangedFile[],
  changes: ChangedFileContent[],
): Promise<PublisherRead[]> => {
  const first = await passOf(pullRequest, commits, files, changes, firstPassOf);
  return first.verdict.merge ? first.publisherReads : [];
};

// One pass of the verdict, with the lockfile judgment of that pass: the verdict, and the names
// and versions its new names and its versions of held names need read.
const passOf = async (
  pullRequest: PullRequest,
  commits: Commit[],
  files: ChangedFile[],
  changes: ChangedFileContent[],
  judged: typeof firstPassOf,
) => {
  const waits = (reason: string) => ({ verdict: left(reason), reads: [], publisherReads: [] });
  const fault = pullRequestFault(pullRequest, commits, files);
  if (fault !== undefined) return waits(fault);
  const unread = files.find(({ path }) => changes.every(change => change.path !== path));
  if (unread !== undefined) return waits(`the check holds no text of ${quoted(unread.path)}`);
  // Only the texts of the files GitHub listed count, each judged once.
  const read = files.flatMap(({ path }) => changes.find(change => change.path === path) ?? []);
  const found = await judged(read);
  if (typeof found === 'string') return waits(found);
  const { updates, reads, publisherReads } = found;
  // A merge needs at least one judged update; a pull request without a changed lockfile has none.
  if (updates.length === 0 && reads.length === 0)
    return waits('it changes no pnpm-lock.yaml, so no update was judged');
  // An update a step let through is not judged by its type; every other one is.
  const moves = updates.flatMap(update => ('allowedBy' in update ? [] : [update]));
  const outside = moves.find(({ updateType }) => !ALLOWED_UPDATES.includes(updateType));
  if (outside !== undefined) {
    const { name, from, to, updateType } = outside;
    const move = `${quoted(name)} ${from} → ${to}`;
    return waits(`${move} is ${quoted(updateType)}, and only minor and patch versions merge`);
  }
  const manifest = await manifestFault(read);
  if (manifest !== undefined) return waits(manifest);
  return { verdict: { merge: true, updates } satisfies Verdict, reads, publisherReads };
};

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
export const pullRequestFault = (
  pullRequest: PullRequest,
  commits: Commit[],
  files: ChangedFile[],
): string | undefined => {
  const { author, sender, base, head, defaultBranch } = pullRequest;
  if (author !== DEPENDABOT) return `it was opened by ${shown(author)}, not ${DEPENDABOT}`;
  if (sender !== DEPENDABOT) return `its event was sent by ${shown(sender)}, not ${DEPENDABOT}`;
  if (base !== defaultBranch)
    return `it targets ${shown(base)}, not the default branch ${shown(defaultBranch)}`;
  const branch = headBranchFault(pullRequest);
  if (branch !== undefined) return branch;
  const [commit] = commits;
  if (commit === undefined || commits.length > 1)
    return `it holds ${commits.length} commits, and Dependabot writes one`;
  if (commit.sha !== head) return 'its commit is not the head commit the event names';
  if (commit.author !== DEPENDABOT)
    return `its commit is by ${shown(commit.author ?? 'no GitHub user')}, not ${DEPENDABOT}`;
  if (commit.verified === false) return "GitHub did not verify its commit's signature";
  const outsideFile = fileOutside(files);
  if (outsideFile !== undefined) return outsideFile;
  if (commit.parents.length !== 1)
    return `its commit has ${commit.parents.length} parents, and Dependabot's has one`;
  return undefined;
};

/**
 * Why the pull request's head branch is not one Dependabot alone pushes, or undefined when it is:
 * a branch under `dependabot/` in the repository itself, as the organization's ruleset
 * `dependabot: only Dependabot` covers it. The check and the rerun workflow's finding both admit
 * only such a pull request.
 *
 * @param pullRequest - the pull request's head branch, its repository and its head's
 * @returns the reason, or undefined
 */
export const headBranchFault = ({
  headBranch,
  repository,
  headRepository,
}: Pick<PullRequest, 'headBranch' | 'repository' | 'headRepository'>): string | undefined => {
  if (headRepository !== repository)
    return `its head branch is in ${shown(headRepository ?? 'no repository')}, not in ${shown(repository)}`;
  if (headBranch.startsWith(BRANCH_PREFIX) === false)
    return `its head branch is ${shown(headBranch)}, not one under ${BRANCH_PREFIX}`;
  return undefined;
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

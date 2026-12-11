/**
 * Whether a pull request may merge without the person: an allow-list of what Dependabot opens.
 *
 * DEPENDABOT: the GitHub login of Dependabot.
 * ALLOWED_UPDATES: the update types that merge without the person.
 * ALLOWED_FILES: the file names an npm update may change and still merge without the person.
 * ALLOWED_ACTIONS: the GitHub Actions whose pins may move without the person, with GitHub's ids.
 * ALLOWED_USING: the values of `runs.using` an action may have at its new commit.
 * FILES_PAGE: the page size of the changed files, which a pull request must stay below.
 * verdictOf: merge, or the first reason the pull request is left to the person.
 * registryReadsOf: the package names and versions whose registry facts the verdict judges by.
 * publisherReadsOf: the versions of held names whose publishers the verdict judges by.
 * actionReadsOf: the pins whose facts of GitHub the verdict judges by.
 * pullRequestFault: the first such reason that the texts of its files take no part in.
 *
 * A pull request is an npm update, which changes manifests and lockfiles alone, or an Actions
 * update, which changes action files alone. Everything the lists do not name is left to the
 * person: another author or sender, another target branch, a head branch outside `dependabot/` or
 * in another repository, a second commit, a commit GitHub did not verify, a file of neither kind or
 * files of both, a workflow file, a commit with another number of parents than one, a major
 * version no step of the rule of './lockfile.ts' lets through, a version or lockfile change that
 * rule does not name, a package.json change beyond the values its lockfile records, a change of an
 * action file beyond its pins, a pin of an action the list does not name, a version of a repository
 * pinned at two commits, a pin's move that is no minor or patch or whose facts of GitHub fail.
 *
 * @example const verdict = await verdictOf(pullRequest, commits, files, changes, registry, actions, Date.now())
 */
import { quoted, shown } from '@honeyglass/utils/ts';
import { ON_MAIN } from '../../supply-check/core/github.ts';
import { isWorkflowFile, WORKFLOW_FOLDER } from '../../supply-check/core/workflows.ts';
import type {
  ActionFacts,
  ChangedFile,
  ChangedFileContent,
  Commit,
  PullRequest,
  RegistryFacts,
  Update,
  Verdict,
} from '../types.ts';
import { firstPassOf, own, releaseAgeOf, updatesOf, versionMove } from './lockfile.ts';
import type { PublisherRead, Read } from './lockfile.ts';
import { manifestFault } from './manifest.ts';
import { pinMovesOf } from './pin.ts';
import type { PinMove } from './pin.ts';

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
 * The manifests and the lockfile, in any folder of a pnpm workspace: the files of an npm update.
 * An Actions update changes action files alone, by the Actions rule; an update of a GitHub Action
 * in a workflow waits for the person, as the merge app holds no Workflows permission and a
 * workflow sets the triggers, rights and secrets of its jobs.
 */
export const ALLOWED_FILES: readonly string[] = ['package.json', 'pnpm-lock.yaml'];

/**
 * The GitHub Actions whose pins may move without the person, each repository as owner/name with
 * GitHub's numeric id, as a name alone does not say whose repository it is. An entry says the
 * person trusts that repository's releases. Only the person adds to it.
 * `actions/create-github-app-token` is not on it: it receives the merge app's key.
 */
export const ALLOWED_ACTIONS: ReadonlyMap<string, number> = new Map([
  ['actions/checkout', 197814629],
  ['actions/setup-node', 189476904],
  ['actions/upload-artifact', 192625955],
  ['actions/download-artifact', 192626254],
  ['actions/github-script', 205262760],
]);

/**
 * The `runs.using` of a JavaScript action, which runs only files of its own commit. A composite or
 * Docker action can load code its commit id does not fix, and a value GitHub adds later waits until
 * the person adds it.
 */
export const ALLOWED_USING: readonly string[] = ['node20', 'node24'];

// The name of an action's metadata file, action.yml or action.yaml, in any folder; isActionFile
// leaves out every file in or below WORKFLOW_FOLDER, the folder GitHub runs workflow files from
// (https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax).
const ACTION_FILE = /(^|\/)action\.ya?ml$/;
// How long an action's release must have been public: 14 days, in minutes, as an action bundles
// packages the lockfile rule does not see, and a bad release needs time to be found.
const ACTION_RELEASE_AGE = 20_160;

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
export const verdictOf = async (
  pullRequest: PullRequest,
  commits: Commit[],
  files: ChangedFile[],
  changes: ChangedFileContent[],
  registry: RegistryFacts,
  actions: ActionFacts,
  now: number,
): Promise<Verdict> => {
  const first = await passOf(pullRequest, commits, files, changes, FIRST_PASS);
  const isFinal = [first.reads, first.publisherReads, first.actionReads].every(
    reads => reads.length === 0,
  );
  if (first.verdict.merge === false || isFinal) return first.verdict;
  const lockfiles = async (read: ChangedFileContent[]) => {
    const updates = await updatesOf(read, registry, now);
    return typeof updates === 'string' ? updates : { updates, reads: [], publisherReads: [] };
  };
  const pins = (read: ChangedFileContent[]) => pinsJudged(read, pinJudge(actions, now));
  const second = await passOf(pullRequest, commits, files, changes, { lockfiles, pins });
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
  const first = await passOf(pullRequest, commits, files, changes, FIRST_PASS);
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
  const first = await passOf(pullRequest, commits, files, changes, FIRST_PASS);
  return first.verdict.merge ? first.publisherReads : [];
};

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
export const actionReadsOf = async (
  pullRequest: PullRequest,
  commits: Commit[],
  files: ChangedFile[],
  changes: ChangedFileContent[],
): Promise<PinMove[]> => {
  const first = await passOf(pullRequest, commits, files, changes, FIRST_PASS);
  return first.verdict.merge ? first.actionReads : [];
};

// What one pass of the verdict answers: the verdict, and what its new names, its versions of held
// names and its pins need read.
type Pass = {
  verdict: Verdict;
  reads: Read[];
  publisherReads: PublisherRead[];
  actionReads: PinMove[];
};

// How one pass judges the lockfiles of an npm update and the pins of an Actions update.
type Judges = {
  lockfiles: typeof firstPassOf;
  pins: (read: ChangedFileContent[]) => Promise<PinJudgment | string>;
};

// The first pass: no facts of the registry or of GitHub, so what they decide is named to read.
const FIRST_PASS: Judges = { lockfiles: firstPassOf, pins: read => pinsJudged(read, undefined) };

// One pass of the verdict, with the judges of that pass.
const passOf = async (
  pullRequest: PullRequest,
  commits: Commit[],
  files: ChangedFile[],
  changes: ChangedFileContent[],
  judges: Judges,
): Promise<Pass> => {
  const waits = (reason: string): Pass => ({
    verdict: left(reason),
    reads: [],
    publisherReads: [],
    actionReads: [],
  });
  const fault = pullRequestFault(pullRequest, commits, files);
  if (fault !== undefined) return waits(fault);
  const unread = files.find(({ path }) => changes.every(change => change.path !== path));
  if (unread !== undefined) return waits(`the check holds no text of ${quoted(unread.path)}`);
  // Only the texts of the files GitHub listed count, each judged once.
  const read = files.flatMap(({ path }) => changes.find(change => change.path === path) ?? []);
  // pullRequestFault let files of one kind through: action files alone, or manifests and lockfiles.
  if (files.some(({ path }) => isActionFile(path))) {
    const pinned = await judges.pins(read);
    if (typeof pinned === 'string') return waits(pinned);
    const verdict = { merge: true, updates: pinned.updates } satisfies Verdict;
    return { verdict, reads: [], publisherReads: [], actionReads: pinned.actionReads };
  }
  const found = await judges.lockfiles(read);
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
  const verdict = { merge: true, updates } satisfies Verdict;
  return { verdict, reads, publisherReads, actionReads: [] };
};

// The judgment of an Actions update's pins: the updates, and the pins to read in the first pass.
type PinJudgment = { updates: Update[]; actionReads: PinMove[] };
// How a pin's move is judged by GitHub's facts, with its update type: the update, or why it waits.
type PinJudge = (move: PinMove, updateType: string) => Update | string;

// The pins of the changed action files, each by the list and npm's caret rule, then all together
// by one commit for each version of a repository, then, with a judge of GitHub's facts, each by
// its facts; without a judge, as in the first pass, the pins are the reads. Or the first reason a
// pin waits, the files' before the moves', each move's list and type before any move's facts.
const pinsJudged = async (
  read: ChangedFileContent[],
  judge: PinJudge | undefined,
): Promise<PinJudgment | string> => {
  const moves = await pinMovesOf(read);
  if (typeof moves === 'string') return moves;
  const typed: { move: PinMove; updateType: string }[] = [];
  for (const move of moves) {
    const moved = pinTypeOf(move);
    if (typeof moved === 'string') return moved;
    typed.push({ move, updateType: moved.updateType });
  }
  const twice = commitFault(moves);
  if (twice !== undefined) return twice;
  if (judge === undefined) return { updates: [], actionReads: moves };
  const updates: Update[] = [];
  for (const { move, updateType } of typed) {
    const update = judge(move, updateType);
    if (typeof update === 'string') return update;
    updates.push(update);
  }
  return { updates, actionReads: [] };
};

// Why the pins name one version of a repository at two commits, or undefined when each version
// stands at one: a version's tag names one commit, so the commits GitHub is asked about stay as
// few as the versions.
const commitFault = (moves: PinMove[]) => {
  const commits = new Map<string, string>();
  for (const { name, from, to } of moves)
    for (const { sha, version } of [from, to]) {
      const pinned = `${repositoryOf(name)}@${version}`;
      const other = commits.get(pinned) ?? sha;
      if (other !== sha)
        return `${quoted(pinned)} is pinned at two commits, ${short(other)} and ${short(sha)}, and one version names one commit`;
      commits.set(pinned, sha);
    }
  return undefined;
};

// A pin's move by the list and npm's caret rule: its update type when its action's repository
// stands on ALLOWED_ACTIONS, compared as written, and it moves a minor or patch; else why it waits.
const pinTypeOf = ({ name, from, to }: PinMove): { updateType: string } | string => {
  const repository = repositoryOf(name);
  if (ALLOWED_ACTIONS.has(repository) === false)
    return `${quoted(name)} is an action of ${quoted(repository)}, which the check's list of actions does not name`;
  const moved = versionMove(name, from.version, to.version);
  if (moved === undefined)
    return `${quoted(name)} ${to.version} moves to another commit at the same version`;
  if (typeof moved === 'string') return moved;
  if (ALLOWED_UPDATES.includes(moved.updateType)) return moved;
  const move = `${quoted(name)} ${from.version} → ${to.version}`;
  return `${move} is ${quoted(moved.updateType)}, and only minor and patch versions merge`;
};

// The judge of a pin's move by GitHub's facts at the moment `now`, in this order: the repository
// is the one the list names, by id and name; the tag of each version names its pinned commit; the
// new commit lies on the repository's default branch, a commit GitHub does not know on none; the
// action at it is a JavaScript action; its release names its tag, is no draft or prerelease, GitHub
// holds it immutable, and it has been public for 14 days. A fact the record lacks lets nothing
// through.
const pinJudge =
  (actions: ActionFacts, now: number): PinJudge =>
  ({ name, from, to }, updateType) => {
    const repository = repositoryOf(name);
    // The folder below the repository whose action.yml the pin names, '' for the root.
    const path = name.slice(repository.length + 1);
    const move = `${quoted(name)} ${from.version} → ${to.version}`;
    const facts = own(actions, repository);
    if (facts === undefined) return `${move}: the check holds no facts of GitHub of ${repository}`;
    const id = ALLOWED_ACTIONS.get(repository);
    if (facts.id !== id || facts.name !== repository)
      return `${move}: GitHub names the repository ${quoted(facts.name)} with the id ${facts.id}, and the check's list ${quoted(repository)} with the id ${String(id)}`;
    const tag = tagFault(facts.tags, from) ?? tagFault(facts.tags, to);
    if (tag !== undefined) return `${move}: ${tag}`;
    const commit = own(facts.commits, to.sha);
    const using = own(commit?.using, path);
    if (commit === undefined || using === undefined)
      return `${move}: the check holds no facts of GitHub of ${short(to.sha)}`;
    if (commit.status === null || ON_MAIN.includes(commit.status) === false) {
      const compare =
        commit.status === null ? 'knows no such commit' : `answers ${quoted(commit.status)}`;
      return `${move}: ${short(to.sha)} lies on no default branch of ${repository}, as GitHub's compare ${compare}`;
    }
    const file = `${path === '' ? '' : `${path}/`}action.yml`;
    if (using === null) return `${move}: ${repository} holds no ${file} at ${short(to.sha)}`;
    if (ALLOWED_USING.includes(using) === false)
      return `${move}: its ${file} at ${short(to.sha)} runs ${quoted(using)}, and only a JavaScript action, ${ALLOWED_USING.join(' or ')}, merges`;
    const tagName = `v${to.version}`;
    const release = own(facts.releases, to.version);
    if (release === undefined)
      return `${move}: the check holds no facts of GitHub of the release ${tagName}`;
    if (release === null) return `${move}: GitHub holds no release ${tagName}`;
    if (release.tagName !== tagName)
      return `${move}: the release ${tagName} names the tag ${quoted(release.tagName)}`;
    if (release.draft) return `${move}: the release ${tagName} is a draft`;
    if (release.prerelease) return `${move}: the release ${tagName} is a prerelease`;
    if (release.immutable === false)
      return `${move}: GitHub does not hold the release ${tagName} immutable, so its tag can move and its publish time dates no commit`;
    const start = `${move}: the immutable release ${tagName}`;
    const publishedAt = release.publishedAt ?? Number.NaN;
    const releaseAge = releaseAgeOf(publishedAt, now, start, ACTION_RELEASE_AGE);
    if (typeof releaseAge === 'string') return releaseAge;
    return { name, from: from.version, to: to.version, updateType, sha: to.sha, releaseAge };
  };

// Why the tag of a pinned version does not name the pinned commit, or undefined when it does.
const tagFault = (tags: ActionFacts[string]['tags'], { sha, version }: PinMove['from']) => {
  const tag = `v${version}`;
  const named = own(tags, version);
  if (named === undefined) return `the check holds no facts of GitHub of the tag ${tag}`;
  if (named === null) return `GitHub holds no tag ${tag}`;
  if (named.type !== 'commit') return `the tag ${tag} names a ${named.type}, not a commit`;
  if (named.sha !== sha)
    return `the tag ${tag} names ${short(named.sha)}, not the pinned ${short(sha)}`;
  return undefined;
};

// A commit id as git shows it short, its first seven hex digits.
const short = (sha: string) => sha.slice(0, 7);

// Whether a changed file is an action file: an action's metadata outside the workflows' folder.
const isActionFile = (path: string) =>
  ACTION_FILE.test(path) && path.startsWith(WORKFLOW_FOLDER) === false;

// The repository of an action as a step names it: owner/name, without the path below it.
const repositoryOf = (name: string) => name.split('/').slice(0, 2).join('/');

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

// Why a changed file is not one the list allows, or undefined when each is, modified in place, on a
// list GitHub gave whole: a manifest or the lockfile, or, once one file is an action file, each an
// action file, so files of both kinds wait. A workflow file waits with a reason of its own.
const fileOutside = (files: ChangedFile[]) => {
  if (files.length === 0 || files.length >= FILES_PAGE)
    return `GitHub listed ${files.length} changed files, and only 1 to ${FILES_PAGE - 1} merge`;
  const isActions = files.some(({ path }) => isActionFile(path));
  const isAllowed = (path: string) =>
    isActions ? isActionFile(path) : ALLOWED_FILES.includes(path.split('/').at(-1) ?? '');
  const outside = files.find(({ path, status }) => status !== 'modified' || !isAllowed(path));
  if (outside === undefined) return undefined;
  if (isWorkflowFile(outside.path))
    return `${quoted(outside.path)} is a workflow file, which waits for the person: the merge app holds no Workflows permission, and a workflow sets the triggers, rights and secrets of its jobs`;
  const changed = `${quoted(outside.path)} is ${quoted(outside.status)}`;
  if (isActions === false)
    return `${changed}, and only a modified ${ALLOWED_FILES.join(' or ')} merges`;
  return `${changed}, and a pull request with an action file merges only with modified action.yml or action.yaml files outside ${WORKFLOW_FOLDER}`;
};

const left = (reason: string): Verdict => ({ merge: false, reason });

/**
 * What GitHub holds of the actions whose pins a pull request moves, read with the job's token.
 *
 * actionFactsOf: of each action's repository its id and name, of each version the object its tag
 * names, of each new commit GitHub's compare with the default branch and the `runs.using` of its
 * action.yml, and of each new version its release; or a refusal.
 *
 * Every read is a GET to GitHub's API through './github.ts', which sends the token there alone.
 * The values in a path are the pin's, checked once more by the pin's grammar where they leave the
 * program: the repository and the path below it, a version of three numbers, a commit of 40 hex
 * digits. A 404 for a tag, a compare, an action.yml or a release is a fact the verdict judges; any
 * other answer GitHub's reads refuse is refused here too.
 *
 * @example const facts = await actionFactsOf(api, reads, 600_000)
 */
import { isRefusal, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import type { z } from 'zod';
import { actionYamlOf } from '../../supply-check/core/parse.ts';
import { CompareSchema } from '../../supply-check/core/supply.schema.ts';
import { PIN_LINE } from '../core/pin.ts';
import type { PinMove } from '../core/pin.ts';
import type { ActionFacts } from '../types.ts';
import {
  MetadataSchema,
  RefSchema,
  ReleaseSchema,
  RepositorySchema,
  TagSchema,
} from './action.schema.ts';
import { requested, requestedOrMissing, requestedTextOrMissing, STEP } from './github.ts';
import type { Api } from './github.ts';

// At most this many pairs of an action and a version per pull request, counted before the first
// request: a version costs at most two reads of its tag, a new one three reads more, and each
// repository one; 2 pairs were measured.
const PAIRS = 10;
const ASK_NEXT =
  'ask the person to look at the pull request, whose actions the check could not read';

// One read of GitHub, started only before the reads' deadline.
type Reader = <Value>(request: () => Promise<Value | Refusal>) => Promise<Value | Refusal>;
type Facts = ActionFacts[string];

/**
 * What GitHub holds of each action the pins name, by its repository: the repository's id and
 * name; of each version, the git object its tag `v<version>` names, one annotated tag resolved,
 * null without such a tag; of each commit a pin moves to, the status of GitHub's compare of the
 * default branch with it, null when GitHub knows no such commit, and the `runs.using` of the
 * action.yml at each path the pins name below the repository, null without one; of each version
 * a pin moves to, its release, null without one.
 *
 * Requests go one at a time, and each starts only while the reads have taken less than
 * `timeoutMs`; one under way keeps GitHub's own bound of 30 s. Nothing is read for no reads.
 *
 * @param api - the base URL and the job's token
 * @param reads - the pins to read, as actionReadsOf answers them
 * @param timeoutMs - how long the reads may go on before a request starts
 * @returns the facts, or the refusal: kind retry when GitHub did not answer in time, failed or
 *   limited the requests, kind ask for more reads than the check makes, a redirect or an answer it
 *   cannot read, kind bug for an answer whose JSON GitHub's schema refuses, as for every read of
 *   GitHub, and for a pin outside the grammar
 */
export const actionFactsOf = async (
  api: Api,
  reads: PinMove[],
  timeoutMs: number,
): Promise<ActionFacts | Refusal> => {
  if (reads.length === 0) return {};
  const unnamed = reads.find(({ name, from, to }) =>
    [from, to].some(({ sha, version }) => !PIN_LINE.test(`uses: ${name}@${sha} # v${version}`)),
  );
  if (unnamed !== undefined) return grammarRefusal(unnamed);
  const pairs = new Set(
    reads.flatMap(({ name, from, to }) => [`${name}@${from.version}`, `${name}@${to.version}`]),
  );
  if (pairs.size > PAIRS) return boundRefusal(pairs.size);
  const deadline = Date.now() + timeoutMs;
  const read: Reader = request =>
    Date.now() >= deadline ? Promise.resolve(deadlineRefusal(timeoutMs)) : request();
  const repositories = new Map<string, PinMove[]>();
  for (const move of reads) {
    const [repository] = partsOf(move.name);
    repositories.set(repository, [...(repositories.get(repository) ?? []), move]);
  }
  const facts: [string, Facts][] = [];
  for (const [repository, moves] of repositories) {
    const found = await repositoryFactsOf(api, repository, moves, read);
    if (isRefusal(found)) return found;
    facts.push([repository, found]);
  }
  // fromEntries makes each repository an own key, whatever it is called.
  return Object.fromEntries(facts);
};

// The facts of one repository's pins, read in the order the verdict judges them.
const repositoryFactsOf = async (
  api: Api,
  repository: string,
  moves: PinMove[],
  read: Reader,
): Promise<Facts | Refusal> => {
  const shown = await read(() => requested(api, 'GET', `/repos/${repository}`, RepositorySchema));
  if (isRefusal(shown)) return shown;
  const tags: [string, Facts['tags'][string]][] = [];
  for (const version of distinct(moves.flatMap(({ from, to }) => [from.version, to.version]))) {
    const tag = await tagOf(api, repository, version, read);
    if (isRefusal(tag)) return tag;
    tags.push([version, tag]);
  }
  const commits: [string, Facts['commits'][string]][] = [];
  const base = encodeURIComponent(shown.default_branch);
  for (const sha of distinct(moves.map(({ to }) => to.sha))) {
    const path = `/repos/${repository}/compare/${base}...${sha}`;
    const compared = await read(() => requestedOrMissing(api, path, CompareSchema));
    if (isRefusal(compared)) return compared;
    const using: [string, string | null][] = [];
    const paths = moves.flatMap(({ name, to }) => (to.sha === sha ? [partsOf(name)[1]] : []));
    for (const below of distinct(paths)) {
      const found = await usingOf(api, repository, below, sha, read);
      if (isRefusal(found)) return found;
      using.push([below, found]);
    }
    commits.push([sha, { status: compared?.status ?? null, using: Object.fromEntries(using) }]);
  }
  const releases: [string, Facts['releases'][string]][] = [];
  for (const version of distinct(moves.map(({ to }) => to.version))) {
    const path = `/repos/${repository}/releases/tags/v${version}`;
    const release = await read(() => requestedOrMissing(api, path, ReleaseSchema));
    if (isRefusal(release)) return release;
    releases.push([version, release === undefined ? null : releaseOf(release)]);
  }
  return {
    id: shown.id,
    name: shown.full_name,
    tags: Object.fromEntries(tags),
    releases: Object.fromEntries(releases),
    commits: Object.fromEntries(commits),
  };
};

// The git object the tag v<version> names, one annotated tag resolved to the object it names, null
// when GitHub holds no such tag; or the refusal for a reference GitHub answers of another name.
const tagOf = async (api: Api, repository: string, version: string, read: Reader) => {
  const tag = `v${version}`;
  const path = `/repos/${repository}/git/ref/tags/${tag}`;
  const ref = await read(() => requestedOrMissing(api, path, RefSchema));
  if (isRefusal(ref)) return ref;
  if (ref === undefined) return null;
  if (ref.ref !== `refs/tags/${tag}`)
    return askRefusal(`GET ${api.url}${path} answered the reference ${quoted(ref.ref)}`);
  if (ref.object.type !== 'tag') return ref.object;
  const resolved = `/repos/${repository}/git/tags/${ref.object.sha}`;
  const annotated = await read(() => requested(api, 'GET', resolved, TagSchema));
  return isRefusal(annotated) ? annotated : annotated.object;
};

// The runs.using of the action.yml at a path below the repository at a commit, null when GitHub
// holds no such file there; or the refusal for a file the check cannot read as an action's metadata.
const usingOf = async (
  api: Api,
  repository: string,
  below: string,
  sha: string,
  read: Reader,
): Promise<string | null | Refusal> => {
  const file = [...(below === '' ? [] : below.split('/')), 'action.yml'];
  const path = `/repos/${repository}/contents/${file.map(encodeURIComponent).join('/')}?ref=${sha}`;
  const text = await read(() => requestedTextOrMissing(api, path));
  if (isRefusal(text)) return text;
  if (text === undefined) return null;
  const source = `the answer to GET ${api.url}${path}`;
  const documents = await actionYamlOf(text);
  if (typeof documents === 'string') return askRefusal(`${source}: ${documents}`);
  if (documents.length !== 1)
    return askRefusal(
      `${source}: ${documents.length} YAML documents, and an action file holds one`,
    );
  const parsed = MetadataSchema.safeParse(documents[0]);
  if (parsed.success) return parsed.data.runs.using;
  const at = (parsed.error.issues[0]?.path ?? []).join('.');
  return askRefusal(
    `${source}: the metadata does not match its schema at ${quoted(at)}`,
    parsed.error,
  );
};

// A release reduced to the facts the verdict judges, its publish time in milliseconds.
const releaseOf = ({
  tag_name: tagName,
  draft,
  prerelease,
  immutable,
  published_at: publishedAt,
}: z.output<typeof ReleaseSchema>) => ({
  tagName,
  draft,
  prerelease,
  immutable,
  publishedAt: publishedAt === null ? null : Date.parse(publishedAt),
});

// An action as owner/name and the path below it, '' for its root.
const partsOf = (name: string): [string, string] => {
  const [owner = '', repo = '', ...below] = name.split('/');
  return [`${owner}/${repo}`, below.join('/')];
};

// The values once each, in the order they first stand.
const distinct = (values: string[]) => [...new Set(values)];

const boundRefusal = (count: number): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `the pull request moves more actions and versions than the check reads: ${count} pairs of an action and a version, and it reads at most ${PAIRS}`,
  next: ASK_NEXT,
});

const deadlineRefusal = (timeoutMs: number): Refusal => ({
  kind: 'retry',
  step: STEP,
  reason: `the reads of GitHub's facts of the actions went on for ${timeoutMs / 1000} s, and no further request starts`,
  next: 're-run the job in a few minutes',
});

// The verdict names only pins of the grammar, so another one is a bug.
const grammarRefusal = ({ name, from, to }: PinMove): Refusal => ({
  kind: 'bug',
  step: STEP,
  reason: `the pin ${quoted(name)} ${quoted(from.version)} → ${quoted(to.version)} to read is no pin of the Actions rule's grammar`,
  next: 'tell the person, who reports it at honeyglass/actions with the cause',
});

const askRefusal = (reason: string, cause?: unknown): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason,
  next: ASK_NEXT,
  ...(cause === undefined ? {} : { cause }),
});

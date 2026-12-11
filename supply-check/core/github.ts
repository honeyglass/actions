/**
 * What the check asks GitHub's API: whether each pinned commit lies on the main branch of the
 * repository it pins, and what the check of the Dependabot workflows reads.
 *
 * FETCH_MS: how long the check waits for GitHub's answer.
 * settledHits: the hits once each pin's name was bound and GitHub answered, or why GitHub left
 * a pin unchecked.
 * mainAnswer: whether main holds a commit, or why GitHub did not say.
 * visibilityOf, contentsOf, rawTextOf: a repository's visibility, a folder's entries and a file's
 * text at a commit, or why GitHub did not answer them.
 * isLimited, resetOf: whether GitHub refused a request by its rate limit, and when it lets the next
 * one through, which dependabot-auto-merge's requests share.
 * ON_MAIN: the statuses of a compare by which a branch holds a commit, which the Actions rule of
 * dependabot-auto-merge shares.
 *
 * GitHub serves a fork's commit under the URL of the repository too, so only main's history
 * proves a pin. Every answer but "on main" or "unknown commit" refuses, so none passes unasked.
 *
 * @example return settledHits([...removed, ...hits.flat()], github, repository);
 */
import { $try, isRefusal, parseJson, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import type { FormOnly, GitHub, SupplyHit } from '../types.ts';
import { AnswerSchema, CompareSchema, ContentsSchema, RepositorySchema } from './supply.schema.ts';
import type { Answer } from './supply.schema.ts';
import { OWNER_NAME, sourcesOf } from './grammar.ts';
import { offMain, unboundSource } from './reasons.ts';
import type { Found, Pin } from './types.ts';

/** Thirty seconds for GitHub's answer, so an API that hangs refuses the check instead of holding it. */
export const FETCH_MS = 30_000;

/**
 * The statuses of GitHub's compare of a branch with a commit by which the branch holds the commit:
 * "identical" for its head, "behind" for a commit below it. A commit GitHub does not know, which
 * the compare answers 404, the branch does not hold.
 */
export const ON_MAIN: readonly string[] = ['identical', 'behind'];

const STEP = 'supply check';

/**
 * The hits once GitHub placed each pinned commit on main or not: a field drops when main holds
 * every commit it names.
 *
 * A pin passes only under a name the checked repository's entry binds to the repository it pins;
 * a field with any other pin is refused by that alone, and GitHub is asked about no repository
 * the entry does not name.
 * A check passes one commit per repository, so a repository pinned at two is refused before
 * GitHub is asked about it, and the requests stay one per repository. GitHub's refusal stands
 * only where no other hit does, so those come first. With formOnly the pins' fields drop
 * unasked, as their form passed; a fetch beside it is asked.
 */
export const settledHits = async (
  found: Found[],
  github: GitHub | FormOnly,
  repository: string | undefined,
): Promise<SupplyHit[] | Refusal> => {
  const sources = sourcesOf(repository);
  const isBound = (pin: Pin) => sources.get(pin.name) === pin.repository;
  const commits = commitsOf(found.flatMap(({ pins = [] }) => pins.filter(isBound)));
  const verdicts = new Map(
    await Promise.all(
      [...commits].map(
        async ([source, shas]) => [source, await verdictOf(source, shas, github)] as const,
      ),
    ),
  );
  const unbound = unboundSource(sources);
  const hits = found.flatMap(hit => settled(hit, verdicts, isBound, unbound));
  const [unchecked] = [...verdicts.values()].filter(isRefusal);
  return hits.length === 0 && unchecked !== undefined ? unchecked : hits;
};

// What a repository's pins come to: true when they pass, the reason they fail, or GitHub's
// refusal.
type Verdict = true | string | Refusal;

// Each repository's distinct commits; a set looks each up once.
const commitsOf = (pins: Pin[]) => {
  const commits = new Map<string, Set<string>>();
  for (const { repository, sha } of pins)
    commits.set(repository, (commits.get(repository) ?? new Set<string>()).add(sha));
  return commits;
};

// A repository pinned at several commits, refused by them all, as one lockfile pins one; else
// GitHub's word on its one commit.
const verdictOf = async (
  repository: string,
  shas: ReadonlySet<string>,
  github: GitHub | FormOnly,
): Promise<Verdict> => {
  // the count alone, as every field it refuses shows its own commit, so a reason stays short
  if (shas.size > 1)
    return `one of ${shas.size} commits of ${repository} pinned at once, and a check passes one per repository`;
  const [sha = ''] = shas;
  if ('formOnly' in github && github.fetch === undefined) return true;
  const answer = await mainAnswer(repository, sha, github);
  if (isRefusal(answer)) return answer;
  return answer ? true : offMain(repository);
};

// A field as the binding and the verdicts of its repositories leave it: refused by a pin its name
// does not bind, else a hit with the first reason, if any, and gone once each passed or went
// unchecked.
const settled = (
  { file, field, value, reason, pins }: Found,
  verdicts: Map<string, Verdict>,
  isBound: (pin: Pin) => boolean,
  unbound: string,
) => {
  if (pins === undefined) return [{ file, field, value, reason }];
  if (pins.every(isBound) === false) return [{ file, field, value, reason: unbound }];
  const failed = pins
    .map(({ repository }) => verdicts.get(repository))
    .find(verdict => typeof verdict === 'string');
  return failed === undefined ? [] : [{ file, field, value, reason: failed }];
};

/**
 * Whether GitHub's compare of the repository's main with `sha` says main holds it, or why
 * GitHub did not say.
 *
 * GitHub serves a fork's commit under the repository's URL too, so owner and sha prove
 * nothing; only main's history does: "identical" for its head, "behind" for a commit below it.
 * A commit GitHub does not know answers 404. Every other answer refuses, so none passes unasked,
 * and an answer past FETCH_MS refuses too, its request aborted where the fetch honors the signal.
 * The repository and the sha come from a grammar's allow-list alone.
 */
export const mainAnswer = async (
  repository: string,
  sha: string,
  github: GitHub,
): Promise<boolean | Refusal> => {
  const url = `${API}${repository}/compare/main...${sha}`;
  const answer = await answerOf(url, JSON_MEDIA, github, COMPARE);
  if (isRefusal(answer)) return answer;
  if (answer.status === 404) return false;
  if (answer.status === 200) return compareAnswer(url, answer.text);
  return statusRefusal(url, answer, COMPARE);
};

/**
 * The visibility GitHub's API names for the repository, as it names it, or why GitHub did not
 * answer; the caller judges the value.
 *
 * The repository is GITHUB_REPOSITORY of GitHub's runner, which goes into the URL only as an
 * owner/name of OWNER_NAME; any other value, none included, is refused before the request.
 */
export const visibilityOf = async (
  repository: string | undefined,
  github: GitHub,
): Promise<string | Refusal> => {
  if (repository === undefined || OWNER_NAME.test(repository) === false)
    return repositoryRefusal(repository);
  const url = `${API}${repository}`;
  const answer = await answerOf(url, JSON_MEDIA, github, DEPENDABOT_WORKFLOWS);
  if (isRefusal(answer)) return answer;
  if (answer.status !== 200) return statusRefusal(url, answer, DEPENDABOT_WORKFLOWS);
  const read = await parseJson(answer.text, RepositorySchema);
  return isRefusal(read)
    ? unreadRefusal(url, "a repository's visibility", read.cause)
    : read.visibility;
};

/**
 * The entries of the folder `path` of the repository at `sha`, each by name and type, undefined
 * when GitHub answers 404, or why GitHub did not answer.
 *
 * The repository, the path and the sha come from the caller's constants and grammars alone.
 */
export const contentsOf = async (
  repository: string,
  path: string,
  sha: string,
  github: GitHub,
): Promise<{ name: string; type: string }[] | undefined | Refusal> => {
  const url = `${API}${repository}/contents/${path}?ref=${sha}`;
  const answer = await answerOf(url, JSON_MEDIA, github, DEPENDABOT_WORKFLOWS);
  if (isRefusal(answer)) return answer;
  if (answer.status === 404) return undefined;
  if (answer.status !== 200) return statusRefusal(url, answer, DEPENDABOT_WORKFLOWS);
  const read = await parseJson(answer.text, ContentsSchema);
  return isRefusal(read) ? unreadRefusal(url, "a folder's entries", read.cause) : read;
};

/**
 * The text of the file `path` of the repository at `sha`, as GitHub's raw media type serves it,
 * or why GitHub did not answer; a 404 refuses as any other status, as the caller asks only for a
 * file the folder listed.
 *
 * The repository, the path and the sha come from the caller's constants and grammars alone.
 */
export const rawTextOf = async (
  repository: string,
  path: string,
  sha: string,
  github: GitHub,
): Promise<string | Refusal> => {
  const url = `${API}${repository}/contents/${path}?ref=${sha}`;
  const answer = await answerOf(url, RAW_MEDIA, github, DEPENDABOT_WORKFLOWS);
  if (isRefusal(answer)) return answer;
  return answer.status === 200 ? answer.text : statusRefusal(url, answer, DEPENDABOT_WORKFLOWS);
};

// What a request asks, as its refusals name it: what goes unchecked without its answer, and the
// request.
type Asked = { unchecked: string; request: string };
const COMPARE: Asked = { unchecked: 'whether main holds the commit', request: 'the compare' };
const DEPENDABOT_WORKFLOWS: Asked = { unchecked: 'the Dependabot workflows', request: 'the read' };

// GitHub's answer to a GET of `url` in the media type `accept`, or why none came: the host not
// reached or a body past the port's bound, no answer within FETCH_MS, or an answer the fetch port
// should not hand back.
const answerOf = async (
  url: string,
  accept: string,
  { fetch, sleep, token }: GitHub,
  asked: Asked,
): Promise<Answer | Refusal> => {
  const stop = new AbortController();
  const init = { headers: headersOf(token, accept), signal: stop.signal };
  const { data, error } = await $try(() => Promise.race([fetch(url, init), lateAfter(sleep)]));
  stop.abort();
  if (error !== null) {
    return {
      kind: 'ask',
      step: STEP,
      reason: `GitHub's API at ${url} could not be reached, or answered more bytes than the caller's fetch port reads, so ${asked.unchecked} went unchecked`,
      next: 'ask the user whether the CI runner reaches api.github.com, or why the answer is that large, as the cause says; the CI job stays red until it does',
      cause: error,
    };
  }
  if (data === LATE) return lateRefusal(url, asked);
  const answer = AnswerSchema.safeParse(data);
  return answer.success ? answer.data : malformedRefusal(url, answer.error, asked);
};

// LATE once FETCH_MS passed, so a fetch that hangs loses the race.
const lateAfter = async (sleep: GitHub['sleep']) => {
  await sleep(FETCH_MS);
  return LATE;
};

const lateRefusal = (url: string, asked: Asked): Refusal => ({
  kind: 'retry',
  step: STEP,
  reason: `GitHub's API at ${url} did not answer within ${FETCH_MS / 1000} s, so ${asked.unchecked} went unchecked`,
  next: 're-run the CI job in a few minutes',
});

// An answer without a number status, headers and text, which no fetch port should hand back.
const malformedRefusal = (url: string, cause: unknown, asked: Asked): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `the fetch port answered ${url} without a status, headers and text, so ${asked.unchecked} went unchecked`,
  next: "ask the user to look at the caller's fetch port, supply-check/ci/tracked.ts in CI; the CI job stays red until it answers",
  cause,
});

// The caller's to fix: the check runs where GitHub's runner names the repository.
const repositoryRefusal = (repository: string | undefined): Refusal => ({
  kind: 'fix',
  step: STEP,
  reason: `GITHUB_REPOSITORY is ${repository === undefined ? 'unset' : quoted(repository)}, not an owner/name, so ${DEPENDABOT_WORKFLOWS.unchecked} went unchecked`,
  next: 'run check in a GitHub Actions job, whose runner sets GITHUB_REPOSITORY',
});

// A 200 whose JSON is not what the request reads, which GitHub would not answer.
const unreadRefusal = (url: string, what: string, cause: unknown): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `GitHub's API at ${url} answered 200 without ${what}, so ${DEPENDABOT_WORKFLOWS.unchecked} went unchecked`,
  next: "ask the user to look at GitHub's answer; the CI job stays red until it holds them",
  cause,
});

// GitHub's answer in `accept`, in the API version the check reads; GitHub refuses a request
// without a User-Agent.
const headersOf = (token: string | undefined, accept: string): Record<string, string> => ({
  accept,
  'x-github-api-version': '2022-11-28',
  'user-agent': 'honeyglass-supply-check',
  ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
});

// Whether a compare's status places the commit on main, or why the answer says nothing.
const compareAnswer = async (url: string, text: string): Promise<boolean | Refusal> => {
  const compared = await parseJson(text, CompareSchema);
  if (isRefusal(compared)) {
    return {
      kind: 'ask',
      step: STEP,
      reason: `GitHub's API at ${url} answered 200 without the status of a compare, so whether main holds the commit went unchecked`,
      next: "ask the user to look at GitHub's answer; the CI job stays red until it names a status",
      cause: compared.cause,
    };
  }
  return ON_MAIN.includes(compared.status);
};

// A status the request does not read: GitHub's limit or failure to wait out, or the person's to
// look at, a redirect among them.
const statusRefusal = (url: string, { status, headers, text }: Answer, asked: Asked): Refusal => {
  const reason = `GitHub's API answered ${status} at ${url}, so ${asked.unchecked} went unchecked`;
  if (isLimited(status, headers)) {
    return {
      kind: 'retry',
      step: STEP,
      reason: `${reason}, as its limit of requests is used up`,
      next: `re-run the CI job ${resetOf(headers)}`,
      cause: text,
    };
  }
  if (status >= 500) {
    return {
      kind: 'retry',
      step: STEP,
      reason,
      next: 're-run the CI job in a few minutes',
      cause: text,
    };
  }
  // GitHub's description documents a 301 for a repository's read, as a renamed or transferred
  // repository answers, and a 302 for a contents read; neither is followed with the token.
  if (status >= 300 && status < 400) {
    const location = headers['location'];
    const to = location === undefined ? '' : ` to ${quoted(location)}`;
    return {
      kind: 'ask',
      step: STEP,
      reason: `GitHub's API answered ${status} at ${url}, a redirect${to} that the check does not follow with the token, so ${asked.unchecked} went unchecked`,
      next:
        status === 301
          ? 'ask the user whether the repository was renamed or transferred, and to name it by its current name; the CI job stays red until it does'
          : 'ask the user to look at the redirect, which the check does not follow with the token; the CI job stays red until it does',
      cause: text,
    };
  }
  return {
    kind: 'ask',
    step: STEP,
    reason,
    next: `ask the user why GitHub's API refuses ${asked.request}; the CI job stays red until it answers`,
    cause: text,
  };
};

/**
 * Whether GitHub refused a request by its rate limit: 429, or 403 with no request left or a time
 * to wait, as GitHub's docs on rate limits name the answer.
 *
 * @param status - the answer's status
 * @param headers - the answer's headers, their names in lower case
 * @returns true for an answer of the rate limit
 */
export const isLimited = (status: number, headers: Record<string, string>) => {
  const isUsedUp = headers['x-ratelimit-remaining'] === '0' || 'retry-after' in headers;
  return status === 429 || (status === 403 && isUsedUp);
};

/**
 * When GitHub lets the next request through, as its headers name it: after a time, in a number of
 * seconds, or in an hour when they name neither.
 *
 * @param headers - the answer's headers, their names in lower case
 * @returns the words that follow "re-run the job"
 */
export const resetOf = (headers: Record<string, string>) => {
  const reset = headers['x-ratelimit-reset'] ?? '';
  if (/^\d{1,12}$/.test(reset)) return `after ${new Date(Number(reset) * 1000).toISOString()}`;
  const wait = headers['retry-after'] ?? '';
  return /^\d{1,6}$/.test(wait) ? `in ${wait} seconds` : 'in an hour';
};

// What lateAfter answers once the deadline passed, which no fetch answers.
const LATE = Symbol('late');
// GitHub's API of a repository. Each value a URL holds comes from a grammar's allow-list or a
// constant alone.
const API = 'https://api.github.com/repos/';
// GitHub's JSON, and a file's own bytes as the contents API serves them in its raw media type.
const JSON_MEDIA = 'application/vnd.github+json';
const RAW_MEDIA = 'application/vnd.github.raw+json';

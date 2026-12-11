/**
 * What the npm registry serves of the package names a pull request adds, read without any token.
 *
 * registryFactsOf: the maintainers of each name read, and of each version read its publish time,
 * its integrity and the source repository its provenance names; or a refusal.
 *
 * Only https://registry.npmjs.org is read. The value of npm_config_registry, the variable npm and
 * pnpm read for the registry, may name it as npm writes it, with a trailing slash, or a server on
 * this machine instead, as a test runs one; any other value is refused before the first request.
 * The reader takes that value alone, no environment, and builds its headers from a constant, so
 * each request is a GET with no authorization header, no cookie and no token in any form; it
 * follows no redirect. The names and versions in its URL are the lockfile's, each checked by the
 * supply check's grammar; CI's install asks the same registry for them.
 *
 * @example const facts = await registryFactsOf(process.env['npm_config_registry'], reads, { request: FETCH_MS, reads: 600_000 })
 */
import { $try, isRefusal, parseJson, quoted, trySync$ } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import type { z } from 'zod';
import { EXACT_VERSION, PACKAGE_NAME } from '../../supply-check/core/grammar.ts';
import { own } from '../core/lockfile.ts';
import type { Read } from '../core/lockfile.ts';
import type { RegistryFacts } from '../types.ts';
import { bytesOf, LOOPBACK, STEP } from './github.ts';
import {
  AttestationsSchema,
  PackumentSchema,
  SLSA_PROVENANCE,
  StatementSchema,
  VersionSchema,
} from './registry.schema.ts';

const NPM_REGISTRY = 'https://registry.npmjs.org';
// At most this many versions to read per pull request, each one packument's and one attestations
// read at most, so the bound holds before the first request; at most 21 were measured.
const READS = 50;
// 100 MiB per answer. The registry's bound is its own, as GitHub's comes from what its contents
// API serves: this one lies above the largest packument measured, vite's of 39 MB.
const ANSWER_BYTES = 100 * 1024 * 1024;
// The part of an answer outside 2xx a refusal keeps as its cause, in characters.
const CAUSE_CHARACTERS = 1000;
// A JSON answer, the media type of the registry's full packuments and of its attestations, and a
// user-agent; nothing else.
const HEADERS = { accept: 'application/json', 'user-agent': 'honeyglass-actions' };
const ASK_NEXT = 'ask the person to look at the new names, which the check could not read';

// How long one request may take and all reads together, in milliseconds, and the signal that ends
// all reads once the second has passed.
type Signals = { timeoutMs: { request: number; reads: number }; deadline: AbortSignal };
// A version the packument serves, reduced to its facts and whether it marks attestations.
type Served = { version: string; publishedAt: number; integrity: string; isAttested: boolean };

/**
 * What the registry serves of each name and version read: the account names of the name's
 * maintainers, and of each version it serves the publish time, the integrity and the source
 * repository its SLSA provenance names, null without provenance. A name the registry answers 404
 * for is left out, and so is a version its packument lacks; the verdict lets neither through.
 *
 * Requests go one at a time: each name's packument once, in the order of the reads, then the
 * attestations of each of its versions whose entry marks them. Nothing is read for no reads, and
 * the registry's value is checked only then, where it is used.
 *
 * @param registry - the value of npm_config_registry, undefined when it is unset
 * @param reads - the names and versions to read, as registryReadsOf answers them
 * @param timeoutMs - how long one request may take, and all of them together
 * @returns the facts, or the refusal: kind retry when the registry did not answer in time or
 *   failed, kind ask for another registry or any answer the check cannot read
 */
export const registryFactsOf = async (
  registry: string | undefined,
  reads: Read[],
  timeoutMs: { request: number; reads: number },
): Promise<RegistryFacts | Refusal> => {
  if (reads.length === 0) return {};
  const named = registry ?? NPM_REGISTRY;
  // Requests are built from the registry without the trailing slash npm writes.
  const base = named.endsWith('/') ? named.slice(0, -1) : named;
  if (base !== NPM_REGISTRY && LOOPBACK.test(base) === false) return registryRefusal(named);
  if (reads.length > READS) return boundRefusal(reads.length);
  const unnamed = reads.find(
    ({ name, version }) => !PACKAGE_NAME.test(name) || !EXACT_VERSION.test(version),
  );
  if (unnamed !== undefined) return grammarRefusal(unnamed);
  const versions = new Map<string, string[]>();
  for (const { name, version } of reads)
    versions.set(name, [...(versions.get(name) ?? []), version]);
  const signals = { timeoutMs, deadline: AbortSignal.timeout(timeoutMs.reads) };
  const facts: [string, RegistryFacts[string]][] = [];
  for (const [name, read] of versions) {
    const packument = await packumentOf(base, name, read, signals);
    if (isRefusal(packument)) return packument;
    if (packument === undefined) continue;
    const served: [string, RegistryFacts[string]['versions'][string]][] = [];
    for (const { version, publishedAt, integrity, isAttested } of packument.served) {
      const repository = isAttested
        ? await provenanceOf(base, name, version, integrity, signals)
        : null;
      if (isRefusal(repository)) return repository;
      served.push([version, { publishedAt, integrity, repository }]);
    }
    const { maintainers } = packument;
    facts.push([name, { maintainers, versions: Object.fromEntries(served) }]);
  }
  // fromEntries makes each name an own key, whatever it is called.
  return Object.fromEntries(facts);
};

// The packument of a name reduced to its maintainers and the versions read that it serves, so the
// rest is not held during the next request; undefined when the registry answers 404.
const packumentOf = async (
  base: string,
  name: string,
  versions: string[],
  signals: Signals,
): Promise<{ maintainers: string[]; served: Served[] } | undefined | Refusal> => {
  const url = `${base}/${pathOf(name)}`;
  const answered = await answerOf(url, signals);
  if (isRefusal(answered)) return answered;
  if (answered.status === 404) return undefined;
  const packument = await parsedOf(`the answer to GET ${url}`, answered.bytes, PackumentSchema);
  if (isRefusal(packument)) return packument;
  if (packument.name !== name)
    return askRefusal(`GET ${url} answered the packument of ${quoted(packument.name)}`);
  const served: Served[] = [];
  for (const version of versions) {
    const listed = own(packument.versions, version);
    if (listed === undefined) continue;
    const parsed = VersionSchema.safeParse({ time: own(packument.time, version), entry: listed });
    if (parsed.success === false) {
      const path = [version, ...(parsed.error.issues[0]?.path ?? [])].join('.');
      const reason = `GET ${url}: the version does not match its schema at ${quoted(path)}`;
      return askRefusal(reason, parsed.error);
    }
    const { time: publishedAt, entry } = parsed.data;
    const { integrity, attestations } = entry.dist;
    served.push({ version, publishedAt, integrity, isAttested: attestations !== undefined });
  }
  return { maintainers: packument.maintainers.map(maintainer => maintainer.name), served };
};

// The source repository the version's one SLSA provenance statement names, as owner/name in lower
// case, once the statement's subject is that version with the integrity its packument serves.
const provenanceOf = async (
  base: string,
  name: string,
  version: string,
  integrity: string,
  signals: Signals,
): Promise<string | Refusal> => {
  const url = `${base}/-/npm/v1/attestations/${pathOf(name)}@${version}`;
  const answered = await answerOf(url, signals);
  if (isRefusal(answered)) return answered;
  if (answered.status === 404)
    return askRefusal(
      `the registry answered 404 to GET ${url}, whose packument marks attestations`,
    );
  const found = await parsedOf(`the answer to GET ${url}`, answered.bytes, AttestationsSchema);
  if (isRefusal(found)) return found;
  const statements = found.attestations.filter(
    ({ predicateType }) => predicateType === SLSA_PROVENANCE,
  );
  const [statement] = statements;
  if (statement === undefined || statements.length > 1)
    return askRefusal(`GET ${url} answered ${statements.length} SLSA provenance statements`);
  const payload = Buffer.from(statement.bundle.dsseEnvelope.payload, 'base64');
  const source = `the provenance statement in the answer to GET ${url}`;
  const parsed = await parsedOf(source, payload, StatementSchema);
  if (isRefusal(parsed)) return parsed;
  const [subject] = parsed.subject;
  // The purl npm writes for a version, its scope's @ written %40.
  const purl = `pkg:npm/${name.replace(/^@/, '%40')}@${version}`;
  const digest = Buffer.from(integrity.slice('sha512-'.length), 'base64').toString('hex');
  if (subject.name !== purl || subject.digest.sha512 !== digest)
    return askRefusal(`GET ${url} answered a statement whose subject is not ${purl}`);
  return parsed.predicate.buildDefinition.externalParameters.workflow.repository;
};

// A name as one segment of a registry URL: a scoped name's / written %2f, as npm writes it.
const pathOf = (name: string) => name.replace('/', '%2f');

// The status and the body of one GET, or the refusal when no answer came in time, the registry
// failed, or the body is larger than ANSWER_BYTES. A 2xx and a 404 are answered; every other
// status is refused: a 429 or a 5xx as a retry, any other, a redirect included, as the person's.
const answerOf = async (
  url: string,
  { timeoutMs, deadline }: Signals,
): Promise<{ status: number; bytes: Uint8Array } | Refusal> => {
  const signal = AbortSignal.any([AbortSignal.timeout(timeoutMs.request), deadline]);
  const { data, error } = await $try(async () => {
    const response = await fetch(url, { headers: HEADERS, redirect: 'manual', signal });
    return { status: response.status, bytes: await bytesOf(response, ANSWER_BYTES) };
  });
  if (error !== null && deadline.aborted)
    return retryRefusal(
      `the registry reads of the pull request took more than ${timeoutMs.reads / 1000} s`,
      error,
    );
  if (error !== null)
    return retryRefusal(
      `GET ${url} did not reach the registry or got no answer within ${timeoutMs.request / 1000} s`,
      error,
    );
  const { status, bytes } = data;
  if (bytes === undefined)
    return askRefusal(`GET ${url} answered more than ${ANSWER_BYTES} bytes`, `status ${status}`);
  if ((status >= 200 && status < 300) || status === 404) return { status, bytes };
  const reason = `the registry answered ${status} to GET ${url}`;
  // A UTF-8 character takes at most 4 bytes, so these bytes hold the characters the cause keeps.
  const head = bytes.subarray(0, 4 * CAUSE_CHARACTERS);
  const text = new TextDecoder().decode(head).slice(0, CAUSE_CHARACTERS);
  return status === 429 || status >= 500 ? retryRefusal(reason, text) : askRefusal(reason, text);
};

// Bytes as UTF-8 text, checked by `schema`, or the refusal, which names `source`: an answer, or the
// statement inside one.
const parsedOf = async <Value>(
  source: string,
  bytes: Uint8Array,
  schema: z.ZodType<Value>,
): Promise<Value | Refusal> => {
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  const { data: text, error } = trySync$(() => utf8.decode(bytes));
  if (error !== null) return askRefusal(`${source} is no UTF-8 text`, error);
  const parsed = await parseJson(text, schema);
  return isRefusal(parsed) ? askRefusal(`${source}: ${parsed.reason}`, parsed.cause) : parsed;
};

const registryRefusal = (registry: string): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `npm_config_registry is ${quoted(registry)}, and the check reads only ${NPM_REGISTRY}`,
  next: 'ask the person why npm_config_registry names another server',
});

const boundRefusal = (count: number): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `the pull request adds more new names than the check reads: ${count} versions to read, and it reads at most ${READS}`,
  next: ASK_NEXT,
});

// The verdict names only names and versions of the supply check's grammar, so another one is a bug.
const grammarRefusal = ({ name, version }: Read): Refusal => ({
  kind: 'bug',
  step: STEP,
  reason: `the registry read ${quoted(name)} ${quoted(version)} is no package name and version of the supply check's grammar`,
  next: 'tell the person, who reports it at honeyglass/actions with the cause',
});

const retryRefusal = (reason: string, cause: unknown): Refusal => ({
  kind: 'retry',
  step: STEP,
  reason,
  next: 're-run the job in a few minutes',
  cause,
});

const askRefusal = (reason: string, cause?: unknown): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason,
  next: ASK_NEXT,
  ...(cause === undefined ? {} : { cause }),
});

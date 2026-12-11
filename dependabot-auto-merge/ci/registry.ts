/**
 * What the npm registry serves of the package names a pull request adds, read without any token.
 *
 * registryFactsOf: the maintainers of each name read, of each version read its publish time, its
 * integrity and the source repository its provenance names, and of each version the publisher rule
 * compares its publisher, its integrity, whether it has provenance and, when the rule compares it,
 * its provenance's source repository; or a refusal.
 *
 * Only https://registry.npmjs.org is read. The value of npm_config_registry, the variable npm and
 * pnpm read for the registry, may name it as npm writes it, with a trailing slash, or a server on
 * this machine instead, as a test runs one; any other value is refused before the first request.
 * The reader takes that value alone, no environment, and builds its headers from a constant, so
 * each request is a GET with no authorization header, no cookie and no token in any form; it
 * follows no redirect. The names and versions in its URL are the lockfile's, each checked by the
 * supply check's grammar; CI's install asks the same registry for them.
 *
 * @example const facts = await registryFactsOf(process.env['npm_config_registry'], reads, publisherReads, { request: FETCH_MS, reads: 600_000 })
 */
import { $try, isRefusal, parseJson, quoted, trySync$ } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import type { z } from 'zod';
import { EXACT_VERSION, PACKAGE_NAME } from '../../supply-check/core/grammar.ts';
import { own } from '../core/lockfile.ts';
import type { PublisherRead, Read } from '../core/lockfile.ts';
import type { RegistryFacts } from '../types.ts';
import { bytesOf, LOOPBACK, STEP } from './github.ts';
import {
  AttestationsSchema,
  PackumentSchema,
  SLSA_PROVENANCE,
  StatementSchema,
  VersionManifestSchema,
  VersionSchema,
} from './registry.schema.ts';

const NPM_REGISTRY = 'https://registry.npmjs.org';
// At most this many versions to read per pull request, each one packument's and one attestations
// read at most, so the bound holds before the first request; at most 21 were measured. It also
// bounds the packuments in all, those read for a new publisher's version counted as they come.
const READS = 50;
// At most this many version manifests per pull request, counted before the first request as if
// each added and each held version of the names they judge needed one; at most 558 were measured.
const VERSION_MANIFESTS = 600;
// At most this many attestations reads per pull request, step 3's and the publisher rule's, each
// counted before its request: the largest of the 105 measured pull requests needed 252, 21 of them
// for its new names and their consumers, the rest for the provenance of its held packages' versions.
const ATTESTATIONS = 300;
// 100 MiB per packument. The registry's bound is its own, as GitHub's comes from what its contents
// API serves: this one lies above the largest packument measured, vite's of 39 MB.
const PACKUMENT_BYTES = 100 * 1024 * 1024;
// 1 MiB per version manifest: of 1168 measured, the median held 2.3 KB and the largest 13 KB.
const VERSION_MANIFEST_BYTES = 1024 * 1024;
// 1 MiB per attestations answer: of 862 measured, the median held 14.8 KB and the largest 17.6 KB.
const ATTESTATIONS_BYTES = 1024 * 1024;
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
// A version manifest reduced to the publisher and the integrity it names, each null for none,
// whether it marks attestations, and the source repository of its provenance once read.
type VersionManifest = RegistryFacts[string]['versionManifests'][string];
// How the publisher rule reads a name: a version's manifest, and the source repository of a version
// with provenance, by its integrity.
type PublisherReads = {
  versionManifestOf: (version: string) => Promise<VersionManifest | Refusal>;
  sourceOf: (version: string, integrity: string) => Promise<string | null | Refusal>;
};

/**
 * What the registry serves of each name and version read: the account names of the name's
 * maintainers, of each version it serves the publish time, the integrity and the source repository
 * its SLSA provenance names, null without provenance, and of each version a publisher read compares
 * its publisher, its integrity, whether it marks attestations, and the source repository of its
 * provenance when the publisher rule compares it. A name the registry answers 404 for is left out,
 * and so is a version its packument lacks; the verdict lets neither through.
 *
 * Requests go one at a time. First each name of the reads: its packument once, in the order of
 * the reads, which also answers the version manifests its publisher reads ask for, then the
 * attestations of each version read, whether its entry marks them or not. Then each other name of
 * the publisher reads: the version manifest of each version, then those of its held versions,
 * nearest first, until one has the same publisher and the nearest with provenance is known, each
 * version with the integrity its lockfile records. For either kind of name, the attestations of a
 * version and of the nearest held version with provenance, when both have provenance; then, for a
 * name of the second kind, the packument of a version the publisher rule holds back, for its publish
 * time and integrity.
 * Nothing is read for no reads, and the registry's value is checked only then, where it is used.
 *
 * @param registry - the value of npm_config_registry, undefined when it is unset
 * @param reads - the names and versions to read, as registryReadsOf answers them
 * @param publisherReads - the versions of held names to judge by their publishers, as
 *   publisherReadsOf answers them
 * @param timeoutMs - how long one request may take, and all of them together
 * @returns the facts, or the refusal: kind retry when the registry did not answer in time or
 *   failed, kind ask for another registry, more reads than the check makes, or any answer the
 *   check cannot read
 */
export const registryFactsOf = async (
  registry: string | undefined,
  reads: Read[],
  publisherReads: PublisherRead[],
  timeoutMs: { request: number; reads: number },
): Promise<RegistryFacts | Refusal> => {
  if (reads.length === 0 && publisherReads.length === 0) return {};
  const named = registry ?? NPM_REGISTRY;
  // Requests are built from the registry without the trailing slash npm writes.
  const base = named.endsWith('/') ? named.slice(0, -1) : named;
  if (base !== NPM_REGISTRY && LOOPBACK.test(base) === false) return registryRefusal(named);
  if (reads.length > READS) return boundRefusal(reads.length);
  const asked = [
    ...reads,
    ...publisherReads.flatMap(({ name, version, held }) => [
      { name, version },
      ...held.map(other => ({ name, version: other.version })),
    ]),
  ];
  const unnamed = asked.find(
    ({ name, version }) => !PACKAGE_NAME.test(name) || !EXACT_VERSION.test(version),
  );
  if (unnamed !== undefined) return grammarRefusal(unnamed);
  const versions = new Map<string, string[]>();
  for (const { name, version } of reads)
    versions.set(name, [...(versions.get(name) ?? []), version]);
  const judged = new Map<string, PublisherRead[]>();
  for (const read of publisherReads)
    judged.set(read.name, [...(judged.get(read.name) ?? []), read]);
  // Each version manifest a name the reads leave out could need: its versions and their held
  // versions.
  const versionManifests = [...judged]
    .filter(([name]) => versions.has(name) === false)
    .map(([, checked]) => new Set(checked.flatMap(versionsOfRead)).size)
    .reduce((sum, count) => sum + count, 0);
  if (versionManifests > VERSION_MANIFESTS) return versionManifestBoundRefusal(versionManifests);
  const signals = { timeoutMs, deadline: AbortSignal.timeout(timeoutMs.reads) };
  // Every attestations read, step 3's and the publisher rule's, counted before its request.
  let attestations = 0;
  const provenanceRead = async (
    name: string,
    version: string,
    integrity: string,
    isAttested: boolean,
  ) => {
    attestations += 1;
    if (attestations > ATTESTATIONS) return attestationsBoundRefusal();
    return provenanceOf(base, name, version, integrity, isAttested, signals);
  };
  const facts: [string, RegistryFacts[string]][] = [];
  for (const [name, read] of versions) {
    const checked = judged.get(name) ?? [];
    const asks = checked.flatMap(versionsOfRead);
    const serves = [...read, ...checked.map(({ version }) => version)];
    const packument = await packumentOf(base, name, [...new Set(serves)], asks, signals);
    if (isRefusal(packument)) return packument;
    if (packument === undefined) continue;
    const served: [string, RegistryFacts[string]['versions'][string]][] = [];
    const sources = new Map<string, string | null>();
    for (const { version, publishedAt, integrity, isAttested } of packument.served) {
      // Only a version a read names is read for its provenance here, whether its entry marks
      // attestations or not; one only a publisher read names is read for its release age, and its
      // facts hold no repository.
      if (read.includes(version) === false) {
        served.push([version, { publishedAt, integrity }]);
        continue;
      }
      const repository = await provenanceRead(name, version, integrity, isAttested);
      if (isRefusal(repository)) return repository;
      sources.set(version, repository);
      served.push([version, { publishedAt, integrity, repository }]);
    }
    const found = await publishersOf(checked, {
      versionManifestOf: async version =>
        own(packument.versionManifests, version) ?? { ...NO_VERSION_MANIFEST },
      sourceOf: async (version, integrity) =>
        sources.has(version)
          ? (sources.get(version) ?? null)
          : provenanceRead(name, version, integrity, true),
    });
    if (isRefusal(found)) return found;
    const versionManifests = {
      ...packument.versionManifests,
      ...Object.fromEntries(found.versionManifests),
    };
    const { maintainers } = packument;
    facts.push([name, { maintainers, versions: Object.fromEntries(served), versionManifests }]);
  }
  let packuments = versions.size;
  for (const [name, checked] of judged) {
    if (versions.has(name)) continue;
    const found = await publishersOf(checked, {
      versionManifestOf: version => versionManifestOf(base, name, version, signals),
      sourceOf: (version, integrity) => provenanceRead(name, version, integrity, true),
    });
    if (isRefusal(found)) return found;
    const versionManifests = Object.fromEntries(found.versionManifests);
    if (found.unmatched.length === 0) {
      facts.push([name, { maintainers: [], versions: {}, versionManifests }]);
      continue;
    }
    packuments += 1;
    if (packuments > READS) return packumentBoundRefusal();
    const packument = await packumentOf(base, name, found.unmatched, [], signals);
    if (isRefusal(packument)) return packument;
    const served = (packument?.served ?? []).map(({ version, publishedAt, integrity }) => [
      version,
      { publishedAt, integrity },
    ]);
    const maintainers = packument?.maintainers ?? [];
    facts.push([name, { maintainers, versions: Object.fromEntries(served), versionManifests }]);
  }
  // fromEntries makes each name an own key, whatever it is called.
  return Object.fromEntries(facts);
};

// What the publisher rule reads of a name's versions, each version as the registry serves it with
// the integrity its lockfile records: each version's manifest, then those of its held versions,
// nearest first, until one has the same publisher and the nearest with provenance, as its `dist`
// marks it, is known; then, when the version has provenance too, the source repository of both.
// Each read once. `unmatched` holds the versions the rule holds back: of a publisher of none of the
// held versions, or naming none, or without provenance of the same source repository as the
// nearest held version with provenance.
const publishersOf = async (
  checked: PublisherRead[],
  reads: PublisherReads,
): Promise<{ versionManifests: Map<string, VersionManifest>; unmatched: string[] } | Refusal> => {
  const versionManifests = new Map<string, VersionManifest>();
  const readOf = async (version: string) => {
    const known = versionManifests.get(version);
    if (known !== undefined) return known;
    const found = await reads.versionManifestOf(version);
    if (isRefusal(found) === false) versionManifests.set(version, found);
    return found;
  };
  const sourceOf = async (version: string, integrity: string) => {
    const known = versionManifests.get(version);
    if (known?.repository !== undefined) return known.repository;
    const repository = await reads.sourceOf(version, integrity);
    if (known !== undefined && isRefusal(repository) === false)
      versionManifests.set(version, { ...known, repository });
    return repository;
  };
  const unmatched: string[] = [];
  for (const { version, integrity, held } of checked) {
    const ours = await readOf(version);
    if (isRefusal(ours)) return ours;
    const publisher = ours.integrity === integrity ? ours.publisher : null;
    let isHeld = false;
    let nearest: { version: string; integrity: string } | undefined;
    for (const other of publisher === null ? [] : held) {
      if (isHeld && nearest !== undefined) break;
      const theirs = await readOf(other.version);
      if (isRefusal(theirs)) return theirs;
      if (theirs.integrity === null || theirs.integrity !== other.integrity) continue;
      isHeld ||= theirs.publisher === publisher;
      if (nearest === undefined && theirs.isAttested)
        nearest = { version: other.version, integrity: theirs.integrity };
    }
    let isSourced = nearest === undefined;
    if (isHeld && nearest !== undefined && ours.isAttested) {
      const repository = await sourceOf(version, integrity);
      if (isRefusal(repository)) return repository;
      const theirs = await sourceOf(nearest.version, nearest.integrity);
      if (isRefusal(theirs)) return theirs;
      isSourced = repository === theirs;
    }
    if (isHeld === false || isSourced === false) unmatched.push(version);
  }
  return { versionManifests, unmatched };
};

// The publisher and the integrity of a version, as its version manifest names them, each null when
// the registry serves no such version or names none the check reads, and whether its `dist` marks
// attestations, as a version with provenance has them.
const versionManifestOf = async (
  base: string,
  name: string,
  version: string,
  signals: Signals,
): Promise<VersionManifest | Refusal> => {
  const url = `${base}/${pathOf(name)}/${version}`;
  const answered = await answerOf(url, signals, VERSION_MANIFEST_BYTES);
  if (isRefusal(answered)) return answered;
  if (answered.status === 404) return { ...NO_VERSION_MANIFEST };
  const source = `the answer to GET ${url}`;
  const found = await parsedOf(source, answered.bytes, VersionManifestSchema);
  if (isRefusal(found)) return found;
  if (found.name !== name || found.version !== version)
    return askRefusal(
      `GET ${url} answered the version manifest of ${quoted(`${found.name}@${found.version}`)}`,
    );
  const { _npmUser: publisher, dist } = found;
  return {
    publisher,
    integrity: dist?.integrity ?? null,
    isAttested: dist?.attestations !== undefined,
  };
};

// The version manifest of a version the registry does not serve.
const NO_VERSION_MANIFEST: VersionManifest = {
  publisher: null,
  integrity: null,
  isAttested: false,
};

// The versions a publisher read names: the one it judges and its held versions.
const versionsOfRead = ({ version, held }: PublisherRead) => [
  version,
  ...held.map(other => other.version),
];

// The packument of a name reduced to its maintainers, the versions read that it serves, and the
// version manifest of each version `asks` names, its publisher, its integrity and whether it marks
// attestations, so the rest is not held during the next request; undefined when the registry
// answers 404.
const packumentOf = async (
  base: string,
  name: string,
  versions: string[],
  asks: string[],
  signals: Signals,
): Promise<
  | {
      maintainers: string[];
      served: Served[];
      versionManifests: Record<string, VersionManifest>;
    }
  | undefined
  | Refusal
> => {
  const url = `${base}/${pathOf(name)}`;
  const answered = await answerOf(url, signals, PACKUMENT_BYTES);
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
  // A version the packument lacks, or whose entry names no publisher or integrity, has none.
  const versionManifests = Object.fromEntries(
    asks.map(version => {
      const parsed = VersionManifestSchema.pick({ _npmUser: true, dist: true }).safeParse(
        own(packument.versions, version),
      );
      const publisher = parsed.success ? parsed.data._npmUser : null;
      const dist = parsed.data?.dist;
      return [
        version,
        {
          publisher,
          integrity: dist?.integrity ?? null,
          isAttested: dist?.attestations !== undefined,
        },
      ];
    }),
  );
  const maintainers = packument.maintainers.map(maintainer => maintainer.name);
  return { maintainers, served, versionManifests };
};

// The source repository the version's one SLSA provenance statement names, as owner/name in lower
// case, once the statement's subject is that version with the integrity its packument serves.
// A version whose entry marks no attestations, `isAttested` false, has none when the registry
// answers 404 or no SLSA provenance statement; every other answer is judged as for a marked one,
// so a 5xx or a timeout never reads as no provenance.
const provenanceOf = async (
  base: string,
  name: string,
  version: string,
  integrity: string,
  isAttested: boolean,
  signals: Signals,
): Promise<string | null | Refusal> => {
  const url = `${base}/-/npm/v1/attestations/${pathOf(name)}@${version}`;
  const answered = await answerOf(url, signals, ATTESTATIONS_BYTES);
  if (isRefusal(answered)) return answered;
  if (answered.status === 404 && isAttested === false) return null;
  if (answered.status === 404)
    return askRefusal(`the registry answered 404 to GET ${url}, whose entry marks attestations`);
  const found = await parsedOf(`the answer to GET ${url}`, answered.bytes, AttestationsSchema);
  if (isRefusal(found)) return found;
  const statements = found.attestations.filter(
    ({ predicateType }) => predicateType === SLSA_PROVENANCE,
  );
  const [statement] = statements;
  if (statement === undefined && isAttested === false) return null;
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
// failed, or the body is larger than `limit` bytes. A 2xx and a 404 are answered; every other
// status is refused: a 429 or a 5xx as a retry, any other, a redirect included, as the person's.
const answerOf = async (
  url: string,
  { timeoutMs, deadline }: Signals,
  limit: number,
): Promise<{ status: number; bytes: Uint8Array } | Refusal> => {
  const signal = AbortSignal.any([AbortSignal.timeout(timeoutMs.request), deadline]);
  const { data, error } = await $try(async () => {
    const response = await fetch(url, { headers: HEADERS, redirect: 'manual', signal });
    return { status: response.status, bytes: await bytesOf(response, limit) };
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
    return askRefusal(`GET ${url} answered more than ${limit} bytes`, `status ${status}`);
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

const versionManifestBoundRefusal = (count: number): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `the pull request moves more versions of held packages than the check reads: ${count} version manifests to read, and it reads at most ${VERSION_MANIFESTS}`,
  next: ASK_NEXT,
});

const packumentBoundRefusal = (): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `the pull request needs more packuments than the check reads, at most ${READS}`,
  next: ASK_NEXT,
});

const attestationsBoundRefusal = (): Refusal => ({
  kind: 'ask',
  step: STEP,
  reason: `the pull request needs more attestations than the check reads, at most ${ATTESTATIONS}`,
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

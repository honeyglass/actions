/**
 * The versions a pull request's lockfiles move, read from each pnpm-lock.yaml at the commit's
 * parent and at the commit.
 *
 * updatesOf: each version a changed lockfile adds, each dependency it moves, and each one a step
 * of the rule lets through, judged with the npm registry's facts at a moment; or the first reason
 * a change is none the rule names.
 * firstPassOf: the same before the registry is read, each new name under an accepted consumer and
 * each version of a held name let through, with the package keys whose registry facts decide them.
 * documentsOf: the documents of a lockfile text, each checked by the supply check's schema.
 * Read: a package name and version, as the registry is read by.
 * PublisherRead: a held name's added version, with the held versions whose publishers it is
 * compared with, nearest first.
 * own: the value of a record's own key, never one of Object's prototype.
 * versionMove, releaseAgeOf: how a name moves between two versions, and whether a version has been
 * public long enough, which the Actions rule shares.
 *
 * Each document is judged against the one at its place in the parent's file. A version the
 * commit removes runs no code, so it is not judged; one that stays must keep its resolution. Each
 * version the commit adds is judged against the highest version of its package below it, each
 * dependency of an importer against the same importer's dependency at the parent, and each
 * dependency of a snapshot against the same package's snapshots at the parent, by npm's caret
 * range: outside `^from` is a major version, as 0.3.1 to 0.4.0 and 0.0.3 to 0.0.4 are;
 * inside it, a minor one when the minor number moves, else a patch.
 *
 * A step lets a snapshot's dependency through that this alone refuses, each by a fact of the
 * lockfile or the registry, none by a package's name. The consumer is the package whose snapshot
 * holds the dependency; it is accepted when its own version moves a minor or patch, or when the
 * steps let its version through.
 * - held-version: a dependency the package did not use, at a version the parent holds;
 * - held-name: the same at a version the commit adds of a package the parent holds, which moves
 *   a minor or patch;
 * - same-maintainers: the same at a package new to the lockfile, under an accepted consumer, still
 *   served with the lockfile's integrity, whose maintainers all maintain the consumer, and whose
 *   provenance names the source repository of the consumer's version, or which both have none; the
 *   consumer's version is served with the lockfile's integrity too;
 * - alias: the same as an alias of a version the parent holds;
 * - consumer-move: a dependency that moves outside `^from`, or a new one to a version the commit
 *   adds that does, under an accepted consumer, when no snapshot it pairs with refuses its move;
 * - release-age: a package new to the lockfile, under an accepted consumer, whose version has been
 *   public for 14 days and is still served with the lockfile's integrity.
 * A version the commit adds of a package the parent holds, direct or not, passes only when its
 * publisher published one of the versions the parent holds of it, or else once it has been public
 * for 14 days and is still served with the lockfile's integrity, as a new name's must.
 * A version the commit adds that moves a major or is new passes only when dependencies reach it
 * and a step let each of them through, which never holds for an importer's: a direct major, 0.x
 * minor or 0.0.x move waits, and so does a direct move from or to a prerelease. Every other change
 * waits: a version that moves down, one equal to a version of the parent written another way, a
 * key that is no registry version, an importer that starts to use a dependency, one that moves to
 * or from an alias, a link or a tarball, a lockfile whose settings or catalogs change, one with a
 * dependency at a registry version its packages lack, one that moves no version.
 *
 * @example const updates = await updatesOf(changes, registry, Date.now())
 */
import { quoted } from '@honeyglass/utils/ts';
import type { z } from 'zod';
import { IMPORTED } from '../../supply-check/core/fields.ts';
import { EXACT_VERSION, PACKAGE_NAME } from '../../supply-check/core/grammar.ts';
import { yamlOf } from '../../supply-check/core/parse.ts';
import { LockfileSchema } from '../../supply-check/core/supply.schema.ts';
import { isSame } from '../../supply-check/core/values.ts';
import type { ChangedFileContent, RegistryFacts, Update } from '../types.ts';

const LOCKFILE = 'pnpm-lock.yaml';
const MAJOR = 'version-update:semver-major';
const MINOR = 'version-update:semver-minor';
const PATCH = 'version-update:semver-patch';
const NUMERIC = /^\d+$/;
// How long the version of a new name of other maintainers, or of a held name from a publisher of
// none of its held versions, must have been public: 14 days, in minutes, the unit of pnpm's
// minimumReleaseAge.
const NEW_NAME_RELEASE_AGE = 20_160;
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

type Lockfile = z.output<typeof LockfileSchema>;
type Snapshot = NonNullable<Lockfile['snapshots']>[string];
// The fields of a snapshot that name the dependencies pnpm installs for it.
const SNAPSHOT_FIELDS = ['dependencies', 'optionalDependencies'] as const;
// A registry version: its text, its major, minor and patch numbers, and its prerelease parts.
type Version = { text: string; core: bigint[]; pre: string[] };
type Admitted = Extract<Update, { allowedBy: string }>;
// A version that moves, judged by the caret rule alone; a pin's move holds more.
type Move = Exclude<Update, Admitted | { sha: string }>;
/** A package name and version, as the registry is read by. */
export type Read = { name: string; version: string };
/**
 * A version the commit adds of a name the parent holds, with the integrity the commit's lockfile
 * records for it, and the versions the parent holds of that name with the integrity the parent's
 * lockfile records for each, nearest first: below it from the highest down, then above it from the
 * lowest up.
 */
export type PublisherRead = {
  name: string;
  version: string;
  integrity: string;
  held: { version: string; integrity: string | undefined }[];
};

// The step that let a dependency through, with what the merge line names of it. The first pass
// lets each new name under an accepted consumer through as `first`, for the registry to decide.
type Admission = {
  allowedBy: Admitted['allowedBy'] | 'first';
  releaseAge?: number;
  repository?: string;
};
// How a new name an accepted consumer starts to depend on is judged, with the integrity the
// lockfile records for that consumer: the admission, or why none.
type NewNameJudge = (
  added: Added,
  consumer: string,
  consumerIntegrity: string | undefined,
) => Admission | string;
// How a version the commit adds of a held name is judged by its publisher, with the versions the
// parent holds of that name and their integrities, nearest first: undefined when it passes, else
// why it waits.
type PublisherJudge = (added: Added, held: PublisherRead['held']) => string | undefined;
// A package key the commit adds: its name, its version as text and as a registry version, its own
// move, none for a name new to the lockfile, and the integrity its resolution records.
type Added = {
  name: string;
  version: string;
  parsed: Version;
  move: Move | undefined;
  integrity: string;
};
// A dependency of a snapshot: the package key that depends on it, its name, its value without the
// peer suffix, the key it reaches (none for a link, a file or a tarball), whether it is an alias,
// whether no paired snapshot used the name, and else how it moves and the first refusal among its
// moves from the paired snapshots; where it stands, for a reason.
type Edge = {
  consumer: string;
  name: string;
  value: string;
  target: string | undefined;
  isAlias: boolean;
  isNew: boolean;
  move: Move | string | undefined;
  refusal: string | undefined;
  where: string;
};
// What one document moves: the updates, whether a version moves, and what the first pass reads.
type Moved = {
  updates: Update[];
  isMoved: boolean;
  reads: Read[];
  publisherReads: PublisherRead[];
};

/**
 * Each version the changed pnpm-lock.yaml files add, each dependency they move, and each one a
 * step lets through, judged against the version it moves from, each named once; or the first
 * reason a lockfile cannot be judged so.
 *
 * @param changes - the changed files with their texts; files of another name are not read
 * @param registry - what the npm registry serves of the names the commit adds; a name it lacks
 *   neither step that reads the registry lets through
 * @param now - the time in milliseconds since the epoch
 * @returns the updates, at least one per lockfile, or the reason
 */
export const updatesOf = async (
  changes: ChangedFileContent[],
  registry: RegistryFacts,
  now: number,
): Promise<Update[] | string> => {
  const judged = await judgedOf(
    changes,
    registryJudge(registry, now),
    publisherJudge(registry, now),
  );
  return typeof judged === 'string' ? judged : judged.updates;
};

/**
 * The same judgment before the registry is read: each new name an accepted consumer starts to
 * depend on passes, is left out of the updates, and is named among the reads with that consumer;
 * each version of a held name passes too, and is named among the publisher reads.
 *
 * @param changes - the changed files with their texts; files of another name are not read
 * @returns the updates and the package names and versions to read, or the reason
 */
export const firstPassOf = (changes: ChangedFileContent[]) =>
  judgedOf(
    changes,
    () => ({ allowedBy: 'first' }),
    () => undefined,
  );

/**
 * The documents of a lockfile text, one or two as pnpm writes, each checked by the supply check's
 * schema, or why the text is none.
 *
 * @param text - the lockfile's text
 * @returns the documents, or the reason
 */
export const documentsOf = async (text: string): Promise<Lockfile[] | string> => {
  const documents = await yamlOf(text);
  if (typeof documents === 'string') return documents;
  if (documents.length === 0 || documents.length > 2)
    return `${documents.length} YAML documents, and pnpm writes one or two`;
  const lockfiles: Lockfile[] = [];
  for (const document of documents) {
    const parsed = LockfileSchema.safeParse(document);
    if (parsed.success === false) return 'no lockfile of the form the supply check allows';
    lockfiles.push(parsed.data);
  }
  return lockfiles;
};

// Every changed lockfile judged with one judge of new names and one of publishers.
const judgedOf = async (
  changes: ChangedFileContent[],
  judge: NewNameJudge,
  publisherJudge: PublisherJudge,
): Promise<{ updates: Update[]; reads: Read[]; publisherReads: PublisherRead[] } | string> => {
  const updates: Update[] = [];
  const reads: Read[] = [];
  const publisherReads: PublisherRead[] = [];
  for (const { path, before, after } of changes) {
    if (path.split('/').at(-1) !== LOCKFILE) continue;
    const parent = await documentsOf(before);
    if (typeof parent === 'string') return `${quoted(path)} at the parent: ${parent}`;
    const commit = await documentsOf(after);
    if (typeof commit === 'string') return `${quoted(path)}: ${commit}`;
    if (parent.length !== commit.length)
      return `${quoted(path)} holds ${commit.length} YAML documents, and ${parent.length} at the parent`;
    const moved: Update[] = [];
    let isMoved = false;
    for (const [at, document] of commit.entries()) {
      const found = movesOf(path, parent[at], document, judge, publisherJudge);
      if (typeof found === 'string') return found;
      isMoved ||= found.isMoved;
      for (const move of found.updates)
        if (moved.every(other => !isSame(other, move))) moved.push(move);
      for (const read of found.reads)
        if (reads.every(other => !isSame(other, read))) reads.push(read);
      for (const read of found.publisherReads)
        if (publisherReads.every(other => !isSame(other, read))) publisherReads.push(read);
    }
    if (isMoved === false) return `${quoted(path)} moves no version`;
    updates.push(...moved);
  }
  return { updates, reads, publisherReads };
};

// The versions one document moves from the parent's document at its place, and the dependencies
// the steps let through; or the first reason a change is none the rule names.
const movesOf = (
  path: string,
  parent: Lockfile,
  commit: Lockfile,
  judge: NewNameJudge,
  publisherJudge: PublisherJudge,
): Moved | string => {
  const isSettled = (['lockfileVersion', 'settings', 'catalogs'] as const).every(field =>
    isSame(parent[field], commit[field]),
  );
  if (isSettled === false)
    return `${quoted(path)} changes its lockfileVersion, settings or catalogs`;
  const unlisted =
    unlistedOf(`${quoted(path)} at the parent`, parent) ?? unlistedOf(quoted(path), commit);
  if (unlisted !== undefined) return unlisted;
  const held = new Map(Object.entries(parent.packages ?? {}));
  const versions = versionsOf([...held.keys()]);
  const added = new Map<string, Added>();
  for (const [key, entry] of Object.entries(commit.packages ?? {})) {
    const kept = held.get(key);
    if (kept !== undefined) {
      // Only the resolution decides which code pnpm fetches, so it alone must stay; a field such
      // as `deprecated`, which pnpm adds once the registry deprecates a version, is not judged.
      if (isSame(kept.resolution, entry.resolution)) continue;
      return `${quoted(key)} in ${quoted(path)} keeps its version with another resolution`;
    }
    const { integrity } = entry.resolution;
    const split = splitOf(key);
    if (split === undefined) return `${quoted(key)} is no registry version in ${quoted(path)}`;
    const { name, version: parsed } = split;
    if (versions.has(name) === false) {
      added.set(key, { name, version: parsed.text, parsed, move: undefined, integrity });
      continue;
    }
    const move = moveOf(key, versions);
    if (typeof move === 'string') return `${move} in ${quoted(path)}`;
    added.set(key, { name: move.name, version: move.to, parsed, move, integrity });
  }
  const direct = importerMoves(path, parent, commit);
  if (typeof direct === 'string') return direct;
  // No step lets an importer's dependency through: it is the project's own package that moves, so
  // only a minor or patch between two releases passes, and any other move waits at once.
  const waiting = direct.find(move => isReleaseMove(move) === false);
  if (waiting !== undefined) {
    const { name, from, to, updateType } = waiting;
    const move = `${quoted(name)} ${from} → ${to}`;
    if (isRelease(from) && isRelease(to))
      return `${move} is ${quoted(updateType)}, and only minor and patch versions merge`;
    return `${move} moves from or to a prerelease, and a direct dependency merges only between two releases`;
  }
  const snapshots = snapshotEdges(path, parent, commit, versions, added);
  const edges = snapshots.flatMap(found => (typeof found === 'string' ? [] : found));
  const {
    edges: admitted,
    keys: admittedKeys,
    refusals,
    isAccepted,
  } = admissionsOf(held, added, edges, judge);

  // Why a consumer is not accepted.
  const unaccepted = (consumer: string) => {
    if (held.has(consumer)) return `${quoted(consumer)} stays`;
    if (added.has(consumer)) return `no step lets ${quoted(consumer)} through`;
    return `${quoted(consumer)} has no entry in packages`;
  };
  // Why a dependency no step let through waits.
  const reasonOf = (edge: Edge) => {
    if (edge.refusal !== undefined) return `${edge.refusal} in ${edge.where}`;
    if (typeof edge.move === 'object') {
      const { name, from, to, updateType } = edge.move;
      return `${quoted(name)} ${from} → ${to} is ${quoted(updateType)} in ${edge.where}, and ${unaccepted(edge.consumer)}`;
    }
    const start = `${quoted(edge.consumer)} starts to depend on ${quoted(edge.name)} ${edge.value} in ${quoted(path)}`;
    const entry = edge.target === undefined || edge.isAlias ? undefined : added.get(edge.target);
    if (entry === undefined || isMinorOrPatch(entry.move)) return start;
    if (isAccepted(edge.consumer) === false) return `${start}, and ${unaccepted(edge.consumer)}`;
    return `${start}, ${refusals.get(edge) ?? 'which no step lets through'}`;
  };
  for (const found of snapshots) {
    if (typeof found === 'string') return found;
    const refused = found.find(edge => passes(edge) === false && admitted.has(edge) === false);
    if (refused !== undefined) return reasonOf(refused);
  }
  for (const [key, { name, move }] of added)
    if (move === undefined && admittedKeys.has(key) === false)
      return `${quoted(name)} is new in ${quoted(path)}`;
  // Each version of a held name is judged by its publisher, against the held versions nearest
  // first; the first pass lets each through and names it among the publisher reads.
  const publisherReads: PublisherRead[] = [];
  for (const [key, entry] of added) {
    if (entry.move === undefined) continue;
    const held = nearestOf(entry.parsed, versions.get(entry.name) ?? []).map(version => ({
      version,
      integrity: own(parent.packages, `${entry.name}@${version}`)?.resolution.integrity,
    }));
    const waiting = publisherJudge(entry, held);
    if (waiting !== undefined) return `${quoted(key)} in ${quoted(path)} ${waiting}`;
    const { name, version, integrity } = entry;
    publisherReads.push({ name, version, integrity, held });
  }

  const updates: Update[] = [];
  const reads: Read[] = [];
  // An update a step let through, with the step and consumer of the dependency that did; a new
  // name the first pass let through is named among the reads instead.
  const named = (base: Omit<Admitted, 'allowedBy' | 'consumer'>, edge: Edge) => {
    const admission = admitted.get(edge);
    if (admission === undefined || admission.allowedBy === 'first') return;
    const { allowedBy, ...rest } = admission;
    updates.push({ ...base, allowedBy, consumer: edge.consumer, ...rest });
  };
  for (const [key, { name, version, move }] of added) {
    const edge = admittedKeys.get(key);
    if (edge === undefined && move !== undefined) updates.push(move);
    if (edge !== undefined) named(move ?? { name, to: version }, edge);
  }
  updates.push(...direct);
  for (const edge of edges) {
    // The dependency that let a version through is named once, by that version's update.
    const isNamed = edge.target !== undefined && admittedKeys.get(edge.target) === edge;
    if (typeof edge.move === 'object' && admitted.has(edge) === false) updates.push(edge.move);
    else if (isNamed === false && typeof edge.move === 'object') named(edge.move, edge);
    else if (isNamed === false && edge.isNew) named({ name: edge.name, to: edge.value }, edge);
    if (admitted.get(edge)?.allowedBy !== 'first') continue;
    const consumer = splitOf(edge.consumer);
    const entry = added.get(edge.target ?? '');
    if (consumer === undefined || entry === undefined) continue;
    reads.push({ name: entry.name, version: entry.version });
    reads.push({ name: consumer.name, version: consumer.version.text });
  }
  const isMoved =
    added.size > 0 || direct.length > 0 || edges.some(({ move }) => typeof move === 'object');
  return { updates, isMoved, reads, publisherReads };
};

// The held versions of a name, nearest to `version` first: below it from the highest down, then
// above it from the lowest up.
const nearestOf = (version: Version, held: Version[]) =>
  [
    ...held.filter(other => order(other, version) < 0).sort((one, other) => order(other, one)),
    ...held.filter(other => order(other, version) > 0).sort(order),
  ].map(({ text }) => text);

/**
 * What the steps let through in one document, as the least fixpoint: nothing at first, then each
 * round lets through what the steps allow by what the rounds before let through, until a round
 * lets nothing more through, so a cycle lets nothing through. A dependency is let through by its
 * step; a version the commit adds that moves a major or is new, once a dependency reaches it and
 * each one that does passes as it is or was let through. An importer's dependency that reaches it
 * is a major, which leaves the pull request to the person before this.
 *
 * @returns each dependency let through with its admission, each version with the first
 *   dependency that let it through, why the registry's facts refused each new name they judged,
 *   and whether a consumer is accepted
 */
const admissionsOf = (
  held: Map<string, unknown>,
  added: Map<string, Added>,
  edges: Edge[],
  judge: NewNameJudge,
) => {
  const admitted = new Map<Edge, Admission>();
  const keys = new Map<string, Edge>();
  const refusals = new Map<Edge, string>();
  const reaching = new Map<string, Edge[]>();
  for (const edge of edges)
    if (edge.target !== undefined)
      reaching.set(edge.target, [...(reaching.get(edge.target) ?? []), edge]);
  const isAccepted = (consumer: string) => {
    const entry = added.get(consumer);
    if (entry === undefined) return false;
    return isMinorOrPatch(entry.move) || keys.has(consumer);
  };
  const admissionOf = (edge: Edge): Admission | string | undefined => {
    // A move outside ^from passes only when no snapshot it pairs with refuses it, so the order
    // of the parent's snapshots decides nothing.
    if (edge.isNew === false)
      return isMajor(edge.move) && edge.refusal === undefined && isAccepted(edge.consumer)
        ? { allowedBy: 'consumer-move' }
        : undefined;
    if (edge.target === undefined) return undefined;
    if (held.has(edge.target)) return { allowedBy: edge.isAlias ? 'alias' : 'held-version' };
    const entry = added.get(edge.target);
    if (edge.isAlias || entry === undefined) return undefined;
    if (entry.move === undefined) {
      const consumerIntegrity = added.get(edge.consumer)?.integrity;
      return isAccepted(edge.consumer) ? judge(entry, edge.consumer, consumerIntegrity) : undefined;
    }
    if (isMinorOrPatch(entry.move)) return { allowedBy: 'held-name' };
    return isMajor(entry.move) && isAccepted(edge.consumer)
      ? { allowedBy: 'consumer-move' }
      : undefined;
  };
  for (let isChanged = true; isChanged;) {
    isChanged = false;
    for (const edge of edges) {
      if (admitted.has(edge) || passes(edge)) continue;
      const admission = admissionOf(edge);
      if (typeof admission === 'string') refusals.set(edge, admission);
      if (typeof admission !== 'object') continue;
      admitted.set(edge, admission);
      isChanged = true;
    }
    for (const [key, { move }] of added) {
      if (isMinorOrPatch(move) || keys.has(key)) continue;
      // The first dependency a step let through names the version; one that passes as it is
      // lets nothing through by itself.
      const through = reaching.get(key) ?? [];
      const by = through.find(edge => admitted.has(edge));
      const isLetThrough = (edge: Edge) => passes(edge) || admitted.has(edge);
      if (by === undefined || through.every(isLetThrough) === false) continue;
      keys.set(key, by);
      isChanged = true;
    }
  }
  return { edges: admitted, keys, refusals, isAccepted };
};

// Each dependency of each importer, judged from the same importer's dependency of that name and
// kind at the parent; one the importer did not have there waits.
const importerMoves = (path: string, parent: Lockfile, commit: Lockfile): Move[] | string => {
  const moves: Move[] = [];
  for (const [importer, kinds] of Object.entries(commit.importers ?? {})) {
    const where = `the importer ${quoted(importer)} of ${quoted(path)}`;
    const old = own(parent.importers, importer);
    for (const field of IMPORTED) {
      for (const [name, { version }] of Object.entries(kinds[field] ?? {})) {
        const was = own(old?.[field], name)?.version;
        if (was === undefined) return `${where} starts to use ${quoted(name)}`;
        const move = versionMove(name, was, version);
        if (typeof move === 'string') return `${move} in ${where}`;
        if (move !== undefined) moves.push(move);
      }
    }
  }
  return moves;
};

/**
 * The first dependency of an importer or a snapshot whose registry version, or the key its alias
 * names, the document's packages lack, as the reason; undefined when packages holds each. pnpm
 * writes a key for each, and the rule tells a held version, a new name and a move by packages
 * alone, so a document without one cannot be judged so. A link, a file or a tarball names none.
 *
 * @param file - the lockfile, quoted, and which commit's document it is
 * @param document - the document
 */
const unlistedOf = (file: string, document: Lockfile) => {
  const packages = document.packages ?? {};
  const unlisted = (name: string, version: string) => {
    const target = targetOf(name, headOf(version));
    return target === undefined || Object.hasOwn(packages, target) ? undefined : target;
  };
  for (const [importer, kinds] of Object.entries(document.importers ?? {}))
    for (const field of IMPORTED)
      for (const [name, { version }] of Object.entries(kinds[field] ?? {})) {
        const key = unlisted(name, version);
        if (key !== undefined)
          return `the importer ${quoted(importer)} of ${file} depends on ${quoted(key)}, which its packages lack`;
      }
  for (const [snapshot, dependencies] of Object.entries(document.snapshots ?? {}))
    for (const field of SNAPSHOT_FIELDS)
      for (const [name, version] of Object.entries(dependencies[field] ?? {})) {
        const key = unlisted(name, version);
        if (key !== undefined)
          return `the snapshot ${quoted(snapshot)} of ${file} depends on ${quoted(key)}, which its packages lack`;
      }
  return undefined;
};

/**
 * Each dependency of each snapshot the commit holds, paired with the same package's snapshots at
 * the parent: the same key, or else every snapshot of the version it moves from, whatever its
 * peer suffix; none for a package new to the lockfile. A dependency no paired snapshot used is
 * new; one that one did moves as the best of its moves from them. A snapshot that pairs with none
 * gives the reason instead.
 */
const snapshotEdges = (
  path: string,
  parent: Lockfile,
  commit: Lockfile,
  versions: Map<string, Version[]>,
  added: Map<string, Added>,
): (Edge[] | string)[] => {
  const before = new Map<string, Snapshot[]>();
  for (const [key, snapshot] of Object.entries(parent.snapshots ?? {}))
    before.set(headOf(key), [...(before.get(headOf(key)) ?? []), snapshot]);
  const found: (Edge[] | string)[] = [];
  for (const [key, snapshot] of Object.entries(commit.snapshots ?? {})) {
    const consumer = headOf(key);
    const where = `the snapshot ${quoted(key)} of ${quoted(path)}`;
    const same = own(parent.snapshots, key);
    const isNewName = added.has(consumer) && added.get(consumer)?.move === undefined;
    const paired =
      same !== undefined ? [same] : isNewName ? [] : pairedOf(consumer, parent, before, versions);
    if (typeof paired === 'string') {
      found.push(`${paired} in ${where}`);
      continue;
    }
    const edges: Edge[] = [];
    for (const field of SNAPSHOT_FIELDS) {
      for (const [name, version] of Object.entries(snapshot[field] ?? {})) {
        const olds = paired.flatMap(old => own(old[field], name) ?? []);
        const value = headOf(version);
        const target = targetOf(name, value);
        // A dependency no paired snapshot used is code this package did not run with before, so
        // only a step lets it through, also at a version the lockfile already held.
        const isNew = olds.length === 0;
        const moves = olds.map(old => versionMove(name, old, version));
        const move = isNew ? undefined : bestOf(moves);
        const refusal = moves.find(found => typeof found === 'string');
        const isAlias = target !== undefined && versionOf(value) === undefined;
        edges.push({ consumer, name, value, target, isAlias, isNew, move, refusal, where });
      }
    }
    found.push(edges);
  }
  return found;
};

// The parent's snapshots of the version a package key moves from: the same version when the
// parent held it, else the one the packages rule moves it from; or why there are none.
const pairedOf = (
  head: string,
  parent: Lockfile,
  before: Map<string, Snapshot[]>,
  versions: Map<string, Version[]>,
): Snapshot[] | string => {
  const move = own(parent.packages, head) === undefined ? moveOf(head, versions) : undefined;
  if (typeof move === 'string') return move;
  const from = move === undefined ? head : `${move.name}@${move.from}`;
  return before.get(from) ?? `${quoted(from)} has no snapshot at the parent`;
};

// The first of a dependency's moves against several snapshots that lets it pass: none, then a
// patch, then a minor; else the first move or reason.
const bestOf = (moves: (Move | string | undefined)[]) => {
  if (moves.includes(undefined)) return undefined;
  for (const type of [PATCH, MINOR]) {
    const found = moves.find(move => typeof move === 'object' && move.updateType === type);
    if (found !== undefined) return found;
  }
  return moves[0];
};

// Steps 3 and 6 by the registry's facts at the moment `now`: a new name passes with the
// maintainers and source of its consumer, else once its version, still served with the lockfile's
// integrity, has been public for 14 days by a clock and a publish time that are both numbers.
const registryJudge =
  (registry: RegistryFacts, now: number): NewNameJudge =>
  (added, consumer, consumerIntegrity) => {
    const same = sameSourceOf(registry, added, consumer, consumerIntegrity);
    if (typeof same === 'object') return same;
    const facts = own(registry, added.name);
    if (facts === undefined) return 'a new name the check holds no registry facts of';
    const version = own(facts.versions, added.version);
    if (version === undefined) return 'a new name whose version the registry does not serve';
    if (version.integrity !== added.integrity)
      return "a new name the registry serves with another integrity than the lockfile's";
    const releaseAge = releaseAgeOf(version.publishedAt, now, same, NEW_NAME_RELEASE_AGE);
    return typeof releaseAge === 'number' ? { allowedBy: 'release-age', releaseAge } : releaseAge;
  };

// The publisher rule by the registry's facts at the moment `now`: a version of a held name passes
// when its publisher published one of the held versions, and, when a held version has provenance
// as its `dist` marks it, it has provenance of the same source repository as the nearest such held
// version, each version as the registry serves it with the integrity its lockfile records; else
// once it has been public for 14 days and is still served with the lockfile's integrity. A version
// whose publisher the facts do not name counts as one of a publisher of none of them, and so does a
// held version whose publisher they do not name; provenance the facts hold no source repository of
// counts as none.
const publisherJudge =
  (registry: RegistryFacts, now: number): PublisherJudge =>
  (added, held) => {
    const facts = own(registry, added.name);
    const versionManifests = facts?.versionManifests;
    const ours = own(versionManifests, added.version);
    const publisher = isLocked(ours?.integrity, added.integrity) ? (ours?.publisher ?? null) : null;
    const isHeld =
      publisher !== null &&
      held.some(other => {
        const theirs = own(versionManifests, other.version);
        return theirs?.publisher === publisher && isLocked(theirs.integrity, other.integrity);
      });
    // The nearest held version with provenance, as its `dist` marks it.
    const nearest = held.find(other => {
      const theirs = own(versionManifests, other.version);
      return theirs?.isAttested === true && isLocked(theirs.integrity, other.integrity);
    });
    const theirs = nearest === undefined ? undefined : own(versionManifests, nearest.version);
    // Provenance the facts hold no source repository of, on either side, is no same source.
    const isSourced =
      typeof theirs?.repository === 'string' &&
      ours?.repository !== undefined &&
      isSameSource(ours.repository, theirs.repository);
    if (isHeld && (nearest === undefined || isSourced)) return undefined;
    const start =
      isHeld === false
        ? publisher === null
          ? 'names no publisher the check can read'
          : 'is from a publisher of none of the held versions as the lockfile holds them'
        : sourceStartOf(ours, theirs?.repository, nearest?.version ?? '');
    const version = own(facts?.versions, added.version);
    if (version === undefined) return `${start}, and the check holds no registry facts of it`;
    if (isLocked(version.integrity, added.integrity) === false)
      return `${start}, and the registry serves it with another integrity than the lockfile's`;
    const releaseAge = releaseAgeOf(version.publishedAt, now, start, NEW_NAME_RELEASE_AGE);
    return typeof releaseAge === 'number' ? undefined : releaseAge;
  };

// Why a version's provenance, as its version manifest's facts hold it, does not share its source
// with that of the nearest held version with provenance, `version`: it has none, it names another
// source repository, or the facts hold no source repository of one of the two.
const sourceStartOf = (
  ours:
    | Pick<RegistryFacts[string]['versionManifests'][string], 'isAttested' | 'repository'>
    | undefined,
  theirs: string | null | undefined,
  version: string,
) => {
  if (ours?.isAttested !== true || ours.repository === null)
    return `has no provenance where its held version ${version} has it`;
  if (typeof ours.repository === 'string' && typeof theirs === 'string')
    return `is from another source repository, ${ours.repository}, than its held version ${version}`;
  return `has provenance whose source the check cannot compare with that of its held version ${version}`;
};

// Whether two versions share their source as their provenance, read for both, shows: both without
// provenance, or both with provenance of the same source repository, owner/name as the facts write
// it. Step 3 compares a new name with its consumer's version so, the publisher rule a held name's
// version with the nearest held version with provenance.
const isSameSource = (ours: string | null, theirs: string | null) => ours === theirs;

/**
 * The minutes a version has been public once they reach `minimumReleaseAge`, by a clock and a
 * publish time that are both numbers; else why not, after `start`. The Actions rule judges a
 * release's age by it too.
 *
 * @param publishedAt - when the version was published, in milliseconds since the epoch
 * @param now - the check's clock, in milliseconds since the epoch
 * @param start - the start of the reason, which names the version
 * @param minimumReleaseAge - the minutes it must have been public, in whole days
 * @returns the minutes, or the reason
 */
export const releaseAgeOf = (
  publishedAt: number,
  now: number,
  start: string,
  minimumReleaseAge: number,
): number | string => {
  const age = now - publishedAt;
  const isTimed = Number.isFinite(now) && Number.isFinite(publishedAt);
  if (isTimed && age >= minimumReleaseAge * MINUTE_MS) return Math.floor(age / MINUTE_MS);
  if (isTimed === false) return `${start}, and its publish time or the check's clock is no number`;
  if (age < 0) return `${start}, published after the check's clock`;
  const days = Math.floor(age / DAY_MS);
  const from = (minimumReleaseAge * MINUTE_MS) / DAY_MS;
  return `${start}, public for ${days} days; it merges from ${from} days on, with a later pull request`;
};

// Step 3: the registry serves the new version with the lockfile's integrity and lists a
// maintainer of the new name, each also one of the consumer's name; it serves the consumer's
// version with the lockfile's integrity for the consumer; the provenance of both versions was
// read; and both have none, or both have provenance of the same source repository, owner/name as
// the facts write it; else what the facts show instead.
const sameSourceOf = (
  registry: RegistryFacts,
  added: Added,
  consumer: string,
  consumerIntegrity: string | undefined,
): Admission | string => {
  const split = splitOf(consumer);
  const ours = own(registry, added.name);
  const theirs = split === undefined ? undefined : own(registry, split.name);
  const version = ours === undefined ? undefined : own(ours.versions, added.version);
  if (split === undefined || theirs === undefined)
    return `a new name whose consumer ${quoted(consumer)} the check holds no registry facts of`;
  if (version === undefined) return 'a new name whose version the registry does not serve';
  if (isLocked(version.integrity, added.integrity) === false)
    return "a new name the registry serves with another integrity than the lockfile's";
  const maintainers = ours?.maintainers ?? [];
  const isInside =
    maintainers.length > 0 && maintainers.every(name => theirs.maintainers.includes(name));
  if (isInside === false) return 'a new name of other maintainers';
  if (version.repository === undefined)
    return 'a new name whose provenance the check holds no registry facts of';
  const consumerVersion = own(theirs.versions, split.version.text);
  if (consumerVersion?.repository === undefined)
    return "a new name whose consumer's version the check holds no registry facts of";
  if (isLocked(consumerVersion.integrity, consumerIntegrity) === false)
    return "a new name whose consumer's version the registry serves with another integrity than the lockfile's";
  if (isSameSource(version.repository, consumerVersion.repository))
    return version.repository === null
      ? { allowedBy: 'same-maintainers' }
      : { allowedBy: 'same-maintainers', repository: version.repository };
  if (version.repository === null)
    return "a new name without provenance where its consumer's version has it";
  if (consumerVersion.repository === null)
    return "a new name with provenance where its consumer's version has none";
  return `a new name of its consumer's maintainers from another source repository, ${version.repository}`;
};

// Whether the registry serves a version with the integrity the lockfile records: two equal
// strings, so a missing integrity on either side does not pass.
const isLocked = (served: string | null | undefined, locked: string | undefined) =>
  typeof served === 'string' && served === locked;

/**
 * How a name moves from one version to another, a peer suffix left out: undefined when it stays,
 * an update with its type by npm's caret range when both are registry versions and it moves up,
 * else why not. The Actions rule judges a pin's two versions by it too.
 *
 * @param name - the name that moves
 * @param was - the version it moves from
 * @param now - the version it moves to
 * @returns the update, undefined, or the reason
 */
export const versionMove = (name: string, was: string, now: string): Move | string | undefined => {
  const [from, to] = [headOf(was), headOf(now)];
  if (from === to) return undefined;
  const move = `${quoted(name)} ${from} → ${to}`;
  const [old, next] = [versionOf(from), versionOf(to)];
  if (old === undefined || next === undefined)
    return `${move} is no move between registry versions`;
  const step = order(old, next);
  if (step > 0) return `${move} moves down`;
  if (step === 0) return `${move} keeps its version, written another way`;
  return { name, from, to, updateType: typeOf(old, next) };
};

// Whether a dependency passes as it is: one a paired snapshot used, which stays or moves a minor
// or patch.
const passes = (edge: Edge) =>
  edge.isNew === false && (edge.move === undefined || isMinorOrPatch(edge.move));

// Whether a move lies inside ^from: a minor or a patch, the two types that pass as they are.
const isMinorOrPatch = (move: Move | string | undefined) =>
  typeof move === 'object' && (move.updateType === MINOR || move.updateType === PATCH);

const isMajor = (move: Move | string | undefined) =>
  typeof move === 'object' && move.updateType === MAJOR;

// Whether a direct dependency's move passes as it is: a minor or patch from a release to a release,
// neither version with a prerelease part; a build part counts for nothing, as in precedence.
const isReleaseMove = (move: Move) =>
  isMinorOrPatch(move) && isRelease(move.from) && isRelease(move.to);

// Whether a version is a release: a registry version without a prerelease part.
const isRelease = (text: string) => versionOf(text)?.pre.length === 0;

// The package key a dependency's value reaches, its peer suffix left out: name@version for a
// registry version, the value itself for an alias, undefined for a link, a file or a tarball.
const targetOf = (name: string, value: string) => {
  if (versionOf(value) !== undefined) return `${name}@${value}`;
  return splitOf(value) === undefined ? undefined : value;
};

// A resolved version without its peer suffix, as in '8.71.0(eslint@10.12.0)'.
const headOf = (version: string) => version.split('(', 1)[0] ?? version;

/**
 * The value of an own key, so no key reads a value of Object's prototype.
 *
 * @param record - the record, or undefined
 * @param key - the key
 * @returns the value, or undefined when the record has no own key of that name
 */
export const own = <T>(record: Record<string, T> | undefined, key: string) =>
  record !== undefined && Object.hasOwn(record, key) ? record[key] : undefined;

// The update a package key the parent lacks makes, or why it makes none the rule names.
const moveOf = (key: string, versions: Map<string, Version[]>): Move | string => {
  const split = splitOf(key);
  if (split === undefined) return `${quoted(key)} is no registry version`;
  const { name, version } = split;
  const held = versions.get(name) ?? [];
  if (held.length === 0) return `${quoted(name)} is new`;
  if (held.some(other => order(other, version) === 0))
    return `${quoted(key)} is a version the parent holds, written another way`;
  const below = held.filter(other => order(other, version) < 0);
  const from = below.reduce<Version | undefined>(
    (highest, other) => (highest === undefined || order(highest, other) < 0 ? other : highest),
    undefined,
  );
  if (from === undefined) return `${quoted(key)} moves down`;
  return { name, from: from.text, to: version.text, updateType: typeOf(from, version) };
};

// Each package name with its registry versions; a key of another form names none.
const versionsOf = (keys: string[]) => {
  const versions = new Map<string, Version[]>();
  for (const key of keys) {
    const split = splitOf(key);
    if (split === undefined) continue;
    versions.set(split.name, [...(versions.get(split.name) ?? []), split.version]);
  }
  return versions;
};

// A package key as its name and its registry version, by the supply check's grammar: the name,
// '@', then major.minor.patch with an optional prerelease and build. A peer suffix, a tarball or
// any other form splits into none.
const splitOf = (key: string) => {
  const at = key.indexOf('@', 1);
  const name = key.slice(0, at);
  const version = versionOf(key.slice(at + 1));
  if (at < 0 || PACKAGE_NAME.test(name) === false || version === undefined) return undefined;
  return { name, version };
};

// A registry version, major.minor.patch with an optional prerelease and build, by the supply
// check's grammar; any other text is none.
const versionOf = (text: string): Version | undefined => {
  if (EXACT_VERSION.test(text) === false) return undefined;
  const [withoutBuild = ''] = text.split('+');
  const dash = withoutBuild.indexOf('-');
  const core = (dash < 0 ? withoutBuild : withoutBuild.slice(0, dash)).split('.').map(BigInt);
  const pre = dash < 0 ? [] : withoutBuild.slice(dash + 1).split('.');
  return { text, core, pre };
};

// The update type of `to` from `from`: major outside npm's caret range `^from`, else minor when
// the minor number moves, else patch.
const typeOf = (from: Version, to: Version) => {
  if (isInCaret(from, to) === false) return MAJOR;
  return from.core[1] === to.core[1] ? PATCH : MINOR;
};

// Whether `to`, above `from`, lies in `^from`, after node-semver: the first number that is not 0
// stays, and a prerelease lies in it only beside a prerelease `from` of the same three numbers.
const isInCaret = (from: Version, to: Version) => {
  const [major = 0n, minor = 0n, patch = 0n] = from.core;
  const isSameCore = from.core.every((part, at) => part === to.core[at]);
  if (to.pre.length > 0 && (from.pre.length === 0 || isSameCore === false)) return false;
  if (major > 0n) return to.core[0] === major;
  if (minor > 0n) return to.core[0] === 0n && to.core[1] === minor;
  return to.core[0] === 0n && to.core[1] === 0n && to.core[2] === patch;
};

// The order of two versions by semver's precedence: the three numbers, then a release above its
// prereleases, then the prerelease parts one by one; the build counts for nothing.
const order = (one: Version, other: Version): number => {
  for (const [at, part] of one.core.entries()) {
    const step = compared(part, other.core[at] ?? 0n);
    if (step !== 0) return step;
  }
  if (one.pre.length === 0 && other.pre.length === 0) return 0;
  if (one.pre.length === 0) return 1;
  if (other.pre.length === 0) return -1;
  for (const [at, part] of one.pre.entries()) {
    const theirs = other.pre[at];
    if (theirs === undefined) return 1;
    const step = partOrder(part, theirs);
    if (step !== 0) return step;
  }
  return one.pre.length < other.pre.length ? -1 : 0;
};

// Two prerelease parts: numbers by value and below words, words in ASCII order.
const partOrder = (one: string, other: string) => {
  const isNumber = NUMERIC.test(one);
  if (isNumber !== NUMERIC.test(other)) return isNumber ? -1 : 1;
  return isNumber ? compared(BigInt(one), BigInt(other)) : compared(one, other);
};

const compared = <T extends bigint | string>(one: T, other: T) =>
  one < other ? -1 : one > other ? 1 : 0;

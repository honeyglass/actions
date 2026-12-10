/**
 * The versions a pull request's lockfiles move, read from each pnpm-lock.yaml at the commit's
 * parent and at the commit.
 *
 * updatesOf: each version a changed lockfile adds and each dependency it moves, with its update
 * type, or the first reason a change is no update the rule names.
 * documentsOf: the documents of a lockfile text, each checked by the supply check's schema.
 *
 * Each document is judged against the one at its place in the parent's file. A version the
 * commit removes runs no code, so it is not judged; one that stays must keep its resolution. Each
 * version the commit adds is judged against the highest version of its package below it, each
 * dependency of an importer against the same importer's dependency at the parent, and each
 * dependency of a snapshot against the same package's snapshots at the parent, by npm's caret
 * range: outside `^from` is a major version, as 0.3.1 to 0.4.0 and 0.0.3 to 0.0.4 are;
 * inside it, a minor one when the minor number moves, else a patch. Every other change waits: a
 * package new to the lockfile, a version that moves down, one equal to a version of the parent
 * written another way, a key that is no registry version, an importer or a package that starts
 * to use a dependency, one that moves to or from an alias, a link or a tarball, a lockfile whose settings
 * or catalogs change, one that moves no version.
 *
 * @example const updates = await updatesOf(changes)
 */
import { quoted } from '@honeyglass/utils/ts';
import type { z } from 'zod';
import { IMPORTED } from '../../supply-check/core/fields.ts';
import { EXACT_VERSION, PACKAGE_NAME } from '../../supply-check/core/grammar.ts';
import { yamlOf } from '../../supply-check/core/parse.ts';
import { LockfileSchema } from '../../supply-check/core/supply.schema.ts';
import { isSame } from '../../supply-check/core/values.ts';
import type { ChangedFileContent, Update } from '../types.ts';

const LOCKFILE = 'pnpm-lock.yaml';
const MAJOR = 'version-update:semver-major';
const MINOR = 'version-update:semver-minor';
const PATCH = 'version-update:semver-patch';
const NUMERIC = /^\d+$/;

type Lockfile = z.output<typeof LockfileSchema>;
type Snapshot = NonNullable<Lockfile['snapshots']>[string];
// The fields of a snapshot that name the dependencies pnpm installs for it.
const SNAPSHOT_FIELDS = ['dependencies', 'optionalDependencies'] as const;
// A registry version: its text, its major, minor and patch numbers, and its prerelease parts.
type Version = { text: string; core: bigint[]; pre: string[] };

/**
 * Each version a changed pnpm-lock.yaml adds and each dependency it moves, judged against the
 * version it moves from, each move named once; or the first reason a lockfile cannot be judged so.
 *
 * @param changes - the changed files with their texts; files of another name are not read
 * @returns the updates, at least one per lockfile, or the reason
 */
export const updatesOf = async (changes: ChangedFileContent[]): Promise<Update[] | string> => {
  const updates: Update[] = [];
  for (const { path, before, after } of changes) {
    if (path.split('/').at(-1) !== LOCKFILE) continue;
    const parent = await documentsOf(before);
    if (typeof parent === 'string') return `${quoted(path)} at the parent: ${parent}`;
    const commit = await documentsOf(after);
    if (typeof commit === 'string') return `${quoted(path)}: ${commit}`;
    if (parent.length !== commit.length)
      return `${quoted(path)} holds ${commit.length} YAML documents, and ${parent.length} at the parent`;
    const moved: Update[] = [];
    for (const [at, document] of commit.entries()) {
      const found = movesOf(path, parent[at], document);
      if (typeof found === 'string') return found;
      for (const move of found) if (moved.every(other => !isSame(other, move))) moved.push(move);
    }
    if (moved.length === 0) return `${quoted(path)} moves no version`;
    updates.push(...moved);
  }
  return updates;
};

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

// The versions one document moves from the parent's document at its place, or the first reason
// a change is none the rule names.
const movesOf = (path: string, parent: Lockfile, commit: Lockfile): Update[] | string => {
  const isSettled = (['lockfileVersion', 'settings', 'catalogs'] as const).every(field =>
    isSame(parent[field], commit[field]),
  );
  if (isSettled === false)
    return `${quoted(path)} changes its lockfileVersion, settings or catalogs`;
  const held = new Map(Object.entries(parent.packages ?? {}));
  const versions = versionsOf([...held.keys()]);
  const moves: Update[] = [];
  for (const [key, entry] of Object.entries(commit.packages ?? {})) {
    const kept = held.get(key);
    if (kept !== undefined) {
      // Only the resolution decides which code pnpm fetches, so it alone must stay; a field such
      // as `deprecated`, which pnpm adds once the registry deprecates a version, is not judged.
      if (isSame(kept.resolution, entry.resolution)) continue;
      return `${quoted(key)} in ${quoted(path)} keeps its version with another resolution`;
    }
    const move = moveOf(key, versions);
    if (typeof move === 'string') return `${move} in ${quoted(path)}`;
    moves.push(move);
  }
  const edges = importerMoves(path, parent, commit);
  if (typeof edges === 'string') return edges;
  const snapped = snapshotMoves(path, parent, commit, versions);
  return typeof snapped === 'string' ? snapped : [...moves, ...edges, ...snapped];
};

// Each dependency of each importer, judged from the same importer's dependency of that name and
// kind at the parent; one the importer did not have there waits.
const importerMoves = (path: string, parent: Lockfile, commit: Lockfile): Update[] | string => {
  const moves: Update[] = [];
  for (const [importer, kinds] of Object.entries(commit.importers ?? {})) {
    const where = `the importer ${quoted(importer)} of ${quoted(path)}`;
    const old = own(parent.importers, importer);
    for (const field of IMPORTED) {
      for (const [name, { version }] of Object.entries(kinds[field] ?? {})) {
        const was = own(old?.[field], name)?.version;
        if (was === undefined) return `${where} starts to use ${quoted(name)}`;
        const move = edgeMove(name, was, version);
        if (typeof move === 'string') return `${move} in ${where}`;
        if (move !== undefined) moves.push(move);
      }
    }
  }
  return moves;
};

/**
 * Each dependency of each snapshot the commit holds, judged from the same package's snapshots at
 * the parent: the same key, or else every snapshot of the version it moves from, whatever its
 * peer suffix. A dependency passes when it stays or moves a minor or patch from its version in
 * at least one of them.
 */
const snapshotMoves = (
  path: string,
  parent: Lockfile,
  commit: Lockfile,
  versions: Map<string, Version[]>,
): Update[] | string => {
  const before = new Map<string, Snapshot[]>();
  for (const [key, snapshot] of Object.entries(parent.snapshots ?? {}))
    before.set(headOf(key), [...(before.get(headOf(key)) ?? []), snapshot]);
  const moves: Update[] = [];
  for (const [key, snapshot] of Object.entries(commit.snapshots ?? {})) {
    const where = `the snapshot ${quoted(key)} of ${quoted(path)}`;
    const same = own(parent.snapshots, key);
    const paired = same === undefined ? pairedOf(headOf(key), parent, before, versions) : [same];
    if (typeof paired === 'string') return `${paired} in ${where}`;
    for (const field of SNAPSHOT_FIELDS) {
      for (const [name, version] of Object.entries(snapshot[field] ?? {})) {
        const olds = paired.flatMap(old => own(old[field], name) ?? []);
        // A dependency no paired snapshot used is code this package did not run with before, so
        // it waits, also at a version the lockfile already held.
        if (olds.length === 0)
          return `${quoted(headOf(key))} starts to depend on ${quoted(name)} ${headOf(version)} in ${quoted(path)}`;
        const move = bestOf(olds.map(old => edgeMove(name, old, version)));
        if (typeof move === 'string') return `${move} in ${where}`;
        if (move !== undefined) moves.push(move);
      }
    }
  }
  return moves;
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
const bestOf = (moves: (Update | string | undefined)[]) => {
  if (moves.includes(undefined)) return undefined;
  for (const type of [PATCH, MINOR]) {
    const found = moves.find(move => typeof move === 'object' && move.updateType === type);
    if (found !== undefined) return found;
  }
  return moves[0];
};

// How one dependency moves from its version at the parent, its peer suffix left out: undefined
// when it stays, an update when both are registry versions and it moves up, else why not.
const edgeMove = (name: string, was: string, now: string): Update | string | undefined => {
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

// A resolved version without its peer suffix, as in '8.71.0(eslint@10.12.0)'.
const headOf = (version: string) => version.split('(', 1)[0] ?? version;

// The value of an own key, so no key reads a value of Object's prototype.
const own = <T>(record: Record<string, T> | undefined, key: string) =>
  record !== undefined && Object.hasOwn(record, key) ? record[key] : undefined;

// The update a package key the parent lacks makes, or why it makes none the rule names.
const moveOf = (key: string, versions: Map<string, Version[]>): Update | string => {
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
  const [release = ''] = text.split('+');
  const dash = release.indexOf('-');
  const core = (dash < 0 ? release : release.slice(0, dash)).split('.').map(BigInt);
  const pre = dash < 0 ? [] : release.slice(dash + 1).split('.');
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
  const isSameRelease = from.core.every((part, at) => part === to.core[at]);
  if (to.pre.length > 0 && (from.pre.length === 0 || isSameRelease === false)) return false;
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

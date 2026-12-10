/**
 * Whether a pull request changes each package.json only where its lockfile follows.
 *
 * manifestFault: the first changed package.json that changes more, or undefined when none does.
 *
 * A package.json passes when it is a JSON object at both commits, the two are equal once the
 * values of dependencies, devDependencies and optionalDependencies are left out, and each value
 * that changed is the specifier the commit's lockfile records for it. The keys of the three maps
 * and their order count, so an added or removed dependency waits, and so does a change to every
 * other field, scripts, bin, exports, peerDependencies and resolutions among them. The three are
 * the fields a lockfile importer records, so each changed range is one whose resolved version the
 * lockfile's judgment judged.
 *
 * @example const fault = await manifestFault(changes)
 */
import { isRefusal, parseJson, quoted, trySync$ } from '@honeyglass/utils/ts';
import { folderOf } from '../../supply-check/core/paths.ts';
import { JsonValueSchema } from '../../supply-check/core/supply.schema.ts';
import { isMap, isSame } from '../../supply-check/core/values.ts';
import type { ChangedFileContent } from '../types.ts';
import { documentsOf } from './lockfile.ts';

const MANIFEST = 'package.json';
const LOCKFILE = 'pnpm-lock.yaml';
// The fields of a package.json a lockfile importer records; './lockfile.ts' judges what they resolve to.
const FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies'] as const;

/**
 * The reason the first changed package.json changes more than the values its lockfile records,
 * or undefined when each changes only those.
 *
 * @param changes - the changed files with their texts; a package.json is tied to the nearest
 *   changed pnpm-lock.yaml in its folder or above it
 * @returns the reason, or undefined
 */
export const manifestFault = async (changes: ChangedFileContent[]) => {
  const lockfiles = changes.filter(({ path }) => nameOf(path) === LOCKFILE);
  for (const change of changes) {
    if (nameOf(change.path) !== MANIFEST) continue;
    const fault = await changeFault(change, lockfiles);
    if (fault !== undefined) return fault;
  }
  return undefined;
};

// Why one changed package.json changes more than its lockfile records, or undefined.
const changeFault = async (
  { path, before, after }: ChangedFileContent,
  lockfiles: ChangedFileContent[],
) => {
  const parent = await parseJson(before, JsonValueSchema);
  const commit = await parseJson(after, JsonValueSchema);
  if (isRefusal(parent) || isRefusal(commit)) return `${quoted(path)} is no JSON`;
  if (isMap(parent) === false || isMap(commit) === false)
    return `${quoted(path)} holds no JSON object`;
  // Comparing a value nested past the stack throws, so such a document counts as one that changes
  // more, as the supply check's parser counts it unreadable.
  const { data: changed, error } = trySync$(() => changedValues(parent, commit));
  if (error !== null || changed === undefined)
    return `${quoted(path)} changes more than the values of ${FIELDS.join(', ')}`;
  if (changed.length === 0) return undefined;
  const lockfile = lockfileAbove(path, lockfiles);
  if (lockfile === undefined)
    return `${quoted(path)} changes a value, and no changed ${LOCKFILE} lies above it`;
  const documents = await documentsOf(lockfile.after);
  if (typeof documents === 'string') return `${quoted(lockfile.path)}: ${documents}`;
  const importer = importerOf(folderOf(lockfile.path), folderOf(path));
  // Each document's specifier for the value, in the importer of the package.json's folder.
  const unlocked = changed.find(({ field, name, value }) => {
    const specifiers = documents.flatMap(({ importers = {} }) => {
      const locked = Object.hasOwn(importers, importer) ? importers[importer]?.[field] : undefined;
      return locked !== undefined && Object.hasOwn(locked, name) ? [locked[name]?.specifier] : [];
    });
    return specifiers.length === 0 || specifiers.some(specifier => specifier !== value);
  });
  if (unlocked === undefined) return undefined;
  const { field, name } = unlocked;
  const lockfileName = quoted(lockfile.path);
  return `${quoted(path)} sets ${field} ${quoted(name)} to a value ${lockfileName} does not record for the importer ${quoted(importer)}`;
};

// Each value of the three maps that changed, or undefined when the documents differ elsewhere.
const changedValues = (parent: Record<string, unknown>, commit: Record<string, unknown>) => {
  if (isSame(withoutValues(parent), withoutValues(commit)) === false) return undefined;
  return FIELDS.flatMap(field => {
    const [old, now] = [parent[field], commit[field]];
    if (isMap(old) === false || isMap(now) === false) return [];
    return Object.keys(now)
      .filter(name => isSame(old[name], now[name]) === false)
      .map(name => ({ field, name, value: now[name] }));
  });
};

// A package.json's fields in their order, each of the three maps as its keys alone and marked, so
// no other value reads as one.
const withoutValues = (manifest: Record<string, unknown>) =>
  Object.entries(manifest).map(([key, value]) => {
    const isField = (FIELDS as readonly string[]).includes(key) && isMap(value);
    return isField ? [key, true, Object.keys(value)] : [key, false, value];
  });

// The nearest changed lockfile in the folder of `path` or above it.
const lockfileAbove = (path: string, lockfiles: ChangedFileContent[]) => {
  const folder = folderOf(path);
  const above = lockfiles.filter(lockfile => {
    const base = folderOf(lockfile.path);
    return base === '' || base === folder || folder.startsWith(`${base}/`);
  });
  return above.sort((one, other) => other.path.length - one.path.length)[0];
};

// The importer key of `folder` in a lockfile of `base`: '.' for its own folder, else the path below.
const importerOf = (base: string, folder: string) => {
  if (folder === base) return '.';
  return base === '' ? folder : folder.slice(base.length + 1);
};

const nameOf = (path: string) => path.split('/').at(-1);

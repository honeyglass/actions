/**
 * The ignore list of a plugin: the files its package.json lists under
 * `"claude-plugin-validate": { "ignore": [...] }`.
 *
 * ignoreListOf: the listed files, or the reasons the list is refused.
 *
 * The list is an allow-list with the empty default: a plugin without package.json or without the
 * key ignores nothing. Only the person adds an entry. An entry is a plain path relative to the
 * plugin root, and the file it names, and package.json itself, must resolve inside the root, so no
 * symlink, of the file or of a folder on its way, lets a list allow a file elsewhere. Any problem
 * refuses the whole list, which then ignores nothing.
 *
 * @example const { entries, problems } = await ignoreListOf('/work/plugin')
 */
import { realpath, readFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { $try, isRefusal, parseJson, shown } from '@honeyglass/utils/ts';
import { z } from 'zod';
import type { IgnoreList } from '../types.ts';

const KEY = 'claude-plugin-validate';
const PackageSchema = z.object({
  [KEY]: z.strictObject({ ignore: z.array(z.string()) }).optional(),
});

/**
 * The files the plugin's package.json lists as ignored, or the reasons the list is refused.
 *
 * @param root - the plugin root, absolute
 * @returns the entries as listed, or none with each problem
 * @example const list = await ignoreListOf(resolve('plugins/todo'))
 */
export const ignoreListOf = async (root: string): Promise<IgnoreList> => {
  const { data: realRoot, error } = await $try(realpath(root));
  if (error !== null) return refused([`the plugin root ${shown(root)} does not resolve`]);
  const manifest = join(root, 'package.json');
  const real = await $try(realpath(manifest));
  if (real.error !== null) {
    return isMissing(real.error)
      ? { entries: [], problems: [] }
      : refused(['package.json does not resolve']);
  }
  if (isInside(real.data, realRoot) === false) {
    return refused(['package.json resolves outside the plugin root']);
  }
  const text = await $try(readFile(real.data, 'utf8'));
  if (text.error !== null) return refused(['package.json could not be read']);
  const parsed = await parseJson(text.data, PackageSchema);
  if (isRefusal(parsed)) {
    return refused([`package.json holds no ${KEY} of the form { "ignore": [<path>, ...] }`]);
  }
  const entries = parsed[KEY]?.ignore ?? [];
  const problems = (
    await Promise.all(entries.map(entry => problemOf(entry, root, realRoot)))
  ).flat();
  return problems.length === 0 ? { entries, problems } : refused(problems);
};

// Why an entry is refused, or nothing: it is no plain relative path, or its file does not resolve
// inside the plugin root.
const problemOf = async (entry: string, root: string, realRoot: string) => {
  const listed = `${KEY}.ignore lists ${shown(entry)}`;
  if (isPlain(entry) === false) {
    return [`${listed}, which is no plain path relative to the plugin root`];
  }
  const { data, error } = await $try(realpath(join(root, entry)));
  if (error !== null) return [`${listed}, which does not resolve`];
  return isInside(data, realRoot) ? [] : [`${listed}, which resolves outside the plugin root`];
};

// A plain relative path: segments split by '/', each one neither empty nor '.' nor '..', so it
// starts with no '/', and names the file one way only.
const isPlain = (entry: string) =>
  entry.split('/').every(segment => segment !== '' && segment !== '.' && segment !== '..');

const isInside = (real: string, realRoot: string) => real.startsWith(`${realRoot}${sep}`);

const isMissing = (error: Error) => 'code' in error && error.code === 'ENOENT';

const refused = (problems: string[]): IgnoreList => ({ entries: [], problems });

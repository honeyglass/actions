/**
 * The dependencies a Dependabot commit updates, read from the metadata it writes into its message.
 *
 * updatesOf: each dependency of the block 'updated-dependencies', or why the message holds none.
 *
 * Dependabot ends its commit message with a YAML document between '---' and '...' that names each
 * updated dependency and its update type; dependabot/fetch-metadata reads the same block. Only the
 * last such block counts, as text above it, such as release notes, may hold one of its own.
 *
 * @example const updates = updatesOf(commit.message)
 */
import { parseDocument } from 'yaml';
import type { Update } from '../types.ts';
import { MetadataSchema } from './metadata.schema.ts';

// The block from its '---' line to its '...' line, each a line of its own.
const BLOCK = /^---\n(updated-dependencies:\n[\s\S]*?)\n\.\.\.$/gm;

/**
 * Each dependency the block 'updated-dependencies' names, with its update type; or the reason
 * the message holds no such block or one the check cannot read.
 *
 * @param message - the commit's full message
 * @returns the updates, at least one, or the reason
 */
export const updatesOf = (message: string): Update[] | string => {
  const block = [...message.matchAll(BLOCK)].at(-1)?.[1];
  if (block === undefined) return "its commit message holds no block 'updated-dependencies'";
  const document = parseDocument(block);
  if (document.errors.length > 0) return "its block 'updated-dependencies' is no valid YAML";
  const metadata = MetadataSchema.safeParse(document.toJS());
  if (metadata.success === false)
    return "its block 'updated-dependencies' names no dependency with a name";
  return metadata.data['updated-dependencies'].map(entry => ({
    name: entry['dependency-name'],
    updateType: entry['update-type'],
  }));
};

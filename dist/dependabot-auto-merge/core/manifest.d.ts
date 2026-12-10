import type { ChangedFileContent } from '../types.ts';
/**
 * The reason the first changed package.json changes more than the values its lockfile records,
 * or undefined when each changes only those.
 *
 * @param changes - the changed files with their texts; a package.json is tied to the nearest
 *   changed pnpm-lock.yaml in its folder or above it
 * @returns the reason, or undefined
 */
export declare const manifestFault: (changes: ChangedFileContent[]) => Promise<string | undefined>;

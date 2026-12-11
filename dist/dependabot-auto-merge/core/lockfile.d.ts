import type { z } from 'zod';
import { LockfileSchema } from '../../supply-check/core/supply.schema.ts';
import type { ChangedFileContent, RegistryFacts, Update } from '../types.ts';
type Lockfile = z.output<typeof LockfileSchema>;
/** A package name and version, as the registry is read by. */
export type Read = {
    name: string;
    version: string;
};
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
    held: {
        version: string;
        integrity: string | undefined;
    }[];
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
export declare const updatesOf: (changes: ChangedFileContent[], registry: RegistryFacts, now: number) => Promise<Update[] | string>;
/**
 * The same judgment before the registry is read: each new name an accepted consumer starts to
 * depend on passes, is left out of the updates, and is named among the reads with that consumer;
 * each version of a held name passes too, and is named among the publisher reads.
 *
 * @param changes - the changed files with their texts; files of another name are not read
 * @returns the updates and the package names and versions to read, or the reason
 */
export declare const firstPassOf: (changes: ChangedFileContent[]) => Promise<string | {
    updates: Update[];
    reads: Read[];
    publisherReads: PublisherRead[];
}>;
/**
 * The documents of a lockfile text, one or two as pnpm writes, each checked by the supply check's
 * schema, or why the text is none.
 *
 * @param text - the lockfile's text
 * @returns the documents, or the reason
 */
export declare const documentsOf: (text: string) => Promise<Lockfile[] | string>;
/**
 * The value of an own key, so no key reads a value of Object's prototype.
 *
 * @param record - the record, or undefined
 * @param key - the key
 * @returns the value, or undefined when the record has no own key of that name
 */
export declare const own: <T>(record: Record<string, T> | undefined, key: string) => T | undefined;
export {};

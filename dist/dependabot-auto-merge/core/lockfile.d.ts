import type { z } from 'zod';
import { LockfileSchema } from '../../supply-check/core/supply.schema.ts';
import type { ChangedFileContent, Update } from '../types.ts';
type Lockfile = z.output<typeof LockfileSchema>;
/**
 * Each version a changed pnpm-lock.yaml adds and each dependency it moves, judged against the
 * version it moves from, each move named once; or the first reason a lockfile cannot be judged so.
 *
 * @param changes - the changed files with their texts; files of another name are not read
 * @returns the updates, at least one per lockfile, or the reason
 */
export declare const updatesOf: (changes: ChangedFileContent[]) => Promise<Update[] | string>;
/**
 * The documents of a lockfile text, one or two as pnpm writes, each checked by the supply check's
 * schema, or why the text is none.
 *
 * @param text - the lockfile's text
 * @returns the documents, or the reason
 */
export declare const documentsOf: (text: string) => Promise<Lockfile[] | string>;
export {};

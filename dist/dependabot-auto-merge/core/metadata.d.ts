import type { Update } from '../types.ts';
/**
 * Each dependency the block 'updated-dependencies' names, with its update type; or the reason
 * the message holds no such block or one the check cannot read.
 *
 * @param message - the commit's full message
 * @returns the updates, at least one, or the reason
 */
export declare const updatesOf: (message: string) => Update[] | string;

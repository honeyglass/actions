import type { Refusal } from '@honeyglass/utils/ts';
import type { Api } from './github.ts';
/**
 * Turns on auto-merge for the repository, then creates or replaces each ruleset by its name.
 *
 * A refusal stops at the step that failed; the lines it did not reach were not written.
 *
 * @param api - the base URL and a token of an admin of the repository
 * @param repository - the repository as owner/name
 * @param appId - the merge app's id
 * @param checks - the names of the checks the default branch requires
 * @returns one line per setting written, or the refusal
 */
export declare const setUp: (api: Api, repository: string, appId: number, checks: readonly string[]) => Promise<string[] | Refusal>;

import type { Refusal } from '@honeyglass/utils/ts';
import type { Api } from './github.ts';
import type { Event } from './github.schema.ts';
/**
 * Squashes the pull request's head commit into its base branch, then deletes its branch.
 *
 * @param api - the base URL and the merge app's token
 * @param repository - the repository as owner/name
 * @param event - the pull request event
 * @returns the lines, or the refusal
 */
export declare const merged: (api: Api, repository: string, event: Event) => Promise<string[] | Refusal>;

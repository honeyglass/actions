import type { Refusal } from '@honeyglass/utils/ts';
import type { Api } from './github.ts';
/**
 * The name of each check a status check rule in force on the branch requires, at least one.
 *
 * @param api - the base URL and the job's token
 * @param repository - the repository as owner/name
 * @param branch - the branch the pull request targets
 * @returns the names, or the refusal
 */
export declare const requiredChecksOf: (api: Api, repository: string, branch: string) => Promise<string[] | Refusal>;

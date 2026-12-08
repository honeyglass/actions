import type { Refusal } from '@honeyglass/utils/ts';
import type { Verdict } from '../types.ts';
import type { Api } from './github.ts';
/**
 * The verdict on the event's pull request, checked against its commits; a merge only once the
 * default branch is known to require a check.
 *
 * @param api - the base URL and the job's token
 * @param repository - the repository as owner/name
 * @param eventText - the text of the event file
 * @returns the verdict, or the refusal
 */
export declare const checked: (api: Api, repository: string, eventText: string) => Promise<Verdict | Refusal>;

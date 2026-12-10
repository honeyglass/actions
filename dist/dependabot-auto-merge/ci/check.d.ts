import type { Refusal } from '@honeyglass/utils/ts';
import type { Verdict } from '../types.ts';
import type { Api } from './github.ts';
import type { Event } from './github.schema.ts';
/**
 * The verdict on the event's pull request, checked against its commits and the text of its
 * changed manifests and lockfiles; a merge only once the default branch is known to require a check.
 *
 * @param api - the base URL and the job's token
 * @param repository - the repository as owner/name
 * @param event - the pull request event
 * @returns the verdict, or the refusal
 */
export declare const checked: (api: Api, repository: string, event: Event) => Promise<Verdict | Refusal>;

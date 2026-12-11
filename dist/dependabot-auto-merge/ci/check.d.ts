import type { Refusal } from '@honeyglass/utils/ts';
import type { Verdict } from '../types.ts';
import type { Api } from './github.ts';
import type { Event } from './github.schema.ts';
/**
 * The verdict on the event's pull request, checked against its commits, the text of its changed
 * manifests and lockfiles, and what the npm registry serves of the names its lockfiles add; a
 * merge only once the default branch is known to require a check.
 *
 * @param api - the base URL and the job's token
 * @param registry - the value of npm_config_registry, undefined when it is unset
 * @param repository - the repository as owner/name
 * @param event - the pull request event
 * @returns the verdict, or the refusal
 */
export declare const checked: (api: Api, registry: string | undefined, repository: string, event: Event) => Promise<Verdict | Refusal>;

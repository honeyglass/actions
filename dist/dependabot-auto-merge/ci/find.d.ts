import type { Refusal } from '@honeyglass/utils/ts';
import type { Reruns } from '../types.ts';
import type { Api } from './github.ts';
/**
 * The runs to re-run among the pull request runs of Dependabot's open pull requests.
 *
 * @param api - the base URL and the job's token
 * @param repository - the repository as owner/name
 * @param now - the time in milliseconds since the epoch
 * @returns the ids of the runs to re-run, or the refusal
 */
export declare const found: (api: Api, repository: string, now: number) => Promise<Reruns | Refusal>;

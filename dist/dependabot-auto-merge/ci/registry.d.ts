import type { Refusal } from '@honeyglass/utils/ts';
import type { Read } from '../core/lockfile.ts';
import type { RegistryFacts } from '../types.ts';
/**
 * What the registry serves of each name and version read: the account names of the name's
 * maintainers, and of each version it serves the publish time, the integrity and the source
 * repository its SLSA provenance names, null without provenance. A name the registry answers 404
 * for is left out, and so is a version its packument lacks; the verdict lets neither through.
 *
 * Requests go one at a time: each name's packument once, in the order of the reads, then the
 * attestations of each of its versions whose entry marks them. Nothing is read for no reads, and
 * the registry's value is checked only then, where it is used.
 *
 * @param registry - the value of npm_config_registry, undefined when it is unset
 * @param reads - the names and versions to read, as registryReadsOf answers them
 * @param timeoutMs - how long one request may take, and all of them together
 * @returns the facts, or the refusal: kind retry when the registry did not answer in time or
 *   failed, kind ask for another registry or any answer the check cannot read
 */
export declare const registryFactsOf: (registry: string | undefined, reads: Read[], timeoutMs: {
    request: number;
    reads: number;
}) => Promise<RegistryFacts | Refusal>;

import type { Refusal } from '@honeyglass/utils/ts';
import type { PublisherRead, Read } from '../core/lockfile.ts';
import type { RegistryFacts } from '../types.ts';
/**
 * What the registry serves of each name and version read: the account names of the name's
 * maintainers, of each version it serves the publish time, the integrity and the source repository
 * its SLSA provenance names, null without provenance, and the publisher and integrity of each
 * version whose publisher a publisher read compares. A name the registry answers 404 for is left
 * out, and so is a version its packument lacks; the verdict lets neither through.
 *
 * Requests go one at a time. First each name of the reads: its packument once, in the order of
 * the reads, which also answers the publishers its publisher reads ask for, then the attestations
 * of each version read, whether its entry marks them or not. Then each other name of the publisher
 * reads: the version manifest of each version, then those of its held versions, nearest first,
 * until one has the same publisher, each version with the integrity its lockfile records; the
 * packument only when none has, for the version's publish time and integrity.
 * Nothing is read for no reads, and the registry's value is checked only then, where it is used.
 *
 * @param registry - the value of npm_config_registry, undefined when it is unset
 * @param reads - the names and versions to read, as registryReadsOf answers them
 * @param publisherReads - the versions of held names to judge by their publishers, as
 *   publisherReadsOf answers them
 * @param timeoutMs - how long one request may take, and all of them together
 * @returns the facts, or the refusal: kind retry when the registry did not answer in time or
 *   failed, kind ask for another registry, more reads than the check makes, or any answer the
 *   check cannot read
 */
export declare const registryFactsOf: (registry: string | undefined, reads: Read[], publisherReads: PublisherRead[], timeoutMs: {
    request: number;
    reads: number;
}) => Promise<RegistryFacts | Refusal>;

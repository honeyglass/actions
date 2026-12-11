import type { Refusal } from '@honeyglass/utils/ts';
import type { PublisherRead, Read } from '../core/lockfile.ts';
import type { RegistryFacts } from '../types.ts';
/**
 * What the registry serves of each name and version read: the account names of the name's
 * maintainers, of each version it serves the publish time, the integrity and the source repository
 * its SLSA provenance names, null without provenance, and of each version a publisher read compares
 * its publisher, its integrity, whether it marks attestations, and the source repository of its
 * provenance when the publisher rule compares it. A name the registry answers 404 for is left out,
 * and so is a version its packument lacks; the verdict lets neither through.
 *
 * Requests go one at a time. First each name of the reads: its packument once, in the order of
 * the reads, which also answers the version manifests its publisher reads ask for, then the
 * attestations of each version read, whether its entry marks them or not. Then each other name of
 * the publisher reads: the version manifest of each version, then those of its held versions,
 * nearest first, until one has the same publisher and the nearest with provenance is known, each
 * version with the integrity its lockfile records. For either kind of name, the attestations of a
 * version and of the nearest held version with provenance, when both have provenance; then, for a
 * name of the second kind, the packument of a version the publisher rule holds back, for its publish
 * time and integrity.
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

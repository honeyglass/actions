/**
 * The schemas of what the check reads from the npm registry: a package name's packument, npm's
 * word for what the registry serves of a name, and a version's attestations, for the fields the
 * lockfile rule decides by; every other key is dropped.
 *
 * PackumentSchema: the packument of a package name, with its maintainers, its publish times and
 * its versions; the check reads only the entries of the versions it judges.
 * VersionSchema: one version the packument serves, its publish time and its entry of `versions`.
 * AttestationsSchema: the attestations of a version, each a statement in a DSSE envelope.
 * StatementSchema: a version's SLSA provenance statement, with its subject and the source
 * repository on GitHub, reduced to owner/name in lower case.
 *
 * @example const packument = await parseJson(text, PackumentSchema)
 */
import { z } from 'zod';
import { INTEGRITY } from "../../supply-check/core/grammar.js";
/** The predicate type of an SLSA provenance statement, the one attestation the check reads. */
export const SLSA_PROVENANCE = 'https://slsa.dev/provenance/v1';
// A source repository on GitHub, https://github.com/{owner}/{repo}, with an optional trailing
// .git; owner and repo of the characters GitHub allows in them, so the merge line shows no other.
const GITHUB_REPOSITORY = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?$/;
// A maintainer's account name has 1 to 214 characters and a packument at most 1000 maintainers:
// both are the check's own bounds, 214 the length npm allows a package name.
export const PackumentSchema = z.object({
    name: z.string(),
    maintainers: z.array(z.object({ name: z.string().min(1).max(214) })).max(1000),
    time: z.record(z.string(), z.unknown()),
    versions: z.record(z.string(), z.unknown()),
});
// The publish time as the registry writes it, an ISO 8601 time in UTC, read as milliseconds since
// the epoch; the integrity as the supply check allows it, a sha512.
export const VersionSchema = z.object({
    time: z.iso.datetime().transform(Date.parse).pipe(z.number()),
    entry: z.object({
        dist: z.object({
            integrity: z.string().regex(INTEGRITY),
            attestations: z.object({}).optional(),
        }),
    }),
});
// At most 10 attestations, a bound of the check's own; the registry serves two per version, the
// publish attestation and the provenance statement.
export const AttestationsSchema = z.object({
    attestations: z
        .array(z.object({
        predicateType: z.string(),
        bundle: z.object({
            dsseEnvelope: z.object({
                payloadType: z.literal('application/vnd.in-toto+json'),
                payload: z.base64(),
            }),
        }),
    }))
        .max(10),
});
// One subject with its sha512 in hex, and the workflow's repository as owner/name in lower case,
// a trailing .git left out, the form the project writes a repository in.
export const StatementSchema = z.object({
    _type: z.literal('https://in-toto.io/Statement/v1'),
    subject: z.tuple([
        z.object({
            name: z.string(),
            digest: z.object({ sha512: z.string().regex(/^[0-9a-f]{128}$/) }),
        }),
    ]),
    predicateType: z.literal(SLSA_PROVENANCE),
    predicate: z.object({
        buildDefinition: z.object({
            externalParameters: z.object({
                workflow: z.object({
                    repository: z
                        .string()
                        .regex(GITHUB_REPOSITORY)
                        .transform(url => url.replace(GITHUB_REPOSITORY, '$1/$2').toLowerCase()),
                }),
            }),
        }),
    }),
});

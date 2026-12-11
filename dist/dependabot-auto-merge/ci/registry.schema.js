/**
 * The schemas of what the check reads from the npm registry: a package name's packument, npm's
 * word for what the registry serves of a name, and a version's attestations, for the fields the
 * lockfile rule decides by; every other key is dropped.
 *
 * PackumentSchema: the packument of a package name, with its maintainers, its publish times and
 * its versions; the check reads only the entries of the versions it judges.
 * VersionSchema: one version the packument serves, its publish time and its entry of `versions`.
 * PublisherSchema: the publisher of a version from the registry's `_npmUser`: its trusted publisher
 * configuration, or else its account, or none.
 * VersionManifestSchema: a version's version manifest, the entry the registry serves for one
 * version, with its name, version, publisher, integrity and attestations marker.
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
// A trusted publisher configuration's id in the two forms the registry serves: a lower-case UUID,
// optionally preceded by `oidc:`. Observed on 2026-12-11 in 19853 of 19853 values of the measured
// packuments and version manifests; npm documents neither form. An allow-list of forms: a third form names
// no publisher, so its version waits its 14 days. The group is the UUID, the configuration itself.
const CONFIGURATION = /^(?:oidc:)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
// An account name as npm-user-validate 4.0.0, which npm uses to check one, defines it: lower case,
// only the characters encodeURIComponent leaves as they are except ', no leading dot, at most 214
// characters; at least one is the check's own bound. A definition, so another name is no account.
const ACCOUNT = /^[a-z0-9_~!*()-][a-z0-9._~!*()-]{0,213}$/;
// The publisher of a version, from its `_npmUser`, as one value of one of two kinds that never
// equal each other: `trusted:<id>:<uuid>` for trusted publishing (a `trustedPublisher` with its
// provider's `id` and its configuration's UUID), else `account:<name>` for the account that
// published it, a name of ACCOUNT. Trusted publishing also names an account, `GitHub Actions` for
// every configuration, which is not read. A `trustedPublisher` without both fields, or with an id
// outside CONFIGURATION, a name outside ACCOUNT, and anything else, a missing `_npmUser`
// included, names no publisher.
export const PublisherSchema = z
    .union([
    z
        .object({
        trustedPublisher: z.object({
            id: z.string().min(1).max(214),
            oidcConfigId: z.string().regex(CONFIGURATION),
        }),
    })
        .transform(({ trustedPublisher: { id, oidcConfigId } }) => `trusted:${id}:${oidcConfigId.replace(CONFIGURATION, '$1')}`),
    z
        .object({ name: z.string().regex(ACCOUNT), trustedPublisher: z.undefined().optional() })
        .transform(({ name }) => `account:${name}`),
])
    .nullable()
    .catch(null);
// A version's version manifest as `GET /{name}/{version}` serves it, or as the packument's entry of
// that version holds it. A `dist` whose integrity the supply check does not allow, a sha512, or
// whose attestations marker is no object, is none: no integrity, and no marker.
export const VersionManifestSchema = z.object({
    name: z.string(),
    version: z.string(),
    _npmUser: PublisherSchema,
    dist: z
        .object({ integrity: z.string().regex(INTEGRITY), attestations: z.object({}).optional() })
        .nullable()
        .catch(null),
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

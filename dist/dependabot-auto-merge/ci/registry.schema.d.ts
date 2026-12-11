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
/** The predicate type of an SLSA provenance statement, the one attestation the check reads. */
export declare const SLSA_PROVENANCE = "https://slsa.dev/provenance/v1";
export declare const PackumentSchema: z.ZodObject<{
    name: z.ZodString;
    maintainers: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
    }, z.core.$strip>>;
    time: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    versions: z.ZodRecord<z.ZodString, z.ZodUnknown>;
}, z.core.$strip>;
export declare const VersionSchema: z.ZodObject<{
    time: z.ZodPipe<z.ZodPipe<z.ZodISODateTime, z.ZodTransform<number, string>>, z.ZodNumber>;
    entry: z.ZodObject<{
        dist: z.ZodObject<{
            integrity: z.ZodString;
            attestations: z.ZodOptional<z.ZodObject<{}, z.core.$strip>>;
        }, z.core.$strip>;
    }, z.core.$strip>;
}, z.core.$strip>;
export declare const AttestationsSchema: z.ZodObject<{
    attestations: z.ZodArray<z.ZodObject<{
        predicateType: z.ZodString;
        bundle: z.ZodObject<{
            dsseEnvelope: z.ZodObject<{
                payloadType: z.ZodLiteral<"application/vnd.in-toto+json">;
                payload: z.ZodBase64;
            }, z.core.$strip>;
        }, z.core.$strip>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export declare const StatementSchema: z.ZodObject<{
    _type: z.ZodLiteral<"https://in-toto.io/Statement/v1">;
    subject: z.ZodTuple<[z.ZodObject<{
        name: z.ZodString;
        digest: z.ZodObject<{
            sha512: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>], null>;
    predicateType: z.ZodLiteral<"https://slsa.dev/provenance/v1">;
    predicate: z.ZodObject<{
        buildDefinition: z.ZodObject<{
            externalParameters: z.ZodObject<{
                workflow: z.ZodObject<{
                    repository: z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>;
                }, z.core.$strip>;
            }, z.core.$strip>;
        }, z.core.$strip>;
    }, z.core.$strip>;
}, z.core.$strip>;

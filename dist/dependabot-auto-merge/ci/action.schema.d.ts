/**
 * The schemas of what the Actions rule reads from GitHub of an action's repository, each reduced to
 * the fields it decides by; every other field is dropped.
 *
 * RepositorySchema: the repository, its id, name and default branch.
 * RefSchema, TagSchema: a tag's reference, and an annotated tag, each with the git object it names.
 * ReleaseSchema: a release, its tag, whether it is a draft, a prerelease or immutable, and its
 * publish time.
 * MetadataSchema: an action's metadata file, its `runs.using` alone.
 *
 * GitHub's compare is read by the supply check's CompareSchema.
 *
 * @example const release = await requestedOrMissing(api, `/repos/${repository}/releases/tags/v7.2.0`, ReleaseSchema)
 */
import { z } from 'zod';
export declare const RepositorySchema: z.ZodObject<{
    id: z.ZodNumber;
    full_name: z.ZodString;
    default_branch: z.ZodString;
}, z.core.$strip>;
export declare const RefSchema: z.ZodObject<{
    ref: z.ZodString;
    object: z.ZodObject<{
        type: z.ZodEnum<{
            tag: "tag";
            tree: "tree";
            blob: "blob";
            commit: "commit";
        }>;
        sha: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strip>;
export declare const TagSchema: z.ZodObject<{
    object: z.ZodObject<{
        type: z.ZodEnum<{
            tag: "tag";
            tree: "tree";
            blob: "blob";
            commit: "commit";
        }>;
        sha: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strip>;
export declare const ReleaseSchema: z.ZodObject<{
    tag_name: z.ZodString;
    draft: z.ZodBoolean;
    prerelease: z.ZodBoolean;
    immutable: z.ZodBoolean;
    published_at: z.ZodNullable<z.ZodISODateTime>;
}, z.core.$strip>;
export declare const MetadataSchema: z.ZodObject<{
    runs: z.ZodObject<{
        using: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strip>;

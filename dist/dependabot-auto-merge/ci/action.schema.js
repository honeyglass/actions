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
const SHA = z.string().regex(/^[0-9a-f]{40}$/);
// A git object as a reference or an annotated tag names it: one of git's four object types, and its
// id.
const ObjectSchema = z.object({ type: z.enum(['commit', 'tag', 'tree', 'blob']), sha: SHA });
export const RepositorySchema = z.object({
    id: z.number().int().positive(),
    full_name: z.string(),
    default_branch: z.string().min(1),
});
export const RefSchema = z.object({ ref: z.string(), object: ObjectSchema });
export const TagSchema = z.object({ object: ObjectSchema });
export const ReleaseSchema = z.object({
    tag_name: z.string(),
    draft: z.boolean(),
    prerelease: z.boolean(),
    immutable: z.boolean(),
    published_at: z.iso.datetime().nullable(),
});
// The `using` of `runs` as GitHub's metadata syntax names it, such as node24, composite or docker:
// letters and digits, so a reason shows it as it is.
export const MetadataSchema = z.object({
    runs: z.object({ using: z.string().regex(/^[A-Za-z0-9]{1,20}$/) }),
});

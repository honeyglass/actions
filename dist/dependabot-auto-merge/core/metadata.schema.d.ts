/**
 * The schema of the metadata Dependabot writes at the end of its commit message.
 *
 * MetadataSchema: the block 'updated-dependencies', at least one dependency, each with its name
 * and, where Dependabot knows it, its update type.
 *
 * @example const metadata = MetadataSchema.safeParse(document.toJS())
 */
import { z } from 'zod';
export declare const MetadataSchema: z.ZodObject<{
    'updated-dependencies': z.ZodArray<z.ZodObject<{
        'dependency-name': z.ZodString;
        'update-type': z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
}, z.core.$strip>;

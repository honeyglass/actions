/**
 * The schema of the metadata Dependabot writes at the end of its commit message.
 *
 * MetadataSchema: the block 'updated-dependencies', at least one dependency, each with its name
 * and, where Dependabot knows it, its update type.
 *
 * @example const metadata = MetadataSchema.safeParse(document.toJS())
 */
import { z } from 'zod';

export const MetadataSchema = z.object({
  'updated-dependencies': z
    .array(
      z.object({
        'dependency-name': z.string(),
        'update-type': z.string().optional(),
      }),
    )
    .min(1),
});

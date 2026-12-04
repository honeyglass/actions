/**
 * The schema of the report `claude plugin validate <target> --json` prints, for the parts the check
 * decides by.
 *
 * ReportSchema: the manifest's section and each file's, every issue with its path, message and code.
 *
 * Every other part, such as notes, provides or the directory's findings, decides nothing: validate
 * fails on them only with --profile, which the check does not pass. A code is required and null or
 * a string, so a report whose issue lacks one is broken, never a pass.
 *
 * @example const report = await parseJson(stdout, ReportSchema)
 */
import { z } from 'zod';
const IssueSchema = z.object({
    path: z.string(),
    message: z.string(),
    code: z.string().nullable(),
});
const SectionSchema = z.object({
    file: z.string(),
    errors: z.array(IssueSchema),
    warnings: z.array(IssueSchema),
});
export const ReportSchema = z.object({
    manifest: SectionSchema,
    contents: z.array(SectionSchema),
});

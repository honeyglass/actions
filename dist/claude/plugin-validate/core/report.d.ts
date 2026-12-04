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
export declare const ReportSchema: z.ZodObject<{
    manifest: z.ZodObject<{
        file: z.ZodString;
        errors: z.ZodArray<z.ZodObject<{
            path: z.ZodString;
            message: z.ZodString;
            code: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
        warnings: z.ZodArray<z.ZodObject<{
            path: z.ZodString;
            message: z.ZodString;
            code: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    contents: z.ZodArray<z.ZodObject<{
        file: z.ZodString;
        errors: z.ZodArray<z.ZodObject<{
            path: z.ZodString;
            message: z.ZodString;
            code: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
        warnings: z.ZodArray<z.ZodObject<{
            path: z.ZodString;
            message: z.ZodString;
            code: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
}, z.core.$strip>;

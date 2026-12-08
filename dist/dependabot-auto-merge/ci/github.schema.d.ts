/**
 * The schemas of what the program reads from GitHub: the event file and the API's answers.
 *
 * EventSchema: the pull request event, for the fields the verdict decides by.
 * CommitsSchema: the commits of a pull request.
 * BranchRulesSchema: the rules in force on a branch, with the checks a status check rule requires.
 * RepositorySchema: a repository's default branch.
 * RulesetSchema, RulesetListSchema: a ruleset by id and name, and a repository's rulesets.
 *
 * @example const event = await parseJson(text, EventSchema)
 */
import { z } from 'zod';
export declare const EventSchema: z.ZodObject<{
    pull_request: z.ZodObject<{
        number: z.ZodNumber;
        user: z.ZodObject<{
            login: z.ZodString;
        }, z.core.$strip>;
        head: z.ZodObject<{
            sha: z.ZodString;
        }, z.core.$strip>;
        base: z.ZodObject<{
            ref: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
    repository: z.ZodObject<{
        default_branch: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strip>;
export declare const CommitsSchema: z.ZodArray<z.ZodObject<{
    sha: z.ZodString;
    author: z.ZodNullable<z.ZodObject<{
        login: z.ZodString;
    }, z.core.$strip>>;
    commit: z.ZodObject<{
        message: z.ZodString;
        verification: z.ZodObject<{
            verified: z.ZodBoolean;
        }, z.core.$strip>;
    }, z.core.$strip>;
}, z.core.$strip>>;
export declare const BranchRulesSchema: z.ZodArray<z.ZodObject<{
    type: z.ZodString;
    parameters: z.ZodOptional<z.ZodObject<{
        required_status_checks: z.ZodOptional<z.ZodArray<z.ZodObject<{
            context: z.ZodString;
        }, z.core.$strip>>>;
    }, z.core.$strip>>;
}, z.core.$strip>>;
export declare const RepositorySchema: z.ZodObject<{
    default_branch: z.ZodString;
}, z.core.$strip>;
export declare const RulesetSchema: z.ZodObject<{
    id: z.ZodNumber;
    name: z.ZodString;
}, z.core.$strip>;
export declare const RulesetListSchema: z.ZodArray<z.ZodObject<{
    id: z.ZodNumber;
    name: z.ZodString;
}, z.core.$strip>>;

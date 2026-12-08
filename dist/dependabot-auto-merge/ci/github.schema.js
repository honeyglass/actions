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
export const EventSchema = z.object({
    pull_request: z.object({
        number: z.number().int().positive(),
        user: z.object({ login: z.string() }),
        head: z.object({ sha: z.string() }),
        base: z.object({ ref: z.string() }),
    }),
    repository: z.object({ default_branch: z.string() }),
});
export const CommitsSchema = z.array(z.object({
    sha: z.string(),
    author: z.object({ login: z.string() }).nullable(),
    commit: z.object({
        message: z.string(),
        verification: z.object({ verified: z.boolean() }),
    }),
}));
export const BranchRulesSchema = z.array(z.object({
    type: z.string(),
    parameters: z
        .object({ required_status_checks: z.array(z.object({ context: z.string() })).optional() })
        .optional(),
}));
export const RepositorySchema = z.object({ default_branch: z.string() });
export const RulesetSchema = z.object({ id: z.number().int(), name: z.string() });
export const RulesetListSchema = z.array(RulesetSchema);

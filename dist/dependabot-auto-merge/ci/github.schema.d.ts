/**
 * The schemas of what the program reads from GitHub: the event file and the API's answers.
 *
 * EventSchema: the pull request event, for the fields the verdict decides by.
 * CommitsSchema, FilesSchema: the commits and the changed files of a pull request.
 * BranchRulesSchema: the rules in force on a branch, with the checks a status check rule requires.
 * CheckRunsSchema: a page of the check runs of a commit, each with its app, state and outcome, and
 * how many GitHub counts in all.
 * PullRequestsSchema, WorkflowRunsSchema: a page of the open pull requests, and of a commit's
 * workflow runs, for the fields the rerun workflow decides by; titles and texts are dropped.
 * WorkflowSchema: one workflow as GitHub names it, by its file's path and its state.
 * Event: the event as the schema leaves it.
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
            ref: z.ZodString;
            repo: z.ZodNullable<z.ZodObject<{
                full_name: z.ZodString;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        base: z.ZodObject<{
            ref: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
    repository: z.ZodObject<{
        full_name: z.ZodString;
        default_branch: z.ZodString;
    }, z.core.$strip>;
    sender: z.ZodObject<{
        login: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strip>;
export declare const FilesSchema: z.ZodArray<z.ZodObject<{
    filename: z.ZodString;
    status: z.ZodString;
}, z.core.$strip>>;
export declare const CommitsSchema: z.ZodArray<z.ZodObject<{
    sha: z.ZodString;
    author: z.ZodNullable<z.ZodObject<{
        login: z.ZodString;
    }, z.core.$strip>>;
    commit: z.ZodObject<{
        verification: z.ZodObject<{
            verified: z.ZodBoolean;
        }, z.core.$strip>;
    }, z.core.$strip>;
    parents: z.ZodArray<z.ZodObject<{
        sha: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>>;
export declare const BranchRulesSchema: z.ZodArray<z.ZodObject<{
    type: z.ZodString;
    parameters: z.ZodOptional<z.ZodObject<{
        required_status_checks: z.ZodOptional<z.ZodArray<z.ZodObject<{
            context: z.ZodString;
        }, z.core.$strip>>>;
    }, z.core.$strip>>;
}, z.core.$strip>>;
export declare const CheckRunsSchema: z.ZodObject<{
    total_count: z.ZodNumber;
    check_runs: z.ZodArray<z.ZodObject<{
        id: z.ZodNumber;
        name: z.ZodString;
        status: z.ZodString;
        conclusion: z.ZodNullable<z.ZodString>;
        app: z.ZodNullable<z.ZodObject<{
            id: z.ZodNumber;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export declare const PullRequestsSchema: z.ZodArray<z.ZodObject<{
    user: z.ZodObject<{
        login: z.ZodString;
    }, z.core.$strip>;
    head: z.ZodObject<{
        sha: z.ZodString;
        ref: z.ZodString;
        repo: z.ZodNullable<z.ZodObject<{
            full_name: z.ZodString;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    base: z.ZodObject<{
        ref: z.ZodString;
        repo: z.ZodObject<{
            full_name: z.ZodString;
            default_branch: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
}, z.core.$strip>>;
export declare const WorkflowRunsSchema: z.ZodObject<{
    workflow_runs: z.ZodArray<z.ZodObject<{
        id: z.ZodNumber;
        head_sha: z.ZodString;
        event: z.ZodString;
        actor: z.ZodObject<{
            login: z.ZodString;
        }, z.core.$strip>;
        repository: z.ZodObject<{
            full_name: z.ZodString;
        }, z.core.$strip>;
        head_repository: z.ZodNullable<z.ZodObject<{
            full_name: z.ZodString;
        }, z.core.$strip>>;
        path: z.ZodString;
        run_attempt: z.ZodNumber;
        created_at: z.ZodISODateTime;
        run_started_at: z.ZodISODateTime;
        conclusion: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export declare const WorkflowSchema: z.ZodObject<{
    path: z.ZodString;
    state: z.ZodString;
}, z.core.$strip>;
export type Event = z.output<typeof EventSchema>;

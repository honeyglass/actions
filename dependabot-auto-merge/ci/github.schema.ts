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

export const EventSchema = z.object({
  pull_request: z.object({
    number: z.number().int().positive(),
    user: z.object({ login: z.string() }),
    head: z.object({
      sha: z.string().regex(/^[0-9a-f]{40}$/),
      ref: z.string(),
      repo: z.object({ full_name: z.string() }).nullable(),
    }),
    base: z.object({ ref: z.string() }),
  }),
  repository: z.object({ full_name: z.string(), default_branch: z.string() }),
  sender: z.object({ login: z.string() }),
});

export const FilesSchema = z.array(z.object({ filename: z.string(), status: z.string() }));

export const CommitsSchema = z.array(
  z.object({
    sha: z.string(),
    author: z.object({ login: z.string() }).nullable(),
    commit: z.object({ verification: z.object({ verified: z.boolean() }) }),
    parents: z.array(z.object({ sha: z.string() })),
  }),
);

export const BranchRulesSchema = z.array(
  z.object({
    type: z.string(),
    parameters: z
      .object({ required_status_checks: z.array(z.object({ context: z.string() })).optional() })
      .optional(),
  }),
);

export const CheckRunsSchema = z.object({
  total_count: z.number().int(),
  check_runs: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      status: z.string(),
      conclusion: z.string().nullable(),
      app: z.object({ id: z.number().int() }).nullable(),
    }),
  ),
});

export const PullRequestsSchema = z.array(
  z.object({
    user: z.object({ login: z.string() }),
    head: z.object({
      sha: z.string().regex(/^[0-9a-f]{40}$/),
      ref: z.string(),
      repo: z.object({ full_name: z.string() }).nullable(),
    }),
    base: z.object({
      ref: z.string(),
      repo: z.object({ full_name: z.string(), default_branch: z.string() }),
    }),
  }),
);

export const WorkflowRunsSchema = z.object({
  workflow_runs: z.array(
    z.object({
      id: z.number().int().positive(),
      head_sha: z.string().regex(/^[0-9a-f]{40}$/),
      event: z.string(),
      actor: z.object({ login: z.string() }),
      repository: z.object({ full_name: z.string() }),
      head_repository: z.object({ full_name: z.string() }).nullable(),
      path: z.string(),
      run_attempt: z.number().int().positive(),
      created_at: z.iso.datetime(),
      run_started_at: z.iso.datetime(),
      conclusion: z.string().nullable(),
    }),
  ),
});

// The state is any text, so one GitHub's list does not hold refuses by the check's own text.
export const WorkflowSchema = z.object({ path: z.string(), state: z.string() });

export type Event = z.output<typeof EventSchema>;

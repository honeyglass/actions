/**
 * The finding a scheduled job runs: which runs of Dependabot's open pull requests to re-run.
 *
 * found: the runs to re-run, read from GitHub with the job's read-only token, or a refusal.
 *
 * The release age is the minimumReleaseAge the supply check allows for the repository, so the two
 * cannot part.
 *
 * Before any list it reads the repository's visibility, which the scheduled event that starts the
 * job does not carry, and GitHub's record of each workflow template's name, and refuses unless the
 * records fit that visibility, so a private repository made public re-runs nothing until its
 * files fit. A record can stay active for a file the default branch no longer holds, which the
 * supply check sees. A public repository's job holds Metadata: read alone, which GitHub's docs mark
 * as enough for both lists; a private one's holds actions: read and pull-requests: read. A read
 * GitHub refuses for the person keeps its refusal's next, and gains these rights as a condition in
 * a private repository alone.
 *
 * @example const reruns = await found(api, 'honeyglass/oriko', Date.now())
 */
import { isRefusal, quoted } from '@honeyglass/utils/ts';
import { z } from 'zod';
import { EXCEPTIONS, TEMPLATE, widened } from "../../supply-check/core/template.js";
import { WORKFLOWS } from "../../supply-check/core/workflows.js";
import { headsOf, rerunsOf, workflowsFault } from "../core/reruns.js";
import { requested, requestedOrMissing, STEP } from "./github.js";
import { PullRequestsSchema, WorkflowRunsSchema, WorkflowSchema } from "./github.schema.js";
// GitHub lists at most this many entries on one page.
const PAGE = 100;
// GitHub's list of a commit's runs answers at most 1000; a tenth full page may hold more.
const PAGES = 10;
// The one field of the repository the finding needs, which the token reads with Metadata: read;
// its value is judged by the finding, so a missing one refuses as any other.
const VisibilitySchema = z.object({ visibility: z.unknown().optional() });
/**
 * The runs to re-run among the pull request runs of Dependabot's open pull requests.
 *
 * @param api - the base URL and the job's token
 * @param repository - the repository as owner/name
 * @param now - the time in milliseconds since the epoch
 * @returns the ids of the runs to re-run, or the refusal
 */
export const found = async (api, repository, now) => {
    const age = widened(TEMPLATE.settings, EXCEPTIONS.get(repository) ?? {})['minimumReleaseAge'];
    if (typeof age !== 'number' || Number.isInteger(age) === false || age <= 0)
        return ageRefusal(age);
    const visibility = await visibilityOf(api, repository);
    if (isRefusal(visibility))
        return visibility;
    const workflows = await workflowsOf(api, repository, visibility);
    if (isRefusal(workflows))
        return workflows;
    const fault = workflowsFault(repository, visibility, workflows);
    if (fault !== undefined)
        return workflowsRefusal(fault);
    const pullRequests = await pullRequestsOf(api, repository, visibility);
    if (isRefusal(pullRequests))
        return pullRequests;
    const runs = [];
    for (const head of headsOf(pullRequests)) {
        const headRuns = await runsOf(api, repository, visibility, head);
        if (isRefusal(headRuns))
            return headRuns;
        runs.push(...headRuns);
    }
    return rerunsOf(pullRequests, runs, now, age);
};
// The visibility GitHub names for the repository, public or private, or the refusal of any other.
const visibilityOf = async (api, repository) => {
    const shown = await requested(api, 'GET', `/repos/${repository}`, VisibilitySchema);
    if (isRefusal(shown))
        return shown;
    const { visibility } = shown;
    if (visibility === 'public' || visibility === 'private')
        return visibility;
    const text = typeof visibility === 'string' ? visibility : String(JSON.stringify(visibility));
    const named = visibility === undefined ? 'no visibility' : `the visibility ${quoted(text)}`;
    return workflowsRefusal(`GitHub names ${named} for ${repository}, and the Dependabot workflows are those of a public or a private repository`);
};
// GitHub's record of each workflow template's name, either visibility's, undefined for a 404. A
// read GitHub refuses for the person gains the rights of a private repository's job, as a list's.
const workflowsOf = async (api, repository, visibility) => {
    const workflows = new Map();
    for (const name of new Set(Object.values(WORKFLOWS).flat())) {
        const path = `/repos/${repository}/actions/workflows/${name}`;
        const workflow = await requestedOrMissing(api, path, WorkflowSchema);
        if (isRefusal(workflow))
            return workflow.kind === 'ask' ? rightsRefusal(visibility, workflow) : workflow;
        workflows.set(name, workflow);
    }
    return workflows;
};
// The repository's open pull requests as the finding reads them.
const pullRequestsOf = async (api, repository, visibility) => {
    const path = `/repos/${repository}/pulls?state=open&per_page=${PAGE}`;
    const pullRequests = await pagesOf(api, visibility, path, PullRequestsSchema, answer => answer);
    if (isRefusal(pullRequests))
        return pullRequests;
    return pullRequests.map(({ user, head, base }) => ({
        author: user.login,
        base: base.ref,
        head: head.sha,
        headBranch: head.ref,
        repository: base.repo.full_name,
        headRepository: head.repo?.full_name ?? null,
        defaultBranch: base.repo.default_branch,
    }));
};
// The runs a pull request event started on the commit, each with its newest attempt.
const runsOf = async (api, repository, visibility, head) => {
    const path = `/repos/${repository}/actions/runs?head_sha=${head}&event=pull_request&per_page=${PAGE}`;
    const runs = await pagesOf(api, visibility, path, WorkflowRunsSchema, answer => answer.workflow_runs);
    if (isRefusal(runs))
        return runs;
    return runs.map(run => ({
        id: run.id,
        head: run.head_sha,
        event: run.event,
        actor: run.actor.login,
        repository: run.repository.full_name,
        headRepository: run.head_repository?.full_name ?? null,
        path: run.path,
        attempt: run.run_attempt,
        createdAt: Date.parse(run.created_at),
        startedAt: Date.parse(run.run_started_at),
        conclusion: run.conclusion,
    }));
};
// Every entry of a list GitHub answers page by page, up to PAGES pages; a list that fills the last
// page may hold more, and is refused.
const pagesOf = async (api, visibility, path, schema, entriesOf) => {
    const entries = [];
    for (let page = 1; page <= PAGES; page += 1) {
        const answer = await requested(api, 'GET', `${path}&page=${page}`, schema);
        if (isRefusal(answer))
            return answer.kind === 'ask' ? rightsRefusal(visibility, answer) : answer;
        const listed = entriesOf(answer);
        entries.push(...listed);
        if (listed.length < PAGE)
            return entries;
    }
    return {
        kind: 'ask',
        step: STEP,
        reason: `GitHub listed more than ${PAGE * PAGES} entries for ${path}`,
        next: `ask the person to re-run the failed runs of Dependabot's open pull requests by hand, as find-reruns reads at most ${PAGE * PAGES} entries of a list`,
        state: 'Nothing was re-run.',
    };
};
// The refusal of a read GitHub refused for the person, a list or a workflow's record, its own next
// kept: only in a private repository does it gain the two rights, as a condition, so no text sends
// a public repository to a right its job does not need, and an answer such as a rate limit loses
// nothing.
const rightsRefusal = (visibility, refusal) => {
    if (visibility === 'public')
        return refusal;
    return {
        ...refusal,
        next: `${refusal.next}; if a right is missing, give the find job permissions: actions: read and pull-requests: read, which a private repository needs, as dependabot-auto-merge's README shows`,
    };
};
// The person's to fix: GitHub's records of the Dependabot workflows do not fit the visibility.
const workflowsRefusal = (reason) => ({
    kind: 'ask',
    step: STEP,
    reason,
    next: "ask the person to make the repository's Dependabot workflows fit, as the reason says; the daily run re-runs nothing until they do",
    state: 'Nothing was re-run.',
});
// The maintainer's to fix: the supply check's template or exceptions hold no release age.
const ageRefusal = (age) => ({
    kind: 'bug',
    step: STEP,
    reason: `the supply check allows minimumReleaseAge ${String(age)}, not a whole number of minutes`,
    next: 'tell the person, who reports it at honeyglass/actions',
    state: 'Nothing was re-run.',
});

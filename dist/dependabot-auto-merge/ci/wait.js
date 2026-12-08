/**
 * The wait for the required checks of the pull request's head commit, before the merge.
 *
 * Timing: how often the wait asks GitHub, and how long it waits in all.
 * waited: passed, or failed with its reason, once each required check finished; or a refusal.
 *
 * GitHub's auto-merge never uses the merge app's bypass of 'main: only the person', so the step
 * waits for the checks itself and merges through the API, which does use it.
 *
 * @example const state = await waited(api, 'honeyglass/oriko', event, { intervalMs: 30_000, timeoutMs: 1_800_000 })
 */
import { setTimeout as sleep } from 'node:timers/promises';
import { isRefusal } from '@honeyglass/utils/ts';
import { checksStateOf } from "../core/checks.js";
import { requested, STEP } from "./github.js";
import { CheckRunsSchema } from "./github.schema.js";
import { requiredChecksOf } from "./rules.js";
/**
 * Asks GitHub for the head commit's check runs until every required check finished or one failed.
 *
 * A wait that runs out of time is a refusal, so the job fails and nothing merges.
 *
 * @param api - the base URL and the job's token
 * @param repository - the repository as owner/name
 * @param event - the pull request event
 * @param timing - the interval and the limit of the wait
 * @returns passed or failed, or the refusal
 */
export const waited = async (api, repository, event, timing) => {
    const required = await requiredChecksOf(api, repository, event.pull_request.base.ref);
    if (isRefusal(required))
        return required;
    const deadline = Date.now() + timing.timeoutMs;
    for (;;) {
        const runs = await checkRunsOf(api, repository, event.pull_request.head.sha);
        if (isRefusal(runs))
            return runs;
        const state = checksStateOf(required, runs);
        if (state.state !== 'pending')
            return state;
        if (Date.now() + timing.intervalMs > deadline)
            return lateRefusal(state.waitingFor, timing);
        await sleep(timing.intervalMs);
    }
};
// The commit's newest check runs, by name, as the check reads them.
const checkRunsOf = async (api, repository, sha) => {
    const path = `/repos/${repository}/commits/${sha}/check-runs?filter=latest&per_page=100`;
    const answer = await requested(api, 'GET', path, CheckRunsSchema);
    if (isRefusal(answer))
        return answer;
    return answer.check_runs.map(({ id, name, status, conclusion, app }) => ({
        id,
        name,
        status,
        conclusion,
        appId: app?.id ?? null,
    }));
};
const lateRefusal = (waitingFor, { timeoutMs }) => ({
    kind: 'retry',
    step: STEP,
    reason: `the required checks ${waitingFor.join(', ')} did not finish within ${timeoutMs / 1000} s`,
    next: 're-run the job once the checks finished',
    state: 'Nothing was merged.',
});

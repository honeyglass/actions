/**
 * One request to GitHub's REST API, its answer checked by a schema, or a refusal that says why not.
 *
 * STEP: the step every refusal of the program names.
 * FETCH_MS: how long a request may wait for GitHub's answer.
 * requested: the answer of one request, or the refusal.
 * deleted: true once a request that answers no body took the thing away, or found it gone.
 *
 * The API's base URL comes from GITHUB_API_URL, which GitHub's runner sets, so a test can point
 * the program at a server of its own.
 *
 * @example const commits = await requested(api, 'GET', `/repos/${repository}/pulls/7/commits`, CommitsSchema)
 */
import { $try, isRefusal, parseJson } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import type { z } from 'zod';

export const STEP = 'dependabot auto-merge';

/** Thirty seconds, so an API that hangs fails the job instead of holding it. */
export const FETCH_MS = 30_000;

/** Where the API answers, and the token that authorizes the requests. */
export type Api = { url: string; token: string | undefined };

/**
 * The answer GitHub gives to `method` on `path`, checked by `schema`, or a refusal.
 *
 * A 5xx answer and a request that does not reach GitHub are the agent's to retry; any other answer
 * outside 2xx says the token or the repository's settings are wrong, which the person decides.
 *
 * @param api - the base URL and the token
 * @param method - the HTTP method
 * @param path - the path below the base URL, its values encoded by the caller
 * @param schema - the schema of the answer
 * @param body - the JSON body, for a method that sends one
 * @returns the answer, or the refusal
 */
export const requested = async <Value>(
  api: Api,
  method: string,
  path: string,
  schema: z.ZodType<Value>,
  body?: unknown,
): Promise<Value | Refusal> => {
  const url = `${api.url}${path}`;
  const answered = await answerOf(api, method, url, body);
  if (isRefusal(answered)) return answered;
  if (answered.status >= 300) return statusRefusal(method, url, answered);
  const answer = await parseJson(answered.text, schema);
  if (isRefusal(answer))
    return { ...answer, step: STEP, reason: `${method} ${url}: ${answer.reason}` };
  return answer;
};

/**
 * True once GitHub answered DELETE on `path` with 204, or with 404 or 422 for a thing already gone,
 * as when Dependabot deleted its branch first; else the refusal.
 *
 * @param api - the base URL and the token
 * @param path - the path below the base URL, its values encoded by the caller
 * @returns true, or the refusal
 */
export const deleted = async (api: Api, path: string): Promise<true | Refusal> => {
  const url = `${api.url}${path}`;
  const answered = await answerOf(api, 'DELETE', url);
  if (isRefusal(answered)) return answered;
  if (GONE.includes(answered.status)) return true;
  return statusRefusal('DELETE', url, answered);
};

// 204 for the thing taken away; 404 and 422 for one GitHub no longer holds.
const GONE = [204, 404, 422];

// GitHub's status and text for one request, or the refusal when no answer came.
const answerOf = async (
  api: Api,
  method: string,
  url: string,
  body?: unknown,
): Promise<{ status: number; text: string } | Refusal> => {
  const init = { method, headers: headersOf(api.token), signal: AbortSignal.timeout(FETCH_MS) };
  const sent = body === undefined ? init : { ...init, body: JSON.stringify(body) };
  const { data, error } = await $try(async () => {
    const response = await fetch(url, sent);
    return { status: response.status, text: await response.text() };
  });
  return error === null ? data : unreached(method, url, error);
};

// GitHub's JSON in the API version the program reads; GitHub refuses a request without a User-Agent.
const headersOf = (token: string | undefined): Record<string, string> => ({
  accept: 'application/vnd.github+json',
  'content-type': 'application/json',
  'x-github-api-version': '2022-11-28',
  'user-agent': 'honeyglass-dependabot-auto-merge',
  ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
});

const unreached = (method: string, url: string, cause: unknown): Refusal => ({
  kind: 'retry',
  step: STEP,
  reason: `${method} ${url} did not reach GitHub or got no answer within ${FETCH_MS / 1000} s`,
  next: 're-run the job in a few minutes',
  cause,
});

const statusRefusal = (
  method: string,
  url: string,
  { status, text }: { status: number; text: string },
): Refusal => {
  const reason = `GitHub answered ${status} to ${method} ${url}`;
  if (status >= 500)
    return {
      kind: 'retry',
      step: STEP,
      reason,
      next: 're-run the job in a few minutes',
      cause: text,
    };
  return {
    kind: 'ask',
    step: STEP,
    reason,
    next: "ask the person to check the token's permissions and the repository's settings",
    cause: text,
  };
};

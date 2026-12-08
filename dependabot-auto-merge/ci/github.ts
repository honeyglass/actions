/**
 * One request to GitHub's REST API, its answer checked by a schema, or a refusal that says why not.
 *
 * STEP: the step every refusal of the program dependabot-auto-merge names.
 * FETCH_MS: how long a request may wait for GitHub's answer.
 * apiOf: the API's base URL and the token from the environment, or a refusal.
 * requested: the answer of one request, or the refusal.
 *
 * The API's base URL comes from GITHUB_API_URL, which GitHub's runner sets, so a test can point
 * the program at a server of its own. The program organization makes its requests through it too,
 * and each refusal names the step of the program that asked.
 *
 * @example const commits = await requested(api, 'GET', `/repos/${repository}/pulls/7/commits`, CommitsSchema)
 */
import { $try, isRefusal, parseJson, quoted } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import type { z } from 'zod';

export const STEP = 'dependabot auto-merge';

/** Thirty seconds, so an API that hangs fails the job instead of holding it. */
export const FETCH_MS = 30_000;

const GITHUB_API = 'https://api.github.com';
// The token goes to GitHub, or to a server on this machine, as a test runs one.
const LOOPBACK = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;

/** Where the API answers, the token that authorizes the requests, and the step a refusal names. */
export type Api = { url: string; token: string | undefined; step: string };

/**
 * The API's base URL and the token, or a refusal for a URL that would send the token elsewhere.
 *
 * @param env - the environment, with GITHUB_API_URL and GITHUB_TOKEN
 * @param step - the step every refusal of the program names
 * @returns the API, or the refusal
 */
export const apiOf = (env: NodeJS.ProcessEnv, step: string): Api | Refusal => {
  const url = env['GITHUB_API_URL'] ?? GITHUB_API;
  if (url === GITHUB_API || LOOPBACK.test(url)) return { url, token: env['GITHUB_TOKEN'], step };
  return {
    kind: 'ask',
    step,
    reason: `GITHUB_API_URL is ${quoted(url)}, and the token goes only to ${GITHUB_API}`,
    next: 'ask the person why GITHUB_API_URL names another server',
  };
};

/**
 * The answer GitHub gives to `method` on `path`, checked by `schema`, or a refusal.
 *
 * A 5xx answer and a request that does not reach GitHub are the agent's to retry; any other answer
 * outside 2xx says the token or the settings of the repository or organization are wrong, which
 * the person decides.
 * A 204 answer has no body, which the schema reads as null.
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
  if (answered.status >= 300) return statusRefusal(api.step, method, url, answered);
  const text = answered.status === 204 ? 'null' : answered.text;
  const answer = await parseJson(text, schema);
  if (isRefusal(answer))
    return { ...answer, step: api.step, reason: `${method} ${url}: ${answer.reason}` };
  return answer;
};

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
  return error === null ? data : unreached(api.step, method, url, error);
};

// GitHub's JSON in the API version the program reads; GitHub refuses a request without a User-Agent.
const headersOf = (token: string | undefined): Record<string, string> => ({
  accept: 'application/vnd.github+json',
  'content-type': 'application/json',
  'x-github-api-version': '2022-11-28',
  'user-agent': 'honeyglass-actions',
  ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
});

const unreached = (step: string, method: string, url: string, cause: unknown): Refusal => ({
  kind: 'retry',
  step,
  reason: `${method} ${url} did not reach GitHub or got no answer within ${FETCH_MS / 1000} s`,
  next: 're-run the job in a few minutes',
  cause,
});

const statusRefusal = (
  step: string,
  method: string,
  url: string,
  { status, text }: { status: number; text: string },
): Refusal => {
  const reason = `GitHub answered ${status} to ${method} ${url}`;
  if (status >= 500)
    return {
      kind: 'retry',
      step,
      reason,
      next: 're-run the job in a few minutes',
      cause: text,
    };
  return {
    kind: 'ask',
    step,
    reason,
    next: "ask the person to check the token's permissions and the settings of the repository or organization",
    cause: text,
  };
};

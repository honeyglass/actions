/**
 * One request to GitHub's REST API, its answer checked by a schema, or a refusal that says why not.
 *
 * STEP: the step every refusal of the program dependabot-auto-merge names.
 * FETCH_MS: how long a request may wait for GitHub's answer, or the npm registry's.
 * LOOPBACK: a server on this machine, which a test runs in place of GitHub or the registry.
 * apiOf: the API's base URL and the token from the environment, or a refusal.
 * requested: the answer of one request, or the refusal.
 * requestedOrMissing: the answer of one GET, undefined for a 404, or the refusal.
 * requestedText: a file's text as GitHub's raw media type serves it, or the refusal.
 * requestedTextOrMissing: the same, undefined for a 404.
 * bytesOf: an answer's body up to a number of bytes, which the npm registry's reads share.
 *
 * The API's base URL comes from GITHUB_API_URL, which GitHub's runner sets, so a test can point
 * the program at a server of its own. The program organization makes its requests through it too,
 * and each refusal names the step of the program that asked. No request follows a redirect, so the
 * token goes to the address asked alone, and only its answer counts.
 *
 * @example const commits = await requested(api, 'GET', `/repos/${repository}/pulls/7/commits`, CommitsSchema)
 */
import { $try, isRefusal, parseJson, quoted, trySync$ } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import type { z } from 'zod';
import { isLimited, resetOf } from '../../supply-check/core/github.ts';

export const STEP = 'dependabot auto-merge';

/** Thirty seconds, so an API that hangs fails the job instead of holding it. */
export const FETCH_MS = 30_000;

const GITHUB_API = 'https://api.github.com';

/**
 * A server on this machine, as a test runs one: the one place besides GitHub's API that the token
 * goes to, and besides the npm registry that the registry's reads go to.
 */
export const LOOPBACK = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;
const JSON_MEDIA = 'application/vnd.github+json';
const RAW_MEDIA = 'application/vnd.github.raw+json';
// 100 MiB, the largest file GitHub's contents API serves, with the raw media type alone
// (https://docs.github.com/en/rest/repos/contents); no answer of GitHub's is larger.
const ANSWER_BYTES = 100 * 1024 * 1024;

/** Where the API answers, the token that authorizes the requests, and the step a refusal names. */
export type Api = { url: string; token: string | undefined; step: string };

// GitHub's answer to one request: its status, its headers by their names in lower case, its body.
type Answer = { status: number; headers: Record<string, string>; bytes: Uint8Array };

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
 * A 5xx answer, a 409, an answer of GitHub's rate limit and a request that does not reach GitHub
 * are the agent's to retry; any other answer outside 2xx says the token or the settings of the
 * repository or organization are wrong, which the person decides. A redirect is such an answer,
 * not followed.
 * An answer with no body, a 204 or the 202 GitHub may send to an attach, reads as null, so the
 * schema still decides whether the caller needed one.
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
  const answered = await answerOf(api, method, url, JSON_MEDIA, body);
  if (isRefusal(answered)) return answered;
  if (answered.status >= 300) return statusRefusal(api.step, method, url, answered);
  return parsedAnswer(api.step, method, url, answered, schema);
};

/**
 * The answer GitHub gives to GET on `path`, checked by `schema`, undefined when GitHub answers 404,
 * or a refusal for every other answer, as `requested` refuses it.
 *
 * @param api - the base URL and the token
 * @param path - the path below the base URL, its values encoded by the caller
 * @param schema - the schema of the answer
 * @returns the answer, undefined for a 404, or the refusal
 */
export const requestedOrMissing = async <Value>(
  api: Api,
  path: string,
  schema: z.ZodType<Value>,
): Promise<Value | undefined | Refusal> => {
  const url = `${api.url}${path}`;
  const answered = await answerOf(api, 'GET', url, JSON_MEDIA);
  if (isRefusal(answered)) return answered;
  if (answered.status === 404) return undefined;
  if (answered.status >= 300) return statusRefusal(api.step, 'GET', url, answered);
  return parsedAnswer(api.step, 'GET', url, answered, schema);
};

// A 2xx answer's JSON checked by `schema`, an answer with no body read as null, or the refusal
// that names the request.
const parsedAnswer = async <Value>(
  step: string,
  method: string,
  url: string,
  { bytes }: { bytes: Uint8Array },
  schema: z.ZodType<Value>,
): Promise<Value | Refusal> => {
  const text = bytes.length === 0 ? 'null' : new TextDecoder().decode(bytes);
  const answer = await parseJson(text, schema);
  if (isRefusal(answer)) return { ...answer, step, reason: `${method} ${url}: ${answer.reason}` };
  return answer;
};

/**
 * The text of the file GitHub serves on `path` with the raw media type, through the same checks
 * and refusals as `requested`, or a refusal for an answer that is no UTF-8.
 *
 * @param api - the base URL and the token
 * @param path - the path below the base URL, its values encoded by the caller
 * @returns the text, or the refusal
 */
export const requestedText = async (api: Api, path: string): Promise<string | Refusal> => {
  const url = `${api.url}${path}`;
  const answered = await answerOf(api, 'GET', url, RAW_MEDIA);
  if (isRefusal(answered)) return answered;
  if (answered.status >= 300) return statusRefusal(api.step, 'GET', url, answered);
  return textAnswer(api.step, url, answered);
};

/**
 * The text of the file GitHub serves on `path` with the raw media type, undefined when GitHub
 * answers 404, or a refusal for every other answer, as `requestedText` refuses it.
 *
 * @param api - the base URL and the token
 * @param path - the path below the base URL, its values encoded by the caller
 * @returns the text, undefined for a 404, or the refusal
 */
export const requestedTextOrMissing = async (
  api: Api,
  path: string,
): Promise<string | undefined | Refusal> => {
  const url = `${api.url}${path}`;
  const answered = await answerOf(api, 'GET', url, RAW_MEDIA);
  if (isRefusal(answered)) return answered;
  if (answered.status === 404) return undefined;
  if (answered.status >= 300) return statusRefusal(api.step, 'GET', url, answered);
  return textAnswer(api.step, url, answered);
};

// A 2xx answer's body as UTF-8 text, or the refusal for one that is none.
const textAnswer = (step: string, url: string, { bytes }: { bytes: Uint8Array }) => {
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  const { data: text, error } = trySync$(() => utf8.decode(bytes));
  return error === null ? text : answerRefusal(step, `GET ${url} answered no UTF-8 text`, error);
};

// GitHub's status, headers and body for one request, or the refusal when no answer came or a
// larger one than GitHub serves.
const answerOf = async (
  api: Api,
  method: string,
  url: string,
  accept: string,
  body?: unknown,
): Promise<Answer | Refusal> => {
  // A redirect is an answer, never followed: the token goes to the address asked alone.
  const init = {
    method,
    headers: headersOf(api.token, accept),
    redirect: 'manual' as const,
    signal: AbortSignal.timeout(FETCH_MS),
  };
  const sent = body === undefined ? init : { ...init, body: JSON.stringify(body) };
  const { data, error } = await $try(async () => {
    const response = await fetch(url, sent);
    const headers = Object.fromEntries(response.headers);
    return { status: response.status, headers, bytes: await bytesOf(response, ANSWER_BYTES) };
  });
  if (error !== null) return unreached(api.step, method, url, error);
  const { status, headers, bytes } = data;
  if (bytes === undefined) {
    const reason = `${method} ${url} answered more than ${ANSWER_BYTES} bytes`;
    return answerRefusal(api.step, reason, `status ${status}`);
  }
  return { status, headers, bytes };
};

/**
 * The body's bytes, or undefined once they pass `limit`, as the rest is then not read.
 *
 * @param response - the answer whose body is read
 * @param limit - the most bytes the body may hold
 * @returns the bytes, or undefined for a larger body
 */
export const bytesOf = async (response: Response, limit: number) => {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > limit) return undefined;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

// GitHub's answer in `accept`, in the API version the program reads; GitHub refuses a request
// without a User-Agent.
const headersOf = (token: string | undefined, accept: string): Record<string, string> => ({
  accept,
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

// An answer GitHub would not give: the person looks at the file the pull request changes.
const answerRefusal = (step: string, reason: string, cause: unknown): Refusal => ({
  kind: 'ask',
  step,
  reason,
  next: 'ask the person to look at the pull request, which the check could not read whole',
  cause,
});

const statusRefusal = (
  step: string,
  method: string,
  url: string,
  { status, headers, bytes }: Answer,
): Refusal => {
  const text = new TextDecoder().decode(bytes);
  const reason = `GitHub answered ${status} to ${method} ${url}`;
  if (isLimited(status, headers))
    return {
      kind: 'retry',
      step,
      reason: `${reason}, as its limit of requests is used up`,
      next: `re-run the job ${resetOf(headers)}`,
      cause: text,
    };
  // GitHub's description documents a 302 for a contents read and a 301 for a repository read, as a
  // renamed or transferred repository answers; neither is followed with the token.
  if (status >= 300 && status < 400) {
    const location = headers['location'];
    const to = location === undefined ? '' : ` to ${quoted(location)}`;
    return {
      kind: 'ask',
      step,
      reason: `${reason}, a redirect${to} that the program does not follow with the token`,
      next:
        status === 301
          ? 'ask the person whether the repository was renamed or transferred, and to name it by its current name'
          : 'ask the person to look at the redirect, which the program does not follow with the token',
      cause: text,
    };
  }
  // GitHub answers 409 while other work on the resource is in progress, as its docs say for a code
  // security configuration, so a later run may pass.
  if (status >= 500 || status === 409)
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

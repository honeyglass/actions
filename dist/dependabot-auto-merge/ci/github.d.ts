import type { Refusal } from '@honeyglass/utils/ts';
import type { z } from 'zod';
export declare const STEP = "dependabot auto-merge";
/** Thirty seconds, so an API that hangs fails the job instead of holding it. */
export declare const FETCH_MS = 30000;
/**
 * A server on this machine, as a test runs one: the one place besides GitHub's API that the token
 * goes to, and besides the npm registry that the registry's reads go to.
 */
export declare const LOOPBACK: RegExp;
/** Where the API answers, the token that authorizes the requests, and the step a refusal names. */
export type Api = {
    url: string;
    token: string | undefined;
    step: string;
};
/**
 * The API's base URL and the token, or a refusal for a URL that would send the token elsewhere.
 *
 * @param env - the environment, with GITHUB_API_URL and GITHUB_TOKEN
 * @param step - the step every refusal of the program names
 * @returns the API, or the refusal
 */
export declare const apiOf: (env: NodeJS.ProcessEnv, step: string) => Api | Refusal;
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
export declare const requested: <Value>(api: Api, method: string, path: string, schema: z.ZodType<Value>, body?: unknown) => Promise<Value | Refusal>;
/**
 * The answer GitHub gives to GET on `path`, checked by `schema`, undefined when GitHub answers 404,
 * or a refusal for every other answer, as `requested` refuses it.
 *
 * @param api - the base URL and the token
 * @param path - the path below the base URL, its values encoded by the caller
 * @param schema - the schema of the answer
 * @returns the answer, undefined for a 404, or the refusal
 */
export declare const requestedOrMissing: <Value>(api: Api, path: string, schema: z.ZodType<Value>) => Promise<Value | undefined | Refusal>;
/**
 * The text of the file GitHub serves on `path` with the raw media type, through the same checks
 * and refusals as `requested`, or a refusal for an answer that is no UTF-8.
 *
 * @param api - the base URL and the token
 * @param path - the path below the base URL, its values encoded by the caller
 * @returns the text, or the refusal
 */
export declare const requestedText: (api: Api, path: string) => Promise<string | Refusal>;
/**
 * The text of the file GitHub serves on `path` with the raw media type, undefined when GitHub
 * answers 404, or a refusal for every other answer, as `requestedText` refuses it.
 *
 * @param api - the base URL and the token
 * @param path - the path below the base URL, its values encoded by the caller
 * @returns the text, undefined for a 404, or the refusal
 */
export declare const requestedTextOrMissing: (api: Api, path: string) => Promise<string | undefined | Refusal>;
/**
 * The body's bytes, or undefined once they pass `limit`, as the rest is then not read.
 *
 * @param response - the answer whose body is read
 * @param limit - the most bytes the body may hold
 * @returns the bytes, or undefined for a larger body
 */
export declare const bytesOf: (response: Response, limit: number) => Promise<Buffer<ArrayBuffer> | undefined>;

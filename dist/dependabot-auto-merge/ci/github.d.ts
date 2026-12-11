import type { Refusal } from '@honeyglass/utils/ts';
import type { z } from 'zod';
export declare const STEP = "dependabot auto-merge";
/** Thirty seconds, so an API that hangs fails the job instead of holding it. */
export declare const FETCH_MS = 30000;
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
 * A 5xx answer, a 409 and a request that does not reach GitHub are the agent's to retry; any other
 * answer outside 2xx says the token or the settings of the repository or organization are wrong,
 * which the person decides.
 * A 204 answer has no body, which the schema reads as null.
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
 * The text of the file GitHub serves on `path` with the raw media type, through the same checks
 * and refusals as `requested`, or a refusal for an answer that is no UTF-8.
 *
 * @param api - the base URL and the token
 * @param path - the path below the base URL, its values encoded by the caller
 * @returns the text, or the refusal
 */
export declare const requestedText: (api: Api, path: string) => Promise<string | Refusal>;

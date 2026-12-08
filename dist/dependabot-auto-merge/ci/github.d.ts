import type { Refusal } from '@honeyglass/utils/ts';
import type { z } from 'zod';
export declare const STEP = "dependabot auto-merge";
/** Thirty seconds, so an API that hangs fails the job instead of holding it. */
export declare const FETCH_MS = 30000;
/** Where the API answers, and the token that authorizes the requests. */
export type Api = {
    url: string;
    token: string | undefined;
};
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
export declare const requested: <Value>(api: Api, method: string, path: string, schema: z.ZodType<Value>, body?: unknown) => Promise<Value | Refusal>;
/**
 * True once GitHub answered DELETE on `path` with 204, or with 404 or 422 for a thing already gone,
 * as when Dependabot deleted its branch first; else the refusal.
 *
 * @param api - the base URL and the token
 * @param path - the path below the base URL, its values encoded by the caller
 * @returns true, or the refusal
 */
export declare const deleted: (api: Api, path: string) => Promise<true | Refusal>;

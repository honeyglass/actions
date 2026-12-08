import type { Refusal } from '@honeyglass/utils/ts';
import type { Api } from '../../dependabot-auto-merge/ci/github.ts';
/**
 * Writes the workflow token's rights, then requires every action pinned by a full commit sha.
 *
 * It reads the Actions permissions before its first write, so a read that fails changes nothing
 * here. A refusal stops at the step that failed and names, as its state, every setting written
 * before, the ones of earlier steps included.
 *
 * @param api - the base URL and a token of an admin of the organization
 * @param organization - the organization's login
 * @param written - the lines of the settings earlier steps wrote
 * @returns one line per setting this step wrote, or the refusal
 */
export declare const setUpPermissions: (api: Api, organization: string, written: readonly string[]) => Promise<string[] | Refusal>;

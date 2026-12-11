import type { Refusal } from '@honeyglass/utils/ts';
import type { Api } from '../../dependabot-auto-merge/ci/github.ts';
/**
 * Creates or updates the configuration by its name, then makes it the default for every new
 * repository.
 *
 * Only two states of the list go on: no configuration of the name, or one of the organization's
 * own. Any other, such as two of the name, is the person's to clear. A list without exactly one
 * configuration of GitHub's, or a field GitHub recommended does not show that GitHub does not
 * document as returned only with access, is the person's to look at before any write. A
 * configuration GitHub holds with a field other than sent, or without a required one, is not made
 * the default. A refusal stops at the step that failed and names, as its state, every setting
 * written before, the ones of earlier steps included.
 *
 * @param api - the base URL and a token of an admin of the organization
 * @param organization - the organization's login
 * @param written - the lines of the settings earlier steps wrote
 * @returns one line per setting this step wrote, or the refusal
 */
export declare const setUpConfiguration: (api: Api, organization: string, written: readonly string[]) => Promise<string[] | Refusal>;

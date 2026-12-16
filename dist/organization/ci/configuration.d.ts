import type { Refusal } from '@honeyglass/utils/ts';
import type { Api } from '../../dependabot-auto-merge/ci/github.ts';
import type { Timing } from '../../dependabot-auto-merge/ci/wait.ts';
/**
 * Creates or updates both configurations by their names, makes each the default for its
 * repositories, and attaches the public one to every public repository.
 *
 * Only two states of the list go on for each name: no configuration of the name, or one of the
 * organization's own. Any other, such as two of the name, is the person's to clear. A list without
 * exactly one configuration of GitHub's, or a field GitHub recommended does not show that GitHub
 * does not document as returned only with access, is the person's to look at before any write. A
 * configuration GitHub holds with a field other than sent, or without a required one, stops setup
 * before any default. The defaults must read back as exactly the two set, and a refusal after the
 * first default sets back a default of the first that covered public repositories. The public
 * configuration must stand enforced in every public repository within the time limit, and each
 * public repository must show secret scanning, its generic patterns and push protection enabled.
 * Before its first write, after an update that changed a configuration and after each attachment,
 * setup waits until GitHub applies neither configuration, for at most the time limit each. A
 * refusal stops at the step that failed and names, as its state, every setting written before, the
 * ones of earlier steps included.
 *
 * @param api - the base URL and a token of an admin of the organization
 * @param organization - the organization's login
 * @param written - the lines of the settings earlier steps wrote
 * @param timing - how often setup reads the attachments, and how long it waits each time
 * @returns one line per setting this step wrote, or the refusal
 */
export declare const setUpConfiguration: (api: Api, organization: string, written: readonly string[], timing: Timing) => Promise<string[] | Refusal>;

/**
 * The organization's settings of GitHub Actions: the workflow token's rights and pinning by sha.
 *
 * setUpPermissions: the settings written, one line each, or a refusal.
 *
 * GitHub's docs do not say whether the PUT of the Actions permissions keeps a field it leaves out,
 * so it sends back what GitHub holds, sha pinning aside: which repositories run Actions and which
 * actions they may use stay as the person set them.
 *
 * @example const lines = await setUpPermissions(api, 'honeyglass')
 */
import { isRefusal } from '@honeyglass/utils/ts';
import type { Refusal } from '@honeyglass/utils/ts';
import { z } from 'zod';
import { requested } from '../../dependabot-auto-merge/ci/github.ts';
import type { Api } from '../../dependabot-auto-merge/ci/github.ts';
import { stateOf } from './setup.ts';

/**
 * A workflow's token reads only, unless its file asks for more, and opens or approves no pull
 * request, so a pull request comes from the person or from an app the person installed.
 */
const WORKFLOW_PERMISSIONS = {
  default_workflow_permissions: 'read',
  can_approve_pull_request_reviews: false,
};

// What GitHub holds beside sha pinning; a key the schema does not name, such as a URL, is dropped.
const PermissionsSchema = z.object({
  enabled_repositories: z.string(),
  allowed_actions: z.string().optional(),
});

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
export const setUpPermissions = async (
  api: Api,
  organization: string,
  written: readonly string[],
): Promise<string[] | Refusal> => {
  const path = `/orgs/${organization}/actions/permissions`;
  const current = await requested(api, 'GET', path, PermissionsSchema);
  if (isRefusal(current)) return { ...current, state: stateOf(written) };
  const writes = [
    {
      path: `${path}/workflow`,
      body: WORKFLOW_PERMISSIONS,
      line: `${organization}: workflow token read, pull requests by GitHub Actions off`,
    },
    {
      path,
      body: { ...current, sha_pinning_required: true },
      line: `${organization}: actions pinned by commit sha required`,
    },
  ];
  const lines: string[] = [];
  for (const write of writes) {
    const saved = await requested(api, 'PUT', write.path, z.null(), write.body);
    if (isRefusal(saved)) return { ...saved, state: stateOf([...written, ...lines]) };
    lines.push(write.line);
  }
  return lines;
};

/** GitHub's bypass of the role OrganizationAdmin; its actor id stands for the role, not a user. */
export const ORGANIZATION_ADMIN = {
    actor_id: 1,
    actor_type: 'OrganizationAdmin',
    bypass_mode: 'always',
};
const EVERY_REPOSITORY = { include: ['~ALL'], exclude: [] };
/**
 * The ruleset 'main: only the person', with the merge app as a bypass for pull requests only,
 * the ruleset 'tags: only the person', which no app bypasses, and the ruleset
 * 'dependabot: only Dependabot', which Dependabot alone bypasses.
 *
 * @param appIds - the GitHub App ids: merge, the merge app's; dependabot, Dependabot's
 * @returns the three rulesets, in this order
 */
export const rulesetsOf = (appIds) => [
    {
        name: 'main: only the person',
        target: 'branch',
        enforcement: 'active',
        conditions: {
            ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] },
            repository_name: EVERY_REPOSITORY,
        },
        rules: [{ type: 'update' }, { type: 'deletion' }, { type: 'non_fast_forward' }],
        bypass_actors: [
            ORGANIZATION_ADMIN,
            { actor_id: appIds.merge, actor_type: 'Integration', bypass_mode: 'pull_request' },
        ],
    },
    // A tag names a commit that someone may run, so no one but the person creates, moves or
    // deletes one.
    {
        name: 'tags: only the person',
        target: 'tag',
        enforcement: 'active',
        conditions: {
            ref_name: { include: ['~ALL'], exclude: [] },
            repository_name: EVERY_REPOSITORY,
        },
        rules: [{ type: 'creation' }, { type: 'update' }, { type: 'deletion' }],
        bypass_actors: [ORGANIZATION_ADMIN],
    },
    // dependabot-auto-merge merges a pull request only when its one commit is Dependabot's, so no one
    // else, the person included, creates or pushes to a branch under dependabot/. Deleting one stays
    // open, as the merge app deletes the branch after the merge and holds no bypass here, which would
    // let it push too.
    {
        name: 'dependabot: only Dependabot',
        target: 'branch',
        enforcement: 'active',
        conditions: {
            ref_name: { include: ['refs/heads/dependabot/**/*'], exclude: [] },
            repository_name: EVERY_REPOSITORY,
        },
        rules: [{ type: 'creation' }, { type: 'update' }],
        bypass_actors: [
            { actor_id: appIds.dependabot, actor_type: 'Integration', bypass_mode: 'always' },
        ],
    },
];

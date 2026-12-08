/** GitHub's bypass of the role OrganizationAdmin; its actor id stands for the role, not a user. */
export const ORGANIZATION_ADMIN = {
    actor_id: 1,
    actor_type: 'OrganizationAdmin',
    bypass_mode: 'always',
};
const EVERY_REPOSITORY = { include: ['~ALL'], exclude: [] };
/**
 * The ruleset 'main: only the person', with the merge app as a bypass for pull requests only,
 * and the ruleset 'tags: only the person', which no app bypasses.
 *
 * @param appId - the merge app's id
 * @returns both rulesets
 */
export const rulesetsOf = (appId) => [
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
            { actor_id: appId, actor_type: 'Integration', bypass_mode: 'pull_request' },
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
];

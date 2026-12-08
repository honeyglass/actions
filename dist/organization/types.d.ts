/**
 * The public types of the rulesets: a ruleset's body as GitHub's API takes it.
 *
 * Ruleset: the body of a ruleset of an organization or of a repository.
 *
 * @example import type { Ruleset } from '@honeyglass/actions/organization'
 */
/**
 * A ruleset's body: its name, whether it targets branches or tags, which refs and, in an
 * organization's ruleset, which repositories it covers, its rules, and who may bypass them.
 */
export type Ruleset = {
    name: string;
    target: 'branch' | 'tag';
    enforcement: 'active';
    conditions: {
        ref_name: {
            include: string[];
            exclude: string[];
        };
        repository_name?: {
            include: string[];
            exclude: string[];
        };
    };
    rules: {
        type: string;
        parameters?: Record<string, unknown>;
    }[];
    bypass_actors: {
        actor_id: number;
        actor_type: string;
        bypass_mode: string;
    }[];
};

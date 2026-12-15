#!/usr/bin/env bash
# @file rerun-active.sh
# @brief The check that the repository's rerun workflow is on, as GitHub names its state.
# @description
#   The rerun-active job runs it on each Dependabot pull request of a public repository with the
#   job's token, and no npm code: gh does the one request. GitHub disables a scheduled workflow
#   after 60 days without activity in a public repository alone, and the workflow cannot report
#   that itself. A token holding Metadata: read alone read a public repository's workflow state.
#   A private repository runs no such job, as there it would need actions: read for a case the
#   60 days do not cause. PRIVATE carries the visibility the event names, an allow-list of one:
#   only false goes on to the request; true fails, naming the file to delete and no right, and
#   any other value, such as the empty one of an event without a repository, has the wrong form.
#   Both stop before any request. Only the state active passes; every other state, an answer
#   without one and a request GitHub refuses fail, naming what turns the workflow on again. The
#   state is gh's output alone, its --jq keeping the one field, and gh's notices on stderr never
#   join it. On a refused request gh's answer is only shown, never run or compared. Only the
#   workflow template .github/workflows/dependabot-rerun-active.yml of the repository runs it, as
#   WORKFLOW_REF names it.
#
#   Exit 0 when active, 1 in a private repository, for any other state or when GitHub refused, 2
#   for a value of the wrong form or another workflow.
set -euo pipefail

# @description the state of the rerun workflow, which must be active, in a public repository
# @stdout that the workflow is active
# @stderr the state, or gh's answer when GitHub refused, with the steps that turn it on; in a
#   private repository the file to delete
# @exitcode 0 active, 1 private, any other state or refused, 2 a value of the wrong form or another
#   workflow
rerun_active__main() {
  # A repository's name holds a character beside dots, as a name of dots alone is a path step that
  # climbs in the request's path.
  if ! [[ "${REPOSITORY:-}" =~ ^[A-Za-z0-9-]+/[A-Za-z0-9._-]*[A-Za-z0-9_-][A-Za-z0-9._-]*$ ]]; then
    printf 'dependabot auto-merge: REPOSITORY has the wrong form; no workflow was read\n' >&2
    return 2
  fi
  # WORKFLOW_REF, which action.yml passes from github.workflow_ref, must name the workflow
  # template that alone runs this action, in the repository the job runs in, at any ref.
  local own='dependabot-rerun-active.yml'
  if [[ "${WORKFLOW_REF:-}" != "$REPOSITORY/.github/workflows/$own@"* ]]; then
    printf 'dependabot auto-merge: only .github/workflows/%s of %s runs the rerun-active action; no workflow was read\n' \
      "$own" "$REPOSITORY" >&2
    return 2
  fi
  if [[ "${PRIVATE:-}" == true ]]; then
    printf "dependabot auto-merge: %s is private, and a private repository runs no rerun-active job, as GitHub turns its scheduled workflows off for inactivity in a public repository alone; delete .github/workflows/dependabot-rerun-active.yml, as dependabot-auto-merge's REFERENCE.md says; no workflow was read\n" \
      "$REPOSITORY" >&2
    return 1
  fi
  if [[ "${PRIVATE:-}" != false ]]; then
    printf 'dependabot auto-merge: PRIVATE has the wrong form; no workflow was read\n' >&2
    return 2
  fi
  # The file name, as dependabot-auto-merge's REFERENCE.md has each repository name the workflow.
  local workflow='dependabot-rerun.yml' state='' errors='' error='' status=0
  local enable="gh workflow enable $workflow -R $REPOSITORY"
  errors="$(mktemp)"
  state="$(gh api "repos/$REPOSITORY/actions/workflows/$workflow" --jq '.state' 2>"$errors")" ||
    status=$?
  error="$(<"$errors")"
  rm -f -- "$errors"
  if ((status != 0)); then
    printf "dependabot auto-merge: GitHub refused to show the workflow %s (gh's answer below), so failed runs of Dependabot pull requests may not be re-run; on a 403 or a 5xx re-run this job; on a 404 add .github/workflows/%s as dependabot-auto-merge's REFERENCE.md shows and turn it on with: %s, then re-run this job\n" \
      "$workflow" "$workflow" "$enable" >&2
    [[ -z "$state" ]] || printf '%s\n' "$state" >&2
    [[ -z "$error" ]] || printf '%s\n' "$error" >&2
    return 1
  fi
  if [[ "$state" != active ]]; then
    printf "dependabot auto-merge: the workflow %s has the state '%s', not active, so no failed run of a Dependabot pull request is re-run; first turn it on with: %s, then re-run this job\n" \
      "$workflow" "$state" "$enable" >&2
    return 1
  fi
  printf 'the workflow %s is active\n' "$workflow"
}

rerun_active__main

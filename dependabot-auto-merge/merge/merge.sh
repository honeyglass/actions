#!/usr/bin/env bash
# @file merge.sh
# @brief The merge of a Dependabot pull request's head commit, then the deletion of its branch.
# @description
#   The merge job runs it with the merge app's token and no npm code: gh does both requests.
#   The merge names the head commit the check judged, so a commit pushed since never merges.
#   Only a branch under dependabot/ goes, and one GitHub no longer holds counts as gone, as
#   Dependabot deletes some branches itself.
#   Each value comes from the environment and is checked against its form before gh sees it.
#   Only the workflow template .github/workflows/dependabot-auto-merge.yml of the repository runs
#   it, as WORKFLOW_REF names it.
#
#   Exit 0 once merged, 1 when GitHub refused the merge or the deletion, 2 for a value of the
#   wrong form or another workflow.
set -euo pipefail

# @description The merge, then the branch; a value of the wrong form or another workflow stops
#   before any request.
# @exitcode 0 merged, 1 refused by GitHub, 2 a value of the wrong form or another workflow
merge__main() {
  merge__inputs_valid || return 2
  merge__workflow_allowed || return 2
  merge__merged || return 1
  merge__branch_deleted || return 1
}

# @description whether WORKFLOW_REF, which action.yml passes from github.workflow_ref, names the
#   workflow template that alone runs this action, in the repository the job runs in, at any ref
# @stderr the file that may run the action
merge__workflow_allowed() {
  local file='dependabot-auto-merge.yml'
  if [[ "${WORKFLOW_REF:-}" != "$REPOSITORY/.github/workflows/$file@"* ]]; then
    printf 'dependabot auto-merge: only .github/workflows/%s of %s runs the merge action; nothing was merged\n' \
      "$file" "$REPOSITORY" >&2
    return 1
  fi
}

# @description whether REPOSITORY, NUMBER, HEAD and BRANCH have the form GitHub gives them
# @stderr the first value of the wrong form
merge__inputs_valid() {
  # A repository's name holds a character beside dots, as a name of dots alone is a path step that
  # climbs in the request's path.
  local -a checks=(
    "REPOSITORY:^[A-Za-z0-9-]+/[A-Za-z0-9._-]*[A-Za-z0-9_-][A-Za-z0-9._-]*$"
    "NUMBER:^[1-9][0-9]{0,9}$"
    "HEAD:^[0-9a-f]{40}$"
    "BRANCH:^[A-Za-z0-9._/@+-]+$"
  )
  # git-check-ref-format forbids '..' in a ref, so a branch name GitHub gives never holds one;
  # one that does would climb out of refs/heads/ in the path of the deletion.
  if [[ "${BRANCH:-}" == *..* ]]; then
    printf 'dependabot auto-merge: BRANCH has the wrong form; nothing was merged\n' >&2
    return 1
  fi
  local check='' name='' form=''
  for check in "${checks[@]}"; do
    name="${check%%:*}" form="${check#*:}"
    if ! [[ "${!name:-}" =~ $form ]]; then
      printf 'dependabot auto-merge: %s has the wrong form; nothing was merged\n' "$name" >&2
      return 1
    fi
  done
}

# @description squashes HEAD into the base branch through GitHub's API
# @stdout the line that names the merge
# @stderr gh's answer when GitHub refused
merge__merged() {
  local answer=''
  if ! answer="$(gh api -X PUT "repos/$REPOSITORY/pulls/$NUMBER/merge" \
    -f merge_method=squash -f "sha=$HEAD" --jq '.merged' 2>&1)"; then
    printf 'dependabot auto-merge: GitHub refused the merge of %s; nothing was merged\n%s\n' \
      "$HEAD" "$answer" >&2
    return 1
  fi
  if [[ "$answer" != 'true' ]]; then
    printf 'dependabot auto-merge: GitHub answered the merge of %s without merging it\n' "$HEAD" >&2
    return 1
  fi
  printf 'merged %s\n' "$HEAD"
}

# @description deletes BRANCH when it lies under dependabot/; 404 and 422 mean it is gone already
# @stdout the line on the branch
# @stderr gh's answer when GitHub refused
merge__branch_deleted() {
  if [[ "$BRANCH" != dependabot/* ]]; then
    printf 'kept the branch %s\n' "$BRANCH"
    return 0
  fi
  local answer=''
  if answer="$(gh api -X DELETE "repos/$REPOSITORY/git/refs/heads/$BRANCH" 2>&1)" ||
    [[ "$answer" == *'(HTTP 404)'* || "$answer" == *'(HTTP 422)'* ]]; then
    printf 'deleted the branch %s\n' "$BRANCH"
    return 0
  fi
  printf 'dependabot auto-merge: GitHub refused to delete %s; the pull request was merged\n%s\n' \
    "$BRANCH" "$answer" >&2
  return 1
}

merge__main

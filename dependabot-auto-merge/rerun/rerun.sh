#!/usr/bin/env bash
# @file rerun.sh
# @brief The re-run of the runs find-reruns named, each only when it is a Dependabot pull request's.
# @description
#   The rerun job runs it with the job's token, which may re-run, and no npm code: gh does every
#   request. Each value comes from the environment and is checked against its form before gh sees
#   it. Then GitHub's own record of each run must name dependabot[bot] as its actor and
#   pull_request as its event, its commit must come from this repository, and that commit must be
#   the head of an open pull request dependabot[bot] opened against the default branch from a
#   branch under dependabot/ of this repository, as GitHub lists them now: the branches the check
#   admits, so a run an older check judged, which read no head branch, is never re-run. So a
#   re-run runs only with Dependabot's privileges, on a commit find-reruns could name, and never a
#   run of a merged pull request or of an earlier head. gh's --jq reduces
#   each answer to these facts and commit ids, so no title, branch name or text reaches the shell.
#   One run that fails this leaves every run as it is. Once each run passed, a re-run GitHub
#   refuses holds back no other: every one is asked for.
#
#   Only the workflow template .github/workflows/dependabot-rerun.yml of the repository runs it, as
#   WORKFLOW_REF names it.
#
#   Exit 0 once re-run, 1 when GitHub refused a request or a run is not a Dependabot pull
#   request's, 2 for a value of the wrong form or another workflow.
set -euo pipefail

# @description The checks of every run, then every re-run; a value of the wrong form or another
#   workflow stops before any request.
# @stderr the runs GitHub refused to re-run
# @exitcode 0 re-run, 1 refused, 2 a value of the wrong form or another workflow
rerun__main() {
  rerun__inputs_valid || return 2
  rerun__workflow_allowed || return 2
  [[ -n "${RERUN:-}${RERUN_FAILED_JOBS:-}" ]] || return 0
  local id='' refused='' heads=''
  heads="$(rerun__heads)" || return 1
  # Unquoted, so each id is a word: the form allows digits and single spaces alone.
  # shellcheck disable=SC2086
  for id in ${RERUN:-} ${RERUN_FAILED_JOBS:-}; do
    rerun__dependabots "$id" "$heads" || return 1
  done
  # shellcheck disable=SC2086
  for id in ${RERUN:-}; do
    rerun__requested "$id" rerun 're-ran the run' || refused+=" $id"
  done
  # shellcheck disable=SC2086
  for id in ${RERUN_FAILED_JOBS:-}; do
    rerun__requested "$id" rerun-failed-jobs 're-ran the failed jobs of the run' ||
      refused+=" $id"
  done
  if [[ -n "$refused" ]]; then
    printf 'dependabot auto-merge: GitHub refused to re-run the runs%s\n' "$refused" >&2
    return 1
  fi
}

# @description whether REPOSITORY, RERUN and RERUN_FAILED_JOBS have the form GitHub and
#   find-reruns give them: each list up to 100 run ids, more than Dependabot's open pull requests
#   ever start, one space between two
# @stderr the first value of the wrong form
rerun__inputs_valid() {
  local ids='^([1-9][0-9]{0,19}( [1-9][0-9]{0,19}){0,99})?$'
  # A repository's name holds a character beside dots, as a name of dots alone is a path step that
  # climbs in the request's path.
  local -a checks=(
    "REPOSITORY:^[A-Za-z0-9-]+/[A-Za-z0-9._-]*[A-Za-z0-9_-][A-Za-z0-9._-]*$"
    "RERUN:$ids"
    "RERUN_FAILED_JOBS:$ids"
  )
  local check='' name='' form=''
  for check in "${checks[@]}"; do
    name="${check%%:*}" form="${check#*:}"
    if ! [[ "${!name:-}" =~ $form ]]; then
      printf 'dependabot auto-merge: %s has the wrong form; nothing was re-run\n' "$name" >&2
      return 1
    fi
  done
}

# @description whether WORKFLOW_REF, which action.yml passes from github.workflow_ref, names the
#   workflow template that alone runs this action, in the repository the job runs in, at any ref
# @stderr the file that may run the action
rerun__workflow_allowed() {
  local file='dependabot-rerun.yml'
  if [[ "${WORKFLOW_REF:-}" != "$REPOSITORY/.github/workflows/$file@"* ]]; then
    printf 'dependabot auto-merge: only .github/workflows/%s of %s runs the rerun action; nothing was re-run\n' \
      "$file" "$REPOSITORY" >&2
    return 1
  fi
}

# @description the head commit of each open pull request dependabot[bot] opened against the
#   default branch from a branch under dependabot/ of this repository, every page of GitHub's
#   list, which the job's pull-requests: read allows
# @stdout the commit ids, one per line, each checked against its form
# @stderr gh's answer when GitHub refused, or that an answer has the wrong form
rerun__heads() {
  local answer='' head=''
  if ! answer="$(gh api --paginate "repos/$REPOSITORY/pulls?state=open&per_page=100" \
    --jq '.[] | select(.user.login == "dependabot[bot]" and .base.ref == .base.repo.default_branch and (.head.ref | startswith("dependabot/")) and .head.repo.full_name == .base.repo.full_name) | .head.sha' 2>&1)"; then
    printf 'dependabot auto-merge: GitHub refused to list the open pull requests; nothing was re-run\n%s\n' \
      "$answer" >&2
    return 1
  fi
  [[ -n "$answer" ]] || return 0
  while IFS= read -r head; do
    if ! [[ "$head" =~ ^[0-9a-f]{40}$ ]]; then
      printf 'dependabot auto-merge: GitHub listed a head that is no commit id; nothing was re-run\n' >&2
      return 1
    fi
  done <<<"$answer"
  printf '%s\n' "$answer"
}

# @description whether GitHub names dependabot[bot] as the run's actor and pull_request as its
#   event, the run's commit came from this repository, and the commit is one of the heads
# @arg $1 string the run id
# @arg $2 string the heads rerun__heads listed, one per line
# @stderr gh's answer when GitHub refused, or that the run is another's
rerun__dependabots() {
  local answer='' form='^dependabot\[bot\] pull_request true ([0-9a-f]{40})$'
  if ! answer="$(gh api "repos/$REPOSITORY/actions/runs/$1" \
    --jq '.actor.login + " " + .event + " " + (.head_repository.full_name == .repository.full_name | tostring) + " " + .head_sha' 2>&1)"; then
    printf 'dependabot auto-merge: GitHub refused to show the run %s; nothing was re-run\n%s\n' \
      "$1" "$answer" >&2
    return 1
  fi
  if ! [[ "$answer" =~ $form ]]; then
    printf 'dependabot auto-merge: the run %s is no pull_request run of dependabot[bot] on its own branch; nothing was re-run\n' \
      "$1" >&2
    return 1
  fi
  if [[ $'\n'"$2"$'\n' != *$'\n'"${BASH_REMATCH[1]}"$'\n'* ]]; then
    printf 'dependabot auto-merge: the run %s ran on no head of an open pull request of dependabot[bot]; nothing was re-run\n' \
      "$1" >&2
    return 1
  fi
}

# @description asks GitHub to re-run the run $1 through the endpoint $2
# @arg $1 string the run id
# @arg $2 string rerun or rerun-failed-jobs
# @arg $3 string the line's start
# @stdout the line that names the re-run
# @stderr gh's answer when GitHub refused
rerun__requested() {
  local answer=''
  if ! answer="$(gh api -X POST "repos/$REPOSITORY/actions/runs/$1/$2" 2>&1)"; then
    printf 'dependabot auto-merge: GitHub refused to re-run the run %s\n%s\n' "$1" "$answer" >&2
    return 1
  fi
  printf '%s %s\n' "$3" "$1"
}

rerun__main

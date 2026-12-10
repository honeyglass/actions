#!/usr/bin/env bash
# @file rerun.sh
# @brief The re-run of the runs find-reruns named, each only when it is a Dependabot pull request's.
# @description
#   The rerun job runs it with the job's token, which may re-run, and no npm code: gh does every
#   request. Each value comes from the environment and is checked against its form before gh sees
#   it. Then GitHub's own record of each run must name dependabot[bot] as its actor and
#   pull_request as its event, so a re-run runs only with Dependabot's privileges, on a pull
#   request's commit. One run that fails this leaves every run as it is. Once each run passed, a
#   re-run GitHub refuses holds back no other: every one is asked for.
#
#   Exit 0 once re-run, 1 when GitHub refused a request or a run is not a Dependabot pull
#   request's, 2 for a value of the wrong form.
set -euo pipefail

# @description The checks of every run, then every re-run; a value of the wrong form stops before
#   any request.
# @stderr the runs GitHub refused to re-run
# @exitcode 0 re-run, 1 refused, 2 a value of the wrong form
rerun__main() {
  rerun__inputs_valid || return 2
  local id='' refused=''
  # Unquoted, so each id is a word: the form allows digits and single spaces alone.
  # shellcheck disable=SC2086
  for id in ${RERUN:-} ${RERUN_FAILED_JOBS:-}; do
    rerun__dependabots "$id" || return 1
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
  local -a checks=(
    "REPOSITORY:^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$"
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

# @description whether GitHub names dependabot[bot] as the run's actor and pull_request as its event
# @arg $1 string the run id
# @stderr gh's answer when GitHub refused, or that the run is another's
rerun__dependabots() {
  local answer=''
  if ! answer="$(gh api "repos/$REPOSITORY/actions/runs/$1" \
    --jq '.actor.login + " " + .event' 2>&1)"; then
    printf 'dependabot auto-merge: GitHub refused to show the run %s; nothing was re-run\n%s\n' \
      "$1" "$answer" >&2
    return 1
  fi
  if [[ "$answer" != 'dependabot[bot] pull_request' ]]; then
    printf 'dependabot auto-merge: the run %s is no pull_request run of dependabot[bot]; nothing was re-run\n' \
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

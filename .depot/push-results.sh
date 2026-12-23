#!/usr/bin/env bash
set -euo pipefail
results=$(cd "$1" && pwd)
index_dir=$(mktemp -d)
export GIT_INDEX_FILE="$index_dir/index"
export GIT_AUTHOR_NAME=depot-ci GIT_AUTHOR_EMAIL=depot-ci@users.noreply.github.com
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL
git --work-tree="$results" add --all --force "$results"
commit=$(git commit-tree "$(git write-tree)" -m "Results of ${GITHUB_REF_NAME:-local} at $(git rev-parse HEAD)")
git push --force origin "$commit:refs/heads/depot-results"

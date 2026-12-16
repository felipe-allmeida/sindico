#!/usr/bin/env bash
# Prints the image tag deploy-azure.yml must put in production, or nothing when there is nothing to do yet.
#
# A tag asked for by hand wins. Otherwise it is always the newest commit of main, never the commit that started
# the run: images finish out of order, and GitHub keeps a single run waiting, so the run of an old commit may be
# the only one left. Without the image of the newest commit, its own run comes when the image is ready.
#
# Needs gh signed in. Reads REQUESTED_TAG and GITHUB_REPOSITORY.
set -euo pipefail

requested="${REQUESTED_TAG:-}"
if [ -n "$requested" ] && [ "$requested" != latest ]; then echo "$requested"; exit 0; fi

newest=$(gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha)
built=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/docker.yml/runs?head_sha=$newest&status=success" --jq .total_count)
if [ "$built" -gt 0 ]; then echo "sha-${newest::7}"
else echo "The images of ${newest::7}, the newest commit of main, are not ready: its own run deploys it." >&2; fi

#!/usr/bin/env bash
# Waits until an address answers as the image tag just deployed: wait-for-version.sh <address> <tag>
#
# The old container goes on answering for a while after a restart, so an answer alone proves nothing. The address
# must carry the commit its image was built from: /up on the API, /version.txt on the site. Images from before
# 15/12/2026 carry none; ALLOW_UNVERSIONED=true accepts them, for going back to one of those by hand.
set -euo pipefail

url="$1"
tag="$2"
for attempt in $(seq 1 "${ATTEMPTS:-40}"); do
  if answer=$(curl -sf -m 20 "$url"); then
    commit=$(grep -oE '[0-9a-f]{40}' <<< "$answer" | head -1 || true)
    if [ -n "$commit" ] && [ "$tag" = "sha-${commit::7}" ]; then echo "$url answers as $tag."; exit 0; fi
    if [ -z "$commit" ] && [ "${ALLOW_UNVERSIONED:-false}" = true ]; then echo "$url answers, from an image without a version."; exit 0; fi
    echo "Waiting for $tag; $url answers as ${commit:-an image without a version}."
  else
    echo "Waiting for $tag; $url does not answer."
  fi
  sleep "${PAUSE:-15}"
done
echo "$url did not answer as $tag. See the log stream of the app." >&2
exit 1

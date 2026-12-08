#!/usr/bin/env bash
# Fails when any NuGet package of the solution, direct or transitive, has a known vulnerability.
# Used by CI (api-ci.yml). The site side is `pnpm --dir web audit --audit-level high`.
set -euo pipefail

cd "$(dirname "$0")/.."
report=$(dotnet list package --vulnerable --include-transitive --format json)

found=$(jq '[.projects[].frameworks[]? | (.topLevelPackages // []) + (.transitivePackages // []) | .[]] | length' <<< "$report")
if [ "$found" -gt 0 ]; then
  jq -r '.projects[] | .path as $p | .frameworks[]? | (.topLevelPackages // []) + (.transitivePackages // []) | .[]
         | "\($p | split("/") | last): \(.id) \(.resolvedVersion) (\([.vulnerabilities[].severity] | join(", ")))"' <<< "$report" >&2
  echo "Found $found vulnerable package(s). Update them or record why one stays." >&2
  exit 1
fi
echo "No vulnerable NuGet packages."

#!/usr/bin/env bash
# Runs the .NET tests with coverage and fails when line or branch coverage drops below the minimum.
# Used by CI (api-ci.yml).
# Needs Docker for the integration tests. Report: TestResults/report/index.htm
set -euo pipefail

MIN_LINE="${MIN_LINE:-95}"
MIN_BRANCH="${MIN_BRANCH:-90}"

cd "$(dirname "$0")/.."
rm -rf TestResults

# The settings file alone already collects coverage, but only --collect loads the part of coverlet that writes the
# counts before the test process ends. Without it they are written while the process is being closed, and now and
# then part of them, or all, is lost: the tests pass and the coverage comes out too low.
dotnet test --collect "XPlat Code Coverage" --settings coverage.runsettings --results-directory TestResults "$@"
dotnet tool run reportgenerator \
  -reports:"TestResults/**/coverage.cobertura.xml" \
  -targetdir:TestResults/report \
  -reporttypes:"Html;JsonSummary;TextSummary;MarkdownSummaryGithub" \
  -verbosity:Warning

line=$(jq '.summary.linecoverage' TestResults/report/Summary.json)
branch=$(jq '.summary.branchcoverage' TestResults/report/Summary.json)
echo "Line coverage: ${line}% (minimum ${MIN_LINE}%)"
echo "Branch coverage: ${branch}% (minimum ${MIN_BRANCH}%)"

if ! jq -e --argjson l "$MIN_LINE" --argjson b "$MIN_BRANCH" \
  '.summary.linecoverage >= $l and .summary.branchcoverage >= $b' TestResults/report/Summary.json > /dev/null; then
  echo "Coverage is below the minimum. Uncovered code is listed in TestResults/report/index.htm." >&2
  exit 1
fi

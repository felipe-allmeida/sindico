#!/usr/bin/env bash
# Runs the .NET tests with coverage and fails when line or branch coverage drops below the minimum.
# Used by CI (api-ci.yml).
# Needs Docker for the integration tests. Report: TestResults/report/index.htm
set -euo pipefail

MIN_LINE="${MIN_LINE:-95}"
MIN_BRANCH="${MIN_BRANCH:-90}"

cd "$(dirname "$0")/.."
rm -rf TestResults TestDiagnostics

# About one run in ten on GitHub, a test project passes but its coverage report comes with no line covered: the
# measurement was lost, the code is as tested as before. The cause is not known (runs 49641881705 and 49434632599),
# so such a run is measured once more, and what the collector logged is kept in TestDiagnostics.
measure() {
  rm -rf TestResults
  dotnet test --settings coverage.runsettings --results-directory TestResults \
    --diag "TestDiagnostics/$1/log.txt;tracelevel=warning" "${@:2}"
}
lost() { grep -rlE --include=coverage.cobertura.xml '<coverage [^>]*lines-covered="0"' TestResults; }

measure first "$@"
if lost; then
  echo "::warning::The coverage of a test project was lost (the reports above have no line covered). Measuring again."
  measure second "$@"
  if lost; then echo "The coverage was lost twice. See TestDiagnostics." >&2; exit 1; fi
fi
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

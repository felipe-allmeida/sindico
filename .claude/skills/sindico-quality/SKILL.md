---
name: sindico-quality
description: Runs the Sindico quality gates locally, exactly as CI runs them (build with warnings as errors, .NET and site tests with minimum coverage, dependency audits, mutation testing with Stryker.NET and StrykerJS), then reports what failed, which mutants survived in the changed code and which tests are missing. Use when the user asks whether tests are good enough, whether coverage or mutation score dropped, to check quality before a commit or PR, or after changing rules in Domain, Sindico.Common, web/src/lib or web/src/api. Do not use for reviewing the change against the project rules (use sindico-review) or for checking the app in the browser (use sindico-verify).
---

# Sindico quality gates

Runs the same commands as `.github/workflows/api-ci.yml` and `web-ci.yml`, in the same order, and reports
the result. A gate that passes here passes in CI; if they ever disagree, CI is right and this skill is wrong.

## Before you start

- Work from the repository root.
- Integration tests start their own SQL Server with Docker. Check with `docker info`. Without Docker, say so and
  do not report coverage: it would be measured without the integration tests.
- On Windows a running API locks the build output. If `dotnet build` cannot copy a `.dll`, the API of this
  repository is running: stop the `api` preview server (`Claude_Browser:preview_list`, `Claude_Browser:preview_stop`) or, when it was started
  from a shell, `taskkill //F //IM Sindico.Api.exe`. Never stop a process of another project.
- On Windows the site commands run through corepack: `corepack pnpm@10.33.2 <script>` inside `web/`. Where
  `pnpm` is on the path, `pnpm --dir web <script>` is the same thing.
- The Bash tool on Windows has no `python` and may have no `jq`. `scripts/api-coverage.sh` needs `jq`; when it is
  missing, run the script's two commands by hand and read `TestResults/report/Summary.json` with `node`.

## Gates

Run them in this order and stop at the first that fails; a failing build makes the rest meaningless.
Mutation is slow, so run it last, and only on what changed unless the user asks for a full run.

| # | Gate | Command | Passes when |
|---|---|---|---|
| 1 | API build | `dotnet build -warnaserror` | 0 warnings, 0 errors |
| 2 | API tests + coverage | `scripts/api-coverage.sh` | all tests pass; lines ≥ 95%, branches ≥ 90% |
| 3 | NuGet audit | `scripts/api-dependency-audit.sh` | no package with a known vulnerability, transitive included |
| 4 | API mutation | `dotnet stryker --since:main` | score ≥ 70 (`stryker-config.json`) |
| 5 | Site types | `pnpm --dir web typecheck` | no errors |
| 6 | Site audit | `pnpm --dir web audit --audit-level high` | no high or critical vulnerability |
| 7 | Site tests + coverage | `pnpm --dir web coverage` | all tests pass; the thresholds in `web/vite.config.ts` |
| 8 | Site build | `pnpm --dir web build` | builds |
| 9 | Site mutation | `pnpm --dir web mutation` | score ≥ 70 (`web/stryker.config.mjs`, incremental) |

Skip the site gates (5–9) when nothing under `web/` changed, and the API gates (1–4) when only `web/` changed;
check with `git diff --name-only origin/main...HEAD` plus `git status --short`.

When there is no time for all of it, the quick loop is `dotnet test tests/Sindico.UnitTests`,
`dotnet test tests/Sindico.ArchitectureTests`, `dotnet test tests/Sindico.IntegrationTests`, then typecheck and
`test` in `web/`. Say in the report that coverage and mutation were not measured.

## Report

After the gates, list what the tests still let through:

1. `node .claude/skills/sindico-quality/scripts/survivors.mjs` prints the surviving mutants of the newest
   Stryker.NET run and of the site run, file by file, with the line and the change that went unnoticed.
2. For each survivor in a file changed on this branch, say which test should have caught it and write that test
   if the user asked for fixes. A survivor in code nobody changed is a note, not a task.
3. For a deeper look at the .NET tests of the changed code, use the `dotnet-test` plugin skills:
   `test-gap-analysis`, `test-anti-patterns` and `coverage-analysis` (from the Cobertura files in `TestResults/`).
   Without that plugin, read the Cobertura files yourself and list the changed lines no test reaches.

Answer in the user's language with: one line per gate (passed / failed / skipped and why), coverage and mutation
numbers next to their minimum, the survivors that matter, and what you did not run.

## Gotchas

- **Raising a number by deleting the check is not a fix.** Never lower a threshold, add an exclusion, or add
  `[ExcludeFromCodeCoverage]` to get green. If a threshold looks wrong, say so and ask.
- **Coverage without Docker is wrong, not lower.** Without the integration tests the endpoint code drops to 0%
  and the gate fails for the wrong reason.
- **Stryker.NET `--since:main` compares with the local `main`.** Work here is often committed straight to
  `main`, and then `--since:main` mutates nothing. In that case compare with the commit before the change
  (`--since:<commit>`) or run the full `dotnet stryker`, and say which one you ran.
- **Inside a git worktree `--since` mutates nothing**, with any reference: Stryker.NET looks for the changed
  files under `.git/worktrees/<name>` and its filter drops every mutant ("0 total mutants will be tested").
  `git rev-parse --git-dir` ending in `worktrees/<name>` tells you are in one. There, pass each changed file
  that is inside the `mutate` scope of `stryker-config.json` by path, one `--mutate "**/<path>/<File>.cs"` per
  file, and say so in the report. CI runs in a normal checkout and is not affected.
- **The site suite does not run beside Stryker.NET or the integration tests.** Under that load its `findBy*`
  queries time out at random. Run the site gates before or after, not during.
- **The architecture tests enforce AGENTS.md rules** (condo on every table, no module referencing another,
  clock only through `TimeProvider`, English texts, descriptive summaries). When one fails, fix the code; adding
  an exception to the test needs the user's agreement.
- **A new migration must be applied before the local API is used**, not before the tests: integration tests
  migrate their own database. `dotnet run --project src/Sindico.Api -- --migrate` updates the local one.
- **The site tests turn every part of the site on** (`web/src/test/setup.ts`), whatever `web/src/app/features.ts`
  says. Only `features.test.tsx` runs with parts off. A test that fails only in the browser is probably about that.
- **A text without a pt-BR translation fails the test that rendered it**, and a duplicated key in
  one file of the catalog (`web/src/i18n/pt-BR/<area>.ts`) fails the typecheck. A text that only the file of another
  screen translates, or one translated differently in two files, fails `web/src/test/catalog.test.ts`. Plural keys come in `_one` / `_other` pairs.
- **The audits need the network**: `dotnet list package --vulnerable` and `pnpm audit` query the registries.
  Offline, report the gate as not run, not as passed.
- **A failed StrykerJS run leaves `web/.stryker-tmp/`.** Vitest ignores it, but delete it before grepping the tree.
- **StrykerJS has no TypeScript checker here.** `tsconfigFile` in `web/stryker.config.mjs` points to a missing
  file on purpose; read the comment there before changing it.
- **String mutants are ignored on the API** (`ignore-mutations: string`) and kept on the site. Surviving
  `StringLiteral` mutants in `t('...')` calls are usually noise: the translation tests guard those texts.
- Integration tests are tagged `Category=Integration`; Stryker.NET leaves them out (too slow per mutant).

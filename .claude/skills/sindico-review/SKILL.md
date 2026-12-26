---
name: sindico-review
description: Reviews the current Sindico change against the project's own rules in AGENTS.md (condo on every table, the condo filter never off, a resident never sees a neighbour's personal data or another part's account, the system never moves money, deadlines and measurements written only by the server clock, roles granted only by the manager, no secrets, English code with pt-BR through localization, .NET-style XML docs, screens built from the design system, tests for new rules) using a reviewer with fresh context, then verifies each finding before reporting it. Use when the user asks for a review, before a commit or PR, or after a large change to a module or the site. Do not use for running tests, coverage or mutation (use sindico-quality) or for checking screens in the browser (use sindico-verify).
---

# Sindico review

A rules review, not a style review. Each rule below exists because breaking it exposes a resident, lets the
service look better than it was, or breaks what was promised to a building; the generic `/code-review` does not
know them.

## 1. Collect the change

```bash
git diff origin/main...HEAD --stat && git status --short
```

Work here is often committed straight to `main`. When the branch is `main` and nothing is ahead of
`origin/main`, review the uncommitted change (`git diff HEAD`), or the commits the user names. Read new untracked
files directly: they are not in `git diff`. If the change is empty, say so and stop.

## 2. Review with fresh eyes

Start one reviewer subagent (Agent tool) so the review is not anchored on how the code was written. Give it:
the list of changed files, the path of `AGENTS.md` and of the `AGENTS.md` of each touched module, and the checklist
below. Do **not** give it your opinion of the change. Ask it to return findings as
`file:line — rule — what is wrong — what would happen`, and "none" for each rule with nothing to report.

### Checklist

1. **Condo on every table.** A new entity implements `ITenantOwned`, or is in `GlobalEntities` of the
   architecture test with a reason. No `IgnoreQueryFilters()` outside the files the architecture test allows (rule 2 of `AGENTS.md`). A query by id still goes
   through the filter: an id of another condo answers 404, never the row.
2. **A resident does not see the neighbours.** Name, e-mail and phone leave only through `/members`, which asks
   `members:read`. Watch for them riding along in other responses (who opened a request, who answered a survey,
   who lives in a unit) and in lists a resident can read.
3. **A resident sees only the general account and the account of their own part.** Anything that lists entries,
   statements or parts applies that cut on the server.
4. **The cut is on the server, by permission.** Every endpoint has `RequirePermission`, `RequireAdmin` or an
   explicit `AllowAnonymous` with a reason. A button hidden in the site is not a rule; neither is a part turned
   off in `web/src/app/features.ts`, which hides screens and leaves the API as it is.
5. **The system never moves money.** No payment, charge, boleto, transfer or bank call. It shows statements,
   expenses and receipts.
6. **What proves a commitment is written by the server.** Response time, publication date, when a visit was
   recorded, who changed the contract: never taken from the request body, always from `TimeProvider` and the
   session. A wrong record is cancelled with a reason and stays listed; it is not edited or deleted.
7. **The contract is not retroactive for requests.** A request keeps the deadline stamped when it was opened.
   Other modules read the contract only through `IServiceTerms`.
8. **Only the manager grants team and manager roles** (`RolePermissions.CanGrant`), and only `contract:write`
   changes the contract or marks a written commitment.
9. **No secrets** in code, config, tests or `launch.json`: keys come from environment variables. No real
   person's name, phone, e-mail or amount in code, tests, seeds or docs; test addresses end in `.test`.
10. **English in the code, pt-BR through localization.** Comments, test names, logs and exception messages in
    English. API messages to people in English in code with a `.resx` translation (error code as key). Site
    texts in `t('...')` with an entry in the catalog of its screen (`web/src/i18n/pt-BR/<area>.ts`, or `<Piece>.pt-BR.ts` beside a piece of the design system; `common.ts` for what two or more screens use). Routes and ids in English. Only `docs/`,
    `README.md` and the `AGENTS.md` files are in Portuguese.
11. **XML docs in the .NET/EF Core style.** A summary says what the thing is or does ("Represents…", "Gets…",
    "Returns…"), never what someone should do; rules go in `<remarks>`.
12. **Module boundaries.** One use case = one `IEndpoint` = one file. A module does not reference another
    module; it asks through an interface declared in `Sindico.Common`. Time comes from `TimeProvider`. Names
    coming from outside are read with `EnumName.TryParse`, not `Enum.TryParse`.
13. **Status colours keep their meaning.** Green is right, yellow is attention, red is failure; the accent
    colour of the site is never a status.
14. **Tests come with rules.** A new domain rule has a unit test, and a property test in
    `tests/Sindico.UnitTests/Properties` when it holds for any input. A new endpoint has an integration test
    that includes the other condo and the role that must be refused. A new screen behaviour has a site test.
15. **Docs follow the change.** `docs/arquitetura.md`, the module's `AGENTS.md` and the vocabulary in the root
    `AGENTS.md` describe what the code now does.

16. **A screen follows the design system.** The rules are in the root `AGENTS.md` and shown, with when to use
    each piece, on the reference screen (`/design` with the site running in development; the sample of each piece is beside it,
    in `web/src/components/design-system/<piece>/<Piece>.example.tsx`). A change to the site is checked against all of them:
    - It is put together from the pieces of the design system in `web/src/components/design-system/<piece>/`: `Page` and `PageHeader`
      (or `DetailHeader`), `Card`, `List`, `EmptyState`, `StatusTag`, `Field` with `Input`/`Textarea`, `Select`, `Button`, `Icon`. Nothing a
      component already does is redone by hand inside a screen.
    - Pages, layouts, feature components and the landing page may import `Box`, `Stack`, `Typography` and `Link`
      directly from MUI. For all other MUI interface components, use an existing design-system wrapper or add one
      before using the component.
    - MUI with `sx` and the names of the theme in `web/src/theme/theme.ts`: text variants (`body1`, `title`…),
      corners (`borderRadius` 0.75, 1, 1.5, 2 or 999), palette colours (`text.secondary`, `divider`, `success.soft`…),
      screens as wide as the panel, laid out in columns (`Row`, `Split`), with a maximum width only on long text, chat bubbles and short fields. No `className` or `style` in a screen, no `fontSize`, no colour written as a hex
      or rgb, no shadow.
    - What is not taken back (remove, close, run a draw) asks with `Confirm`, in the place of its own button.
      No modal, no window over the screen, no `window.confirm`.
    - What worked is said with `Done` beside the button pressed (`useDone`), not in a banner or a toast.
    - One main (filled) action for each screen or form.
    - No blank gap: a list with nothing says so with `EmptyState` and offers the action that fills it.
    - A new shared piece is born in `web/src/components/design-system/<piece>/`, with its test, its sample and its use on
      the reference screen; a new token is added to `theme/theme.ts` and shown there too.
    - The reference screen stays out of the published site: its route and import remain behind
      `import.meta.env.DEV`.

Rules 1, 10 (accented text in code), 11 (prescriptive summaries) and 12 (module references, clock) are also
checked by the architecture tests. Those tests only see patterns, so the reviewer still reads for what they
cannot catch: Portuguese without accents, personal data passed through a response of another module, a summary
that prescribes in other words.

Rule 16 is partly checked by `web/src/test/design.test.ts` (class names and inline styles, text sizes,
hex or rgb colours, corners outside the named ones, hand-made fields and titles) and by `web/src/pages/design/DesignPage.test.tsx` (every
piece the screens use is on the reference screen). Those tests only see patterns in the code. The reviewer still reads for a
confirmation or a success notice done another way, a second main action, a blank gap, a hex colour in a
`style`, and a component copied into a screen under another shape.

## 3. Verify every finding

For each finding, open the code yourself and confirm it with evidence (the line, a test that fails, a grep,
a request against the local API). Drop what you cannot confirm; mark what is likely but unproven as such.
A finding that would only matter after an imagined future change is not a finding.

## 4. Report

In the user's language: confirmed findings first, most serious first, each with `file:line`, the rule, and the
consequence in one sentence. Then the rules checked with nothing found. Do not fix anything unless the user asks.

## Gotchas

- **Portuguese comments and log texts** slip in when writing fast, especially in `Startup/`, tests and config.
  Grep the diff for accented letters outside the places where Portuguese belongs:
  `git diff HEAD -- . ':!docs' ':!*.resx' ':!web/src/i18n/pt-BR' ':!web/src/**/*.pt-BR.ts' ':!*.md' | grep '^+' | grep -n '[áàâãéêíóôõúç]'`.
  Hits in test data ("Edifício Contrato") and in assertions that check a translation are correct.
- **Hiding instead of cutting**: a field left out of a screen but still sent by the API to a resident.
- **A setting read at the time of the question changes the past.** Visits and hirings are judged by the contract
  in force when asked, so changing a number rereads earlier months. When a change adds something like it, the
  docs must say so; when it should not happen, the value has to be stamped on the record, as requests do.
- **Partial saves**: an endpoint that validates in the middle of a loop after already changing tracked entities
  must return before `SaveChangesAsync`, so nothing of a refused request is stored.
- **Zero plural**: pt-BR treats 0 as singular unless the key says otherwise; a count that can be 0 should read
  right ("0 visitas").
- **Framework English leaking to people**: ASP.NET problem titles ("Not Found") reaching the screen. The site
  uses the API `title` only when the problem has an `error_code`.
- **A modal by another name**: a confirmation drawn as a fixed layer, a dialog element or a full-screen
  overlay is still a window over the screen. The user of this project does not want them; `Confirm` is the
  only way to ask.
- **Missing translation**: a new `Error` without an entry in its class's `.pt-BR.resx`, or a new `t('...')`
  without an entry in the catalog file of its screen. Tests catch both, but only if they ran.

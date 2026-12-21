---
name: sindico-verify
description: Starts the Sindico API and site locally and walks the real screens in the browser (sign-in by e-mail code, Início, Compromissos and the contract editor, the report of the month, the other screens of the menu, and the administrator view), as the manager and as a resident, checking that every text is in Brazilian Portuguese, each role sees only what it may and the console has no errors. Use when the user asks to see a change working, to test a screen by hand, or after changing pages, routes, translations or an endpoint the site calls. Do not use for unit tests, coverage or mutation (use sindico-quality) or for reviewing code (use sindico-review).
---

# Sindico in the browser

Proves a change works in the running app, not only in tests. The API runs on http://localhost:5081 and the
site on http://localhost:5173, which proxies `/api` to the API (`web/vite.config.ts`). The site uses the same
port as the site of the Elo project (5173), so only one of the two sites runs at a time; the API and the database
have their own ports (Elo uses 5080 and Postgres 5433).

## 1. Start

1. Database: `docker compose up -d` (SQL Server on port 1434).
2. Migrations: `dotnet run --project src/Sindico.Api -- --migrate`.
3. Servers: `Claude_Browser:preview_start` with the names in `.claude/launch.json`, `api` first, then `web`. Check
   `Claude_Browser:preview_list` before: reuse a server that is already up.
4. Wait for `GET http://localhost:5081/up` to answer `{"status":"ok",...}` before opening the site.

After a change to the API code the running API is stale: stop it, build, start it again. The site reloads by itself.

## 2. Sign in

There is no real e-mail in development: the API writes the message to its log instead.

1. Use a building that already exists in the local database when there is one. To create a test building
   (registration is open only in Development, `Onboarding:OpenRegistration`), use a new address on the reserved
   `.test` domain each time:
   ```bash
   curl -s localhost:5081/condos -H 'Content-Type: application/json' \
     -d '{"condoName":"Edifício Verificação","managerName":"Paula Teste","managerEmail":"paula.<random>@exemplo.test"}'
   ```
2. In the browser, open http://localhost:5173/app/login, follow "Receber um código por e-mail" under the password form (it
   shows only while the API sends e-mail, as it does in development), type the address and ask for the code.
3. Read the code from the API log: `Claude_Browser:preview_logs` on the `api` server with search `E-mail not sent`. The line is
   in English; the e-mail body in it is in Portuguese (`Seu código é 123456…`). Take the newest line.
4. Type the code. The site opens on Início.

The administrator is the address in `Admin:Emails` of `appsettings.Development.json`; it signs in the same way
and lands on `/admin`, above every building.

## 3. Walk the screens

Use a viewport of 1280×900 for the desktop pass and the `mobile` preset for one pass of the changed screen: the
site has to work on a phone. Reset the viewport when done. For each screen, read the page text and take a
screenshot of what changed.

As the **manager**:

- **Início** (`/`): greeting with the person's name, the building name in the header, today's date in pt-BR.
- **Compromissos** (`/commitments`): "O que foi prometido" lists the commitments of the contract; one card for
  each measured commitment in force; "Outros compromissos do contrato" with the written ones.
  - "Alterar o contrato": turn a commitment off and on, change a number, add and remove a written commitment,
    save. The list and the cards follow. Put back what you changed.
  - Mark a written commitment as kept, then take the mark back.
  - Go back one month and forward again.
- **Relatório** (`/report`): one row for each commitment in force, with "Cumprido", "Não cumprido" or "Sem o
  que medir". Check the print layout with the browser's print preview when the change touches it; say so when
  you did not.
- **The other screens of the menu**: the list is in `web/src/app/Layout.tsx`, each with its route (`/tickets`,
  `/conversations`, `/notices`, `/accounts`, `/obligations`, `/documents`, `/info`, `/areas`, `/reservations`,
  `/units`, `/people`). Open the ones the change touches; submit a form empty first (validation messages in
  Portuguese), then a valid one.

As a **resident** (add one in Pessoas with a `.test` address, then sign in as that person in a new session):

- No "Alterar o contrato", no marking buttons, no Unidades or Pessoas in the menu.
- The commitments and the report are readable. Neighbours' names and e-mails appear nowhere.

A part turned off in `web/src/app/features.ts` must not be in the menu, and opening its route goes back to
Início. Read the file to see which parts are off: the list changes. To check one of those screens, turn its
part on, check, and turn it off again before finishing.

Then `Claude_Browser:read_console_messages` with `onlyErrors: true`.

## 4. Report and stop

Tell the user, in their language, what you opened, what you did on each screen, what you saw, and anything that
looked wrong, with the screenshot. Say what you did not check. Leave the servers running when the user is
following along in the app; otherwise stop the ones you started with `Claude_Browser:preview_stop`.

## Gotchas

- **Port 5081 or 5173 already in use** means a server from another session is running; `Claude_Browser:preview_list` first,
  and do not kill a process you did not start. On 5173 it may be the site of the Elo project: ask before stopping it.
- **Login says the code is wrong** when the code came from an older request: codes are single use and only the
  latest one counts. Request again and read the newest log line.
- **Restarting the API signs the browser out** when the session cannot be renewed; sign in again.
- **Clicking by coordinate needs a screenshot of the current frame.** Prefer `Claude_Browser:find` and click by reference,
  and `Claude_Browser:get_page_text` to read a table.
- **English on screen is a bug**, except data typed by people. Look for framework text leaking through
  (`Not Found`, `Bad Request`): the site must show its own message instead.
- **Green, yellow and red keep their meaning** (right, attention, failure); the accent colour is never a status.
- **Dates** must be in Brasília time and pt-BR format (`08/12/2026`), not the machine's locale or UTC.
- **Never use real people's names, phones or e-mails.** Use `.test` addresses and invented names. Anything seen
  in a real statement or in another company's app stays out of the database and the repository.
- What you create stays in the local database. That is fine; do not drop the database to clean up, and put a
  contract you changed back the way it was.

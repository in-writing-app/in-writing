# In Writing

They said “call us”. Answer in writing.

For people who cannot or do not want to use the phone. Paste the reply that tells you to
call or book a visit: the app marks what it says, writes a letter asking for an answer in
writing, and plans what to do if nobody answers.

    npm ci
    npm run dev      # then open #/demo for sample data, no sign-up
    npm test
    npm run build

## What is and is not tested

- Tested: text rules, letters, dates, calendar file, browser storage, and the SQL
  migrations with their row level security in an in-process Postgres (PGlite).
- Tested on a deployed `preview` (2026-12-23, invented users, 75 checks): sign-up refused,
  sign-in, saving, one user cannot read or change another's cases, signed-out visitors read
  nothing, the directory returns totals only,
  sharing and deleting a case from the page. See `evidencia/prueba-en-aws.txt`.
- NOT run: the CLI's security lint (`db lint`), which needs Docker or psql 16. It is advisory:
  a deploy does not depend on it. The migrations were reviewed by hand instead.

Without `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` at build time, cases stay
in the person's browser. The analysis uses rules only; `src/core/analyser.ts` is where a model
could be added later.

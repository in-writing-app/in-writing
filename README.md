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
- NOT tested: `src/data/amplifyStore.ts` and `src/ui/Account.tsx`. No Amplify backend,
  local or deployed, has run this app yet. The PGlite tests use a stand-in for Amplify's
  `auth` schema.

Without `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` at build time, cases stay
in the person's browser. The analysis uses rules only; `src/core/analyser.ts` is where a model
could be added later.

# In Writing

**They said “call us”. Answer in writing.**

> “Please call the surgery at 8am to book. We cannot arrange appointments by email.”

If you are deaf, if you stammer, or if you cannot rely on the phone, that sentence is a closed
door between you and a doctor. In Writing helps you ask for a written way in, gives the
organisation a door it can open in one minute, and keeps a dated record of what happened.

For the AWS “Amplify Your Ideas” competition, category Social Good. Not for emergencies, and
not legal advice. Every organisation and message in the demo is invented.

## Try it in 60 seconds

Open the app at `#/demo`. No account; nothing you type is saved or sent.

1. **Read the reply.** The surgery's message is already there. “Please call” is struck out, and
   “by email” is marked as a channel they closed, not as a way to write.
2. **Look at the letter.** It quotes their own words. You choose how much to say about yourself:
   nothing, that it is an accessibility need, or your own reason.
3. **Open a door.** In *My cases*, open Thornwick Vale Surgery. Choose *Preview*, *Make the
   link*, then *See what they see*.
4. **Answer as the surgery.** Write “We have booked you for Tuesday at 10:20.” and send it.
5. **Go back to the case.** The door is open. *Contact record to print* shows the days from the
   letter to the first written answer.

Try answering “Please call us on Monday” instead: the door stays shut.

## What makes it different

- **It asks the organisation to do something, not only the person.** A chatbot can write a
  letter. It cannot give a receptionist a page to answer on, without an account, and put that
  answer into the person's case.
- **It does not mistake a closed door for an open one.** “We cannot arrange appointments by
  email” mentions email, and is not a way to write.
- **It measures.** Each case records the days until the first written answer. A promised date or
  another “please call us” does not count.
- **The reading runs on your device.** Fixed rules, in English and Spanish, with the matching
  words marked, so you can see why and correct it.

## How it is built

```
Browser (React, static files on Amplify Hosting)
  src/core/   reading rules, letters, dates, the door      no network
  src/data/   one interface, three stores: demo (memory), this browser, account
        │  publishable key + the person's session
        ▼
Amplify Gen 3 backend
  sign-in           email and password; new accounts closed in this test version
  data API          every request runs as the signed-in person
  Postgres          cases · case_events · reply_links, with row level security
        ▲
        │  two functions only, no account, no access to any table
Organisation opening a reply link
```

| Part of Amplify | What it does here |
|---|---|
| Hosting and environments | Builds and serves the site; the tests ran in a separate `preview` environment |
| Managed Postgres and migrations | The schema, limits and permissions are four SQL files in `migrations/`, applied by each deploy |
| Sign-in | Gives each request an identity that the database checks |
| Row level security | People reach only their own rows, even if they skip the page and call the API |
| Database functions | The reply link and the shared directory: narrow operations instead of open tables |
| `aws-amplify` agent skill | Used to build it: migrations, policies, client and deploy. Notes in `evidencia/` |

### The reply link

- 256 random bits. The database stores only a SHA-256 hash, so we cannot show a link again.
- One answer, 30 days, and it can be withdrawn. One open link per case.
- The organisation sees only the text the person approved in a preview. Not the letter, the
  reason, the email address or the history. Text that contains an email address, or repeats the
  saved reason word for word, is refused.
- Answers are shown as plain text; links in them are not active.
- **Nobody checks who answers.** Anyone holding the link can. The app says so on both sides.

### “Who answers in writing”

A public count needs protection too. An organisation appears only when at least 5 different
people chose to share a case. Each person counts once, results are ranges, not exact numbers,
and they are updated in weekly batches.

## Run it

```
npm ci
npm run dev      # then open #/demo
npm test
npm run build
```

Without `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` at build time there are no
accounts and no reply links outside the demo; cases stay in the person's browser.

## Tests

- **Automatic (`npm test`):** reading rules, letters, dates, calendar file, the demo and browser
  stores, and the real migrations in an in-process Postgres (PGlite): who can read what, the
  door, the limits and the directory.
- **Reading rules: 32 of 40 verdicts right** (English 14/20, Spanish 18/20), measured once, with the rules
  frozen, on invented replies written blind to the rules by a separate AI session. Twice they said “you can
  write” when that was not true. The first version got 23 of 40 on an earlier set. These are not real letters
  and no person has checked the labels: see `evaluacion/README.md`.
- **On a deployed `preview`, with invented users:** see `evidencia/prueba-en-aws.txt` (Spanish).
- **In a browser:** no sideways scrolling at 390 px, keyboard focus, text contrast (AA), and no
  movement when the person asks for reduced motion.
- **Not done:** the CLI's security lint, which needs Docker or psql 16 (the SQL was reviewed by
  hand); tests with screen reader users; tests with real organisations.

## Privacy

- **Demo:** kept in memory, gone when you close or reload the page.
- **Without an account:** cases stay in this browser, unencrypted, until you delete them.
- **With an account:** cases, letters and answers are stored in Postgres on AWS (Stockholm).
  Other users cannot read them. **Whoever runs the app can.** They are not end-to-end encrypted.
- Deleting a case deletes its history and reply links at once. Database backups can keep a copy
  for about 1 more day. If the case counted in the directory, its anonymous share of the totals
  stays until the next weekly update.
- The database keeps a technical log for 7 days, for errors, slow operations and schema changes.
  The entries we checked held no letters or email addresses. A slow operation could include some.
- No analytics, no advertising, no AI model, and no other company's scripts or fonts.

## Known limits

- The rules know common English and Spanish phrases. They miss many (see Tests); the person can correct
  the result before the letter is written.
- One person with several accounts could distort the directory. New accounts are closed for now;
  confirmed email addresses are needed before opening them.
- Someone who compares the directory from one week to the next may still learn a little.
- The app cannot make anyone answer. It makes answering easy, and keeps the dates.

## Licence

MIT. See `LICENSE`. The typeface, Atkinson Hyperlegible, comes from the `@fontsource` package
under its own licence.

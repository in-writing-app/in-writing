# In Writing

**They said “call us”. Answer in writing.**

**Open the app: <https://in-writing.amplify.app>**. No account needed.

> “Please call the surgery at 8am to book. We cannot arrange appointments by email.”

If you are deaf, if you stammer, or if you cannot rely on the phone, that sentence is a closed
door between you and a doctor. In Writing helps you ask for a written way in, gives the
organisation a door it can open in one minute, and keeps a dated record of what happened.

For the AWS “Amplify Your Ideas” competition, category Social Good. Not for emergencies, and
not legal advice. Every organisation and message in the demo is invented.

![The demo: the surgery's reply on the left; on the right, “Please call the surgery at 8am to book” struck out and “by email” marked as closed](capturas/escritorio.png)

## Try it in 60 seconds

<https://in-writing.amplify.app> opens on the demo. No account; nothing you type is saved or sent.

1. **Read the reply.** The surgery's message is already there. “Please call the surgery at 8am to book” is struck out, and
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
- **The first reading runs on your device.** Fixed rules, in English and Spanish, with the matching
  words marked, so you can see why and correct it.
- **AI is a second opinion, not the judge.** If the wording is unusual, a signed-in person can ask Amazon Nova
  Lite to read the reply again. It must quote the letter word for word, the person agrees or not, sentence by
  sentence, and it can never say “you can write to them”: we measured that, and it was wrong too often.

## How it is built

```
Browser (React, static files on Amplify Hosting)
  src/core/   reading rules, letters, dates, the door      no network
  src/data/   one interface, three stores: demo (memory), this browser, account
        │  publishable key + the person's session
        ├──► POST /api/second-reading   only when the person asks for it
        │      server/ on Amplify compute: checks the session, counts the use,
        │      calls Amazon Nova Lite on Amazon Bedrock, checks every quote
        ▼
Amplify Gen 3 backend
  sign-in           email and password; new accounts closed in this version
  data API          every request runs as the signed-in person
  Postgres          cases · case_events · reply_links, with row level security
        ▲
        │  two functions only, no account, no access to any table
Organisation opening a reply link
```

| Part of Amplify | What it does here |
|---|---|
| Hosting and environments | Builds and serves the site; the tests ran in a separate `preview` environment |
| Managed Postgres and migrations | The schema, limits and permissions are five SQL files in `migrations/`, applied by each deploy |
| Sign-in | Gives each request an identity that the database checks |
| Row level security | People reach only their own rows, even if they skip the page and call the API |
| Database functions | The reply link and the shared directory: narrow operations instead of open tables |
| Compute and the Bedrock integration | One small endpoint. Its role can call one model and nothing else in Bedrock, with no stored key |
| `aws-amplify` agent skill | Used to build it: migrations, policies, client and deploy. Notes in `evidencia/` |

### The reply link

- 256 random bits. The database stores only a SHA-256 hash, so we cannot show a link again.
- One answer, 30 days, and it can be withdrawn. One open link per case.
- The organisation sees only the text the person approved in a preview. Not the letter, the
  reason, the email address or the history. Text that contains an email address, or repeats the
  saved reason word for word, is refused.
- Answers are shown as plain text; links in them are not active.
- **Nobody checks who answers.** Anyone holding the link can. The app says so on both sides.

### The second reading

- Only with an account, and only after pressing a button that says what is sent and where: Amazon Bedrock in
  Stockholm (`eu-north-1`).
- 10 a day for each person and 100 a day for everyone, counted in Postgres before the model is called.
- The reply is treated as data. A proposal is dropped unless its quote is in the reply, word for word.
- If it fails, the person keeps what the rules found and carries on.
- In the demo nothing is sent: it shows a real answer, recorded on 24 December 2026 and labelled “Recorded response”.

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
- **Rules plus Amazon Nova Lite: 29 of 40**, on the same replies, once, agreeing with everything it proposed. That
  is worse than the rules alone: it found every demand for a voice (22 of 22, the rules 19), but said “you can
  write” 11 times when that was not true. So the app no longer uses that kind of proposal. With that change the
  same answers give 35 of 40, but we made it after seeing them, so 35 is not a test result.
- **40 public contact instructions from real organisations: 27 of 40** (English 11/20, Spanish 16/20), and 28 of 40
  with Nova. Collected from 29 organisations and labelled by an AI agent before measuring, once. Four times it
  said “you can write” when a call came first. We then fixed those four with general rules, so that set is now
  used up. It still missed a way to write in 6 of 20. These are web pages, not letters people received, and not a
  test with users: see `evaluacion/README.md`.
- **81 more real passages, from organisations not used before: 59 of 81** (English 30/46, Spanish 29/35), measured
  once, with the rules frozen and committed first. **It never said “you can write” when that was not true: 0 of 38**
  (95 % interval 0–9 %). The price is caution: it did not see a way to write in 15 of 43, most of them in English, and
  in 7 of those it said “voice only”. An AI agent collected and labelled these too:
  see `evaluacion/RESULT-7-real2-rules.md`.
- Later we tested the same rules on 78 new passages from 39 other organisations. The app got 57 right. Twice it said "you can write" when that was not true: 2 of 34 cases. Across both tests: 116 of 159 right, and 2 of 72 wrong "you can write".
- **On a deployed `preview`, with invented users:** see `evidencia/prueba-en-aws.txt` (Spanish).
- **Accessibility:** the whole demo with the keyboard only in Firefox and Safari, in Firefox also with forced high-contrast colours; and in
  Chrome focus, names, headings, text contrast (AA) and zoom to 400 %. What failed, what we fixed and what we did not
  test is in `evidencia/accesibilidad.md` (Spanish).
- **Not done:** the CLI's security lint, which needs Docker or psql 16 (the SQL was reviewed by
  hand); tests with a screen reader or with people who use one; tests of the letters and links with real organisations.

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
- **Second reading, only if you ask:** the whole reply goes through our server to Amazon Nova Lite on Amazon
  Bedrock, in Stockholm. We do not store it or write it to our logs; we keep only how many you used that day.
- No analytics, no advertising, and no other company's scripts or fonts.

## Known limits

- A reply that contains code that looks like an attack is blocked by the Amplify firewall, so it cannot be sent for
  a second reading. The person keeps what the rules found.
- The rules know common English and Spanish phrases. They miss many (see Tests); the person can correct
  the result before the letter is written.
- One person with several accounts could distort the directory. New accounts are closed for now;
  confirmed email addresses are needed before opening them.
- Someone who compares the directory from one week to the next may still learn a little.
- The app cannot make anyone answer. It makes answering easy, and keeps the dates.

## How this was made

An AI coding agent built this app under a person's direction, and its commits say so.
For privacy, the authors' names and email addresses in the commit history were replaced with “In Writing”, and
one local folder path was shortened. The dates, the order and everything else in the commits are the originals.

## Licence

MIT. See `LICENSE`. The typeface, Atkinson Hyperlegible, comes from the `@fontsource` package
under its own licence.

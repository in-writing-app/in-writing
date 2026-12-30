# How well do the rules read a reply?

Every reply here is invented, except in `real.json`, `real2.json` and `real2-dev.json`: public contact instructions from real organisations, collected
and labelled by an AI agent. Their words are not copied here; only the address, date, hash, labels and result are.

| Set | Replies | What it is | Verdict right |
|-|-|-|-|
| **`ciega.json`** | 40 | **The figure to quote.** Written blind to the rules, measured once with the rules frozen ([result](RESULT-3-blind.md)) | **32/40** |
| `ciega.json` plus Amazon Nova Lite | 40 | Once, agreeing with every proposal ([result](RESULT-4-blind-with-nova.md)) | 29/40 |
| The same, without its “you can write” proposals | 40 | Same answers, counted again after we changed the app because of them ([result](RESULT-5-after-the-change.md)) | not an evaluation (35/40) |
| **`real.json`** | 40 | **Real public web pages**, 29 organisations, labelled first, measured once ([result](RESULT-6-real-rules.md)) | **27/40** |
| `real.json` plus Amazon Nova Lite | 40 | Once, with the app's filter, agreeing with every proposal ([result](RESULT-6-real-with-nova.md)) | 28/40 |
| **`real2.json`** | 81 | **New public web pages, organisations not used before.** Labelled first, rules frozen at `reglas-congeladas-2`, measured once ([protocol](PROTOCOL-7.md), [result](RESULT-7-real2-rules.md)). It said “you can write” in **0 of the 38** with no way to write (95 % interval 0–9 %). It did not see 15 of the 43 ways to write: the letter then asks for one | **59/81** |
| `real2-dev.json` | 41 | The other passages of the same collection, used to improve the rules | not an evaluation (40/41) |
| `replies.json`, first run | 40 | Starting point, before the rules were improved ([result](RESULT-1-baseline.md)) | 23/40 |
| `development.json` | 64 | Written to improve the rules ([result](RESULT-2-development.md)) | not an evaluation |
| `replies.json`, again | 40 | Checks that nothing got worse; the rules had been corrected against these ([result](RESULT-2-regression.md)) | not an evaluation |

The rules were improved with the development set, with more phrasings tried by hand, and with the misses of the
first 40. High marks on those sets say nothing about new letters. The rules were then frozen at the local git tag
`reglas-congeladas` and measured once on `ciega.json`. That set was committed before measuring, and neither the
rules nor the labels were changed before the real pages were measured.

## The blind set: 32 of 40

- English 14 of 20, Spanish 18 of 20.
- It asked for a voice or a visit in 22 replies; the rules saw it in 19, with no false alarms in the other 18.
- It said "you can write to them" twice when that was not true (2 of 26), both in English.
- In 6 replies it said "unclear" when there was an answer.

What this does not prove: the 40 replies are invented. They were written and labelled blind to the rules by a
separate AI session, which knew the surgery example and the label definitions below. They are not real letters,
no person has checked the labels, and 40 is a small number.

## Adding Amazon Nova Lite made it worse, and what we changed

The second reading was measured once on the same 40 replies, as if the person agreed with everything it proposed.
Verdicts right went down from 32 to 29. It found all 22 demands for a voice or a visit (the rules found 19), but it
took sentences such as “we will get back to you” for a way to write: 11 false “you can write to them” out of 26.

That is the mistake that costs people most, so the app now throws those proposals away. The model can only point at
demands for a voice and at closed channels. Counted again with the same saved answers (`answers-ciega.json`), that
gives 35 of 40 and no new false “you can write”. The change was made after seeing these replies, so 35 is
an explanation, not a result: a new blind set would be needed to measure it.

## Real public instructions: 27 of 40

Passages from the contact pages of 29 surgeries, hospitals, banks, utilities and public bodies, half in English and
half in Spanish. They were chosen and labelled on 28 December 2026 before the app had read any of them, and
the labels were committed before measuring. Sites that refuse automated readers were left out.

- English 11 of 20, Spanish 16 of 20. The blind invented set gave 32 of 40, so real wording is harder.
- **Four times of 20 it said "you can write to them" when a call came first**: two public services that want a call before
  they take a form, a form that only gets you a call, and "if you cannot use the form".
- In 6 of 20 it said "voice only" although there was a way to write, such as a patient portal or an in-app chat.
- With Nova the verdict was right once more; it added two false "closed" marks and no "you can write".

**Changed after measuring.** Those four were a serious error, so three general rules were added, and one word to a
fourth. The earlier sets give the same totals as before. This set can no longer be used as a test of the rules. The other
misses were left as they are.

What this does not prove: these are public pages, not letters that people received, and nobody has used the app on
their own case. An AI agent chose the passages and the labels, and no person has checked them.

The first 40 replies and their labels were written by the author of the rules, who knew how they worked. Nobody
else checked those labels.

## Labels, fixed before measuring

- `voice`: to go on, the person has to phone, take a call or video call, or go somewhere in person.
- `written`: the reply gives a way to write that works now (email, form, portal, text message, post, "reply to
  this"). A way to write that only serves to arrange a call or a visit does not count.
- `closed`: the reply says that a way to write is not available or not read.
- `deadline`: the reply sets a limit for the person to act. An organisation's own promise does not count.
- `verdict`: `written_open` if `written`; if not, `voice_only` if `voice`; if not, `unclear`.

The error that matters most is saying "you can write to them" when that is not true, so in doubt the rules say `unclear`.

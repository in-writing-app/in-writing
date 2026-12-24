# How well do the rules read a reply?

Every reply here is invented. No real organisation, person or message is used.

| Set | Replies | What it is | Verdict right |
|-|-|-|-|
| **`ciega.json`** | 40 | **The figure to quote.** Written blind to the rules, measured once with the rules frozen ([result](RESULT-3-blind.md)) | **32/40** |
| `replies.json`, first run | 40 | Starting point, before the rules were improved ([result](RESULT-1-baseline.md)) | 23/40 |
| `development.json` | 64 | Written to improve the rules ([result](RESULT-2-development.md)) | not an evaluation |
| `replies.json`, again | 40 | Checks that nothing got worse; the rules had been corrected against these ([result](RESULT-2-regression.md)) | not an evaluation |

The rules were improved with the development set, with more phrasings tried by hand, and with the misses of the
first 40. High marks on those sets say nothing about new letters. The rules were then frozen at the local git tag
`reglas-congeladas` and measured once on `ciega.json`. That set was committed before measuring, and neither the
rules nor the labels were changed afterwards.

## The blind set: 32 of 40

- English 14 of 20, Spanish 18 of 20.
- It asked for a voice or a visit in 22 replies; the rules saw it in 19, with no false alarms in the other 18.
- It said "you can write to them" twice when that was not true (2 of 26), both in English.
- In 6 replies it said "unclear" when there was an answer.

What this does not prove: the 40 replies are invented. They were written and labelled blind to the rules by a
separate AI session, which knew the surgery example and the label definitions below. They are not real letters,
no person has checked the labels, and 40 is a small number.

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

# How well do the rules read a reply?

Every reply here is invented. No real organisation, person or message is used.

| Set | Replies | What it is | Verdict right |
|-|-|-|-|
| `replies.json`, first run | 40 | Starting point, before the rules were improved ([result](RESULT-1-baseline.md)) | 23/40 |
| `development.json` | 64 | Written to improve the rules ([result](RESULT-2-development.md)) | not an evaluation |
| `replies.json`, again | 40 | Checks that nothing got worse; the rules had been corrected against these ([result](RESULT-2-regression.md)) | not an evaluation |

The rules were improved with the development set, with more phrasings tried by hand, and with the misses of the
first 40. High marks on those sets say nothing about new letters. The rules were then frozen at the local git tag
`reglas-congeladas`, to be measured once on 40 new replies written without seeing them.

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

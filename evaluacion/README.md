# Evaluation set: 40 invented replies

20 in English and 20 in Spanish. No real organisation, person or message is used.

**This is not an independent evaluation.** The replies and their labels were written by the same author who
built the rules and knew how they work. Nobody else checked the labels. Read the result as a list of known
gaps, not as an accuracy figure for real letters.

## Labels, fixed before measuring

- `voice`: to go on, the person has to phone, take a call or video call, or go somewhere in person.
- `written`: the reply gives a way to write that works now (email, form, portal, text message, post, "reply to this").
- `closed`: the reply says that a way to write is not available or not read.
- `deadline`: the reply sets a limit for the person to act. An organisation's own promise does not count.
- `verdict`: `written_open` if `written`; if not, `voice_only` if `voice`; if not, `unclear`.

The set was committed before the first measurement. The rules are not adjusted to raise the score on this set.

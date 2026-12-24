# Same 40 replies and same Nova answers, after we stopped using its “you can write” proposals. Not an evaluation: the change was made after seeing these replies

| | English | Spanish | All |
|-|-|-|-|
| Verdict right | 16/20 | 19/20 | 35/40 |
| Language right | 20/20 | 20/20 | 40/40 |
| voice: found when present | 11/11 | 11/11 | 22/22 |
| voice: false alarms | 0/9 | 0/9 | 0/18 |
| written: found when present | 5/7 | 6/7 | 11/14 |
| written: false alarms | 2/13 | 0/13 | 2/26 |
| closed: found when present | 3/4 | 4/4 | 7/8 |
| closed: false alarms | 1/16 | 0/16 | 1/32 |
| deadline: found when present | 3/3 | 4/4 | 7/7 |
| deadline: false alarms | 0/17 | 0/16 | 0/33 |
| Says "you can write" when you cannot | 2/13 | 0/13 | 2/26 |
| Says "voice only" when there is a way to write | 0/7 | 0/7 | 0/14 |
| Says "unclear" when it is not | 2/17 | 1/17 | 3/34 |

Calls: 40, failed: 0, answer not usable: 2. Tokens in and out: 7713 and 1927. Median time in the model: 344 ms.

## Every miss

- ind-en-09: **verdict unclear, expected written_open**; written missed. "If it's easier, just text the word REPAIR and your postcode to 60555 and we'll book the visit for you."
- ind-en-12: **verdict written_open, expected voice_only**; written false alarm; closed missed. "Our web chat has been retired. The team on the helpline will be glad to go over the bill with you."
- ind-en-16: **verdict unclear, expected written_open**; written missed. "We no longer accept documents by fax. Scan them and attach them to your reply instead."
- ind-en-17: **verdict written_open, expected voice_only**; written false alarm. "A manager would like to have a conversation with you about this. Let us know by email which afternoon you are free for the call."
- ind-en-19: closed false alarm. "Because of data protection we have to verify you by voice. Until that is done, we cannot release the payment. You have until 11 December 2026."
- ind-es-20: **verdict unclear, expected written_open**; written missed. "Hola: nos falta el número de cliente. Contéstanos con ese dato antes del viernes y seguimos adelante."

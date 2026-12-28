# Public contact instructions, rules and second reading

| | English | Spanish | All |
|-|-|-|-|
| Verdict right | 12/20 | 16/20 | 28/40 |
| Language right | 20/20 | 20/20 | 40/40 |
| voice: found when present | 12/13 | 16/17 | 28/30 |
| voice: false alarms | 4/7 | 1/3 | 5/10 |
| written: found when present | 5/10 | 8/10 | 13/20 |
| written: false alarms | 2/10 | 2/10 | 4/20 |
| closed: found when present | 1/2 | 0/0 | 1/2 |
| closed: false alarms | 1/18 | 1/20 | 2/38 |
| deadline: found when present | 0/1 | 0/0 | 0/1 |
| deadline: false alarms | 1/19 | 0/20 | 1/39 |
| Says "you can write" when you cannot | 2/10 | 2/10 | 4/20 |
| Says "voice only" when there is a way to write | 4/10 | 2/10 | 6/20 |
| Says "unclear" when it is not | 2/19 | 0/20 | 2/39 |

Calls: 40, failed: 0, answer not usable: 0. Tokens in and out: 10320 and 4860. Median time in the model: 506 ms.

## Every miss

- real-en-01: deadline missed. Prestonpans Group Practice
- real-en-02: voice false alarm. The Logan Practice
- real-en-03: **verdict voice_only, expected written_open**; written missed; deadline false alarm. The Logan Practice
- real-en-06: **verdict unclear, expected voice_only**; voice missed. Cambridge University Hospitals
- real-en-08: **verdict voice_only, expected written_open**; written missed; closed missed. St George's Hospital
- real-en-09: **verdict voice_only, expected written_open**; written missed. East and North Hertfordshire NHS Trust
- real-en-12: **verdict voice_only, expected written_open**; voice false alarm; written missed. HSBC UK
- real-en-13: voice false alarm. Financial Ombudsman Service
- real-en-15: **verdict written_open, expected voice_only**; written false alarm. DWP, GOV.UK
- real-en-16: **verdict written_open, expected voice_only**; written false alarm. DWP, GOV.UK
- real-en-17: **verdict unclear, expected written_open**; written missed. HMRC, GOV.UK
- real-en-18: closed false alarm. Thames Water
- real-en-20: voice false alarm. Leeds City Council
- real-es-03: **verdict voice_only, expected written_open**; written missed. Vall d'Hebron
- real-es-05: **verdict written_open, expected voice_only**; written false alarm. Hospital 12 de Octubre
- real-es-09: voice missed. Banco de España
- real-es-10: **verdict voice_only, expected written_open**; voice false alarm; written missed; closed false alarm. Banco de España
- real-es-13: **verdict written_open, expected voice_only**; written false alarm. Triodos Bank

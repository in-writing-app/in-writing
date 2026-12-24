# Blind set: rules plus the second reading by Amazon Nova Lite, if the person agrees with everything

| | English | Spanish | All |
|-|-|-|-|
| Verdict right | 14/20 | 15/20 | 29/40 |
| Language right | 20/20 | 20/20 | 40/40 |
| voice: found when present | 11/11 | 11/11 | 22/22 |
| voice: false alarms | 0/9 | 0/9 | 0/18 |
| written: found when present | 7/7 | 7/7 | 14/14 |
| written: false alarms | 6/13 | 5/13 | 11/26 |
| closed: found when present | 3/4 | 4/4 | 7/8 |
| closed: false alarms | 1/16 | 0/16 | 1/32 |
| deadline: found when present | 3/3 | 4/4 | 7/7 |
| deadline: false alarms | 0/17 | 0/16 | 0/33 |
| Says "you can write" when you cannot | 6/13 | 5/13 | 11/26 |
| Says "voice only" when there is a way to write | 0/7 | 0/7 | 0/14 |
| Says "unclear" when it is not | 0/17 | 0/17 | 0/34 |

Calls: 40, failed: 0, answer not usable: 2. Tokens in and out: 7713 and 1927. Median time in the model: 344 ms.

## Every miss

- ind-en-02: **verdict written_open, expected voice_only**; written false alarm. "Hello,
To change your address you will have to come to the front desk with two forms of ID. We're open 10 to 4, Monday to Thursday.
Kind regards"
- ind-en-06: **verdict written_open, expected unclear**; written false alarm. "Thank you for your message. We are looking into it and will get back to you in due course."
- ind-en-12: **verdict written_open, expected voice_only**; written false alarm; closed missed. "Our web chat has been retired. The team on the helpline will be glad to go over the bill with you."
- ind-en-13: **verdict written_open, expected unclear**; written false alarm. "Please quote reference HX-20418 in all future correspondence. Your file is with the assessment team."
- ind-en-17: **verdict written_open, expected voice_only**; written false alarm. "A manager would like to have a conversation with you about this. Let us know by email which afternoon you are free for the call."
- ind-en-18: **verdict written_open, expected unclear**; written false alarm. "Your landlord's agent has been informed. No action is needed from you at present."
- ind-en-19: closed false alarm. "Because of data protection we have to verify you by voice. Until that is done, we cannot release the payment. You have until 11 December 2026."
- ind-es-01: **verdict written_open, expected voice_only**; written false alarm. "Buenas tardes:
Para tramitar la baja es necesario que hable con el departamento de retención en el 900 555 014. Un saludo."
- ind-es-02: **verdict written_open, expected unclear**; written false alarm. "Hemos recibido su escrito. Le responderemos en un plazo máximo de treinta días."
- ind-es-08: **verdict written_open, expected unclear**; written false alarm. "Su solicitud ha pasado al área competente. Puede consultar el estado con el número de expediente 2026/7741."
- ind-es-15: **verdict written_open, expected voice_only**; written false alarm. "Para seguir con el proceso haremos una entrevista de unos veinte minutos por Teams. Le enviaremos la invitación."
- ind-es-16: **verdict written_open, expected unclear**; written false alarm. "Gracias por su paciencia. Seguimos revisando el caso con el proveedor."

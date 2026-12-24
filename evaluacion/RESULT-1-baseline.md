# Result of the rules on the 40 frozen replies

| | English | Spanish | All |
|-|-|-|-|
| Verdict right | 12/20 | 11/20 | 23/40 |
| Language right | 20/20 | 20/20 | 40/40 |
| voice: found when present | 5/11 | 4/11 | 9/22 |
| voice: false alarms | 0/9 | 0/9 | 0/18 |
| written: found when present | 6/7 | 5/7 | 11/14 |
| written: false alarms | 1/13 | 0/13 | 1/26 |
| closed: found when present | 4/5 | 3/5 | 7/10 |
| closed: false alarms | 0/15 | 0/15 | 0/30 |
| deadline: found when present | 3/4 | 4/4 | 7/8 |
| deadline: false alarms | 0/16 | 0/16 | 0/32 |
| Says "you can write" when you cannot | 1/13 | 0/13 | 1/26 |
| Says "voice only" when there is a way to write | 0/7 | 0/7 | 0/14 |
| Says "unclear" when it is not | 7/17 | 9/17 | 16/34 |

## Every miss

- en-01: **verdict unclear, expected voice_only**; voice missed. "Hi, thanks for getting in touch. To move your appointment, just give reception a ring any weekday morning."
- en-10: **verdict unclear, expected voice_only**; voice missed. "For security reasons we can't discuss accounts in writing. Our lines are open from 8 to 6, Monday to Friday."
- en-11: **verdict unclear, expected voice_only**; voice missed. "I tried to reach you twice today but got no answer. Could you let me have a good time to talk?"
- en-13: **verdict unclear, expected written_open**; written missed. "Send the signed form to Records, 4 Weir Lane, Thornby, within 14 days of the date of this letter."
- en-14: **verdict unclear, expected voice_only**; voice missed. "New patients register at the front desk. Bring proof of address and we will do the rest while you wait."
- en-15: **verdict unclear, expected voice_only**; voice missed. "We no longer accept requests by letter or fax. Ring the bookings line and choose option 2."
- en-17: deadline missed. "Your place will be offered to someone else unless you telephone us before noon on Friday 8 January 2027."
- en-18: **verdict written_open, expected unclear**; written false alarm. "Your request has been approved. The new card will arrive by post in about a week. You do not need to do anything."
- en-19: **verdict unclear, expected voice_only**; voice missed. "A video consultation has been set up for you on Tuesday at 3pm. The doctor will ask you some questions about your symptoms."
- en-20: closed missed. "We have closed our web chat, but you can still email the benefits team at benefits@example.org and they will answer there."
- es-21: **verdict unclear, expected voice_only**; voice missed. "Buenos días. Para cambiar la cita tiene que llamar al centro de salud a partir de las ocho."
- es-22: **verdict unclear, expected voice_only**; voice missed. "Este buzón no admite respuestas. Si tiene alguna duda, póngase en contacto con nosotros en el 900 555 010."
- es-23: **verdict unclear, expected written_open**; written missed. "Gracias por escribirnos. Conteste a este mismo correo con su número de expediente y se lo tramitamos."
- es-25: **verdict unclear, expected voice_only**; voice missed. "Es necesario que se persone en nuestras oficinas con el original y una fotocopia del documento."
- es-31: **verdict unclear, expected voice_only**; voice missed. "Te hemos llamado y no contestabas. Dinos a qué hora te viene bien que hablemos."
- es-32: **verdict unclear, expected written_open**; written missed. "Si no puede hablar por teléfono, mándenos un WhatsApp al 600 555 011 y le contestamos por ahí."
- es-34: **verdict unclear, expected voice_only**; voice missed. "Pásese por ventanilla cualquier día de nueve a dos y le damos el alta en el momento."
- es-35: **verdict unclear, expected voice_only**; voice missed; closed missed. "Ya no gestionamos citas por la web. Las citas se dan únicamente por vía telefónica."
- es-37: **verdict unclear, expected voice_only**; voice missed. "Si no nos telefonea antes del 11 de enero de 2027, daremos la plaza a la siguiente persona de la lista."
- es-40: closed missed. "El chat ya no está disponible, pero puede escribir a ayudas@example.org y le responderemos por ese medio."

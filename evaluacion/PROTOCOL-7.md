# A second set of real public pages: rules of the game

Written on 30 December 2026, before any page of this set was opened. (A few web searches had already shown page
titles and one-line summaries for some of the organisations below; no passage had been read.)

## What goes in

- Public web pages where an organisation tells people how to reach it or how to do one thing with it.
- About 100 passages, half in English and half in Spanish, at most 3 from one organisation.
- A passage is one section or run of consecutive lines as published, 150 to 1,500 characters, that names at least
  one way to get in touch or to do the thing. It is copied exactly, and menus and footers are left out.
- It must be chosen for being about contact, never for how the app would read it. The app is not run on any of them
  before all the labels are committed.
- No personal data: passages that name a private person are left out.
- Pages that refuse automated readers (robots.txt, error 4xx, CAPTCHA) are left out and nothing is done to get round it.
- None of the 29 organisations in `real.json`.

## Where they come from

- Health, English: King's College Hospital, North Bristol, East Sussex, West Hertfordshire, Birmingham (UHB),
  Royal Wolverhampton, Nottingham (NUH), Warrington and Halton, and GP surgeries in Lerwick, Paisley (Mirin),
  Alyth, Alness, Bourtreehill, Pontcae and Lampeter.
- Councils, English: Buckinghamshire, Bromley, Portsmouth, Highland, Lambeth, Breckland, Runnymede, Chelmsford.
- Public services, English: DVLA, HM Passport Office, UK Visas and Immigration, Student Loans Company, Child
  Maintenance Service, TV Licensing, Land Registry, Citizens Advice, Housing Ombudsman, Energy Ombudsman, Royal Mail.
- Companies, English: Barclays, Lloyds, Monzo, Metro Bank, Severn Trent, Anglian Water, British Gas, EDF, E.ON Next.
- Health, Spanish: Clínico San Carlos, La Paz, Gregorio Marañón, Infanta Leonor, Sacyl (Castilla y León), Servicio
  Andaluz de Salud, SESCAM, Ib-Salut, Osakidetza, Salud Aragón, Servicio Murciano de Salud, Sergas.
- Councils, Spanish: Valencia, Zaragoza, Málaga, Sevilla, Bilbao, Murcia, Gijón, Alicante, Madrid.
- Public services, Spanish: Agencia Tributaria, SEPE, DGT, DNI/Policía, Correos, Catastro, FOGASA, MUFACE, Defensor
  del Pueblo, CNMV, Ministerio de Justicia, Extranjería.
- Companies, Spanish: BBVA, CaixaBank, Sabadell, ING, Bankinter, Kutxabank, Unicaja, Abanca, Ibercaja, Iberdrola,
  Endesa, Naturgy, Repsol, Emasesa, Aqualia.

If the list does not give enough, organisations of the same four sectors are added and named in the result.

## Labels

The definitions in `README.md`, with these points made explicit:

- `written` is about the matter of the passage. A way to write that is only for another matter (press, complaints when
  the passage is about something else, general feedback), that only gets the person a call or a visit, or that comes
  after a compulsory call, does not count.
- If a written way is open to only some people (with an account, in one area, with one kind of case), it counts, and
  the passage is marked `partial`.
- `verdict` follows from the labels as in `README.md`.

## Split and measuring

- Organisations are shuffled with a fixed seed (20261230) and whole organisations go to development until it holds
  about 40 passages. The rest are held out.
- Labels, hashes and the split are committed before the app reads anything.
- The rules may change with the development passages only. The held-out ones are neither run nor read again until the
  rules are frozen at a git tag. Then they are measured once.
- The first figure is false “you can write” out of the passages with no way to write. The rest: verdicts right, ways to
  write not seen, by language, with 95 % Wilson intervals.

## What was collected (added before the app read anything)

122 passages from 66 organisations: 41 for development (`real2-dev.json`) and 81 held out (`real2.json`). In the
held-out set, 38 have no way to write. Candidates outside 150 to 1,500 characters were left out. `voice` was labelled
only through the verdict: a passage with a way to write is not marked for the voice it may also ask for.

Organisations added to the list, same four sectors: Glenwood, Southside Road Surgery, two surgeries on practice365.co.uk,
Utilita, Yorkshire Building Society, Skipton Building Society, TSB, the hospitals Fundación Alcorcón, Niño Jesús, Infanta
Sofía and Severo Ochoa, Principado de Asturias, imagin, the councils of Donostia, Pamplona and Logroño, EMASA, EMACSA,
EMIVASA, Giahsa, Nedgia, e-distribución, Factorenergia, Lucera and Goiener.

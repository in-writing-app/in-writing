import { describe, expect, it } from 'vitest'
import development from '../evaluacion/development.json'
import { analyseText } from '../src/core/rules'

const ON = '2026-12-23' // a Wednesday
const read = (t: string) => analyseText(t, ON)
const texts = (t: string, kind: string) => read(t).spans.filter((s) => s.kind === kind).map((s) => s.text)

describe('verdict', () => {
  it.each([
    ['Please call us on 0800 123 4567 to continue.'],
    ['You need to book an appointment at your local office.'],
    ['We cannot answer by email. Please call us.'],
    ['We cannot answer by email, please call us on 020 7946 0000.'],
    ['We are unable to respond to emails. An adviser will need to speak to you.'],
    ['This mailbox is not monitored. Call us.'],
    ['Do not reply to this email. Call our helpline.'],
    ['This was sent from no-reply@example.org. Please phone us.'],
    ['Thank you for contacting us by email. Please call us to discuss it.'],
    ['We cannot process this unless you call us.'],
    ['We cannot go ahead without speaking to you.'],
    ['Book an appointment using the online form.'],
    ['You cannot email, write to us or use the form. Call us.'],
    ['Our email service has been discontinued, please call us.'],
    ['Por favor, llámenos al 900 123 456.'],
    ['Debe pedir cita previa para este trámite.'],
    ['No atendemos por correo. Llame al 900 123 456.'],
    ['No atendemos por correo electrónico ni por formulario, llame al 900 123 456.'],
    ['No responda a este correo. Solicite cita previa en la sede electrónica.'],
    ['Este buzón no está atendido. Llámenos.'],
    ['No podemos tramitarlo sin que nos llame.'],
    ['Gracias por su correo electrónico. Debe acudir a la oficina.'],
  ])('voice only: %s', (t) => expect(read(t).verdict).toBe('voice_only'))

  it.each([
    ['Call us, or write to help@example.org.'],
    ['We cannot discuss this by phone, please reply to this email.'],
    ['If you cannot call, email us at help@example.org.'],
    ['Email us if you cannot call.'],
    ['Please do not hesitate to email us.'],
    ['You do not need to call us. You can use the online form.'],
    ['You cannot email us but you can write to us.'],
    ['Llámenos o escríbanos a ayuda@example.org.'],
    ['No atendemos por teléfono, puede enviar la solicitud por correo electrónico.'],
    ['Si no puede llamar, escríbanos.'],
    ['No dude en escribirnos.'],
    ['Puede contestar a este correo.'],
  ])('written channel open: %s', (t) => expect(read(t).verdict).toBe('written_open'))

  it.each([
    ['We have received your request and will be in touch.'],
    ['Hemos recibido su solicitud.'],
    ['Thank you for your email.'],
    ['We cannot answer by email.'],
    ['No atendemos por correo.'],
    ['You do not need to call us.'],
    ['Puede hacerlo sin llamar.'],
    [''],
  ])('unclear: %s', (t) => expect(read(t).verdict).toBe('unclear'))

  it('marks a channel that is named only to close it as closed', () => {
    expect(texts('We cannot answer by email. Please call us.', 'closed')).toEqual(['by email'])
    expect(texts('We cannot answer by email. Please call us.', 'written')).toEqual([])
    expect(texts('No atendemos por correo. Llámenos.', 'closed')).toEqual(['por correo'])
  })
  it('does not mark a call they say is not needed', () => {
    expect(texts('You do not need to call us.', 'voice')).toEqual([])
    expect(texts('No hace falta que nos llame.', 'voice')).toEqual([])
  })
})

describe('spans', () => {
  const sample =
    'Your reference: HX-20418\nWe cannot answer by email. Please call us on 0800 555 0100 by 15 January 2027.\nLlame o escriba a ayuda@example.org.'
  it('point at the exact original text, in order, without overlaps', () => {
    const { spans } = read(sample)
    expect(spans.length).toBeGreaterThan(4)
    spans.forEach((s, i) => {
      expect(sample.slice(s.start, s.end)).toBe(s.text)
      if (i) expect(s.start).toBeGreaterThanOrEqual(spans[i - 1]!.end)
    })
  })
  it('quotes the sentence with the demand', () => {
    expect(read('Hello. Please call us on 0800 555 0100 by 15 January 2027. Thank you.').quote).toBe(
      'Please call us on 0800 555 0100 by 15 January 2027.',
    )
  })
  it('detects the language', () => {
    expect(read('Por favor, llámenos para continuar con su solicitud.').lang).toBe('es')
    expect(read('Please call us to continue with your request.').lang).toBe('en')
  })
})

describe('reference', () => {
  it.each([
    ['Ref: AB-1234', 'AB-1234'],
    ['Your case number is 99812', '99812'],
    ['Expediente nº 2026/00417', '2026/00417'],
    ['Su referencia: RC-88-21.', 'RC-88-21'],
  ])('%s', (t, want) => expect(read(t).reference).toBe(want))
  it('needs a digit, and is not a phone number', () => {
    expect(read('Your reference is important. Call 0800 123 4567.').reference).toBeNull()
  })
})

describe('deadline', () => {
  it.each([
    ['You must reply by 15 January 2027.', '2027-01-15'],
    ['Please act by 5 January.', '2027-01-05'],
    ['Please act before 5 January 2027.', '2027-01-04'],
    ['Please act by January 12, 2027.', '2027-01-12'],
    ['You must respond within 14 days.', '2027-01-06'],
    ['Please contact us within 10 working days.', '2027-01-06'],
    ['Tiene hasta el 15/01/2027.', '2027-01-15'],
    ['Debe hacerlo antes del 15 de enero de 2027.', '2027-01-14'],
    ['Debe contestar en el plazo de diez días hábiles.', '2027-01-06'],
    ['Reply by 20 January 2027 and pay by 10 January 2027.', '2027-01-10'],
  ])('%s', (t, want) => expect(read(t).deadline).toBe(want))
  it.each([
    ['We will reply within 10 working days.'],
    ['You will receive a reply within 10 days.'],
    ['An adviser will contact you within 5 days.'],
    ['Le responderemos en el plazo de 10 días.'],
    ['Please act by 31 February 2027.'],
    ['Please call us.'],
  ])('none in: %s', (t) => expect(read(t).deadline).toBeNull())
})

describe('phone numbers', () => {
  it.each([
    ['Para continuar, llame al 900 000 000 o pida cita previa.', 'llame al 900 000 000'],
    ['Llame al teléfono 900 000 000.', 'Llame al teléfono 900 000 000'],
    ['Please call us on 01632 960 742.', 'Please call us on 01632 960 742'],
  ])('are marked whole: %s', (text, marked) => {
    expect(analyseText(text, '2026-12-23').spans.map((s) => s.text)).toContain(marked)
  })
})

describe('development replies', () => {
  it.each(development.map((r) => [r.id, r] as const))('%s keeps its verdict', (_, r) => {
    expect(analyseText(r.text, '2026-12-01').verdict).toBe(r.verdict)
  })
})

// Found with real public instructions (evaluacion/real.json); the wording here is ours.
describe('a way to write that still needs a call first', () => {
  it.each([
    ['Claim by post\nYou need to phone our team to get a form sent to you.\nPost the completed form to PO Box 12.'],
    ['Start your claim by phone\nThen fill in a form online or by post.'],
    ['Debe llamar a nuestro equipo para iniciar la solicitud. Después puede enviarla por correo postal.'],
    ['Te llamamos nosotros\nFormulario de contacto\nTu número de teléfono'],
    ['Request a call back\nContact form\nYour phone number'],
    ['Si no pudiera hacerlo a través del formulario electrónico, llame al 900 000 000.'],
  ])('is not open: %s', (t) => expect(read(t).verdict).toBe('voice_only'))
  it.each([
    ['You do not need to call us to get a form. Use the online form.'],
    ['You need to call us to start, or email help@example.org.'],
    ['Contact us\nContact form\nYour email'],
    ['No debe llamar para iniciar la solicitud. Use el formulario web.'],
  ])('does not close: %s', (t) => expect(read(t).verdict).toBe('written_open'))
})

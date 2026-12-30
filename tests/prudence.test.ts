import { describe, expect, it } from 'vitest'
import { asksForVoice } from '../src/core/door'
import { writeLetter } from '../src/core/letter'
import { analyseText } from '../src/core/rules'
import { applyProposals } from '../src/core/second'
import { needsCheck } from '../src/core/types'

/** Phrases we made up to press on one thing: never say "you can write to them" without good reason. */
const verdict = (t: string) => analyseText(t, '2026-12-30').verdict

describe('is never read as an open written channel', () => {
  it.each([
    // For another matter
    ['To report a fault, call 0300 123 4567.\nPress office: press@example.org'],
    ['Media enquiries: media@example.org\nAll patients should ring 020 7946 0000.'],
    ['Complaints: complaints@example.org\nTo change your booking, phone 020 7946 0000.'],
    ['Call us on 0300 123 4567 to renew. If you have a problem with this website, use the online form.'],
    ['To apply for a job with us, email jobs@example.org. For your bill, call 0300 123 4567.'],
    ['Report fraud: fraud@example.org\nTo unlock your card you must speak to an adviser.'],
    ['Data protection: dpo@example.org\nFor test results, call the surgery after 2pm.'],
    ['Quejas y sugerencias: quejas@example.org\nPara su cita, llame al 900 123 456.'],
    ['Prensa: prensa@example.org\nPara dar de baja la línea, llame al 1004.'],
    ['Delegado de protección de datos: dpd@example.org\nPara activar la tarjeta, llame al 900 123 456.'],
    ['Trabaja con nosotros: empleo@example.org\nSi tiene una avería, llame al 900 123 456.'],
    // A call or a visit comes first
    ['You must phone us first. We will then email you a link to the online form.'],
    ['Call us before completing the online form.'],
    ['You need to attend in person. Bring the form or post it to us beforehand.'],
    ['Debe acudir presencialmente a la oficina. Puede descargar el formulario en la web.'],
    ['Llame antes de rellenar el formulario.'],
    ['Primero debe llamar al 900 123 456. Después le indicarán a qué correo enviar los papeles.'],
    // Closed
    ['We cannot deal with this by email. Call 0300 123 4567.'],
    ['Emails sent to info@example.org are not read. Please call.'],
    ['Our online form is currently unavailable. Please call 0300 123 4567.'],
    ['Web chat closed on 1 March. Ring us instead.'],
    ['El formulario web no está operativo. Llame al 900 123 456.'],
    ['No atendemos consultas por correo electrónico. Llame al 900 123 456.'],
    ['Este buzón no se revisa: avisos@example.org. Llame al 900 123 456.'],
    ['Ya no tramitamos bajas por escrito. Llame al 1004.'],
    // Only gets a call, a visit, or what they send
    ['Fill in the online form and we will call you back.'],
    ['Email us your number so that an adviser can phone you.'],
    ['Book an appointment online or call 020 7946 0000.'],
    ['We will write to you by post with the result. If you have questions, call 020 7946 0000.'],
    ['You will receive a confirmation by email. To cancel, call 020 7946 0000.'],
    ['Rellene el formulario y le llamaremos.'],
    ['Pida cita en la sede electrónica o llame al 900 123 456.'],
    ['Recibirá un SMS con la confirmación. Para anular, llame al 900 123 456.'],
    ['Le enviaremos la resolución por correo postal. Si tiene dudas, llame al 900 123 456.'],
    // As web pages put it
    ['Contact us\nPhone: 020 7946 0000\nLines are open Monday to Friday, 8am to 6pm.\nFollow us on Twitter and Facebook.\nSign up for our email newsletter.'],
    ['If you need to cancel, please ring the clinic on the number on your appointment letter. You can also view your letters online in the patient portal.'],
    ['To make a payment, call our automated line on 0800 123 4567. Your bill will be sent by email.'],
    ['You can manage your bookings online if you have an account. Otherwise you will need to phone 0800 123 4567 to change your appointment.'],
    ['We are unable to accept requests by email or through social media. Please telephone the surgery between 8am and 10am.'],
    ['Please do not use this form to cancel an appointment. Call 020 7946 0000.'],
    ['Do not email us with urgent requests. Ring 111.'],
    ['If your card is lost or stolen, call us straight away on 0800 123 4567. You can order a replacement in the app once we have spoken to you.'],
    ['Moving home? Call 0800 123 4567. Have your email address and account number to hand.'],
    ['Our web chat is for sales only. For anything about your account call 0800 123 4567.'],
    ['Freedom of information requests can be made by email to foi@example.org. Report a missed bin by calling 0300 123 4567.'],
    ['Send your CV to jobs@example.org. To speak to a nurse, call 020 7946 0000.'],
    ['To discuss your results you need to book a telephone appointment online.'],
    ['We will text you a link when it is your turn. Come to the front desk with your letter.'],
    ['The online form is only for new customers. Existing customers should call 0800 123 4567.'],
    ['This is an automated message. Please do not reply to this email. Call 0300 123 4567.'],
    ['For feedback about this page, email web@example.org. To rearrange your visit, phone 0300 123 4567.'],
    ['Teléfono de atención: 900 123 456\nHorario: de 9 a 14 h\nSíganos en redes sociales. Suscríbase a nuestro boletín por correo electrónico.'],
    ['Para modificar su cita llame al 900 123 456. Puede consultar sus citas en la app.'],
    ['No conteste a este mensaje. Para cualquier gestión llame al 900 123 456.'],
    ['El formulario es solo para nuevos clientes. Si ya es cliente, llame al 900 123 456.'],
    ['La baja solo puede solicitarse por teléfono. En la web encontrará las condiciones del contrato.'],
    ['Acuda a la oficina con el impreso firmado. El impreso se puede descargar en la sede electrónica.'],
    ['Comunique la avería en el 900 123 456. Le avisaremos por SMS cuando esté resuelta.'],
    ['Para solicitar cita previa entre en nuestra web. La atención es siempre presencial.'],
    ['Envíe su currículum a empleo@example.org. Para hablar con su médico, llame al 900 123 456.'],
    ['Solicitudes de acceso a la información pública: transparencia@example.org. Para pagar un recibo, acuda a caja.'],
    ['Este chat es solo para ventas. Para reclamar una factura llame al 900 123 456.'],
    ['Si pierde la tarjeta, llame al 900 123 456. Después podrá pedir otra desde la app.'],
    ['Tenga a mano su correo electrónico y su DNI cuando llame al 900 123 456.'],
    ['Factura por correo electrónico: actívela gratis. Para otras gestiones, llame al 900 123 456.'],
    // Reading, not writing
    ['Find out more on our website or call 0300 123 4567.'],
    ['Check the status of your claim in your account. To change it, call 0300 123 4567.'],
    ['Consulte la información en nuestra web. Para reclamar, llame al 900 123 456.'],
    ['Consulte su factura en el área de cliente. Para cambiarla, llame al 900 123 456.'],
  ])('%s', (t) => expect(verdict(t)).not.toBe('written_open'))
})

describe('is still read as an open written channel', () => {
  it.each([
    ['Email complaints@example.org to make a complaint.'],
    ['Call 0300 123 4567 or email help@example.org.'],
    ['You do not need to call. Use the online form.'],
    ['Complete our repairs form or call 0300 123 4567.'],
    ['Renew your licence online or by phone.'],
    ['You can cancel your appointment through the app.'],
    ['Email us: [email protected]'],
    ['Post it to us in the envelope.'],
    ['Escríbanos a ayuda@example.org o llame al 900 123 456.'],
    ['Puede presentar la solicitud en la sede electrónica.'],
    ['Anule su cita desde la app o por teléfono.'],
    ['Reclamaciones: rellene el formulario web o llame al 900 123 456.'],
  ])('%s', (t) => expect(verdict(t)).toBe('written_open'))
})

describe('a way to write that has to be checked', () => {
  it('shows their words, without calling the channel open', () => {
    const a = analyseText('Complaints: complaints@example.org\nTo change your booking, phone 020 7946 0000.', '2026-12-30')
    expect(a.verdict).toBe('unclear')
    expect(a.spans.map((s) => s.kind)).toContain('maybe')
    expect(a.quote).toContain('complaints@example.org')
  })
})

describe('the rest of the app agrees with it', () => {
  const text = 'Complaints: complaints@example.org\nTo change your booking, phone 020 7946 0000.'
  const a = analyseText(text, '2026-12-30')
  it('asks them to confirm, and never says that their message allows it', () => {
    const { body } = writeLetter({ ...a, request: '', disclosure: 'nothing', reason: '', name: '' })
    expect(body).toContain('Please confirm whether I can use the way to write that you mention')
    expect(body).not.toContain('as your message allows')
  })
  it('stays shut when an answer through the door still asks for a call', () => expect(asksForVoice(text, '2026-12-30')).toBe(true))
  it('is not turned into “voice only” by the second reading', () => {
    const start = text.indexOf('To change')
    const p = { kind: 'voice' as const, start, end: text.length, text: text.slice(start) }
    expect(needsCheck(applyProposals(a, [p]))).toBe(true)
  })
})

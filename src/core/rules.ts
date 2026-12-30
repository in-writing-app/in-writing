/**
 * Reads a reply with plain rules. English and Spanish. No model, no network.
 *
 * The text is cut into clauses, because a "not" only changes the channel in its own
 * clause: "We cannot answer by email, please call us" closes email and demands a call.
 * When a rule is unsure it must not claim that a written channel is open.
 */
import { addBusinessDays, addDays, addMonths, isoDate } from './dates'
import type { Analysis, Lang, Span, SpanKind, Verdict } from './types'

interface Clause {
  start: number
  end: number
  text: string
  /** The word that opened the clause, when it changes the meaning. */
  link: 'unless' | 'without' | null
}

const EMAIL = String.raw`[\w.+-]+@[\w-]+(?:\.[\w-]+)+`
const PHONE = String.raw`(?:\+|\b)\d[\d \u00a0-]{6,}\d\b`
/** Phoning, as a verb. The lookahead leaves out "call centre", "phone number" and the like. */
const CALL = String.raw`(?:call|phone|ring|telephone|dial)(?! ?(?:cent|charge|cost|handler|number|line|volume|log))`
const CALLING = String.raw`(?:calling|phoning|ringing|telephoning)`
/** Places a person has to go to. */
const PLACE = String.raw`(?:office|branch|desk|counter|reception|cent(?:er|re)|shop|store|surgery|clinic|hospital|town hall|depot|library|station|building)s?`
const LUGAR = String.raw`(?:oficinas?|sucursal(?:es)?|centro|ventanillas?|mostrador|recepci[óo]n|delegaci[óo]n|sede(?! electr)|ayuntamiento|consulta|tienda|hospital|cl[íi]nica|juzgado)`

/** What a person gets done through a website or an app. Looking something up is not on the list. */
const DO_EN = '(?<!\\b(?:your|the|an?|my|our|this|any|of) )(?:apply|order|request|report|claim|renew|submit|complain|cancel|change|tell us|send us|message us|ask us)'
const DO_ES = String.raw`(?:solicit|tramit|present|gestion|reclam|comunic|denunci|renov|modific|anul|cancel)(?:ar|a|e|as|ando)(?:la|lo|las|los|nos)?`

const VOICE = [
  // English: phoning
  String.raw`\b(?:please )?(?:(?:give us a )?${CALL})(?: us| our [\w ]{2,40}?| the [\w ]{2,40}?)?(?: back)?(?: on| at)? ${PHONE}`,
  String.raw`\b(?:please )?(?:${CALL}|${CALLING}) (?:us|me|our|the|your|you|one of|reception)\b(?: (?:office|helpline|team|number|contact centre|call cent(?:er|re)))?(?: back)?`,
  String.raw`(?<=^\W*(?:(?:please|just|simply|then|and|so|or|instead|kindly|to continue),? ){0,3})${CALL}\b`,
  String.raw`\b(?:give|giving) (?:[\w'-]+ ){1,5}?an? (?:quick )?(?:call|ring|bell|buzz)\b`,
  String.raw`\b(?:to|can(?:not)?|can't|could|may|should|must|will|'ll|please|just|only|then|you|need|have|want|having|sorry|easier)(?: (?:only|also|then|just|first|always|to)){0,2} ${CALL}\b`,
  String.raw`\b(?:of|by|than|from|avoid|without|before|after|try|tried|trying|start|prefer|mind|involves?|means?|worth|been) ${CALLING}\b`,
  String.raw`\b(?:by|over the|on the|via|via the|using the|only by) (?:tele)?phone\b`,
  String.raw`\b(?:tele)?phone[- ]only\b`,
  String.raw`\b(?:phone|telephone|video|zoom|face[- ]to[- ]face|in[- ]person)[ -](?:call|interview|consultation|assessment|appointment|meeting|review|conversation|booking|link)s?\b`,
  String.raw`\b(?:call ?back|missed call|return (?:my|our|the|this) call)\b`,
  String.raw`\b(?:our|the) (?:[\w-]+ )?lines? (?:is |are )?opens?\b`,
  String.raw`\b(?:contact|use|try|through|via|to|with|on) (?:our|the) (?:[\w-]+ ){0,2}(?:help ?line|hot ?line|phone ?line|call cent(?:er|re)|switchboard)\b`,
  String.raw`\b(?:our|the) (?:[\w-]+ )?(?:help ?line|hot ?line|switchboard) (?:is|will be)\b`,
  String.raw`\b(?:on|at|line|helpline|tel|telephone|phone|number is)[:.]? ${PHONE}`,
  // English: talking
  String.raw`\b(?:speak|speaking|spoken|talk|talking) (?:directly )?(?:to|with) [\w']+(?: (?:adviser|advisor|agent|manager|member of (?:staff|the team)|colleague))?`,
  String.raw`\b(?:to|can|must|will|please|should|could) (?:speak|talk)\b`,
  String.raw`\btalk (?:it|this|that|things|you) (?:over|through)\b`,
  String.raw`\bhave a (?:quick |short |brief )?(?:chat|word|talk|conversation) (?:with|to|about|over)\b`,
  // English: going there
  String.raw`\b(?:book|make|arrange|schedule|request|need|attend|booking|making|offer|offered|give|given)(?: you| yourself)? an? (?:[\w-]+ ){0,2}(?:appointment|video call|phone call|telephone call|call|interview)\b`,
  String.raw`\b(?:appointment|interview)s? (?:has|have) been (?:made|booked|arranged|set up|scheduled|reserved|offered)\b`,
  String.raw`\b(?:by appointment|in person|video call|in[- ]branch|in[- ]store|face to face|over the counter)\b`,
  String.raw`\b(?:pop|drop|nip|swing|stop|call) (?:in|by|into|over|round|along)\b`,
  String.raw`\bdrop[- ]in (?:session|clinic|cent(?:er|re)|service)s?\b`,
  String.raw`\bdrop (?:it|them|this|these|the \w+|your \w+) (?:in|off|round)\b`,
  String.raw`\bcome (?:in|along|down|over|by|round)\b(?! (?:the post|force|effect|writing))`,
  String.raw`\b(?:come|go|visit|report)(?: in)?(?: to| into)? (?:(?:our|your|the|a|any)(?: [\w-]+){0,3} ${PLACE}|us)\b`,
  String.raw`\bcome and see (?:us|me)\b`,
  String.raw`\b(?:register|collect|collected|sign|hand|handed|show|present|report|apply|ask|see us|meet|enquire|check in|pick)\b[^.;@]{0,40}? (?:at|to|in|from) (?:the|our|any|your)(?: [\w-]+){0,3} ${PLACE}\b`,
  String.raw`\b(?:must|to|please|should) attend\b`,
  String.raw`(?:(?<=^\W*)|\b(?:please|must|to|and|also) )bring\b(?! to your attention)`,
  String.raw`\b(?:form|forms|leaflet|application|paperwork)\b[^.;@]{0,40}? (?:at|from) (?:the |our |any |your )?(?:[\w-]+ ){0,2}${PLACE}\b`,
  String.raw`\b(?:see|meet|expect|visit|seen|waiting for|book|slot|appointment)\b[^.;@]{0,40}? (?:at|in) (?:the|our|any|your)(?: [\w-]+){0,2} ${PLACE}\b`,
  String.raw`\b(?:make your way|head|go along|come along|get yourself|travel) (?:over |down )?to (?:the|our|any|your)(?: [\w-]+){0,3} ${PLACE}\b`,
  String.raw`\b(?:expect|await|take|answer|for|on|have|hop on|jump on|get) (?:a|our|the|your) (?:[\w-]+ )?call\b(?! ?(?:cent|charge|handler))`,
  String.raw`\b(?:book|fit|squeeze) you in\b`,
  // Spanish: phoning
  String.raw`(?<!\bse )\b(?:ll[áa]m(?:e|en|a|ar|ando)(?:nos|me)?|llamarnos|llam[áa]ndonos|telefone\w+)\b(?! la atenci)(?: por tel[ée]fono)?(?: (?:al|a nuestro|a trav[ée]s del)(?: (?:tel[ée]fono|n[úu]mero|[a-z]\w*))?(?: de [\wáéíóúñ ]{2,30}?)?)?(?: ${PHONE})?`,
  String.raw`\b(?:le|te|os|les) (?:llam(?:ar(?:emos|[áa]n?|[áa])|emos|en|amos)|(?:ha|he|hemos|han) llamado)\b`,
  String.raw`\bllam(?:arle|arte|arles|aros)\b`,
  String.raw`\bnos llame\b`,
  String.raw`\bllamadas?\b`,
  String.raw`\b(?:por|v[íi]a|en el|al|a trav[ée]s del?|mediante el|con el) (?:nuestro )?tel[ée]fono\b(?: ${PHONE})?`,
  String.raw`\b(?:al|en el|n[úu]mero|tel[ée]fono|tel|l[íi]nea)[:.]? ${PHONE}`,
  String.raw`\b(?:telef[óo]nic(?:amente|as?|os?)|centralita|videollamada|videoconsulta|videoconferencia)\b`,
  String.raw`\bmar(?:que|car|ca|quen) (?:el|al)\b(?: (?:n[úu]mero )?\d[\d ]{1,14}\d)?`,
  // Spanish: talking
  String.raw`\bhabl(?:e|ar) con (?:un|una|nuestro|nuestra|nosotros|el|la|su|los|las)\b(?: (?:agente|asesora?|gestora?|equipo))?`,
  String.raw`\bhabl(?:ar|en|emos|arlo|arle|arte)\b(?! de\b)`,
  String.raw`\bcharl(?:ar|emos|arlo)\b`,
  // Spanish: going there
  String.raw`\b(?:p[íi]d(?:a|e|an|iendo)|pedir|solicit(?:e|a|ar|en|ando)|conc(?:i)?ert(?:e|ar|en)|reserv(?:e|a|ar|en)|sa(?:que|car)|co(?:ja|ger)|con|necesita|tener|tiene|obtener|dado|damos|daremos|asignado|ofrecemos)(?: una| su)? cita(?: previa)?\b`,
  String.raw`\bcita (?:previa|presencial)\b`,
  String.raw`\b(?:presencial(?:es|mente)?|en persona)\b`,
  String.raw`\b(?:acud(?:a|ir|an|e|iendo)|pers[óo]n(?:e|en|ese|ense|arse|arte|ate))\b(?: (?:a|por|en) (?:la|el|su|nuestra|nuestras|una|cualquier)(?: \w+)? ?${LUGAR}?)?`,
  String.raw`\bp[áa]s(?:ese|ate|ense|arse|arte|aros)\b(?: por ${LUGAR})?`,
  String.raw`\bp[áa]s(?:e|a|en|ar) (?:por|a) (?:(?:la|el|su|nuestra|nuestras|una|cualquier)(?: \w+)? )?${LUGAR}\b`,
  String.raw`\bdir[íi](?:jase|janse|girse|gete)\b[^.;@]{0,20}? a (?:la|el|su|nuestra|nuestras|una|cualquier)(?: \w+)? ?${LUGAR}\b`,
  String.raw`\b(?:once|after|when|until) you(?:'ve| have) (?:called|phoned|rung|spoken|visited|attended)\b`,
  String.raw`\b(?:cuando|una vez que|hasta que) (?:haya|hayas) (?:hablado|llamado|acudido|venido)\b`,
  String.raw`\b(?:comparec(?:er|a|e|ezca)|ac[ée]rqu(?:ese|ense|ate)|acercar(?:se|te))\b`,
  String.raw`\b(?:esperamos|vernos|verle|verte|recibiremos|atenderemos|atendemos|reunirnos)\b[^.;@]{0,20}? en (?:(?:la|el|nuestra|nuestras|nuestro|su)(?: \w+)? )?${LUGAR}\b`,
  String.raw`\b(?:venir|venga|vengan|ven)\b(?: a (?:vernos|la oficina))?`,
  String.raw`\b(?:desplazar(?:se|te)|despl[áa]c(?:ese|ense)|visítenos|visitarnos)\b`,
  String.raw`\b(?:pres[ée]nt(?:ese|arse|ate|arte|ense)|se presente|asist(?:a|ir)|entr[ée]g(?:uelo|uela|arlo|arla)|rec[óo]j(?:a|alo|ala)|recoger(?:lo|la)?|firmar(?:lo|la)?|inscribirse)\b[^.;@]{0,30}? (?:en|a|al) (?:(?:la|el|las|los|su|nuestra|nuestras|una|cualquier)(?: \w+)? )?${LUGAR}\b`,
  String.raw`\b(?:en|por) (?:(?:la|el|nuestra|nuestras|cualquier) )?(?:ventanillas?|mostrador)\b`,
  String.raw`\btr(?:aiga|aer|áiga(?:lo|la|nos))\b`,
  String.raw`\b(?:utilice|use|usar|utilizar) (?:nuestro|el) tel[ée]fono\b`,
  String.raw`\b(?:tele)?phone(?: number)?: ?${PHONE}`,
  String.raw`\btel[ée]fonos?(?: de [\wáéíóúñ]+)?: ?${PHONE}`,
]

/** Enough on its own to say "you can write to them", unless negated. */
const WRITTEN = [
  String.raw`\b(?:please )?(?:e-?mail|write to|send (?:it|this|them|your \w+)(?: by e-?mail)? to|contact us at|reach us at) (?:us (?:at|on) )?${EMAIL}`,
  EMAIL,
  String.raw`\b(?:by|via|through) (?:e-?mail|post|letter|live chat|web ?chat|chat|secure message|text message|text|sms|whatsapp)\b`,
  String.raw`\b(?:please )?(?:e-?mail|message|text|whatsapp) us\b`,
  String.raw`\b(?:text|sms|whatsapp)(?: us)?(?: on| at| to)? ${PHONE}`,
  String.raw`\b(?:send|drop|leave|write)(?: us| me)? (?:an? )(?:[\w-]+ )?(?:e-?mail|text|message|letter|line|note|whatsapp)\b`,
  String.raw`\b(?:please )?write (?:back )?to (?:us|me|our|the)\b`,
  String.raw`\b(?:please )?(?:reply|respond|answer|replying|responding)(?: directly)? to this (?:e-?mail|message|letter|text)\b`,
  String.raw`\b(?:hit|press|click|tap) reply\b`,
  String.raw`\b(?:reply|respond|answer|write back) (?:to (?:me|us) )?here\b`,
  String.raw`\b(?:resp[óo]nd|cont[ée]st|escr[íi]b)\w+ (?:por )?aqu[íi](?: mismo)?\b`,
  String.raw`\b(?:(?<=or )e-?mail|e-?mail(?= or (?:call|phone|ring|telephone)))\b(?! ?address)`,
  String.raw`\b(?:post|send|return|mail)\b[^.;@]{0,40}? (?:back )?(?:to us )?(?:in|using) the (?:[\w-]+ )*envelope\b`,
  String.raw`\bin writing\b`,
  String.raw`\b(?:online|contact|web|enquiry|complaints?|request) form\b`,
  String.raw`\bform on (?:our|the) (?:web ?site|web ?page|site|app|portal)\b`,
  String.raw`\b(?:live chat|web ?chat|secure messag(?:e|es|ing))\b`,
  String.raw`\b(?:through|via|using) (?:your|the|our) (?:online |customer |patient |tenant )?(?:account|portal)\b`,
  String.raw`\b(?:sign|log) ?in ?to (?:your|the|our) (?:[\w-]+ ){0,2}(?:account|portal|app)\b[^.;\n]{0,20}? to (?:${DO_EN})\b`,
  String.raw`\b(?:${DO_EN})\b[^.;@\n]{0,60}? (?:online|(?:through|via|using|in|on) (?:your|the|our) (?:[\w-]+ ){0,3}(?:online (?:system|service)|app|portal|account))\b`,
  String.raw`\b(?:online|(?:through|via|using|in|on) (?:your|the|our) (?:[\w-]+ ){0,2}(?:app|portal|account)),? you can (?:${DO_EN})\b`,
  String.raw`\b(?:post|return|send) (?:it|them|this|these|the (?:[\w-]+ )?(?:form|slip)) (?:back )?to (?:us|me)\b`,
  String.raw`\bsend us a message\b`,
  // Pages often hide their address from robots: the way to write is there even if the address is not.
  String.raw`\be-?mail(?: us)?(?: at|:)? ?\[email\W{0,2}protected\]`,
  String.raw`\b(?:complete|fill in|fill out|submit) (?:our|the|this|an?) (?:[\w-]+ ){0,4}form\b`,
  String.raw`\bchat (?:to|with) (?:us|an? \w+) online\b`,
  String.raw`\b(?:upload|submit|send|attach)\b[^.;]{0,40}? (?:online|(?:on|through|via|using|in|to) (?:your|the|our) (?:\w+ )?(?:web ?site|app|portal|account))\b`,
  String.raw`\b(?:send|post|return|mail|write|go|addressed)\b[^.;@]{0,60}? to [^.;@]{0,40}?(?:\bPO Box \d+|\d+[a-z]?,? (?:[A-Z][\w']+ ){1,3}(?:Street|St|Road|Rd|Lane|Avenue|Ave|Way|Square|Drive|Close|Place|Row|Hill|Court|Terrace|Gardens))\b`,
  // Spanish
  String.raw`\b(?:env[íi](?:e|a|en|ar)(?:nos|lo|la)?|escrib(?:a|e|ir)(?:nos)?|escr[íi]ba(?:nos|n)?)(?: un (?:correo|e-?mail|mensaje))?(?: a(?: la direcci[óo]n)?) ${EMAIL}`,
  String.raw`\b(?:env[íi](?:e|a|en|ar)|m[áa]nd(?:e|a|en|ar)|d[ée]j(?:e|a|en|ar)|escr[íi]b(?:a|e|an|ir)|p[óo]ng(?:a|an)|remit(?:a|e|ir))(?:nos|me)? (?:un|una) (?:\w+ )?(?:correo|e-?mail|mensaje|whatsapp|sms|carta|escrito|nota)\b`,
  String.raw`\b(?:por|mediante|a trav[ée]s de(?:l)?|v[íi]a)(?: el| un)? (?:correo(?: electr[óo]nico| postal| certificado)?|e-?mail|chat|whatsapp|sms|escrito|registro electr[óo]nico)\b`,
  String.raw`\b(?:escr[íi]banos|escribirnos|escr[íi]benos)\b`,
  String.raw`\bnos puede[ns]? escribir\b`,
  String.raw`\b(?:respond(?:a|er|e|iendo)|contest(?:e|ar|a|ando)|en respuesta) a (?:este|esta|ese)(?: mismo| misma)? (?:correo|mensaje|e-?mail|carta|escrito|sms)(?: electr[óo]nico)?\b`,
  String.raw`\bformulario(?: (?:web|de contacto|online|en l[íi]nea|electr[óo]nico|de solicitud|de reclamaci[óo]n))?\b`,
  String.raw`\b(?:sede|registro) electr[óo]nic[ao]\b`,
  String.raw`\b(?:a trav[ée]s de|desde|mediante|en|con) (?:la|el|nuestra|nuestro|tu|su) (?:[\wáéíóúñ]+ )?(?:app|aplicaci[óo]n|portal|web|[áa]rea (?:privada|personal|de cliente)s?|oficina virtual|chatbot)\b[^.;\n]{0,40}? (?:${DO_ES})`,
  String.raw`\b(?:${DO_ES})\b[^.;@\n]{0,60}? (?:a trav[ée]s de|desde|mediante|en) (?:la|el|nuestra|nuestro|tu|su) (?:[\wáéíóúñ]+ )?(?:app|aplicaci[óo]n|[áa]rea (?:privada|personal|de cliente)s?|oficina virtual|chatbot)\b`,
  String.raw`\b(?:realizarlo|hacerlo|tramitarlo|solicitarlo)\b[^.;\n]{0,30}? (?:a trav[ée]s de|desde|en|por|mediante) (?:la|esta|nuestra) (?:p[áa]gina )?web\b`,
  String.raw`\bchatbot (?:te|le|os|les) permite (?:[\wáéíóúñ]+ ){0,4}(?:${DO_ES})\b`,
  String.raw`\b(?:env[íi]\w+|remit\w+|s[úu]b\w+|adjunt\w+|aport\w+|present\w+|entreg\w+|hacerlo|h[áa]galo)\b[^.;@]{0,50}? (?:a|en|por|desde|a trav[ée]s de|mediante) (?:la|el|su|nuestra|nuestro) (?:web|p[áa]gina web|portal|aplicaci[óo]n|app|[áa]rea (?:privada|personal|de cliente))\b`,
  String.raw`\b(?:env[íi]|remit|mand|dirij|dirig|escr[íi]b)\w+\b[^.;@]{0,60}? a (?:la |el )?(?:calle|c/|avenida|avda\.?|plaza|paseo|apartado de correos)`,
]

/** Too vague to call a channel open, but clear enough to say it is closed when negated. */
const WEAK = [
  String.raw`\be-?mails?\b`,
  String.raw`\b(?:mail ?box|inbox|letters?|fax(?:es)?|web ?chat|chat|(?:online|web) form|portal|written (?:requests|enquiries|replies|answers|responses)|(?:messages|replies) (?:sent )?to this (?:address|account|number|e-?mail|message))\b`,
  String.raw`\bcorreos?(?: electr[óo]nicos?)?\b`,
  String.raw`\b(?:buz[óo]n|chat|formulario|fax|direcci[óo]n|consultas escritas|solicitudes escritas|mensajes (?:enviados )?a est[ea] (?:direcci[óo]n|correo|buz[óo]n|cuenta))\b`,
  String.raw`\b(?:por|en|a trav[ée]s de) (?:la|nuestra) (?:p[áa]gina )?web\b`,
]

/** JavaScript's \b only knows ASCII letters, so "llamará" would end before its last one. */
const W = String.raw`[\p{L}\p{N}_]`
const EDGE = `(?:(?<!${W})(?=${W})|(?<=${W})(?!${W}))`
const rx = (parts: string[]) =>
  new RegExp(`(?:${parts.map((p) => `(?:${p.replaceAll(String.raw`\b`, EDGE)})`).join('|')})(?!(?<=${W})${W})`, 'giu')
const VOICE_RX = rx(VOICE)
const WRITTEN_RX = rx(WRITTEN)
const WEAK_RX = rx(WEAK)

function matches(regex: RegExp, text: string): { index: number; text: string }[] {
  return [...text.matchAll(regex)].map((m) => ({ index: m.index, text: m[0] }))
}

const NOT_REALLY_NEGATIVE =
  /\b(?:(?:do not|don't|please don't) hesitate|not only|no later than|not later than|why not|no dude[ns]?|no duden?|no dudes|no deje[ns]? de|no tarde[ns]? en|no solo|no sólo|no más tarde|no obstante|no olvide|do not forget|don't forget)\b/giu
const NEGATION =
  /(?<![\p{L}])(?:not|cannot|cant|(?:ca|do|wo|does|is|are|did|could|was|were|has|have|should|need|must|would)n't|unable|no longer|no|never|nor|neither|avoid|stopped|impossible|dejado de|dejamos de|instead of|rather than|ni|tampoco|nunca|imposible|evite|evitar|ya no|en lugar de|en vez de)(?![\p{L}])/iu
/** "If you do not call, we will close your case" is a demand. "If you cannot call" is not. */
const OR_ELSE = /^\W*(?:if you (?:do not|don't|fail to|have not|haven't)|failure to|si no)(?!\p{L})(?! (?:want|wish|have|like|pued|pud|quier|dese|prefier|le es|tien|dispon))/iu
const CLOSED_AFTER =
  /^\W*(?:closed|unavailable|cerrad[oa]|suspendid[oa]|no disponible)(?!\p{L})|^[^,]{0,45}?(?:\b(?:is|are|was|will|can|do|does|has|have|be|been|being)(?: been)?(?: not| retired|n't| no longer| never| now closed| closed| unavailable| discontinued| unmonitored| switched off| offline| down| out of | suspended| withdrawn)|\b(?:cannot|can't|won't|unavailable|unmonitored|unattended)\b|(?<!\p{L})(?:ya )?no (?:est[áa]n?|se|es|son|ser[áa]n?|admite|acepta|funciona|recibe|tiene)(?!\p{L})|(?<!\p{L})no (?:atendid|supervisad|disponible)|(?<!\p{L})ha dejado de|(?<!\p{L})fuera de servicio|(?<!\p{L})(?:ha sido|est[áa]) (?:cerrado|deshabilitado|desactivado|suspendido))/iu
const CLOSED_BEFORE = /(?<!\p{L})(?:unmonitored|unattended|closed|withdrawn|discontinued|removed|retired|switched off|hemos (?:cerrado|eliminado|retirado|desactivado|suprimido))(?!\p{L})[^,]{0,30}$/iu
/** They mention the channel only to say they got something, or where they send things. */
const JUST_MENTIONED =
  /\b(?:thank you|thanks|we (?:have )?received|(?:not|n't)(?: yet)? (?:received?|had|seen|got)|you (?:sent|wrote|contacted)|we (?:have )?(?:sent|wrote|written)|confirmation|registered|your e-?mail address|on (?:file|record|your account)|we hold|on its way|gracias|ha sido recibid[oa]|(?:has|have) been received|hemos recibido|recibimos|no ha recibido|nos (?:envió|escribió|ha enviado|ha escrito)|hemos enviado|confirmación|su dirección de correo|nos consta)\b/iu
/** What they will send, or what will arrive, says nothing about how the person can write to them. */
const THEY_SEND =
  /(?:\b(?:we|they|it|i|team|adviser|advisor|card|letter|decision|result|copy|details|documents?|\w+ (?:has|have|is|are|was|were))\b[^,;]{0,40}?\b(?:write|send|sent|arrive|post|posted|e-?mail|e-?mailed|confirm|confirmed|let you know|notify|notified|inform|informed|contact|text|mailed?|reply|respond|answer|issued?|tell|update)\b|\byou(?:'ll| will| should)?(?: then| also| soon)? (?:receive|get|hear|be (?:sent|told|notified|informed|contacted))\b|(?<!\p{L})(?:le|les|te|os|se) (?:enviar|remitir|mandar|informar|avisar|notificar|comunicar|contestar|responder|har|llegar|escribir|env[íi]|hemos)\p{L}*|(?<!\p{L})(?:recibir[áa]s?|enviaremos|contestaremos|responderemos|notificaremos|comunicaremos|llegar[áa]))/iu
/** A form or portal that only books a visit is not a way to get an answer in writing. */
const BOOKING = /\b(?:appointment|book (?:a|your)|cita(?: previa)?)\b/iu
const BOOKING_TOOL = /form|portal|account|online|web|app|sede|registro|área/iu
/** Any channel that only sets up a phone call is not one either. */
const FOR_A_CALL =
  /\b(?:(?:so|and)(?: that)? (?:we|someone|an? \w+)(?: can|'ll| will) (?:call|phone|ring)|(?<!\b(?:will|can|we|we'll|then) )(?:request|arrange|book|ask for|schedule) an? (?:[\w-]+ )?(?:call|call ?back|phone call|visit)|(?:para que|y) (?:(?:le|te|os|les)|(?:un|una|alg[úu]n|nuestr[oa]) \w+ (?:le|te|os|les)) (?:llam|telefone)|(?:free|available|disponible) (?:for|para) (?:the|a|la|una) (?:call|llamada)|(?:best|good|convenient|suitable) time (?:for us )?to (?:call|ring|phone)|cu[áa]ndo podemos llamar|(?:solicit|ped|pid|concert)\w+ (?:una|la) (?:llamada|videollamada|visita))/iu
/** The line above a form can say that it only gets the person a phone call: "We call you", "Te llamamos nosotros". */
const CALLBACK_HEADING =
  /(?<!\p{L})(?:(?:te|le|os|les) llamamos|we(?:'ll| will)? (?:call|phone|ring) you|(?:request|get|ask for|arrange) an? call ?back|call me back|ll[áa]m(?:adme|ame|enme|eme))(?!\p{L})[^\n]{0,30}$/iu
/** "You need to phone us to get a form": what can be posted afterwards does not avoid the call. */
const CALL_FIRST =
  /(?<!\p{L})(?:start [^.;\n]{0,30}?by (?:tele)?phone|(?<!not |n't )(?:need to|must|have to) (?:first )?(?:call|phone|ring|telephone) [^.;\n]{0,60}? to (?:get|start|request|obtain|be sent|receive)|(?:inici|empie|comien|empez|comenz)\p{L}* [^.;\n]{0,30}?por tel[ée]fono|(?<!no )(?:debe[ns]?|deber[áa][ns]?|tienen? que|necesitas?) llamar [^.;\n]{0,60}? para (?:obtener|iniciar|solicitar|pedir|recibir|que le env[íi]en))(?!\p{L})/iu
const PAPERWORK = /form|post|letter|in writing|online|carta|escrito|correo postal/iu
/** Side doors that do not lead to the person's own case. */
const OTHER_MATTERS =
  /\b(?:(?:general|other|all other|any other) (?:enquir|quer|question|matter|issue)|unsubscribe|survey|feedback|newsletter|encuesta|darse de baja|dejar de recibir|(?:otras|demás) (?:consultas|cuestiones|gestiones)|consultas generales)/iu
/** A channel for one particular matter. If everything else asks for a voice, it may not serve for this case. */
const ONE_MATTER =
  /(?<!\p{L})(?:press|media|journalists?|complain\w*|data protection|privacy|freedom of information|accessib\w*|website problem|(?:problem|issue|error)s? (?:with|on|using) (?:this|the|our) (?:web ?site|web ?page|site|page|app)|(?:problema|error|fallo)s? (?:con|en) (?:la|esta|nuestra) (?:p[áa]gina|web|app|aplicaci[óo]n)|jobs?|careers?|work (?:for|with) us|trabaj\w+ con nosotros|technical (?:problem|issue|support)|vacanc\w*|recruit\w*|fraud|scams?|suppliers?|prensa|quejas?|reclamaci[óo]n(?:es)?|sugerencias?|agradecimientos?|protecci[óo]n de datos|transparencia|accesibilidad|empleo|proveedores|incidencias? t[ée]cnicas?|problemas t[ée]cnicos|soporte t[ée]cnico|fraude)(?!\p{L})/iu
/** "Only by phone", "you must call first": whatever else is written, a call or a visit is said to be needed. */
const VOICE_NEEDED =
  /(?<!\p{L})(?:only (?:be (?:\w+ ){0,2})?(?:by (?:tele)?phone|over the phone|in person|by calling)|(?:by (?:tele)?phone|in person) only|(?<!not |n't |no )(?:must|need to|have to) (?:first )?(?:call|phone|ring|telephone|attend|come in|visit)(?! (?:back|you))|(?:call|phone|ring|telephone) (?:us )?(?:first|before (?:you|sending|completing|filling))|(?:s[óo]lo|solamente|[úu]nicamente|exclusivamente) (?:\w+ ){0,2}?(?:por tel[ée]fono|telef[óo]nicamente|presencial(?:mente)?|en persona|de forma presencial|de manera presencial)|needs? an? (?:(?:tele)?phone|video|face-to-face) (?:interview|call|appointment)|(?:presencial(?:mente)?|por tel[ée]fono) (?:exclusivamente|[úu]nicamente)|(?<!no )(?:debe[ns]?|deber[áa][ns]?|tienen? que) (?:\w+ )?(?:llamar|acudir|personarse|presentarse|comparecer)|llam(?:e|ar) (?:antes|previamente|primero))(?!\p{L})/iu
/** They keep the person informed by these means; it is not how the person writes to them. */
const NOTICES = /(?<!\p{L})(?:reminders?|alerts?|notifications?|updates|comunicaci[óo]n(?:es)?|recordatorios?|notificaci[óo]n(?:es)?|avisos?|confirmaci[óo]n)(?!\p{L}) (?:de|of|for|about|will|se|son|ser[áa]n?|by|por|v[íi]a|a trav[ée]s)(?!\p{L})/iu
/** What they send, not what the person sends. */
const MAILINGS =
  /(?<!\p{L})(?:newsletters?|mailing list|bolet[íi]n(?:es)?|(?:bills?|invoices?|statements?|facturas?|recibos?|extractos?)(?: (?:will be|are|is))?(?: (?:sent|delivered))? (?:by|por) (?:e-?mail|post|correo))(?!\p{L})/iu
/** Open to some people or for one use only. */
const SOME_ONLY =
  /(?<!\p{L})(?:only for|for [^.,;]{1,30} only|(?:s[óo]lo|solamente|[úu]nicamente|exclusiv[oa]s?|exclusivamente) (?:es )?para)(?!\p{L})/iu
const AFTER_TALKING =
  /(?<!\p{L})(?:(?:once|after|when) (?:we|you)(?:'ve| have)? (?:spoken?|talked|called|phoned|call|speak|phone)|after (?:calling|speaking|phoning)|(?:tras|despu[ée]s de|una vez que?(?: haya)?) (?:llam|habl)\p{L}*)(?!\p{L})/iu
/** Only finding something out or downloading it. */
const LOOK_UP = /(?<!\p{L})(?:more information|find out more|further (?:information|details)|read (?:about|our)|download|check (?:the status|your balance)|m[áa]s informaci[óo]n|consult(?:e|ar|a) (?:la|el|los|las)|informaci[óo]n (?:en|sobre)|descarg\p{L}*)(?!\p{L})/iu
const DOES = new RegExp(`(?<!\\p{L})(?:${DO_EN}|${DO_ES}|complete|fill (?:in|out)|rellen\\p{L}*|cumpliment\\p{L}*|env[íi]\\p{L}*|contact(?:o|ar)?|write|escr\\p{L}*)(?!\\p{L})`, 'iu')
/** Changing or cancelling a visit is the matter itself, not a way to arrange one. */
const CHANGE_BOOKING = /(?<!\p{L})(?:cancel|chang|reschedul|modific|anul|cambi|reprogram)\p{L}*/iu
/** Written words that need the person as the writer: "put it in writing", not "a written decision". */
const PERSON_WRITES =
  /\b(?:you|your|please|send|put|reply|respond|ask|apply|request|write|make|submit|tell|us|accept|only|usted|puede|debe|env[íi]\w*|present\w*|solicit\w*|respond\w*|contest\w*|ponga\w*|h[áa]ga\w*|remit\w*|aport\w*|p[íi]da\w*|escrib\w*|formul\w*|deal|happy to|atendemos|tramitamos|gestionamos|admitimos)\b/iu

function splitClauses(text: string): Clause[] {
  const out: Clause[] = []
  const sentence = /[^\n]+?(?:[.!?;:](?=\s|$)|(?=\n)|$)/gu
  for (const s of text.matchAll(sentence)) {
    const body = s[0]
    const cuts: { at: number; link: Clause['link'] }[] = [{ at: 0, link: null }]
    const add = (re: RegExp, link: Clause['link'] = null, ok: (at: number) => boolean = () => true) => {
      for (const m of body.matchAll(re)) if (ok(m.index)) cuts.push({ at: m.index, link })
    }
    add(/(?<!\p{L})(?:but|however|instead,|although|though|so|if|when|while|because|as you|since you|pero|sino|sin embargo|aunque|si|por lo que|así que|mientras|porque|ya que|pues)(?!\p{L})/giu)
    add(/\s[–—-]\s|—/gu)
    add(/,\s*(?=(?:instead|simply|basta|bastará|simplemente|nor|ni solo)(?!\p{L}))/giu)
    add(/\sand\s+(?=(?:do not|don't|not|never|someone|our|it|he|she|they)(?!\p{L}))/giu)
    add(/\sy\s+(?=(?:no|se|te|les|nos|recibir)(?!\p{L}))/giu)
    add(/,\s*(?=(?:please|you|we|only|not|just|use|then|and|no|usted|puede|debe|deberá|solo|sólo|únicamente|tiene|le|y|por favor|rogamos)(?!\p{L}))/giu)
    add(/,\s*(?=(?:call|phone|ring|telephone|dial|speak|visit|book|make|ll[áa]m|pida|solicite|acuda|concierte|hable))/giu)
    add(/\s(?:and|y)\s+(?=(?:please|you|we|must|call|phone|ring|usted|debe|deberá|puede|ll[áa]m|pida|solicite|acuda|le)(?!\p{L}|\p{L}))/giu)
    add(/\sy\s+(?=ll[áa]m)/giu)
    // "If you cannot call, email us" and "not by phone, write to us": the comma ends the "not".
    // "You cannot email, write to us or use the form" stays whole, so nothing opens by mistake.
    add(/,\s*(?=(?:e-?mail|write|reply|respond|contact|send|text|message|drop|leave|fill|complete|go to|select|choose|use|log|sign|m[áa]nd|d[ée]j|escr[íi]b|env[íi]|respond|contest|utilice|rellene|cumplimente))/giu, null, (at) => {
      const before = body.slice(0, at)
      return /^\s*(?:if|when|si|cuando)(?!\p{L})/iu.test(before) || matches(VOICE_RX, before).length > 0
    })
    add(/(?<!\p{L})(?:unless|until|except|other than|hasta que|a menos que|salvo|excepto|más que|si no es|a no ser que)(?!\p{L})/giu, 'unless')
    add(/(?<!\p{L})(?:without|sin)(?!\p{L}| embargo| delay| demora| falta| coste| compromiso)/giu, 'without')
    cuts.sort((a, b) => a.at - b.at)
    cuts.forEach((c, i) => {
      const end = cuts[i + 1]?.at ?? body.length
      if (end > c.at) {
        out.push({ start: s.index + c.at, end: s.index + end, text: body.slice(c.at, end), link: c.link })
      }
    })
  }
  return out
}

/** The whole sentence that a position falls in. */
function plainSentence(text: string, at: number): string {
  const start = Math.max(...['. ', '! ', '? ', '\n'].map((m) => text.lastIndexOf(m, at))) + 1
  const end = text.slice(at).search(/[.!?](?=\s|$)|\n/)
  return text.slice(start, end < 0 ? text.length : at + end)
}

/** The last line with words before the one that a position falls in. */
function lineAbove(text: string, at: number): string {
  return text.slice(0, text.lastIndexOf('\n', at - 1) + 1).trimEnd().split('\n').at(-1) ?? ''
}

function findChannels(text: string): Span[] {
  const spans: Span[] = []
  let previousNegated = false
  const callFirst = text.search(CALL_FIRST) >= 0
  // "You need to call us, or email…" leaves a choice.
  const voiceNeeded = [...text.matchAll(new RegExp(VOICE_NEEDED, 'giu'))].some((m) => {
    const rest = plainSentence(text, m.index).slice(m[0].length)
    const or = rest.search(/(?<!\p{L})(?:or|o|u)(?!\p{L})/iu)
    return or < 0 || matches(WRITTEN_RX, rest.slice(or)).length === 0
  })
  const outside = (line: string) => matches(VOICE_RX, text.replace(line, ' ')).length > 0
  for (const clause of splitClauses(text)) {
    const plain = clause.text.replace(NOT_REALLY_NEGATIVE, (m) => ' '.repeat(m.length))
    const orElse = OR_ELSE.test(plain)
    const negatedAt = orElse ? -1 : plain.search(NEGATION)
    const negatedBefore = (at: number) => {
      if (clause.link === 'unless') return false
      // "You can do it without calling" is good news. "We cannot do it without calling you" is not.
      if (clause.link === 'without') return !previousNegated
      return negatedAt >= 0 && negatedAt < at
    }
    const push = (kind: SpanKind, at: number, value: string) =>
      spans.push({ kind, start: clause.start + at, end: clause.start + at + value.length, text: value })

    const voice = matches(VOICE_RX, clause.text).filter((m) => {
      const before = clause.text.slice(0, m.index)
      const rest = clause.text.slice(m.index)
      // "We need to speak to our contractor" asks nothing of the person.
      if (/\b(?:we|i|they)\b[^,;]{0,30}$/iu.test(before) && /^\S*\s*(?:speak|talk|spoken|speaking|talking)\S*(?: directly)? (?:to|with) (?!you|someone)/iu.test(rest)) return false
      // A number to send a text message to is not a call.
      if (new RegExp(`${PHONE}$`, 'u').test(m.text) && !new RegExp(`\\b${CALL}|\\bll[áa]m`, 'iu').test(m.text)) return !/\b(?:text|sms|whatsapp|fax|reference|account)\b/iu.test(before)
      return true
    })
    const said = plainSentence(text, clause.start)
    for (const m of voice) {
      // "cannot call" holds the negation inside the match itself.
      const inside = !orElse && clause.link !== 'unless' && (NEGATION.test(m.text) || /\bunable\b/i.test(m.text))
      const after = clause.text.slice(m.index + m.text.length)
      const lineClosed = /line|phone|tel[ée]f/iu.test(m.text) && /^[^,]{0,25}?\b(?:closed|not open|not available|unavailable|down|out of service|cerrad\w+|no disponible)\b/iu.test(after)
      if (!negatedBefore(m.index) && !inside && !lineClosed) push('voice', m.index, m.text)
    }

    const mentionedOnly = JUST_MENTIONED.test(clause.text)
    const written = matches(WRITTEN_RX, clause.text)
    /** A short line above that works as a heading. */
    const heading = (at: number) => {
      const line = lineAbove(text, clause.start + at)
      return line.length <= 70 && !/[.!?]$/u.test(line) ? line : ''
    }
    const inDoubt = (m: { text: string }, sentence: string, about: string) =>
      voiceNeeded ||
      OTHER_MATTERS.test(about) ||
      AFTER_TALKING.test(sentence) ||
      (SOME_ONLY.test(sentence) && outside(sentence)) ||
      (ONE_MATTER.test(`${about} ${m.text}`) && outside(sentence)) ||
      (!m.text.includes('@') && LOOK_UP.test(sentence) && !DOES.test(sentence))
    /** "This mailbox is not read: name@example.org". */
    const lead = text.slice(0, clause.start).split('\n').at(-1)!.match(/[^.!?]*:\s*$/u)?.[0] ?? ''
    const leadClosed = NEGATION.test(lead) && matches(WEAK_RX, lead).length > 0 && matches(VOICE_RX, lead).length === 0
    const isClosed = (m: { index: number; text: string }) =>
      (leadClosed && /^\W*$/u.test(clause.text.slice(0, m.index))) ||
      negatedBefore(m.index) ||
      CLOSED_AFTER.test(clause.text.slice(m.index + m.text.length)) ||
      CLOSED_BEFORE.test(clause.text.slice(0, m.index)) ||
      // "By email we cannot help you."
      (/^(?:by|via|through|por|mediante|v[íi]a|a trav)/iu.test(m.text) && /^\W*$/u.test(clause.text.slice(0, m.index)) && /^,?\s*(?:no|we (?:cannot|can't|do not|don't))(?!\p{L})/iu.test(clause.text.slice(m.index + m.text.length)))
    for (const m of written) {
      const before = clause.text.slice(0, m.index)
      if (isClosed(m) || /(?:no-?reply|do-?not-?reply|noresponder|no-responder)[\w.-]*@/i.test(m.text)) push('closed', m.index, m.text)
      // Not a way for the person to write.
      else if (mentionedOnly || THEY_SEND.test(before) || FOR_A_CALL.test(said) || ((NOTICES.test(before) || MAILINGS.test(before + m.text)) && !m.text.includes('@'))) continue
      else if (callFirst && PAPERWORK.test(m.text) && !m.text.includes('@')) continue
      else if (OTHER_MATTERS.test(said) && voiceNeeded) continue
      else if (/form/iu.test(m.text) && CALLBACK_HEADING.test(lineAbove(text, clause.start + m.index))) continue
      else if (BOOKING_TOOL.test(m.text) && BOOKING.test(`${clause.text}\n${heading(m.index)}`) && !CHANGE_BOOKING.test(`${said}\n${heading(m.index)}`)) continue
      else if (/form/iu.test(m.text) && voice.length > 0 && !/^,/.test(clause.text.slice(m.index + m.text.length)) && !/(?<!\p{L})(?:or|o|u)(?!\p{L})/iu.test(clause.text)) continue
      else if (/^(?:in writing|por escrito)$/iu.test(m.text) && !PERSON_WRITES.test(clause.text)) continue
      // In doubt: show the words and ask the person to check them. A wrong "you can write to them" costs most.
      else push(inDoubt(m, said, `${heading(m.index)}\n${said}`) ? 'maybe' : 'written', m.index, m.text)
    }
    for (const m of matches(WEAK_RX, clause.text)) if (!mentionedOnly && isClosed(m)) push('closed', m.index, m.text)
    if (clause.link === null) previousNegated = negatedAt >= 0
  }
  return spans
}

const MONTHS = [
  ['january', 'jan', 'enero'],
  ['february', 'feb', 'febrero'],
  ['march', 'mar', 'marzo'],
  ['april', 'apr', 'abril'],
  ['may', 'mayo'],
  ['june', 'jun', 'junio'],
  ['july', 'jul', 'julio'],
  ['august', 'aug', 'agosto'],
  ['september', 'sept', 'sep', 'septiembre', 'setiembre'],
  ['october', 'oct', 'octubre'],
  ['november', 'nov', 'noviembre'],
  ['december', 'dec', 'diciembre'],
]
const monthNumber = (name: string) => MONTHS.findIndex((m) => m.includes(name.toLowerCase())) + 1
const MONTH = MONTHS.flat().sort((a, b) => b.length - a.length).join('|')

const NUMBER_WORDS: Record<string, number> = {
  one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  fourteen: 14, fifteen: 15, twenty: 20, 'twenty-one': 21, 'twenty-eight': 28, thirty: 30, sixty: 60,
  un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  quince: 15, veinte: 20, treinta: 30,
}
const NUMBER = `\\d{1,3}|${Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length).join('|')}`

const RELATIVE_RX = new RegExp(
  String.raw`(?<!\p{L})(?:within|(?:with)?in the next|over the next|you have|you've got|en(?: el| un)? plazo(?: m[áa]ximo)? de|dentro de(?: los)?|en los (?:pr[óo]ximos|siguientes)|en un m[áa]ximo de|tienes?|dispones? de)\s+(${NUMBER})\s*(?:\(\w+\)\s*)?(working |business |calendar )?(days?|weeks?|months?|d[íi]as?|semanas?|mes(?:es)?)(?!\p{L})(\s+(?:h[áa]biles|laborables|naturales))?`,
  'giu',
)
const DATE = String.raw`(?:(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado|domingo),?\s+)?(?:(?<iso>\d{4}-\d{2}-\d{2})|(?<nd>\d{1,2})[/.](?<nm>\d{1,2})[/.](?<ny>\d{4})|(?<d>\d{1,2})(?:st|nd|rd|th|º)?(?:\s+(?:de|of))?\s+(?<mon>${MONTH})(?:,?\s+(?:de(?:l)?\s+)?(?<y>\d{4}))?|(?<mon2>${MONTH})\s+(?<d2>\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(?<y2>\d{4}))?)`
const ABSOLUTE_RX = new RegExp(
  String.raw`(?<!\p{L})(?<lead>by|before|no later than|not later than|until|on or before|deadline(?: is| of|:)?|due(?: on| by)?|antes del?(?: d[íi]a)?|hasta el(?: d[íi]a)?|a m[áa]s tardar el|como m[áa]ximo el|plazo:?|(?:vence|finaliza|termina) el(?: d[íi]a)?|antes de)\s+(?<time>(?:noon|midday|midnight|close of business|the end of|las \d{1,2}(?:[:.]\d\d)?(?: horas)?|\d{1,2}(?:[:.]\d\d)?\s*(?:am|pm))\s+(?:on\s+|del(?: d[íi]a)?\s+)?)?(?:the\s+)?${DATE}(?![\p{L}\d])`,
  'giu',
)
const WEEKDAYS = [
  ['sunday', 'domingo'], ['monday', 'lunes'], ['tuesday', 'martes'], ['wednesday', 'miércoles', 'miercoles'],
  ['thursday', 'jueves'], ['friday', 'viernes'], ['saturday', 'sábado', 'sabado'],
]
const WEEKDAY_RX = new RegExp(
  String.raw`(?<!\p{L})(by|before|no later than|antes del?|hasta el|a m[áa]s tardar el)\s+(?:next\s+|this\s+|pr[óo]ximo\s+)?(${WEEKDAYS.flat().join('|')})(?!\p{L}|,?\s+(?:the\s+)?\d)`,
  'giu',
)
/** "We will reply within 10 days" is their promise, not the reader's deadline. */
const THEIR_PROMISE =
  /(?:\b(?:we|our team|an advis[eo]r)(?:'ll| will| aim| try| can| usually| normally)|\b(?:we|will|a|an|our|to receive) (?:reply|respond|answer|response|contact you|get back to you)\b[^.]*$|\b(?:le|les|te) (?:responder|contestar|contactar|llamar)|\bwill (?:arrive|take|be (?:sent|delivered|ready|processed|posted|paid))\b|(?<!\p{L})(?:recibir[áa]|llegar[áa]|responderemos|contestaremos|resolveremos|contactaremos))/iu

function findDeadlines(text: string, receivedOn: string): { span: Span; date: string }[] {
  const out: { span: Span; date: string }[] = []
  const add = (index: number, value: string, date: string | null) => {
    if (!date) return
    const before = text.slice(0, index)
    const sentenceStart = Math.max(...['. ', '! ', '? ', '; ', '\n'].map((s) => before.lastIndexOf(s))) + 1
    const lead = before.slice(sentenceStart)
    const youAct = /\b(?:you (?:will )?(?:must|need|should|have to)|please|debe|deberá|tiene que|rogamos)\b/iu.test(lead)
    if (!youAct && THEIR_PROMISE.test(lead)) return
    out.push({ span: { kind: 'deadline', start: index, end: index + value.length, text: value }, date })
  }

  for (const m of text.matchAll(RELATIVE_RX)) {
    const n = NUMBER_WORDS[m[1]!.toLowerCase()] ?? Number(m[1])
    const unit = m[3]!.toLowerCase()
    const working = /working|business|h[áa]biles|laborables/i.test(`${m[2] ?? ''}${m[4] ?? ''}`)
    if (!n) continue
    const date = /^(?:week|semana)/.test(unit)
      ? addDays(receivedOn, n * 7)
      : /^(?:month|mes)/.test(unit)
        ? addMonths(receivedOn, n)
        : working
          ? addBusinessDays(receivedOn, n)
          : addDays(receivedOn, n)
    add(m.index, m[0], date)
  }

  for (const m of text.matchAll(ABSOLUTE_RX)) {
    const g = m.groups!
    let date: string | null
    if (g.iso) {
      const [y, mo, d] = g.iso.split('-').map(Number)
      date = isoDate(y!, mo!, d!)
    } else if (g.nd) {
      date = isoDate(Number(g.ny), Number(g.nm), Number(g.nd)) // day first, as in Europe
    } else {
      const month = monthNumber((g.mon ?? g.mon2)!)
      const day = Number(g.d ?? g.d2)
      const year = g.y ?? g.y2
      const from = Number(receivedOn.slice(0, 4))
      date = isoDate(year ? Number(year) : from, month, day)
      if (!year && date && date < receivedOn) date = isoDate(from + 1, month, day)
    }
    // "Before the 15th" means the 14th is the last safe day.
    if (date && !g.time && /^(?:before|antes)/i.test(g.lead!)) date = addDays(date, -1)
    add(m.index, m[0], date)
  }

  for (const m of text.matchAll(WEEKDAY_RX)) {
    const day = WEEKDAYS.findIndex((names) => names.includes(m[2]!.toLowerCase()))
    const from = new Date(`${receivedOn}T00:00:00Z`).getUTCDay()
    // The next one after the day it arrived: the earliest reading is the safe one.
    const ahead = (day - from + 7) % 7 || 7
    add(m.index, m[0], addDays(receivedOn, /^(?:before|antes)/i.test(m[1]!) ? ahead - 1 : ahead))
  }
  return out
}

const REFERENCE_RX =
  /(?<![\p{L}])(?:(?:your |our |su |nuestra )?(?:case|claim|ticket|complaint|application|customer|policy|account)?\s*(?:reference|ref|case|claim|ticket|expediente|referencia|incidencia|reclamaci[óo]n|solicitud)\.?)(?:\s*(?:number|no\.?|n[ºo°]\.?|n[úu]m(?:ero|\.)?|code|is|es))*\s*[:#]?\s*((?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]{2,}[A-Z0-9])(?![\p{L}\d])/giu

function findReference(text: string): Span | null {
  const m = [...text.matchAll(REFERENCE_RX)][0]
  if (!m) return null
  const start = m.index + m[0].length - m[1]!.length
  return { kind: 'reference', start, end: start + m[1]!.length, text: m[1]! }
}

export function detectLang(text: string): Lang {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? []
  const count = (list: string) => {
    const set = new Set(list.split(' '))
    return words.filter((w) => set.has(w)).length
  }
  const es = count('el la los las de del que en por para su con una un no le se y llame cita correo teléfono estimado estimada gracias debe puede')
  const en = count('the of to you your we our and is for by please call us with this that not can must phone email dear thank')
  return es > en ? 'es' : 'en'
}

/** Earlier entries win when two spans overlap. */
const PRIORITY: SpanKind[] = ['reference', 'written', 'maybe', 'closed', 'voice', 'deadline']

function resolveOverlaps(spans: Span[]): Span[] {
  const ranked = [...spans].sort(
    (a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind) || b.end - b.start - (a.end - a.start),
  )
  const kept: Span[] = []
  for (const s of ranked) if (!kept.some((k) => s.start < k.end && k.start < s.end)) kept.push(s)
  return kept.sort((a, b) => a.start - b.start)
}

function sentenceAround(text: string, span: Span): string {
  let start = 0
  for (const m of text.slice(0, span.start).matchAll(/[.!?](?=\s)\s+|\n+/g)) start = m.index + m[0].length
  const rest = text.slice(span.end)
  const stop = rest.search(/[.!?](?=\s|$)|\n/)
  const end = stop < 0 ? text.length : span.end + stop + (rest[stop] === '\n' ? 0 : 1)
  const sentence = text.slice(start, end).trim().replace(/\s+/g, ' ')
  return sentence.length <= 240 ? sentence : `${sentence.slice(0, 237).replace(/\s+\S*$/, '')}…`
}

export function analyseText(original: string, receivedOn: string): Analysis {
  // Same length, so every offset still points into the original.
  const text = original.replace(/[’‘]/gu, "'")
  const reference = findReference(text)
  const deadlines = findDeadlines(text, receivedOn).sort((a, b) => (a.date < b.date ? -1 : 1))
  const spans = resolveOverlaps([
    ...(reference ? [reference] : []),
    ...findChannels(text),
    ...deadlines.map((d) => d.span),
  ]).map((s) => ({ ...s, text: original.slice(s.start, s.end) }))
  const first = (kind: SpanKind) => spans.find((s) => s.kind === kind)
  const verdict: Verdict = first('written') ? 'written_open' : first('maybe') ? 'unclear' : first('voice') ? 'voice_only' : 'unclear'
  const toQuote = first('written') ?? first('maybe') ?? first('voice') ?? first('closed')
  return {
    lang: detectLang(text),
    verdict,
    spans,
    reference: reference?.text ?? null,
    deadline: deadlines[0]?.date ?? null,
    quote: toQuote ? sentenceAround(original, toQuote) : null,
  }
}

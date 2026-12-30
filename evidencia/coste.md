# ¿Puede el uso público generar un cargo?

Revisado el 30 de diciembre de 2026 con la documentación oficial y la cuenta real, solo en lectura.

**Respuesta corta: no, mientras la cuenta siga en el plan gratuito.** El riesgo real no es una deuda: es que la web se
pare. Solo pasar a un plan de pago cambia esto, y la documentación no describe que el uso o un ataque lo provoquen.

| Qué puede pasar | Qué ocurre | Fuente |
|---|---|---|
| Mucho tráfico o un ataque a la web | Amplify Basic pausa lo agotado hasta el mes siguiente: 1 millón de peticiones, 100 GB. No factura | [Precios de Amplify](https://aws.amazon.com/amplify/pricing/) |
| Mucho uso de la base de datos | La demo no la usa. Al agotar 100 BCU-hora se pausa. En diciembre se han usado 0,82 | Igual |
| Abuso de Amazon Nova | Hace falta una cuenta y el registro está cerrado. Tope: 10 lecturas por persona y 100 en total al día. Peor caso calculado: unos 0,08 USD al día, 14 USD hasta el 23 de junio, del crédito (textos de 8.000 letras, contando un token por letra) | `migrations/20261224100000_second_reading_limits.sql`; precio de Nova Lite en Estocolmo |
| Registros en CloudWatch | Gastan crédito, no dinero. Hoy hay menos de 0,1 MB guardados | Cuenta |
| Se acaba el crédito o llega el 23 de junio de 2027 | AWS cierra la cuenta y la web deja de verse. Guarda los datos 90 días | [Planes](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) |
| Cambio automático a un plan de pago | Solo por actos de la cuenta: unirse a AWS Organizations, Control Tower, red de socios, contratos, Skill Builder Team o cumplimiento HIPAA/SEC | Igual |
| GitHub | Repositorio público gratis. Sin método de pago, el uso extra se bloquea. No hay Actions | [Actions](https://docs.github.com/en/billing/managing-billing-for-your-products/about-billing-for-github-actions) |
| YouTube | Publicar un vídeo no tiene coste ni se cobra por visitas | Condición conocida; no hay página oficial leída que lo diga con esas palabras |

AWS lo resume así para el alta nueva: "You will not incur charges until you upgrade to a paid plan"
([alta en AWS](https://docs.aws.amazon.com/accounts/latest/reference/sign-in-new.html)).

**La cuenta ya pertenece a una organización de AWS.** No la creamos nosotros: con el alta nueva, los proyectos de cada
persona forman su organización desde el primer día (misma página). El plan sigue siendo FREE siete días después.

## Qué no hacer

No añadir una tarjeta, no pulsar "Upgrade", no crear ni unir organizaciones, no contratar en Marketplace.

## Apagado

Hay un comando preparado y ensayado en local, sin ejecutar en AWS. "Cerrar" cambia la web por una página de cierre y se puede deshacer;
las direcciones de despliegues antiguos siguen visibles. "Borrar" elimina la app y sus bases de datos, y no se puede deshacer.

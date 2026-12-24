# Privacidad: afirmación por afirmación

Revisión del 24 de diciembre de 2026. «Prueba» es una prueba automática (`npm test`); «en AWS» es
una comprobación en la vista previa. Veredictos: **exacta**, **corregida** (era inexacta y ya está
cambiada en el código) o **cambiar** (pendiente en el vídeo).

## App

| Frase exacta | Respaldo | Veredicto |
|---|---|---|
| "Everything here is invented and nothing is saved." / "The demo keeps nothing. It is gone when you close or reload the page." | `src/data/sample.ts` y el almacén de la demo: solo memoria, sin `localStorage` ni red. En AWS: la demo funciona con el servidor caído | Exacta |
| "Your cases are saved only in this browser, on this device. If you clear its data, they are gone." | `src/data/localStore.ts` | Exacta. Sin cifrar: quien use ese navegador puede leerlos (dicho en el README) |
| "Your cases are saved in your account. Other users cannot see them." | Permisos por fila; prueba "hides it from another user" | Corregida: antes decía "Only you can see them", falso porque quien administra la base sí puede |
| "The reply is read on your device with simple rules." | `src/core/rules.ts`, sin red; la CSP solo permite conectar con el propio servidor | Exacta. Con cuenta, al pulsar "Save case" el texto sí se guarda en AWS |
| "It goes in the letter and is saved with the case." (motivo) | La base rechaza un motivo no elegido; prueba "refuses to store a reason that was not chosen" | Exacta |
| "Not included: your letter, your reason, your email address and your history." (enlace) | `open_reply_link` devuelve solo el texto compartido, idioma, estado y caducidad; prueba "shows a signed-out visitor the shared text and nothing else" | Exacta para lo que añade la app. Si la persona reescribe su motivo con otras palabras, saldrá: por eso hay vista previa |
| "For your safety we do not keep the link" | Solo se guarda SHA-256 de 256 bits aleatorios; prueba "hides the token hash" | Exacta |
| "Anyone with the link could have written this. We do not check who answers." | No hay identificación de quien contesta | Exacta |
| "It takes one answer and stops working on …" | Pruebas "takes one answer" y "stops working when withdrawn or expired" | Exacta |
| "Adds only their name, whether they answered in writing, and how long it took, mixed with at least 4 other people. Never your text, your reason or your name." | `private.publish_directory`; prueba "needs 5 people, counts each once and gives bands" | Exacta. "Their name" es el de la organización, tal como lo escribió alguien |
| "…so nobody can work out one person's case." (directorio) | Comparando una semana con la siguiente aún puede deducirse algo | Corregida: "which makes it hard to work out one person's case" |
| "Delete this case and its history? You cannot undo this." | Borrado en cascada, comprobado en AWS | Corregida: si el caso contaba en el directorio, ahora avisa de que sale en la siguiente actualización semanal |

## README

| Afirmación | Respaldo | Veredicto |
|---|---|---|
| "Whoever runs the app can [read them]. They are not end-to-end encrypted." | El dueño de la cuenta de AWS administra la base | Exacta |
| "Postgres on AWS (Stockholm)" | Vista previa en `eu-north-1` | Exacta |
| "Database backups can keep a copy for about 1 more day." | `env get`: `BackupRetentionDays: 1` | Exacta con ese ajuste; si cambia, cambia la frase |
| "The database keeps a technical log for 7 days…" | Grupo de registros con retención de 7 días. Las 44 entradas leídas (20 errores, sus 20 instrucciones y 4 avisos) no contenían datos de los casos de prueba: los valores salen como `$1` | Exacta. No se puede descartar que una operación lenta registre valores |
| "No analytics, no advertising, no AI model, and no other company's scripts or fonts." | Dependencias de `package.json`, CSP y letra servida desde la propia web | Exacta. Si se activa Bedrock hay que cambiarla |
| "Links in them are not active" | React muestra las respuestas como texto | Exacta |

## Lo que la app no dice y conviene saber

- **Bedrock:** hoy no sale nada hacia ningún modelo, en ninguna región.
- **Registro de visitas:** apagado en la vista previa. En `production` Amplify guarda por defecto una
  muestra del 5 % de las visitas; habrá que decirlo antes de abrir la versión final.
- **Sesión:** al entrar con cuenta, la sesión se guarda en el navegador hasta cerrarla.
- **Enlace de respuesta:** va detrás de `#`, así que el navegador no envía el código al pedir la
  página. Sí lo envía a la función que abre el enlace.
- **Enlace de vista previa:** cualquiera que lo tenga abre la web y la demo. Los datos exigen cuenta.

## Vídeo (segunda versión)

| Frase exacta | Comprobación |
|---|---|
| "It never adds your reason unless you choose to." | Exacta: opción por defecto "Nothing about me" y pruebas de la carta (`npm test`) |
| "They open a link, without an account, and answer in writing." | Exacta: `prueba-en-aws.txt` |
| "The dates shown here are sample data." | Exacta: capturas de la demo, rotuladas "Invented example" |
| "Amplify hosts the app, handles sign-in, and keeps each person's cases apart inside the database." | Exacta: seguridad por filas en `migrations/` y `prueba-en-aws.txt`. Separa a unos usuarios de otros, no de quien administra la app |

La primera versión del vídeo queda sustituida: enseñaba la app sin la puerta y decía que el
historial se guardaba en el navegador, y en la demo no se guarda nada.

## Artículo

Frases exactas: "Other users cannot see them", "The app cannot verify who is answering",
"without access to any table". Matices necesarios: el inicio de sesión protege los casos guardados
en una cuenta (sin cuenta quedan en el navegador, sin cifrar), y la puerta sigue cerrada solo si la
app reconoce que vuelven a pedir una llamada.
Frases que no se deben usar: "only you can see it", "private", "anonymous", "encrypted",
"verified answer", "we never store your data".

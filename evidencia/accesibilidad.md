# Accesibilidad: qué se probó y qué no

30 de diciembre de 2026, en un Mac, con la demo y textos inventados. Es una comprobación propia, no una auditoría
externa ni una certificación, y no la ha hecho una persona que use lector de pantalla a diario.

## Probado

| Prueba | Resultado |
|---|---|
| Firefox 162.0.2 real, demo completa solo con teclado: ejemplo, error, lectura, motivo, copiar, guardar, crear la puerta, responder y volver | 35 de 35 tras corregir |
| Lo mismo con colores forzados de alto contraste y movimiento reducido | 35 de 35 tras corregir |
| Safari 27.3.1 real, la misma demo completa solo con teclado (Opción+Tab) | Completada; 33 de 35 comprobaciones. Las otras 2 (contorno del foco en los dos últimos controles) quedaron sin confirmar: la ventana de prueba ya no estaba delante |
| Safari, 1280 y 390 px de ancho, 3 pantallas | Sin desplazamiento horizontal |
| Safari: atrás, adelante, recarga, copiar y descarga del calendario | Funcionan; sin errores de JavaScript |
| Safari: texto pegado en la demo | Ninguna petición nueva, nada en almacenamiento, cookies ni dirección; desaparece al recargar |
| Chrome, 5 pantallas: orden y visibilidad del foco, nombres, encabezados, ids, contraste 4,5:1 y 3:1 | Sin fallos |
| Chrome, zoom al 200 % y al 400 % | Sin desplazamiento horizontal ni controles de menos de 24 px |

## Qué recibe un lector de pantalla

Leído en los avisos (`role=status` y `role=alert`), las etiquetas y el foco de la página:

- Al elegir un ejemplo: nombre, veredicto y qué significa. Al pulsar "Read the reply", el foco va al resultado, que lleva el veredicto como descripción.
- La frase que pide voz lleva delante "asks for your voice", así que no depende del color ni del tachado.
- Errores: se anuncian y quedan unidos al campo. Copiar: "Copied." La puerta: "Written channel open" cuando se abre.

En Safari, con sus ajustes de fábrica, Tab solo recorre campos de texto y poco más; para llegar a botones y enlaces hay que usar
Opción+Tab. Es una decisión de Safari, no de la app, y no se cambió.

## Fallos encontrados y corregidos

1. Al elegir un ejemplo cambiaba el resultado sin que un lector de pantalla lo supiera.
2. El error de campo vacío se anunciaba, pero el campo no quedaba marcado ni recibía el foco.
3. Con colores forzados, el texto marcado salía blanco sobre amarillo, y la fecha y la referencia no se distinguían.

## No probado

- **VoiceOver.** Se encendió, pero se cerró durante la prueba y no quedó registro de lo que leyó. No cuenta como prueba.
- **Papel en Safari.** Se comprobó que el botón pide imprimir y cómo queda la hoja con los estilos de papel en pantalla; no se abrió el diálogo ni se imprimió.
- **NVDA, JAWS, TalkBack y personas usuarias reales.**

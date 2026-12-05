# Puerto Fortuna

[Jugar](https://jhontavera.github.io/clases-matematicas/cursos/calculo/puerto-fortuna/)

Aventura de inventarios con tres contratos: fórmula de Wilson, descuentos con capacidad limitada y punto de reorden con plazo de entrega.

Visita Compras, Almacén y Ventas; guarda los informes y firma tu estrategia en el despacho. En celulares, la cámara centra la oficina elegida y se reajusta al girar la pantalla. El diálogo y la ficha tienen espacios separados; los textos largos se pueden desplazar. «Ver ficha» amplía los datos. El fondo comienza en $15.000 y la meta es $45.000. Los valores son ficticios y los supuestos están en las reglas del juego.

La radio está integrada en la ilustración, sobre una mesita de madera del patio. Toca directamente la radio para escuchar Tropico; otro toque la apaga. El dial se ilumina y aparecen pequeñas notas musicales mientras suena. No hay un botón de radio en la barra superior. Siempre vuelve a estar apagada al recargar, incluso si antes estaba encendida. Comenzar, continuar y avanzar los diálogos no activan la música. El volumen se ajusta en Menú → Opciones de sonido, independientemente de las voces. El menú incluye los créditos. La partida se conserva en el navegador.

## Créditos

- Música: Tropico, archivo «Tropico Music 1 39.mp3» aportado por Jhon Tavera para esta actividad. Música y derechos de sus respectivos titulares.
- Ilustraciones: generadas con herramientas de imágenes de OpenAI.
- Soniditos de conversación y celebración: síntesis con Web Audio.

## Archivos

`index.html`, `adventure.css` y `adventure.js` contienen la aventura; `campaign.js` gestiona contratos y recompensas; `model.js` calcula inventarios y costos; `assessment.js` conserva las primeras propuestas y habilita la revisión final. `assets/` contiene las imágenes, el icono y el audio. No requiere dependencias ni compilación para servir esta carpeta.

Revisión de esta corrección en navegador: 320×568, 360×640, 390×844, 430×932, 768×1024, 568×320, 667×375, 844×390, 932×430, 1024×600 y escritorio 1366×768. Se verificaron encuadres de las tres oficinas, giro sin franjas vacías, ausencia de superposición entre ficha y diálogo, proporciones de los personajes, botones visibles, desplazamiento y fichas ampliables, incluido el contrato con descuentos. Sin errores en consola. Pruebas del modelo y la campaña verificadas. Son pruebas de tamaños de pantalla en navegador, no de dispositivos físicos.

Radio de la mesita verificada: carga inicial sin música, encendido y apagado al tocar el objeto, regreso de las oficinas, dial y notas musicales. Zona táctil visible y accesible en 320×568, 390×844, 568×320, 844×390 y 1366×768. Rótulos del patio reubicados para dejar libre la radio. Arte, herramienta y prompts documentados en ARTE-RADIO.txt.

## Uso en evaluación

Las oficinas entregan datos y la libreta los reúne. Durante los contratos no se muestra el desarrollo de Wilson, ni una recomendación del lote correcto. Los balances parciales muestran solamente las cuentas de la decisión entregada. Al terminar el tercer contrato, o si la empresa cierra por agotar el fondo, aparece «Revisión de la gerencia»: primeras propuestas, número de intentos y comparación con el óptimo. El desarrollo del modelo se abre dentro de esa revisión. Si la partida termina antes, sólo se revisan los contratos entregados.

Rehacer conserva la primera propuesta y actualiza el resultado económico. Se advierte al estudiante antes de firmar. El registro se guarda localmente y se elimina al empezar otra empresa; no es un sistema de entrega o calificación protegido. Las partidas antiguas sólo pueden recuperar las respuestas que aún conservaban.

## Revisión de experiencia

El personaje conserva su tamaño mientras se escribe el diálogo, entre sus páginas y al aparecer un informe. Los textos largos se desplazan dentro de su panel. El objetivo respeta el espacio de la barra de dinero; los resultados abren desde el título. En móvil, la comparación final muestra ambas cantidades sin desplazamiento lateral.

Se completaron los tres contratos en navegador, incluido un reintento y la recuperación de las primeras propuestas al recargar. Se revisaron 320×568, 390×844, 844×390 y 1366×768. Las pruebas del modelo, campaña, registro y empaquetado pasan; no se observaron errores en consola durante el recorrido. Las pruebas de tamaño no sustituyen pruebas en dispositivos físicos. El alcance y las calificaciones del revisor están en [REVISION-UX.txt](REVISION-UX.txt).

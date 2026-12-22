# Versiones del dashboard

La versión está en `package.json` (`"version"`) y se ve en **Ajustes**, arriba a la derecha. En cada cambio que se publique:

- Arreglo o ajuste chico: subir el último número (1.0.0 → 1.0.1, se muestra «1.0.1»).
- Algo nuevo: subir el del medio (1.0.x → 1.1.0, se muestra «1.1»).
- Agregar una línea acá, arriba de todo, con la fecha.

## 1.41 — 22/12/2026

- Prospectos: en Contactado, «Mandar el boceto» muestra todas las opciones con «Ver», «Copiar link» y «WhatsApp» (abre el chat con el link escrito; si no hay celular cargado, se elige el contacto). Ahí también se elige cuál es la principal, así que en esa fase la lista deja de repetirse en el check Boceto.
- Cada opción tiene su propio link, `/m/<código>/2`, que abre siempre esa opción, cuenta la visita y respeta la barra y el precio. `/m/<código>` sigue abriendo la principal: si se cambia, los links ya mandados abren la nueva.

## 1.40 — 22/12/2026

- Prospectos: en el check Boceto, «Precio final en el cierre» (USD o pesos). Con la barra y el cierre prendidos, el cuadro de Onda estudio muestra abajo «Tu web por USD 400 · Precio final, pago único», sin cotizador. Vacío = sin precio, como antes. El link `/m/<código>` le suma `&precio=…&moneda=…`. Necesita publicado el cambio de `cierre.js` del repo boceto.
- Prospectos: Notas a la vista en Lista para entregar y en Contactado (dentro de «Qué toca», con el seguimiento). «Agregar nota» la suma arriba con fecha y quién; «Editar notas» edita todo. En esas dos fases, la primera línea de la nota se ve en la lista debajo del nombre.

## 1.39 — 22/12/2026

- Prospectos: en el check Boceto, el toggle «Barra y cierre de Onda estudio» prende la barra Conocenos y el cuadro de quiénes somos solo en ese boceto (siguen apagados por defecto para las visitas en persona). El link `/m/<código>` es el mismo: al llevar al boceto le suma `?conocenos`. Necesita publicado el cambio de `cierre.js` del repo boceto.

## 1.38 — 21/12/2026

- Prospectos: «Pasar a Lista para entregar» desde Preparar entrega cuando ya hay boceto, sin esperar la revisión ni el guion. Se puede deshacer con «Volver a Preparar entrega».

## 1.37 — 21/12/2026

- Selector de IA en todos los pedidos (generar, nueva versión, lote, revisión, guion y ruta): ChatGPT Codex o Claude Code, con modelo y razonamiento cuando el equipo los informa. Cada uno elige su predeterminada en Ajustes y puede cambiarla solo para un pedido.
- Cada IA tiene su propio equipo, cola y aprobación: Codex en el equipo de Pancho y Claude Code en el de Agustín. Pueden trabajar a la vez en negocios distintos; un negocio nunca tiene dos trabajos activos. Si un equipo está desconectado, el pedido espera. Los reintentos siguen con la misma IA.
- Trabajos muestra IA, modelo, equipo, duración, tokens y cuotas cuando están disponibles, el estado de cada equipo y permite pausar y reanudar.

## 1.35 — 20/12/2026

- Menú lateral por proyecto, objetivos filtrables en Inicio y Objetivos, grilla de tres columnas y alta de proyectos desde Proyectos. El enlace al cotizador pasa a Respuestas del form.

## 1.34 — 20/12/2026

- Proyectos reúne Páginas web y Juegos Roblox. Inicio y Tareas permiten filtrar por proyecto, incluidas las archivadas en el tablero. Papelera con confirmación en cada objetivo.

## 1.33 — 19/12/2026

- Prospectos permite planificar rutas con Codex por defecto, recuperar recomendaciones desde Mis rutas y recalcular localmente con un toque sin volver a consultar a la IA. Incluye mapa, modo visita y registro en el navegador.
- Se retiró «Antes de contactar». Los bocetos sin IA de origen registrada permiten elegir el revisor disponible. Los demás mantienen la revisión cruzada.

## 1.32.1 — 19/12/2026

- Quitamos el botón Plantillas de Prospectos. Se conservan los textos guardados para el seguimiento.
- El ejecutor de Codex usa GPT-6.3 Astra con razonamiento muy alto (xhigh) en todos los trabajos. Claude Code sigue deshabilitado y queda reservado el alias opus para la futura conexión.

## 1.32 — 19/12/2026

- Prospectos agrupa fotos y datos en «Sobre el negocio». La entrega presencial tiene tres pasos siempre visibles, con las acciones dentro de cada uno. Quitamos los atajos para copiar comandos.
- Generar y regenerar bocetos permite agregar aclaraciones. En lote se aplican a toda la selección. Las variantes conservan su revisión al cambiar de opción.
- «Qué ofrecerle» pasa al diálogo del guion, con sugerencias para 12 rubros y una opción general. El PDF se descarga en el tercer paso.
- La revisión se puede copiar y pegar al regenerar. Solo se admite la IA opuesta a la que creó esa versión. Claude Code está pendiente de conexión. Las versiones creadas por Codex o sin origen identificado no admiten revisión automática por ahora.

## 1.31.1 — 19/12/2026

- La PC consulta al iniciar, cada 10 minutos en espera y cada 10 segundos en ejecución. Al terminar toma el siguiente trabajo sin esperar. El indicador de conexión distingue ambos ritmos.

## 1.31 — 19/12/2026

- Prospectos incorpora la cola compartida, generación individual y por lote, variantes, revisión, guion y PDF. Trabajos muestra conexión, estado, historial, avisos, cancelación y reintentos. Pancho aprueba los pedidos de Agustín antes de usar su suscripción.

## 1.30.2 — 19/12/2026

- Selección junto a cada foto y generación por lote en la cabecera de Prospectos.

## 1.30.1 — 19/12/2026

- La ficha admite guiones de venta de hasta 15.000 caracteres.

## 1.30 — 19/12/2026

- Prospectos en la PC de Pancho permite generar, revisar y regenerar bocetos, preparar guiones y procesar una selección con Codex CLI.

## 1.29.1 — 19/12/2026

- La ficha admite guiones de venta de hasta 15.000 caracteres.

## 1.29 — 17/12/2026

- **Productos (uso interno).** Página nueva en el menú con tarjetas ilustradas de lo que podemos ofrecer. Cada una abre su detalle: qué es, el servicio paso a paso, precios, costos de terceros y lo que falta definir. El contenido vive solo en la base (tabla `products`) y se ve con la sesión iniciada; no está en el código porque el repo es público.

## 1.28 — 17/12/2026

- **Inicio → contexto.** Cada entrada de «Lo último de los contextos» es un link: abre el contexto justo en esa parte y la resalta un momento.

## 1.27.1 — 16/12/2026

- **Prospectos.** Al abrir un negocio en escritorio, la lista ocupa dos tercios del ancho disponible y la ficha derecha ocupa un tercio.

## 1.27 — 16/12/2026

- **Archivar tareas.** Las hechas tienen un botón para archivarlas y la columna «Hecha» tiene «Archivar todas». En el editor de cualquier tarea también está «Archivar». Las archivadas salen del tablero y de Inicio sin borrarse: se ven con el botón **Archivadas** (arriba, al lado de los filtros) y se pueden desarchivar.
- **Prioridad más visible.** Cada tarjeta tiene una franja de color a la izquierda (roja alta, ámbar media, gris baja) y una etiqueta con barras y el nombre; las de prioridad alta tienen además el fondo levemente rojo. En el editor la prioridad se elige con tres botones de colores. También en «Tus tareas» de Inicio.
- **Arrastrar para ordenar.** Las tareas se arrastran dentro de una columna o a un lugar exacto de otra; una línea muestra dónde va a quedar. El orden se guarda y es el mismo para los dos: Pancho lo ve igual en Tareas y en su Inicio. Las tareas nuevas aparecen arriba de todo.
- «Tus tareas» en Inicio ahora sigue ese orden (primero las que están en curso), en vez de ordenarse por prioridad.
- API: `archived`, `ids` y `position` en `/api/tasks` (ver IA.md).

## 1.26 — 16/12/2026

- **La ruta ya no usa Google.** Para ubicar cada negocio usa primero las coordenadas de su link de Maps (también los cortos, maps.app.goo.gl) y, si no tiene, busca la dirección en OpenStreetMap. No hace falta ninguna clave.
- Si OpenStreetMap solo encuentra la zona, la parada se ve con borde punteado y dice «Aproximado, solo la zona», con «Corregir» para marcarla bien.
- **Marcar a mano:** los que no se encuentran aparecen abajo con «Marcar en el mapa»; se toca el mapa donde está el negocio y queda guardado. Cualquier parada se puede «Mover» igual. Esc o «Cancelar» lo deja como estaba.
- Mientras busca se ve «Ubicando… 3 de 8». Se guarda lo encontrado, así que la próxima vez abre al instante; si cambia el link de Maps o la dirección, se vuelve a buscar.

## 1.25 — 16/12/2026

- **Ruta para entregar.** En la fase 2, al lado de Plantillas, hay un botón chico con un mapa. Abre un mapa con los colores del dashboard (claro u oscuro) y el recorrido en auto por todos los que están listos para entregar, en el orden más corto: paradas numeradas, km y minutos entre cada una y el total. Tocando una parada se marca en el mapa; «Ver» abre el negocio. «Abrir en Google Maps» lleva el mismo recorrido a Maps para manejar (hasta 10 paradas).
- Sale desde Mirador de la Tahona para Agustín y desde el punto de Pancho para Pancho.
- Las ubicaciones salen de Google Places y quedan guardadas; si cambia la dirección se vuelve a buscar. Los que Google no encuentra aparecen abajo como «Sin ubicar».
- Mapa: OpenFreeMap (OpenStreetMap). Recorrido: OSRM. Ninguno necesita clave; si el de rutas no responde, ordena por cercanía en línea recta.
- API: `GET /api/prospects?locate=…` (ver IA.md).

## 1.24 — 15/12/2026

- **Preparar la entrega, en pasos.** Ahora son cinco y se abre solo el que toca; los hechos quedan en una línea con ✓ y un resumen («WhatsApp», «Mandable con ajustes · 16 dic.», «Página web»), y se pueden volver a abrir tocándolos.
  1. **Canal** (nuevo, primero): WhatsApp, Instagram, Email o En persona. Los que no se pueden usar con los datos cargados aparecen apagados (ej. sin celular no hay WhatsApp). Decide qué se prepara al final.
  2. **Boceto**, como antes.
  3. **Revisión** (nuevo, obligatorio): se marca sola cuando `/revisar` sube la revisión, salvo que pida rehacer el boceto. Botón «Copiar /revisar» y «Ver revisión».
  4. **Qué ofrecerle**, como antes.
  5. **Mensaje** (WhatsApp, Instagram; en email, con asunto) o **Guion** (en persona): un texto para decirlo con el boceto en el celular, armado con sus datos y editable. Se marca con «Listo».
- Si se cambia el canal entre escrito y en persona, el mensaje vuelve a quedar sin marcar.
- **Fase 2: un solo botón** para entregar por el canal elegido («Abrir WhatsApp con el mensaje», «Copiar el mensaje y abrir su Instagram», «Abrir el email»; en persona, «Cómo llegar», «Abrir el boceto» y «Ya fui»). Ya no hay que elegir el medio al final.
- **Fase 3:** se ve la revisión del boceto y hay «Deshacer «contactado»» por si se marcó sin querer.
- Los negocios nuevos arrancan sin canal (antes, WhatsApp por defecto).

## 1.23 — 15/12/2026

- **Revisiones de los bocetos.** Cuando un boceto tiene una revisión subida con `/revisar`, en el check «Boceto» aparece una línea chica: «Revisado 15 dic. · Mandable con ajustes · Ver revisión». Al tocarla se abre la revisión completa en un panel al costado (se cierra con «Cerrar», Esc o tocando afuera).
- API: campo `review` del prospecto (markdown) y `review_at`, que se completa solo (ver IA.md).

## 1.22 — 15/12/2026

- **Los errores pasajeros se arreglan solos.** Si al leer algo la base, Drive o el servidor no responden («Error interno», sin conexión, servidor despertando), el dashboard vuelve a pedirlo solo, con esperas de 1, 2, 3, 5, 8 y 11 segundos (unos 30 en total), en vez de mostrar el error enseguida. Mientras tanto se ve una ruedita y, abajo a la derecha, «Reconectando…». Recién si sigue fallando después de eso aparece el error, que avisa que se vuelve a intentar solo. Ya no hace falta recargar la página.
- Vale para todo lo que se lee: tareas, objetivos, prospectos, respuestas, contextos e imágenes de Drive. Lo que se guarda no se reintenta solo, para no guardarlo dos veces.
- «Cargando…» y «Leyendo Drive…» llevan una ruedita.

## 1.21.1 — 15/12/2026

- Objetivos más simples: en vez del recuadro grande para crear uno, un botón **+** (en Inicio y en Objetivos) que abre un panel al costado. Tocando un objetivo, también en Inicio, se edita en el mismo panel.

## 1.21 — 15/12/2026

- **Comandos a mano en Prospectos:** arriba a la derecha, sobre Plantillas y Agregar, están `/boceto` (hace el boceto de un negocio) y `/revisar` (lo revisa antes de mandarlo). Un clic copia el comando para pegarlo en Claude Code, en la carpeta bocetos.

## 1.20 — 15/12/2026

- **Objetivos.** En Inicio, en lugar del carrusel de palabras, hay una sección «Objetivos» con los que están en curso: barra de avance («4 de 10»), hasta cuándo y cuántos días quedan. Se crean, editan, cierran (cumplido o no llegamos) y borran en la página nueva **Objetivos**, en la barra lateral.
- Un objetivo puede contarse solo: «negocios contactados en Prospectos» suma cada negocio marcado como contactado («¿Lo enviaste?») entre la fecha de inicio y la límite. Si no, el avance se carga a mano con − y +.
- API: `/api/goals` (ver IA.md).
- Se saca el carrusel de palabras de Inicio (ya elegimos el nombre).

## 1.19.1 — 15/12/2026

- El logo vuelve a ser el de una sola onda (el que estaba con Cima), con el nombre Onda estudio. También en el ícono de la pestaña.

## 1.19 — 15/12/2026

- **El dashboard pasa a llamarse Onda estudio.** Arriba a la izquierda, en el inicio de sesión y en la pestaña dice «Onda estudio»; en Inicio, arriba a la derecha, «crisis de identidad» pasa a «onda estudio».
- **Logo nuevo:** cuatro ondas (cian, magenta, amarillo y negro) en vez de la cima, en el cuadrito de arriba, en el inicio de sesión y en el ícono de la pestaña.
- La entrada vuelve a abrirse desde el logo sin que se muera: llega desde la esquina, sus ondas se separan y se abren las capas de colores. Dura 2,4 segundos.

## 1.18.1 — 15/12/2026

- El carrusel de palabras de Inicio muestra sobre todo sustantivos: entran todos los que llegan y solo uno de cada cinco adjetivos.

## 1.18 — 15/12/2026

- **Tareas de los dos:** el responsable puede ser «Ambos». Esas tareas aparecen en «Tus tareas» de Agustín y de Pancho, con la etiqueta «Ambos», y en el filtro de cada uno en Tareas (más un filtro «Ambos»). Por la API: `assignee: "ambos"`.
- «Tus tareas» en Inicio se ordena: primero la prioridad, dentro de la misma prioridad las de los dos, y después las que vencen antes.

## 1.17 — 15/12/2026

- **Carrusel de palabras en Inicio**, para ver si se nos cae alguna idea de nombre: pasan todo el tiempo palabras al azar del Wikcionario en español (solo sustantivos y adjetivos, sin apellidos), en letra serif. Con el mouse encima se frena y un clic abre la definición. Si el Wikcionario no responde, usa una lista corta propia.

## 1.16 — 15/12/2026

- En Inicio, arriba a la derecha, «cima» pasa a decir «crisis de identidad»: un guiño mientras elegimos el nombre.
- En la entrada, el logo de Cima llega al centro, se queda sin colores, se tambalea y se cae: murió. Detrás se abren las capas de colores como antes. La entrada dura 2,9 segundos.

## 1.15 — 14/12/2026

- **Entrada nueva con el logo de Cima.** El logo sale de la esquina de arriba (donde está el logo del dashboard), llega al centro con una curva y un giro, sus bandas se separan y se abre en capas de colores (cian, magenta, amarillo y negro) que descubren el dashboard desde el centro. Dura 2,4 segundos.
- **Se lee bien durante la entrada:** las capas son opacas y van por encima, así el texto queda tapado o se ve entero. Antes las bandas grises pasaban por detrás del texto y le sacaban contraste.

## 1.14 — 14/12/2026

- **Cierre de Estudio Cima en el boceto automático** (`/m/<código>` sin boceto a mano): carga el mismo `cierre.js` de los bocetos a mano, con el logo que se abre en un cuadro con quiénes somos y los resultados. Necesita que esté publicado el cierre del repo boceto.

## 1.13.1 — 14/12/2026

- La cima de la entrada queda centrada en la parte visible, como en el logo. En pantallas anchas ya no cuenta la barra lateral, que la corría hacia la izquierda.

## 1.13 — 14/12/2026

- **Logo de Estudio Cima en el dashboard.** El cuadrito de arriba (y el del inicio de sesión) muestra las bandas del logo en vez de «AP», sobre blanco para que se vea igual en claro y en oscuro.
- **«cima» arriba a la derecha de Inicio**, con una tipografía redondeada parecida a la del logo (Fredoka, de Google Fonts; sin internet se ve con la letra normal).
- **La entrada sube desde abajo** con la curva del logo: una sola cima suave en el centro de la pantalla, en vez de las bandas en diagonal. Cubre casi toda la pantalla y baja.

## 1.12.2 — 14/12/2026

- Detalles del logo nuevo, **Estudio Cima** (antes Orilla): el ícono de la pestaña y las bandas de la entrada pasan de olas a la cima redondeada del logo, con los mismos cuatro colores (cian, magenta, amarillo y negro).

## 1.12.1 — 14/12/2026

- **«Lo último de los contextos» ya no esconde lo que se agrega más arriba en el documento.** Con la misma fecha, primero va lo que apareció más recién (antes ganaba lo que estaba más abajo, así que un cambio en la sección 6 o 12 quedaba tapado por otro en la 17). Va una entrada por sección, para que una sección con muchos cambios no tape las demás.
- También cuentan los párrafos que empiezan en negrita con fecha («**Idea nueva: … (14/12/2026, Agustín).**») y las secciones nuevas con fecha en el título («## 17. … — 14/12/2026»).
- La fecha y el autor se sacan del texto sin dejar restos: «Mush (id 19, 14/12/2026, Francisco)» se muestra «Mush (id 19)». Una fecha dentro de una frase queda.

## 1.12 — 13/12/2026

- **Varias opciones de boceto por negocio.** Si un negocio tiene más de un boceto, en el check «Boceto» aparecen «Opción 1», «Opción 2»… con «Ver» y «Elegir esta». La elegida es la que abre el link `/m/<código>` del mensaje. Con un solo boceto la vista queda igual que antes.
- API: campo `bocetos` (todas las opciones) y `add_boceto` en `PATCH` para sumar una opción sin cambiar la elegida. `/boceto` lo usa con `node tools/publicar.mjs <id> opcion-2`.

## 1.11 — 13/12/2026

Prospectos más simple, pensado como preparar una entrega para cada negocio:

- **Tres fases** en vez de embudo, «Para hoy» y pestañas por estado: **1 · Preparar entrega**, **2 · Lista para entregar** y **3 · Contactado**. Los descartados quedan aparte, en «Ver descartados».
- **Checks de la entrega**: Boceto (se marca solo al cargar el link), **Qué ofrecerle** (página web, herramienta para organizarse, automatización, chatbot de WhatsApp, y se pueden agregar otras con «+ Otra»; la lista es compartida) y Mensaje (se escribe ahí y se marca «Listo»). Con los tres, pasa a la fase 2.
- **Contactar por**: muestra los medios que tiene el negocio (WhatsApp, Instagram, email, teléfono fijo, en persona) y se habilita cuando la entrega está lista.
- Ficha del negocio más corta: sin selector de plantillas, sin textos largos del boceto ni la descripción de Google. Los datos para editar, el link del boceto, descartar y borrar pasan a la tuerquita ⚙.
- Ya no aparece la etiqueta «Vio el boceto» (las visitas eran nuestras). Se saca la descripción de arriba de Prospectos.
- Datos nuevos por negocio: `offers` y `message_ready_at` (hay que correr `npm run db:migrate`).

## 1.10.1 — 13/12/2026

- El «Primer mensaje propio» ahora reemplaza `{boceto}` (y las demás variables) por el link, igual que las plantillas. Antes se mandaba el texto `{boceto}` tal cual.

## 1.10 — 13/12/2026

Prospectos en dos fases, con bocetos hechos a mano en vez de la plantilla:

- **Fase 1 · Sin boceto**: calificados, con su ficha (fotos, reseñas, horarios, Maps). Todavía no se les escribe y no aparecen en «Para hoy».
- **Fase 2 · Boceto listo**: les hiciste el boceto en tu compu, con un prompt propio para cada uno (`/boceto <id> <nombre>` en Claude Code). Recién ahí aparecen en «Para hoy».
- Campo nuevo **Link del boceto propio** en el detalle (también por la API: `boceto_url`). Al cargarlo pasa a fase 2.
- El link `/m/<código>` que va en el mensaje lleva al boceto propio y sigue contando cuántas veces lo abrió el negocio.
- La página automática queda como «Ver ficha automática», solo de referencia. Si se arma el primer mensaje sin boceto, avisa.

## 1.9.1 — 13/12/2026

- «Contextos» vuelve a mostrar el contexto de Páginas web: no se encontraban los archivos de contexto guardados en subcarpetas de «ideas».

## 1.9 — 13/12/2026

- **Boceto automático para cada negocio**, en `/m/<código>`: una página de muestra con su nombre, estrellas y reseñas, servicios, fotos, reseñas de clientes, horarios, mapa y botón de WhatsApp a su número, con el estilo y la foto de su rubro (las mismas fotos del cotizador) si no tiene fotos propias. Arriba dice que es un boceto y quién lo hizo. Al pegar el link en WhatsApp se ve la vista previa con su foto.
- El dashboard cuenta cuántas veces lo abrió el negocio (no cuentan las vistas previas de WhatsApp ni «Ver boceto» desde el dashboard). Si lo abre después del mensaje, aparece primero en «Para hoy» como «Abrió el boceto».
- **Completar desde Google**: trae nota, cantidad de reseñas, hasta 6 fotos, hasta 5 reseñas, horarios, teléfono, web y link de Maps (Google Places; necesita `GOOGLE_PLACES_KEY` en Vercel). No pisa lo cargado a mano.
- Más datos de cada negocio en el detalle: fotos, botón para abrirlo en Google Maps, «Sobre el negocio» (tipo, horarios y lo que dicen sus clientes), servicios y fotos editables.
- **Ángulo automático**: si no se escribió uno, se arma con sus estrellas, reseñas, lo que más elogian sus clientes y qué le falta. Se puede usar como base y editarlo.
- El primer mensaje de las plantillas lleva el link al boceto (`{boceto}`).

## 1.8 — 13/12/2026

Ajustes de Prospectos según la investigación de criterios (contexto de páginas web, sección 13):

- Puntaje nuevo y explicado («Por qué tiene puntaje…» en el detalle, y al pasar el mouse en la tabla): reseñas (menos de 10 no suma), nota (4 o más), situación de la web, si se le puede escribir (celular > Instagram o email > solo fijo) e Instagram activo.
- «Para hoy» propone 10 primeros mensajes por día (se puede elegir 5, 10, 20 o 30) para no quemar un número nuevo de WhatsApp.
- Lista compartida **Antes de contactar**: lo que tiene que estar listo de nuestro lado (cotizador público, WhatsApp Business, número calentado, ejemplos, boceto personalizado, responder en menos de una hora, respetar el «no»).
- Avisos al armar el mensaje: fuera del horario comercial o mensaje demasiado largo.
- Descartar con motivo (no le interesa, pidió que no le escribamos, cadena, cerró…). Queda en las notas y el negocio no se vuelve a cargar.
- El primer mensaje de las plantillas termina con «Si no te interesa, decime y no te escribo más».

## 1.7 — 13/12/2026

- Nueva sección **Prospectos**: los negocios para contactar, con embudo (por contactar → contactado → respondió → interesado → cliente) y la vista **Para hoy**, que junta los seguimientos que tocan y hasta 20 primeros mensajes ordenados por puntaje.
- Puntaje de 0 a 100 por negocio: más reseñas, mejor nota y peor situación de la web (sin web, rota, solo redes) suben el puntaje.
- Mensaje armado para cada negocio con plantillas editables (primer mensaje, seguimiento y envío del cotizador, en español e inglés). Se completan con el nombre, el ángulo, quien firma y el link del cotizador.
- El botón **Abrir en WhatsApp** abre el chat con el mensaje escrito (solo celulares). También copiar y abrir Instagram, o abrir el mail. El envío lo hace la persona; al confirmarlo queda «Contactado» y el seguimiento se agenda a los 3 días. Después del seguimiento, si en 4 días no responde, aparece para descartar.
- Cada prospecto muestra su **origen**: a mano, IA / API, importado, Google Places o cotizador, más el detalle (qué búsqueda o archivo) y quién lo cargó.
- Carga automática por la API (`POST /api/prospects`, de a uno o hasta 200), para que una IA o un script los cargue. Saltea los repetidos (mismo link de Maps, mismo teléfono, o mismo nombre y zona). Instrucciones en `IA.md`.

## 1.6.1 — 12/12/2026

- Se saca la franja de colores de arriba.
- La orilla de entrada solo llega, se queda un instante y se va (sin ir y volver), y pasa a tonos neutros en vez de los colores del logo.

## 1.6 — 12/12/2026

- Imágenes en los contextos: si una entrada con fecha lleva una imagen de Drive (`![texto](link de Drive)`, en la misma línea o en la siguiente), se ve en «Lo último de los contextos» y en la página del contexto. Se cargan por el servidor, porque son privadas. Un clic abre la imagen en Drive.
- Colores tomados del logo de Estudio Orilla (cian, magenta, amarillo y negro): botones y marca en negro (en oscuro, cian), enlaces en cian, «Nuevo» y el punto «en vivo» en magenta, una franja con los cuatro colores arriba y el ícono de la pestaña con las olas del logo.
- La orilla de entrada ahora son las bandas del logo en diagonal: llegan desde la esquina, cubren casi toda la pantalla y se retiran.
- Arreglo: en las entradas escritas «(Agustín, 12/12/2026)», con el nombre antes de la fecha, ahora se reconoce quién lo escribió.

## 1.5.1 — 12/12/2026

- La animación de entrada pasa a ser minimalista y en diagonal: una línea fina de orilla, dos más tenues detrás y un velo de agua muy suave, que entran desde la esquina, llegan cerca del centro y se retiran.

## 1.5 — 12/12/2026

- Olas de entrada: al entrar o recargar el dashboard (y al iniciar sesión), unas olas suben desde abajo por detrás del contenido, rompen en la orilla y se retiran en unos 4 segundos. No tapan nada ni bloquean clics. Con «reducir movimiento» activado en el sistema no aparecen.

## 1.4.2 — 12/12/2026

- Arreglo: en las tarjetas de tareas, «Sin asignar» (y los nombres) se partían en dos líneas y quedaban desalineados con el punto de prioridad. La línea de tiempo de los contextos usaba la misma clase para sus círculos; ahora tiene la suya.

## 1.4.1 — 12/12/2026

- Inicio reordenado: «Tus tareas» arriba de todo; «Cotizador / form» y «Accesos» pasan al final.

## 1.4 — 12/12/2026

- «Lo último de los contextos» en Inicio, más vistoso: cada proyecto tiene una tarjeta con su color, una línea de tiempo con las 5 entradas más nuevas («Hoy», «Ayer», «Hace 3 días»), quién la hizo y de qué sección es. Las tarjetas y las entradas entran animadas.
- Lo que cambió desde tu última visita aparece con la marca «Nuevo» (se recuerda en cada navegador). Con «reducir movimiento» activado en el sistema, no hay animaciones.

## 1.3 — 12/12/2026

- Modo claro u oscuro: selector abajo en el menú (Automático, Claro, Oscuro). Automático sigue al sistema. La elección se guarda en cada navegador.

## 1.2.1 — 12/12/2026

- El tablero se actualiza solo: cada minuto con la pestaña a la vista, al volver a la pestaña y al recuperar la conexión. Drive, cada 5 minutos.
- Arreglo: después de un rato sin conexión o con la PC suspendida, la app ya no queda en la pantalla de login ni borra las tareas. Las lecturas que fallan se reintentan solas, una actualización fallida conserva lo que ya se veía y, si no hay servidor, aparece «Reconectando…» hasta que vuelve.

## 1.2 — 11/12/2026

- Crear un proyecto desde una tarea: en el selector de proyecto (al agregar o al editar una tarea) está «+ Nuevo proyecto…». Se le pone nombre y, si se quiere, un contexto de Drive; puede quedar sin contexto.
- En Tareas, al filtrar por un proyecto que tiene contexto aparece «Ver contexto».
- La API acepta el contexto al crear o editar un proyecto (ver `IA.md`).

## 1.1 — 11/12/2026

- «Lo último de los contextos» ya no lee solo la tabla de decisiones: junta todas las entradas con fecha del archivo (filas de tablas y viñetas, en cualquier sección), muestra las más nuevas y dice de qué sección es cada una.

## 1.0.1 — 11/12/2026

- Arreglo: el inicio decía «No hay ningún CONTEXTO-….md en «ideas»». Ahora los contextos se buscan recorriendo «ideas» y sus subcarpetas, y aparecen aunque se acaben de subir.

## 1.0 — 11/12/2026

Primera versión:

- Tareas por proyecto y por persona (tablero con estados, prioridad y fecha).
- Respuestas del cotizador / form, con seguimiento.
- Contextos de Drive: cada `CONTEXTO-….md` dentro de «ideas» aparece solo como proyecto.
- Login con contraseña por persona (inicial 0000), cambiable en Ajustes.
- Claves de API para que la IA de cada uno (Claude, Codex) maneje las tareas.

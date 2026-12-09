# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/). El versionado sigue las fases del proyecto en vez de SemVer estricto: `[Fase X.Y]`.

Todas las entradas quedan en orden cronológico inverso (la más reciente arriba).

---

## [Fase 1.3] - 2026-11-27 (en curso)

### Added
- `data/*.csv` reemplazados por el **dataset completo real**: 720 equipos / 30.957 jugadores (antes era la muestra de 4 equipos / 45 jugadores de la Fase 0). Mismas columnas exactas que la muestra, así que no hizo falta tocar `csv.js`/`dataLoader.js`. Validado con un smoke test en Chromium real: el selector de equipos de "Nueva carrera" ahora lista los 18 equipos reales de la 1ª división argentina, y las tablas de rivales en Plantilla ya muestran jugadores reales en vez del estado vacío de la Fase 1.2 (limitación ya documentada en README §12, ahora resuelta).

- `src/js/fixture.js`: **calendario y fixture real de temporada**, implementando `docs/diseno/README_Fixture_y_Calendario.md` y los cupos de copas de `docs/diseno/README_Competicion_y_Temporada.md` §3. Arma y persiste en IndexedDB (store nueva `partidos`):
  - **Liga**: las 40 divisiones (10 países × 4 divisiones, 18 equipos c/u) con el método del círculo → 34 fechas, 9 partidos por fecha, ida y vuelta con localía invertida. 12.240 partidos de liga por temporada.
  - **Copa local**: ronda de 32 (18 de 1ª división + 14 invitados de 2ª) de cada uno de los 10 países — 160 partidos de ronda 1.
  - **Copas internacionales**: cupos de Copa Nivel 1 (16: 1º/2º de 1ª división de los 8 países Elite/Fuertes) y Nivel 2 (20: 3º/4º de esos mismos 8 + 1º/2º de Bolivia/Venezuela), fase de grupos (4 grupos de 4 / 5 grupos de 4, todos contra todos ida y vuelta) — 48 y 60 partidos de fase de grupos respectivamente.
  - Se engancha en `screenCarga.js`: al crear una carrera nueva, se genera automáticamente el calendario completo de la temporada 1 (antes de pasar a la pantalla principal) y queda una noticia de "Gestión" avisándolo.
  - `carrera` ahora guarda `temporadaActual` y `semanaActual` (arranca en 1), para que el motor de partidos y la ventana de patrocinio sepan en qué momento de la temporada está la carrera.

- `src/js/motorPartidos.js`: **motor de simulación estadística de partidos** ("detrás de cámaras" — el simulador visual 2D queda confirmado para la Fase 3), implementando `docs/diseno/README_Simulador_Partidos.md`:
  - **Capa de fórmulas (funciones puras)**: fuerza de equipo ponderada por línea según la táctica, penalización por cansancio, bono de moral, bono de localía (según capacidad del estadio), matriz de bonos por enfrentamiento de tácticas, modelo de goles por distribución de Poisson (`λ` en función de la fuerza relativa frente al promedio de la liga), atribución de goles/asistencias por posición, autogol (3% por gol), rendimiento de partido por jugador (1-10), sorteo de tarjetas/lesiones, aumento de cansancio post-partido.
  - **Capa de orquestación (`simularSemana(temporada, semana)`)**: resuelve TODOS los partidos pendientes de una semana del calendario (liga + copa local + copas internacionales) de una sola vez: arma el once titular real de cada equipo (propio desde IndexedDB, rivales desde el CSV) excluyendo lesionados/suspendidos, calcula la fuerza promedio de cada división que juega esa semana, simula cada partido, acumula estadísticas de jugador (`estadoJugadores`, store nueva) y la tabla de posiciones de liga (`posiciones`), genera una noticia de "Resultados" para el partido del equipo del usuario, y avanza `carrera.semanaActual`. Pensado para no hacer miles de lecturas/escrituras sueltas a IndexedDB: carga el estado de jugadores y la tabla de posiciones existentes con una sola lectura por tipo, y escribe todo de vuelta en lotes (`putRecords`) al final.
  - Semanas sin partidos programados (1-4, reservadas para pretemporada — ver `semanaDeFechaLiga` en `fixture.js`) simplemente avanzan `semanaActual` sin simular nada, para que el botón de "Simular jornada" nunca quede trabado.
  - **Punto de entrada en la UI**: la subpantalla "Avanzar o ir al partido" (antes un stub fijo) ahora tiene un botón "Simular jornada" que llama a `simularSemana()` con la semana actual de la carrera y muestra el resultado del equipo del usuario en texto simple. La pantalla principal ("Próximo partido" y "Posición en liga") ya lee datos reales del calendario/tabla de posiciones en vez del placeholder de la Fase 1.2.
  - **No incluido todavía (alcance acotado a propósito)**: avance automático de rondas de copa local (rondas 2-5) y del knockout de copas internacionales tras la fase de grupos — las funciones de `fixture.js` para eso ya existen y quedan listas para conectarse; sustituciones durante el partido simulan cansancio/estadísticas de los que entran pero no afectan el resultado; no hay todavía una pantalla que muestre el fixture/resultados completos de todas las divisiones (solo el partido del usuario se refleja en "Próximo partido"/noticias).

### Changed
- **Pantalla de Oficina reordenada** a pedido: "Mensajes de junta y afición" pasa a estar arriba de todo (antes era el último recuadro); debajo, la pantalla pasa de 1 columna a **2 columnas desiguales**: izquierda 32% (KPIs, saldo inicial, patrocinio, gastos opcionales) y derecha 68% (libro de movimientos / transacciones diarias). Verificado con medición real de anchos en Chromium (288px/612px sobre 900px de viewport).

### Decided / simplificaciones documentadas (fixture.js)
- **Identidad de equipo**: con el dataset completo, `Equipo` (nombre) deja de ser único (720 filas, solo 300 nombres distintos — varios países repiten nombre de club). Todo el módulo identifica equipos por `Pais+Equipo` (`equipoKey()`), nunca por el nombre solo — el mismo criterio que ya se usaba para `playerKey` de jugadores rivales.
- **No hay temporada anterior en una carrera nueva**: los criterios que el README basa en "posición de la temporada anterior" (invitados de copa local, cupos de copa internacional por 1º/2º/3º/4º de liga) usan `Valoracion_Equipo_Estrellas` como variable de reemplazo para la temporada 1 — mismo criterio que ya se documentó en README §11 para la tabla de posiciones antes de tener resultados reales.
- **No se aplica todavía**: el cupo adicional de Copa Nivel 1 por "campeón de copa local si no quedó entre los 2 primeros de liga", ni la repesca opcional de países Débiles — ambos dependen de un campeón de copa local jugado, que no existe sin el motor de partidos (tarea pendiente). Quedan anotados en el código para cuando el cierre de temporada real (punto pendiente) pueda alimentarlos.
- **Cuadros de eliminación (copa local rondas 2-5, knockout de copas internacionales)**: el sorteo inicial (ronda de 32, fase de grupos) sí se genera de antemano porque no depende de resultados; los cruces de las rondas siguientes sí dependen de quién gana, así que se dejaron las funciones `siguienteRondaCopaLocal()`, `clasificadosAKnockout()` y `generarKnockoutCopaInternacional()`/`siguienteRondaKnockoutCopaInternacional()` listas para que el motor de simulación las invoque ronda a ronda.
- **Semana del calendario maestro**: como el motor de partidos (cuando exista) resuelve resultados por fórmula estadística en una sola pasada y no por un choque físico real de horarios, no hace falta reservarle a cada copa una semana totalmente libre de liga — se intercalan dentro de la misma ventana de 34 semanas de liga (ver comentario detallado en `fixture.js` sobre `semanaDeFechaLiga`/`semanaDeFechaGrupoCopa`/`semanaDeRondaCopaLocal`).
- **Sorteo de grupos/cuadros**: sin un criterio de bombos definido en el README, se arma de forma simple y determinista (grupos de copa internacional evitando repetir país en el mismo grupo cuando se puede; cuadros de eliminación como mitad de la lista contra la otra mitad). Si en algún momento se quiere un sorteo real (bombos por fuerza, animación de sorteo, etc.), es un cambio acotado a esas funciones puntuales.

### Fixed / Notes
- **Bug crítico real (afectaba funcionalidad ya entregada en la Fase 1.2, no algo nuevo de esta ronda)**: con el dataset de muestra (4 equipos) cada nombre de equipo era único, pero en el dataset completo **solo 300 de los 720 nombres de equipo son distintos** — 151 nombres se repiten entre 2 y 5 países. `getEquipoPorNombre()`, `getJugadoresPorEquipo()` y las 2 funciones que dependen de ellas en `dataLoader.js` filtraban solo por `Equipo` (nombre), así que crear una carrera (o entrar a Oficina/Principal/Plantilla) con cualquiera de esos 151 equipos cargaba silenciosamente el equipo/jugadores de OTRO país, o mezclaba jugadores de varios países bajo el mismo nombre. Corregido agregando `pais` como parámetro obligatorio a las 4 funciones (y a todos sus llamadores: `screenCarga.js`, `screenOficina.js`, `screenPrincipal.js`, `screenPlantilla.js`). Verificado con un test dirigido en Chromium real usando "Universidad del Pacifico FC" (compartido por Bolivia/Brasil/Chile/Paraguay/Perú): una carrera en Bolivia ahora guarda únicamente los 44 jugadores bolivianos de ese club, sin mezcla. Las pantallas de Estadísticas/Academia no estaban afectadas porque ya filtraban por `Liga` (nombre globalmente único, verificado: 40 ligas distintas para 40 divisiones).
- **Bug crítico relacionado, encontrado al preparar el motor de partidos**: `playerKey()` (identificador estable de jugadores rivales, usado para marcas de interés, ofertas de negociación y ahora también el estado dinámico de partido en `motorPartidos.js`) no incluía el país, así que dos jugadores con mismo nombre+edad+posición en clubes del mismo nombre en países distintos podían colisionar bajo la misma clave. Corregido agregando `Pais` al armado de la clave.
- **Bug real encontrado durante las pruebas del motor de partidos**: la tabla de posiciones (`posiciones`) se reconstruía desde cero en cada llamada a `simularSemana()` en vez de partir de lo que ya había en IndexedDB, así que cada jornada simulada "pisaba" la anterior en vez de acumular puntos/goles/partidos jugados. Corregido precargando la tabla existente de la temporada antes de aplicar los resultados de la semana nueva. Verificado simulando 3 jornadas seguidas de la misma división y confirmando que los partidos jugados (`pj`) suben de 1→2→3 en vez de quedar siempre en 1.
- `CACHE_NAME` subido a `futman-cache-fase1.3-v3` (dataset + HTML/CSS de Oficina + `fixture.js` + `motorPartidos.js` + `screenPartido.js` nuevos).
- `storage.js`: `DB_VERSION` subida a 4, 3 stores nuevas (`partidos`, `posiciones`, `estadoJugadores`), incluidas en el respaldo/restauración.
- Validado con una simulación completa de las 40 semanas de la temporada (12.508 partidos entre liga y copas): todos quedan marcados como jugados, sin errores de consola, con la tabla de posiciones acumulando correctamente. Tiempo real en Chromium de escritorio: ~2s por jornada con partidos (semanas vacías de pretemporada son instantáneas), ~65s el total de la temporada completa — aceptable para simular de a una jornada por vez desde el botón, pero a tener en cuenta si más adelante se agrega un botón de "simular toda la temporada" de una sola vez.
- El dataset completo pesa ~4.8MB solo en `jugadores.csv`; el Service Worker lo sigue precacheando igual que antes (cache-first), así que el único cambio notable es que la primera instalación offline tarda un poco más en descargar ese archivo.
- Validado con un script de verificación en Chromium real (no es parte de la app, vive en el entorno de desarrollo): el método del círculo da los cruces y la cantidad de fechas esperados con 4 equipos de prueba (6 fechas, cada par se enfrenta exactamente 2 veces); el fixture de liga real de Argentina 1ª división da las 34 fechas con 18 equipos y localía perfectamente balanceada (17 de local / 17 de visitante por equipo); los cupos de copas internacionales dan 16 y 20 sin duplicados ni solapamiento entre niveles; el calendario completo de la temporada persiste exactamente los 12.508 partidos esperados (12.240 de liga + 160 de copa local + 48 + 60 de copas internacionales).
- Se encontró y corrigió un bug real durante esa misma validación: al armar el calendario completo, las filas de liga se estaban empujando como un array anidado por fecha en vez de aplanarlas (`filas.push(array)` en vez de `filas.push(...array)`), así que el calendario persistido tenía 0 partidos de liga reales aunque el generador en sí funcionaba bien de forma aislada. Corregido antes de entregar.
- Medido el tiempo real de generar el calendario completo (las 40 ligas + 10 copas locales + 2 copas internacionales) al crear una carrera nueva: ~1.1s en Chromium de escritorio. En un dispositivo más modesto (Galaxy S21) puede tardar más, pero el botón "Crear carrera" ya queda deshabilitado durante todo el proceso (no hay riesgo de doble clic); si en la práctica se siente lento vale la pena agregar un texto de "generando calendario…" explícito.

### Pending (resto del pedido de esta ronda, ver respuesta en el chat)
- Cálculo real de Junta/Afición/Plantilla al cierre de temporada.
- IA de equipos rivales (ascensos de academia, aceptar/rechazar ofertas).
- Ventana de fechas para elegir patrocinio (ya hay `semanaActual` en `carrera` para apoyarse).
- Pantalla nueva "Instalaciones físicas" (Estadio + Instalaciones) — pendiente de que lleguen las imágenes.
- Imágenes reales en noticias — pendiente de que lleguen las imágenes.
- Avance automático de rondas de copa local (2-5) y knockout de copas internacionales tras la fase de grupos (las funciones ya existen en `fixture.js`, falta conectarlas a los resultados que ahora sí produce el motor).
- Las pantallas de "Estadísticas y reportes", "resultados de la jornada" y "próximos partidos" de la pantalla principal todavía muestran los placeholders/orden-por-valoración de la Fase 1.2 en vez de la tabla de posiciones y resultados reales que ya existen desde esta ronda — conectarlos es un cambio acotado, pendiente para la próxima entrega.

---

## [Fase 1.2] - 2026-10-26

### Added
- `src/js/noticias.js`: sistema de noticias real (sin CSV, según confirmaste) basado en las 4 categorías de `docs/diseno/README_Competicion_y_Temporada.md` §8 (Resultados, Transferencias, Gestión, Otros equipos y gestión interna). Registra eventos categorizados y con fecha en un nuevo store de IndexedDB (`eventos`); la pantalla principal lee de ahí en vez de mostrar solo relleno.
- `src/js/miEquipo.js`: capa de lectura/escritura de la plantilla propia del usuario sobre IndexedDB (ascender, liberar, renovar, cambiar listado de negociación, fichar), separada de la caché de solo lectura de los CSV (`dataLoader.js`, que sigue sirviendo para todo lo de equipos rivales).
- `src/js/oficina.js`: libro de movimientos (ledger con saldo corriente), catálogo de 8 gastos opcionales y generador determinístico de 3 ofertas de patrocinio por temporada (escaladas por `Nivel_Equipo`).
- `src/js/playerUtils.js`: utilidades compartidas por las 4 subpantallas nuevas — navegador de listas con 2 botones laterales, builder de "ficha de jugador" (`campoHTML`/`.ficha-grid`), helpers de moral/apoyo de plantilla, duración de contrato por defecto (determinística, sin depender de un campo que el CSV no trae) y una `playerKey` compuesta como identificador estable de jugadores rivales (el dataset no les da un ID único real).
- `src/js/screenEstadisticas.js`, `screenAcademia.js`, `screenPlantilla.js`, `screenOficina.js`: lógica de las 4 subpantallas (Partido del día queda como stub hasta la Fase 2, según lo ya acordado).
- Markup e íconos de las 4 subpantallas en `index.html`, y el bloque de layout compartido (`.sub-dos-columnas`, `.sub-una-columna`, `.sub-caja` + variantes de peso, tablas seleccionables, fichas de jugador, controles de gestión, KPIs de Oficina) en `src/css/screens.css`.
- `storage.js`: 4 stores nuevos en IndexedDB (`transacciones`, `negociaciones`, `eventos`, `marcasInteres`), `DB_VERSION` subida a 2, `deleteRecord()`, y respaldo/restauración extendidos para incluir los stores nuevos (un respaldo viejo de la Fase 1.1 se puede seguir importando: los stores que le faltan entran vacíos).

### Decided
- Plantilla y transferencias se muestra como tabla seleccionable (clic/toque en la fila) en vez de la ficha navegable de 2 flechas del resto de pantallas, porque ahí hay que elegir un jugador entre muchos para operar sobre él — ver README §12.
- "Listado de negociación" y "Liberar" quedan como dos controles separados (no una sola decisión) porque liberar es irreversible y el cambio de listado no — ver README §12.
- Oficina usa una sola columna de ancho completo: tu especificación solo describe contenido para la "parte izquierda" de esa pantalla, sin una "parte derecha" definida — ver README §12.
- "Marcar como interesante" sobre un jugador rival de la academia queda registrado como seguimiento (store `marcasInteres` + noticia), sin disparar ninguna acción automática sobre el equipo rival — esa lógica de IA todavía no existe.

### Fixed / Notes
- **Bug real (bloqueaba clics):** el overlay de aviso de rotación interceptaba clics en toda la pantalla aun oculto, porque `.rotate-overlay { display: flex }` pisaba el `display: none` por defecto del navegador para `[hidden]`. Corregido con `.rotate-overlay[hidden] { display: none }` en `base.css`.
- **Bug real (relevante para el Galaxy S21 en horizontal):** en un viewport bajo (~420px de alto), el joystick y los botones de acción (220px de alto) tapaban el menú principal y los recuadros de las subpantallas. `padding-bottom` en los contenedores NO lo resolvía (no empuja contenido corto hacia arriba, solo agrega espacio de scroll vacío después). Corregido achicando los controles mismos en pantallas bajas (`@media (max-height: 520px)` en `controls.css`: joystick/botones de 220px→90px, botón de acción 48px→32px, pausa 50px→38px).
- **Bug real (encontrado al re-probar después del fix anterior):** con los pesos flexibles de `.sub-caja-NN` (`flex: 6`, `flex: 4`, etc.) combinados con `min-height: 0`, las cajas de tabla/ficha de las 4 subpantallas de 2 columnas se aplastaban a 0–16px de alto real en el mismo viewport bajo, porque competían por el espacio sobrante contra las cajas de gestión de abajo (tamaño fijo, no se encogen). Esto hacía que, por ejemplo, las filas de "Mi plantilla" fueran imposibles de tocar. Corregido dándoles un `min-height` real (160/140/110/90/70/220px según el peso) y reduciendo el colchón inferior fijo en pantallas bajas; si el contenido no entra, la columna ahora scrollea en vez de aplastar la tabla — ver README §12 para el detalle completo.
- Hueco heredado de la Fase 1.1: `src/js/colorUtils.js` no estaba en el precache de `sw.js`; agregado. `CACHE_NAME` subido a `futman-cache-fase1.2-v2`.
- `manifest.json`: agregado el campo `"id": "/MCLATFUTBOL/"` (no existía antes). Sin un `id` explícito, el navegador usa el `start_url` resuelto como identidad de instalación; si la PWA se sirve desde distintas rutas de un mismo origen (p. ej. GitHub Pages con varios repos bajo `usuario.github.io/`), eso puede chocar con otra app instalada del mismo origen y mostrar "ya instalada" sin estarlo. Fijar el `id` a la ruta real del repo (`/MCLATFUTBOL/`) evita esa ambigüedad. `CACHE_NAME` subido a `futman-cache-fase1.2-v3`.

### Validated
- Recorrido E2E completo con **Chromium real** (Playwright headless, viewport 900×420 simulando un teléfono en horizontal corto) cubriendo: nueva carrera → pantalla principal → las 4 subpantallas con contenido real → ascender/liberar jugador de academia → seleccionar/listar/renovar jugador propio en Plantilla → ver saldo inicial, elegir patrocinio y contratar un gasto en Oficina (cada uno agrega una fila al libro de movimientos) → noticias reales reemplazando el relleno → controles de teclado (W/Q/Espacio) → exportar respaldo `.json`. Terminó sin errores de consola ni de página. A diferencia de la Fase 1.1, esta vez sí hubo navegador real disponible en la sesión — ver README §12.
- Sintaxis de los 7 módulos JS nuevos (`node --check`) y los imports de los 18 módulos totales cruzados contra los exports reales de cada uno.
- `index.html` con etiquetas balanceadas tras las 4 inserciones de markup nuevo.

### Pending for Fase 2 (o antes, si lo preferís)
- Simulador de partido (motor 2D) — "Partido del día" sigue como stub.
- Reemplazar `data/*.csv` (muestra con jugadores de un solo equipo) por el dataset completo (~31.000 jugadores / 720 equipos): hasta entonces, el lado "rival" de Estadísticas/Academia/Plantilla solo se puede probar en estado vacío — ver README §12.
- Definir las 2 teclas Bluetooth que faltan para Acción 3/Acción 4 (pendiente desde la Fase 1.1).
- Lógica de IA de otros equipos (ascensos de academia, aceptar/rechazar negociaciones entrantes): la bandeja "Solicitudes de negociación" de Plantilla ya está lista para recibirlas (`direccion: "entrante"`), pero por ahora siempre está vacía porque nada todavía las genera.

---

## [Fase 1.1] - 2026-10-25

### Added
- `index.html`: app shell con las 3 pantallas de la Fase 1.1 (inicial, carga/nueva carrera, principal) más 5 subpantallas-stub (Fase 1.2) y el overlay de aviso de rotación.
- `manifest.json` + `sw.js`: PWA instalable, orientación horizontal, cache-first de toda la app para que funcione offline desde la primera carga.
- Íconos placeholder de la app (192px/512px, generados con Pillow — reemplazar por arte real cuando haya).
- `src/js/csv.js`: parser CSV propio, con manejo explícito del BOM UTF-8 y de campos entre comillas.
- `src/js/storage.js`: capa IndexedDB (stores `carrera`, `equipos`, `jugadores`) + exportar/importar respaldo en `.json`.
- `src/js/dataLoader.js`: carga perezosa y cacheada en memoria de `equipos.csv`/`jugadores.csv`, con consultas filtradas por país/liga/equipo.
- `src/js/screens.js`: navegación entre pantallas (pila para "Atrás", reset para "Menú").
- `src/js/controls.js`: joystick virtual + 4 botones de acción + botón de pausa (Pointer Events, sirve para tacto y mouse) y mapeo de teclado W/A/S/D + Q/E + Espacio (+ Enter como atajo de confirmar).
- `src/js/colorUtils.js`: traduce los nombres de color en español del dataset a valores CSS.
- `src/js/screenInicial.js`, `screenCarga.js`, `screenPrincipal.js`: lógica de cada pantalla.
- `src/css/base.css`, `controls.css`, `screens.css`: layout horizontal-first, formularios, joystick/botones, y los recuadros de la pantalla principal.

### Decided
- Mapeo de teclado: Q → Acción 1, E → Acción 2, Enter → confirmar/seleccionar (atajo agregado pensando en Fase 1.2). Acción 3/Acción 4 quedan sin tecla asignada por ahora — ver README §4 y §11.
- Los controles táctiles (joystick/botones/pausa) solo se muestran en pantalla principal + subpantallas, no en las pantallas de formulario (inicial, carga).
- "Cargar carrera" en la pantalla inicial: si hay una partida guardada en IndexedDB, va directo a la pantalla principal (según el pedido); si no hay ninguna, ofrece importar un respaldo `.json` en vez de dejar al usuario sin salida.
- Tabla de posiciones de la pantalla principal: sin motor de partidos todavía, se ordena por `Valoracion_Equipo_Estrellas` como referencia preliminar (ver README §11).
- "Presupuesto actual": se muestra como `Ingresos − Gastos` proyectados del equipo (el dataset no trae un saldo en caja; eso llega con la Oficina en Fase 1.2).

### Fixed / Notes
- Confirmados y resueltos en código los 2 hallazgos de la Fase 0: BOM UTF-8 al inicio de los 3 CSV, y `Listado_Negociacion` usando `"Si"` sin tilde en los datos reales. Verificado corriendo `csv.js` contra los CSV adjuntos (ver README §7).
- Precisión sobre la "carga progresiva" mencionada en la Fase 0: `jugadores.csv`/`equipos.csv` son un archivo único cada uno (no por liga), así que la optimización real es parsear una sola vez y cachear en memoria, y persistir en IndexedDB solo lo que la carrera actual usa — no una descarga por liga, que no existe como tal. Ver README §5.

### Validated
- Sintaxis de los 10 módulos JS (`node --check`).
- Los 21 archivos de la app sirven con `200 OK` desde un servidor local (sin links rotos).
- Cada `id` referenciado desde JS existe en `index.html` (cero huérfanos).
- `index.html` con etiquetas balanceadas (parser HTML) y `manifest.json` válido como JSON.
- `csv.js` corrido contra los 3 CSV reales adjuntos: BOM limpio, 4 filas de equipos y 44 de jugadores, filtros por país/equipo correctos.
- No se pudo probar en un navegador real dentro de esta sesión (sin herramienta de browser disponible) — queda pendiente que lo abras en Chrome antes de subirlo a GitHub.

### Pending for Fase 1.2
- Las 5 subpantallas con su contenido real: Estadísticas y reportes, Plantilla y transferencias, Oficina, Academia juvenil (Partido del día queda como stub hasta la Fase 2, según lo acordado).
- Definir las 2 teclas Bluetooth que faltan para Acción 3/Acción 4.
- Reemplazar los íconos/placeholder de noticias por el CSV de noticias real cuando lo compartas.
- Reemplazar `data/*.csv` (muestra de Fase 0) por el dataset completo (~31.000 jugadores / 720 equipos) cuando esté disponible.

---

## [Fase 0] - 2026-10-25

### Added
- Análisis inicial de todo el material entregado: las 6 READMEs de diseño (`README.md` del dataset, `README_Reglas_Simulacion.md`, `README_Competicion_y_Temporada.md`, `README_Jugadores_y_Plantilla.md`, `README_Economia_y_Transferencias.md`, `README_Infraestructura_y_Adquisiciones.md`) y los 3 CSV de muestra (`equipos.csv`, `jugadores.csv`, `resumen_sueldos.csv`).
- `README.md` del proyecto: arquitectura, controles, estrategia de almacenamiento, estructura de carpetas, hoja de ruta y flujo de entrega.
- Este `CHANGELOG.md`.
- Estructura de carpetas inicial del repositorio (`docs/diseno/`, `docs/dataset/`, `data/`, `src/`), con los documentos de diseño y los CSV de muestra ya organizados dentro.

### Decided
- **Arquitectura: PWA** (HTML5 + CSS3 + JavaScript vanilla, sin framework ni dependencias por CDN) en vez de una app de escritorio en Python, para cumplir el requisito de jugarse offline en Android sin mantener dos implementaciones distintas (ver README §1).
- **Almacenamiento**: IndexedDB como base de datos de la partida en curso; JSON como formato de respaldo/carga manual; CSV reservado para la carga del dataset inicial y para reportes exportables (ver README §5).
- **Navegación**: patrón de pantallas tipo SPA (un `index.html`, bloques que se muestran/ocultan con JS) en vez de pestañas reales del navegador, con botones "Atrás" y "Menú" tal como se pidió (ver README §3).
- **Carga de datos**: progresiva por país/liga en vez de cargar las ~31.000 filas de jugadores de una sola vez, para no penalizar el arranque en el teléfono (ver README §1, tabla de ajustes).

### Notes
- Los 3 CSV de muestra están guardados con BOM UTF-8 (`EF BB BF` antes de `Pais`); hay que limpiarlo explícitamente al parsear en JavaScript. Detalle completo en README §5.
- El campo `Listado_Negociacion` aparece como `"Si"` (sin tilde) en los CSV reales, aunque la prosa de `README.md` lo describe como `"Sí"`; usar el valor exacto del CSV al comparar en código.
- No se generó código todavía — corresponde a partir de la Fase 1, según lo pedido.

### Pending for Fase 1
- Layout visual y funciones de: pantalla inicial, pantalla de carga/inicio de carrera, pantalla principal y sus 5 subpantallas (partido del día queda como placeholder hasta Fase 2).
- Implementación real de: parser CSV con manejo de BOM, capa IndexedDB, exportación/importación de respaldo JSON, controles táctiles (joystick + 4 botones + pausa) y mapeo de teclado Bluetooth (WASDQE + Espacio).
- `manifest.json` y `sw.js` (instalación + offline).

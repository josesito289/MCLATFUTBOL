# Fútbol Manager PWA

> Nombre provisional del proyecto — se puede renombrar en cualquier momento (solo afecta `manifest.json` y este README cuando lleguemos ahí).

Simulador/gestor de fútbol en 2D, pensado para jugarse **offline en un Android (probado en mente para un Galaxy S21)**, también jugable y testeable en **Chrome de escritorio**. Se desarrolla **por fases y subfases**; este documento se actualiza en cada entrega.

**Estado actual: Fase 1.1 completada** (pantalla inicial, pantalla de carga/nueva carrera y pantalla principal, con sus datos reales conectados vía IndexedDB + los CSV de muestra). Fase 1.2 (las 5 subpantallas) es lo siguiente.

---

## 1. Veredicto de Fase 0: PWA — viable sin recortar requisitos

Se evaluaron dos caminos: **PWA (HTML5 + CSS3 + JavaScript)** vs. **Python de escritorio**.

**Decisión: PWA.** Es la única opción de las dos que cumple el requisito no negociable del proyecto (correr offline, instalado, en un teléfono Android). Un Python de escritorio (incluso empaquetado con algo como Kivy/BeeWare) no corre de forma nativa ni sencilla en Android sin una capa adicional de empaquetado para móvil, y significaría mantener dos implementaciones si además se quiere jugar en PC. La PWA, en cambio, es **un solo código que corre igual en el navegador de PC y en el teléfono** — resuelve también el punto de "probarlo en Chrome de PC antes de subirlo a GitHub": se abre `index.html` con un servidor local y se prueba ahí mismo, sin Android de por medio, antes de cada entrega.

No fue necesario quitar ningún requisito de los que se pidieron. Lo que sí hace falta son **dos decisiones de implementación** (no recortes de alcance) para que no se conviertan en problemas serios más adelante:

| # | Problema potencial | Decisión que lo evita |
|---|---|---|
| 1 | Los navegadores no dejan leer/escribir archivos sueltos del teléfono con libertad (el requisito de "leer y generar CSV/JSON" mal resuelto podría chocar con permisos de Android) | **IndexedDB** como base de datos real en tiempo de ejecución (rápida, sin límite práctico de tamaño) + **exportar/importar un archivo JSON** de respaldo vía descarga/selección de archivo (`<input type="file">` + `Blob`), que es el patrón que sí funciona sin permisos especiales en Android y en PC. El CSV queda como formato de *entrada* (el dataset inicial) y de *salida* para reportes, no como almacenamiento vivo. |
| 2 | Cargar las ~31.000 filas de jugadores y 720 equipos completas en cada arranque sería lento e innecesario en un teléfono | **Carga progresiva**: al iniciar una carrera solo se cargan a IndexedDB el país/liga/equipo elegidos; el resto de ligas (que sí hacen falta para pantallas como "Estadísticas y reportes" o "Academia juvenil") se cargan **bajo demanda**, por liga, la primera vez que el usuario las consulta. |

Todo lo demás del listado de requisitos (joystick virtual + 4 botones + pausa, teclado Bluetooth WASDQE+Espacio, horizontal, sistema de pantallas con botón de "Menú", selector de temporada/año) se resuelve con APIs web estándar, sin trucos ni dependencias pesadas — ver el detalle en la sección 4.

### Por qué no Python de escritorio
- No se instala como app en un Android normal sin un empaquetado adicional (Kivy+Buildozer, BeeWare), que es un proyecto aparte en sí mismo y no estaba entre los requisitos.
- Duplicaría trabajo: una UI para PC (Python) y, tarde o temprano, otra para el teléfono.
- El único rol en el que Python sigue siendo la herramienta correcta es el que ya cumple hoy: **generar/editar el dataset** (`generate_data.py`, ya usado para `jugadores.csv`/`equipos.csv`). Ese script puede seguir viviendo aparte, como herramienta de datos, sin relación con el motor del juego.

### Confirmación punto por punto de los requisitos listados por el usuario

| Requisito pedido | Viable en PWA | Cómo |
|---|---|---|
| Offline en Android (S21) | Sí | Service Worker (cachea la app) + IndexedDB (datos). "Agregar a pantalla de inicio" la deja como app instalada, sin barra de navegador. |
| Almacenamiento + respaldo en JSON | Sí | IndexedDB en vivo; botón "Exportar respaldo" genera un `.json` descargable; "Cargar carrera" lee un `.json` con `<input type="file">`. |
| Leer/generar CSV o JSON | Sí | CSV: import del dataset inicial y export de reportes. JSON: formato de respaldo/carga. Mismo mecanismo de descarga/selección de archivo en PC y Android, sin permisos especiales. |
| Joystick izquierdo + 4 botones de acción + pausa central (táctil) | Sí | Controles táctiles dibujados en pantalla (`touchstart/move/end`), sin librerías externas necesariamente — ver sección 4. |
| Teclado Bluetooth: WASD(joystick) + QE(acción) + Espacio (pausa) | Sí | Un teclado Bluetooth conectado a Android dispara eventos `keydown`/`keyup` normales del navegador, igual que en PC — se escucha y mapea una sola vez. |
| Jugar en horizontal | Sí, con una salvedad | El `manifest.json` puede pedir `"orientation": "landscape"`, pero ese bloqueo real solo lo aplica Chrome cuando la PWA está **instalada** (agregada a pantalla de inicio). Si se abre como pestaña suelta del navegador, no se puede forzar el giro — se diseña el layout para horizontal y se muestra un aviso "Gira tu pantalla" si detecta vertical. |
| Probarlo en Chrome de PC antes de subir a GitHub | Sí | Es el flujo normal de desarrollo: mismo código, mismo navegador (Chrome), sin Android de por medio. Ver sección 7. |
| Sistema de pantallas/pestañas con botón para volver al inicio | Sí (ver recomendación) | Ver sección 3. |
| Elegir año/temporada de inicio | Sí | Es un campo más del formulario de "Nueva carrera" (Fase 1.1), sin complejidad técnica asociada. |
| Desarrollo por fases y subfases, con README/Changelog entregados junto al código | Sí | Es la base de este mismo documento — ver secciones 6, 8 y 9. |

---

## 2. Stack técnico

- **HTML5 + CSS3 + JavaScript vanilla** (ES Modules), sin framework pesado (React/Vue/etc.). Con un solo desarrollador y entregas por fases, un framework agrega una capa de build (bundler, transpilado) que complica justo lo que se pidió simplificar ("aplicativo modular monolítico"): en JS vanilla, "modular" se logra con archivos/módulos `.js` separados por responsabilidad (pantallas, datos, controles, etc.), sin paso de compilación — se abre directamente en Chrome.
- **Sin dependencias por CDN.** Todo lo que se use (si en algún momento hace falta una librería chica, p. ej. para el joystick virtual) se descarga una vez y se guarda dentro del proyecto (`/src/vendor`), porque el juego tiene que funcionar sin internet — un `<script src="https://...">` no funciona offline.
- **IndexedDB** como base de datos de la partida en curso (API nativa del navegador, sin dependencias).
- **Service Worker + Web App Manifest** para la instalación y el funcionamiento offline.
- El **motor de simulación de partido** (Fase 2) se decide más adelante; no condiciona nada de lo anterior.

---

## 3. Sistema de navegación: pantallas, no pestañas de navegador

Sobre la duda planteada ("pestañas vs. pantallas"): se recomienda **no usar pestañas reales de navegador** (eso cambiaría de URL/historial y es incómodo en una PWA instalada). En su lugar, un patrón estándar de SPA (*single-page app*): un único `index.html` con varios bloques "pantalla" en el DOM, de los cuales se muestra uno a la vez con JavaScript. Para quien juega se siente exactamente como el sistema de "pantallas" que ya describiste en la Fase 1.1 — pantalla inicial → carga/inicio de carrera → principal → 5 subpantallas — con:

- Botón **"Atrás"**: vuelve a la pantalla/subpantalla anterior (se mantiene una pila simple de navegación).
- Botón **"Menú"**: vuelve directo a la pantalla inicial, tal como se pidió.

Esto se construye en la Fase 1, no hace falta nada más ahora.

---

## 4. Controles

| Acción en juego | Táctil (en pantalla) | Teclado Bluetooth |
|---|---|---|
| Movimiento / navegación (joystick izquierdo) | Joystick virtual táctil, zona inferior izquierda | **W A S D** |
| Acción 1 / Acción 2 | 2 de los 4 botones táctiles, zona inferior derecha | **Q** / **E** |
| Acción 3 / Acción 4 | Los otros 2 botones táctiles | *(sin tecla Bluetooth asignada todavía — ver nota)* |
| Confirmar / seleccionar (agregado, ver nota) | — | **Enter** |
| Pausa / menú de opciones | Botón central táctil | **Espacio** |

**Implementado en la Fase 1.1** (`src/js/controls.js`): joystick con Pointer Events (funciona igual con mouse en PC que con el dedo en el teléfono), teclado W/A/S/D para las 4 direcciones, Q/E para Acción 1/Acción 2, Espacio para pausa. Los botones táctiles de Acción 3 y Acción 4 ya están en pantalla y funcionan al tocarlos, pero el pedido original solo da 6 letras ("WASDQE") para 4 direcciones + 4 acciones, así que por ahora se quedan sin equivalente de teclado — avisame qué 2 teclas querés usar para esas (o si preferís reordenar cuáles 2 acciones sí tienen tecla) y lo ajusto. También agregué **Enter** como atajo de "confirmar/seleccionar", pensando en el "doble click o Enter" que pediste para elegir jugadores en la Fase 1.2.

Los controles (joystick/botones/pausa) solo se muestran en la **pantalla principal y las subpantallas**: en "pantalla inicial" y "pantalla de carga" son formularios normales (selects desplegables, campos de texto), y superponer un joystick ahí no aporta nada — se navegan con tacto/teclado normal.

---

## 5. Almacenamiento y datos

**Tres capas, cada una con un rol distinto — no se mezclan:**

1. **IndexedDB** — la "base de datos" viva de la partida en curso (plantillas, calendario, finanzas, progreso). Es lo que el juego lee y escribe en cada acción. Vive solo en ese navegador/dispositivo.
2. **Respaldo en JSON** — botón manual "Exportar respaldo" que vuelca el estado completo de IndexedDB a un archivo `.json` descargable; "Cargar carrera" hace el proceso inverso. Es el mecanismo para mover la partida entre dispositivos o resguardarla, y es justo lo que pediste ("un sistema de respaldo puede ser un archivo json").
3. **CSV** — solo de entrada (el dataset de países/ligas/equipos/jugadores que ya generaste) y de salida (botón "Generar reporte", si en algún momento conviene un CSV exportable para abrir en Excel además del reporte en pantalla).

### Hallazgo del análisis de los CSV adjuntos
Los tres archivos de muestra (`equipos.csv`, `jugadores.csv`, `resumen_sueldos.csv`) están guardados como **UTF-8 con BOM** (los 3 arrancan con los bytes `EF BB BF` antes de `Pais`). No rompe nada al abrirlos en Excel o pandas, pero si se parsean "a mano" en JavaScript (`texto.split(',')` sobre la primera línea) el nombre de la primera columna queda como `"﻿Pais"` en lugar de `"Pais"`, lo que rompe silenciosamente cualquier `fila.Pais`. Al construir el parser de CSV en Fase 1 hay que **quitar el BOM explícitamente** al leer el archivo (o usar una librería de parseo que ya lo maneje). Se deja anotado para no perder una tarde debugueando esto más adelante.

También se nota una diferencia menor de formato: `README.md` describe `Listado_Negociacion` como `"Sí"/"No"`, pero el dato real en `jugadores.csv` usa `"Si"` sin tilde. Al comparar ese campo en código hay que usar el valor tal como aparece en el CSV (`"Si"`), no el de la prosa del README.

*(Ambos hallazgos ya están resueltos en el parser de la Fase 1.1 — `src/js/csv.js` — y verificados corriéndolo contra los CSV reales: ver sección 11.)*

### Precisión sobre la "carga progresiva" (ajuste de la Fase 0 al implementarla)

En la Fase 0 se habló de cargar el dataset "por liga, bajo demanda". Al implementarlo en la Fase 1.1 conviene precisarlo: `jugadores.csv`/`equipos.csv` son **un solo archivo cada uno** (no un archivo por liga), así que no hay nada que pedir por separado a la red — igual se descarga el archivo completo una vez (y ya queda cacheado offline por el Service Worker). Lo que sí se evita es: (a) volver a parsear el CSV cada vez que hace falta un dato (`dataLoader.js` lo parsea una sola vez y lo deja en memoria), y (b) escribir en IndexedDB más de lo que la carrera actual necesita — por ahora solo se persiste el equipo elegido y sus jugadores; el resto de equipos/jugadores de la liga (para "Estadísticas y reportes", "Academia juvenil", etc.) se consultan en memoria y recién se guardan en IndexedDB cuando haga falta, en la Fase 1.2.

---

## 6. Estructura de carpetas del repositorio

```
futbol-manager-pwa/
├── index.html                      ← app shell, contiene las 3 pantallas + 5 subpantallas-stub
├── manifest.json                   ← instalación como PWA (icono, horizontal, etc.)
├── sw.js                           ← Service Worker (cachea todo para que funcione offline)
├── README.md                       ← este documento
├── CHANGELOG.md
├── docs/
│   ├── diseno/                     ← reglas de simulación (de donde partió el proyecto)
│   │   ├── README_Reglas_Simulacion.md
│   │   ├── README_Competicion_y_Temporada.md
│   │   ├── README_Jugadores_y_Plantilla.md
│   │   ├── README_Economia_y_Transferencias.md
│   │   └── README_Infraestructura_y_Adquisiciones.md
│   └── dataset/
│       └── README_Dataset.md       ← README original del generador de datos (renombrado para no chocar con el README raíz; falta agregar aquí su CHANGELOG.md si lo tienes a mano)
├── data/                            ← CSV de muestra (Fase 0); se reemplazan por el dataset completo cuando lo tengas
│   ├── equipos.csv
│   ├── jugadores.csv
│   └── resumen_sueldos.csv
└── src/
    ├── js/
    │   ├── main.js                 ← arranque: registra todo y conecta los eventos entre modulos
    │   ├── screens.js               ← navegación (pila de pantallas, Atrás/Menú)
    │   ├── controls.js              ← joystick + 4 botones + pausa (táctil/mouse/teclado)
    │   ├── storage.js               ← IndexedDB + exportar/importar respaldo .json
    │   ├── csv.js                   ← parser CSV (con manejo de BOM)
    │   ├── dataLoader.js            ← lectura perezosa de equipos.csv / jugadores.csv
    │   ├── colorUtils.js            ← nombres de color en español → CSS
    │   ├── screenInicial.js
    │   ├── screenCarga.js
    │   └── screenPrincipal.js
    ├── css/
    │   ├── base.css                 ← reset, variables, layout horizontal
    │   ├── controls.css             ← joystick/botones/pausa
    │   └── screens.css              ← estilos propios de cada pantalla
    └── assets/
        └── icons/
            ├── icon-192.png         ← ícono placeholder (reemplazar por arte real cuando haya)
            └── icon-512.png
```

---

## 7. Cómo probar en Chrome de PC (antes de cada subida a GitHub)

```bash
cd futbol-manager-pwa
python3 -m http.server 8000
# o: npx serve .
```

Y abrir `http://localhost:8000` en Chrome. Ahí se puede:
- Probar el layout y la navegación con mouse/teclado tal cual (incluido W/A/S/D + Q/E + Espacio).
- Simular el teléfono con las DevTools (`Ctrl+Shift+M`, elegir un Android) para ver el modo horizontal y el tamaño táctil de los botones.
- Verificar que el Service Worker cachea todo (pestaña *Application* de DevTools → *Service Workers* / *Offline*) antes de dar por buena una entrega.

No se necesita subir nada a GitHub para probarlo — ese paso queda para cuando una fase/subfase esté validada localmente.

### Qué validé yo antes de entregarte esto

No tengo forma de abrir un navegador real y hacer click dentro de esta sesión, así que la Fase 1.1 pasó por esta validación automática antes de empaquetarse (no reemplaza que la pruebes vos en Chrome, es la verificación previa):
- Sintaxis de los 10 módulos JS (`node --check`).
- Los 21 archivos de la app responden `200 OK` servidos localmente (ningún link roto a CSS/JS/CSV/íconos).
- Cada `id` que el JS busca con `getElementById` existe en `index.html` (cero huérfanos).
- `index.html` tiene todas las etiquetas bien cerradas (parser HTML de Python) y `manifest.json` es JSON válido.
- El parser `csv.js` corrido contra tus 3 CSV reales: el BOM se limpia bien (`"Pais"`, no `"﻿Pais"`), salen las 4 filas de `equipos.csv` y las 44 de `jugadores.csv`, y los filtros por `Pais`/`Equipo` devuelven lo esperado.

Lo que me falta por confirmar (y te pido que hagas vos en tu primer click-through): que visualmente se vea bien en un Android real u horizontal en DevTools, que el formulario de "Nueva carrera" se sienta bien al usarlo con el dedo, y que el Service Worker efectivamente deje la app usable en modo avión tras la primera carga.

---

## 8. Hoja de ruta por fases

| Fase | Contenido | Estado |
|---|---|---|
| **Fase 0** | Análisis de viabilidad, arquitectura, README y Changelog iniciales | ✅ Completada |
| **Fase 1** | Layout visual y funciones (sin motor de partido) | ⏳ En curso |
| Fase 1.1 | Pantallas principales (inicial, carga/nueva carrera, principal) + infraestructura (IndexedDB, parser CSV, controles, Service Worker) | ✅ Completada |
| Fase 1.2 | 5 subpantallas (partido del día queda como stub hasta Fase 2; estadísticas y reportes, plantilla y transferencias, oficina, academia juvenil) | ✅ Completada |
| **Fase 2** | Simulador de partido (motor 2D) | Futuro |
| Fases futuras | Afinado de reglas de simulación (economía, lesiones, transferencias, copas) sobre lo ya especificado en `docs/diseno/` | Futuro |

---

## 9. Flujo de entrega / GitHub

Cada subfase completada se entrega como: el código de esa subfase + este `README.md` actualizado + `CHANGELOG.md` con una entrada nueva, organizados en esta misma estructura de carpetas, listos para copiarse directo a un repositorio y hacer commit. No se reescribe el historial de fases anteriores en el README; se agrega lo nuevo y se ajusta el estado de la tabla de la sección 8.

---

## 10. Documentos de diseño relacionados

El diseño de las reglas del simulador (economía, jugadores, competición, infraestructura) ya estaba resuelto antes de este README y vive en `docs/diseno/`:

- [`README_Reglas_Simulacion.md`](docs/diseno/README_Reglas_Simulacion.md) — índice y escalas comunes.
- [`README_Competicion_y_Temporada.md`](docs/diseno/README_Competicion_y_Temporada.md) — formato de liga, copas, calendario, premios, noticias.
- [`README_Jugadores_y_Plantilla.md`](docs/diseno/README_Jugadores_y_Plantilla.md) — progresión de GEN/Potencial, lesiones, moral, límites de plantilla.
- [`README_Economia_y_Transferencias.md`](docs/diseno/README_Economia_y_Transferencias.md) — junta/afición, ingresos/gastos, mercado de transferencias.
- [`README_Infraestructura_y_Adquisiciones.md`](docs/diseno/README_Infraestructura_y_Adquisiciones.md) — estadio, sede, transporte, catálogo de adquisiciones.
- [`docs/dataset/README_Dataset.md`](docs/dataset/README_Dataset.md) — cómo se generó el dataset de 720 equipos / ~31.000 jugadores (`generate_data.py`).

Ninguno de estos se modificó en la Fase 0; se usaron tal cual para el análisis de viabilidad y para definir la estrategia de datos de la sección 5.

---

## 11. Decisiones y supuestos de la Fase 1.1

Tu especificación de la Fase 1.1 era bastante detallada, pero quedaron algunos huecos chicos que tuve que resolver para poder construir algo funcional. Los dejo todos anotados acá — avisame si alguno no es lo que tenías en mente y lo ajusto:

- **Botón "Atrás" en la pantalla de carga**: no estaba pedido explícitamente para esa pantalla (sí para la principal), pero le agregué uno para volver a la pantalla inicial sin tener que completar el formulario. Si no lo querés ahí, lo saco.
- **Año/temporada de inicio**: el requisito general lo pedía pero no decía en qué pantalla ni qué rango de años. Lo puse como un campo más del formulario de "Nueva carrera" (tiene sentido ahí) con un selector de 11 años (2024–2034, hoy centrado en el año real). Avisame si querés otro rango o otro lugar.
- **Edad del DT**: rango 18–90 sin más criterio que sentido común (el encargo no especificaba límites).
- **Mapeo de teclado para Acción 3 / Acción 4**: como ya se explicó en la sección 4, el pedido solo da 2 letras libres (Q, E) además de WASD. Quedan pendientes de definir.
- **Posición en tabla, apoyo de junta/afición/plantilla, próximo partido, resultados y próximos partidos**: todos dependen de sistemas que todavía no existen (motor de partidos en Fase 2; cálculo de apoyos al cierre de temporada, según `docs/diseno/README_Economia_y_Transferencias.md`). En vez de inventar un número, la pantalla principal los deja en "—" o con una nota aclaratoria ("se calculan en Fase 2"), y los botones de navegación lateral de esos recuadros están deshabilitados. Esto es fiel a tu propio orden de fases (vos mismo pediste que el simulador de partido se deje para la Fase 2).
- **Tabla de posiciones (top 5 / últimos 5 que alternan)**: sin partidos jugados no hay puntos reales, así que por ahora ordena los equipos de la liga por `Valoracion_Equipo_Estrellas` (de mayor a menor) como variable de reemplazo, con una nota visible de que es preliminar. Alterna automáticamente cada 6 segundos.
- **"Presupuesto actual"**: el dataset trae `Presupuesto_Ingresos_Equipo_USD` y `Presupuesto_Gastos_Equipo_USD` como proyección anual, no como un saldo en caja. Por ahora se muestra `Ingresos − Gastos` proyectados como una referencia del margen del club — cuando exista la lógica de transacciones de la Oficina (Fase 1.2), este número se reemplaza por el saldo real acumulado.
- **"Generar reporte"**: queda como botón visible pero con un aviso de que se habilita cuando haya historial real de jornadas (no tenía sentido generar un reporte sin datos que reportar).
- **Noticias**: todavía no me pasaste el CSV de noticias, así que el recuadro rota entre 4 textos genéricos de relleno y 3 íconos simples que dibujé en SVG (balón, trofeo, estadio — no son fotos, para no depender de imágenes externas que no funcionarían offline). En cuanto tengas el CSV de noticias y sus criterios, se reemplaza por el sistema real.
- **Controles visibles solo en pantalla principal y subpantallas**: en "inicial" y "carga" se interactúa con tacto/teclado normal sobre botones y campos de formulario; superponer el joystick ahí no sumaba nada y hasta podía estorbar al tipear. El teclado (WASDQE+Espacio) igual queda escuchando siempre.
- **Diseño de alto exacto por porcentajes** (60%/40%, 20%/20%, etc. de tu especificación original): en un teléfono en horizontal la altura disponible es poca; replicar esos porcentajes al pie de la letra dejaba todo amontonado. El panel derecho de la pantalla principal es scrolleable y cada recuadro usa esas proporciones como guía de peso visual, no como alto fijo en píxeles.

---

## 12. Decisiones y supuestos de la Fase 1.2

### Noticias: sistema real, sin CSV

Confirmaste que no hay un CSV de noticias — las reglas están en `README_Competicion_y_Temporada.md` §8 (4 categorías: Resultados, Transferencias, Gestión, Otros equipos y gestión interna). Implementé `src/js/noticias.js`: cada acción relevante del usuario en cualquier pantalla (fichar, ascender de la academia, liberar, decisión económica en Oficina, marcar interés, enviar una negociación) registra un evento categorizado y con fecha en IndexedDB (store `eventos`), y el recuadro de noticias de la pantalla principal ahora lee de ahí. Solo vuelve a los 4 textos de relleno de la Fase 1.1 en una carrera recién creada, cuando todavía no pasó nada que registrar.

### Arquitectura: tu plantilla vive en IndexedDB, no en el CSV

Detalle importante para quien lea el código: `dataLoader.js` sigue siendo una caché de **solo lectura** en memoria de `equipos.csv`/`jugadores.csv` (sirve para todo lo que es de los rivales). Pero como Academia y Plantilla necesitan *modificar* jugadores propios (ascender, liberar, renovar, cambiar listado de negociación), agregué `src/js/miEquipo.js`, que lee y escribe la plantilla del usuario exclusivamente desde IndexedDB (donde ya se guardó una copia editable al crear la carrera). Nunca se escribe sobre el CSV de origen — eso mantendría el dataset estático y cualquier cambio tuyo se perdería al recargar.

### Plantilla y transferencias: tabla seleccionable en vez de ficha navegable

Tu especificación original describe una "ficha navegable con 2 botones laterales" para varias pantallas, pero en Plantilla hay que elegir *un jugador entre muchos* para operar sobre él (listar, renovar, liberar, negociar), y navegar de a uno con 2 flechas entre 20+ jugadores es lento. Reinterpreté esa pantalla con una tabla donde cada fila es seleccionable (clic/toque), y la ficha del jugador elegido aparece debajo. El resto de pantallas (Estadísticas, Academia) sí respetan el patrón original de ficha + 2 flechas, porque ahí se navega entre pocos ítems (el plantel propio completo en Estadísticas, el filial en Academia).

### "Listado de negociación" separado de "Liberar"

El pedido original agrupaba esto como una sola decisión. Los separé en dos controles distintos (un selector para marcar Transferible/Cedible/Ninguno, y un botón aparte para Liberar) porque liberar a un jugador es una acción irreversible y no quería que quedara a un clic de distancia de un cambio de listado, que es reversible. Si preferís que vuelvan a ser una sola decisión, lo puedo unificar.

### Oficina: una sola columna

A diferencia de Estadísticas/Plantilla/Academia, tu especificación de Oficina solo describe contenido para "la parte izquierda" — no hay una "parte derecha" definida. En vez de inventar una columna derecha, usé el ancho completo en una sola columna, respetando el orden de bloques que pediste (KPIs, saldo inicial, libro de movimientos, patrocinio, gastos opcionales, mensajes de junta/afición).

### Academia: sin disparador automático de ascensos rivales

"Marcar como interesante" sobre un jugador de la academia rival queda registrado (store `marcasInteres` + una noticia), pero no dispara ninguna acción automática sobre el equipo rival (por ejemplo, que la IA decida ascenderlo o no). Eso corresponde a la lógica de IA de otros equipos, que todavía no existe — por ahora es una lista de seguimiento tuya, visible para cuando esa lógica se construya.

### ⚠️ Limitación del dataset de *muestra* (no es un bug de código)

Los 3 CSV que me compartiste en la Fase 0 son una muestra, y tiene una particularidad importante para probar la Fase 1.2: `equipos.csv` lista 4 equipos, pero `jugadores.csv` solo trae filas de jugadores para **uno** de ellos ("Relampago CAF"). Verificado explícitamente con un script. Esto significa que, al navegar a cualquier equipo rival en Estadísticas, Academia o Plantilla, vas a ver siempre un estado vacío ("este equipo no tiene jugadores cargados") — el código lo maneja correctamente (mensajes claros, botones de navegación deshabilitados en vez de romperse), pero no vas a poder probar de punta a punta el lado "rival" de ninguna pantalla hasta que carguemos el dataset completo (~31.000 jugadores / 720 equipos) que mencionaste que ibas a pasar más adelante. Si querés probar esas rutas antes, una opción rápida es que te genere una muestra ampliada con jugadores para los 4 equipos.

### Validación: esta vez sí se probó en un navegador real

A diferencia de la Fase 1.1 (donde no tuve forma de abrir un navegador real durante la sesión y lo dejé pendiente para que lo probaras vos), esta fase se validó con **Chromium real** (Playwright, headless) simulando el viewport horizontal corto de un teléfono como el Galaxy S21 (900×420 aprox.), recorriendo el flujo completo: nueva carrera → pantalla principal → las 4 subpantallas con contenido → acciones de gestión (ascender, liberar, renovar, listar, elegir patrocinio, contratar gasto) → controles de teclado → exportar respaldo. Esto permitió encontrar y corregir 2 bugs reales que el análisis estático no hubiera detectado:

- **El overlay de aviso de rotación bloqueaba clics en toda la pantalla aunque estuviera oculto.** `.rotate-overlay { display: flex }` pisaba el `display: none` por defecto del navegador para `[hidden]` (las reglas de autor siempre ganan sobre las del navegador, sin importar especificidad). Se agregó `.rotate-overlay[hidden] { display: none }` en `base.css`.
- **El joystick y los botones de acción tapaban el menú principal y los recuadros de las subpantallas en un viewport bajo.** Con el teléfono en horizontal, el joystick/botones de 220px de alto no entraban junto con el contenido. Se agregó una media query (`@media (max-height: 520px)`) en `controls.css` que los achica (joystick/botones de 220px a 90px, botón de acción de 48px a 32px, pausa de 50px a 38px) solo en pantallas bajas, sin afectar tablets u otros dispositivos con más alto disponible.
- **Las cajas de contenido principal (tabla/ficha) de las 4 subpantallas de 2 columnas se aplastaban a 0–16px de alto real en el mismo viewport bajo**, quedando visualmente tapadas por los controles de gestión de abajo (que no se achican, siempre ocupan su alto de contenido completo) — esto hacía que, por ejemplo, las filas de "Mi plantilla" en la pantalla de Plantilla fueran literalmente imposibles de tocar. La causa es que esas cajas usan pesos flexibles (`flex: 6`, `flex: 4`, etc. en `screens.css`) que, combinados con `min-height: 0`, se pueden encoger hasta 0 cuando compiten por espacio con cajas de tamaño fijo. La corrección fue darles un alto mínimo real (160px/140px/110px/90px/70px/220px según el peso) y reducir el colchón inferior fijo en pantallas bajas (ya no hace falta tanto, porque los controles también se achicaron): si todo el contenido de una columna no entra en pantallas muy bajas, ahora se scrollea (la columna ya soportaba scroll vertical desde la Fase 1.1) en vez de aplastar lo de arriba hasta volverlo inutilizable.
- Se corrigió además un hueco heredado de la Fase 1.1: `src/js/colorUtils.js` existe y se usa desde `screenPrincipal.js`, pero no estaba en la lista de precache de `sw.js` — sin conexión, ese archivo no habría cargado. Ya está agregado.
- **`manifest.json` — `id` explícito para evitar el falso "ya instalada":** no tenía un campo `id`. Sin él, el navegador usa el `start_url` resuelto como identidad de instalación; si la PWA termina sirviéndose desde distintas rutas de un mismo origen (por ejemplo, varios repos tuyos bajo `tu-usuario.github.io/`), eso puede chocar con otra app ya instalada de ese mismo origen. Se agregó `"id": "/MCLATFUTBOL/"`, usando el nombre real de tu repositorio. Si el repo termina con otro nombre o lo servís desde otra ruta, avisame para ajustar este valor (tiene que coincidir con la ruta real donde quede publicado). `CACHE_NAME` subido a `futman-cache-fase1.2-v3`.

Igual, probar en un Chrome real de PC y en tu Galaxy S21 (sección 7) sigue siendo la validación final antes de subir cualquier fase a producción — lo de arriba reduce el riesgo, no lo reemplaza.

---

## 13. Fase 1.3 (en curso): dataset completo, Oficina reordenada, calendario de temporada, motor de partidos

Detalle completo de cada punto (qué se construyó, decisiones de diseño y simplificaciones documentadas, validación) en `CHANGELOG.md` — acá solo el resumen:

- **Dataset completo** (720 equipos / 30.957 jugadores) ya está cargado en `data/*.csv`, reemplazando la muestra.
- **Oficina reordenada**: mensajes de junta/afición arriba de todo; debajo, 2 columnas (32% gestión / 68% libro de movimientos).
- **`src/js/fixture.js`**: genera y persiste el calendario completo de la temporada — las 40 ligas (round-robin de 34 fechas), la ronda inicial de las 10 copas locales y la fase de grupos de las 2 copas internacionales — automáticamente al crear una carrera.
- **`src/js/motorPartidos.js` (nuevo)**: motor de simulación estadística de partidos "detrás de cámaras" (el simulador visual 2D de partido sigue confirmado para la Fase 3). `simularSemana(temporada, semana)` resuelve todos los partidos pendientes de una semana (liga + copas), arma onces titulares reales, calcula resultados con el modelo de la Fase 1.3 (Poisson de goles, fuerza por táctica, cansancio, moral, localía), actualiza estadísticas de jugador y la tabla de posiciones, y genera una noticia con el resultado del equipo del usuario. La subpantalla "Avanzar o ir al partido" ya tiene un botón "Simular jornada" conectado a esto, y la pantalla principal muestra el próximo partido real y la posición real en la tabla de liga.
- **Dos bugs críticos encontrados y corregidos esta ronda** (afectaban funcionalidad ya entregada en la Fase 1.2, visibles recién con el dataset completo): `getEquipoPorNombre`/`getJugadoresPorEquipo` filtraban solo por nombre de equipo, que no es único en el dataset completo (151 de 300 nombres se repiten entre países) — podían cargar el equipo/jugadores de otro país. Y `playerKey()` (identificador de jugadores rivales) no incluía el país, con el mismo riesgo de colisión. Ambos corregidos y verificados con pruebas dirigidas — ver detalle en `CHANGELOG.md`.
- Importante: como todavía no hay una temporada anterior jugada, varios criterios del README que dependen de "posición de la temporada pasada" (invitados a copa local, cupos de copa internacional) usan `Valoracion_Equipo_Estrellas` como variable de reemplazo — mismo criterio ya usado en §11 para la tabla de posiciones. Esto se corrige solo una vez exista el cierre de temporada real.
- Pendiente para la próxima ronda: cierre de temporada (Junta/Afición/Plantilla), IA de equipos rivales, ventana de patrocinio, pantalla de Instalaciones físicas e imágenes reales (estas dos últimas bloqueadas en que lleguen los archivos de imagen), avance automático de rondas de copa tras la fase de grupos, y conectar la tabla de posiciones/resultados reales a las pantallas de "Estadísticas" y a los recuadros de "resultados"/"próximos partidos" de la pantalla principal (que hoy siguen con el placeholder de la Fase 1.2).

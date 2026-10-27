# README — Competición y Temporada

Define el formato de liga, ascensos/descensos, las dos copas internacionales, el calendario, los premios, los llamados a selección, el cierre/historial de temporada y la sección de noticias. Ver `README_Reglas_Simulacion.md` para las escalas comunes (fuerza de país, etc.).

---

## 1. Formato de liga

- 18 equipos por división, todos contra todos ida y vuelta → **34 fechas** por temporada y por división.
- 4 divisiones por país (1ª a 4ª). 10 países × 4 divisiones = 40 ligas simuladas en paralelo cada temporada.
- Puntos de liga: victoria 3, empate 1, derrota 0 (estándar).

## 2. Ascensos y descensos

- Al cierre de temporada: **2 últimos** de cada división (2ª, 3ª, 4ª) descienden; **2 primeros** de la división inmediatamente inferior ascienden. División 1 no asciende de ningún lado; división 4 no desciende a ningún lado.
- **Colchón de protección** para equipos top: si un equipo tiene `Nivel_Equipo = Alto` **y** su país es Elite o Fuerte, su riesgo de descenso se calcula con un descuento del 15-25% sobre la posición real en la tabla de descenso (necesita una temporada claramente mala para caer). No es inmunidad — solo hace el descenso de los grandes algo infrecuente, como se pidió.
- `Rendimiento_Temporada_Equipo` (0-100) = 70% puntos de liga obtenidos (normalizado sobre el máximo posible) + 30% promedio de `Rendimiento` de la plantilla titular. Se usa como insumo de otros cálculos (junta, afición, colchón de descenso) — **no** reemplaza a los puntos reales de liga para definir la tabla de posiciones.

## 3. Copas internacionales (2 niveles)

| | Copa Nivel 1 (élite) | Copa Nivel 2 (segundo nivel) |
|---|---|---|
| Clasifican | 1º y 2º de 1ª división de los 8 países Elite/Fuertes (16 cupos) | 3º y 4º de 1ª división de los mismos 8 países (16 cupos) |
| Cupo adicional | Campeón de copa local de cada uno de esos 8 países, si no quedó entre los 2 primeros de liga (reemplaza al 2º de liga de ese país) | 1º y 2º de 1ª división de Bolivia y Venezuela (4 cupos) |
| Países Débiles | Sin cupo directo (parámetro opcional: 0 o 1 cupo de repesca por campeón de liga, configurable) | — |
| Formato | Fase de grupos (4 equipos) + octavos/cuartos/semifinal/final | Igual formato, torneo separado |

El cálculo de fixture interno de cada copa (sorteo de grupos, cruces de eliminación) es un sub-cálculo aparte del motor de partidos; aquí solo se fija el número de cupos y su origen.

## 4. Calendario / fixture

- El equipo controlado por el usuario **siempre se resuelve un día antes**; el resto de la jornada se simula un día después (como se pidió).
- Prioridad en caso de choque de fechas: Liga > Copa internacional > Copa local.
- Orden de temporada: pretemporada (ventana de transferencias larga) → 34 fechas de liga, intercaladas con fechas de copa local y, si corresponde, copa internacional → ventana de transferencias corta a mitad de año → cierre y resumen de temporada.

## 5. Premios

- **Por posición final de liga**: bono económico escalonado dentro de cada división, como % del ingreso anual de referencia de esa división (`DIVISION_BASE_INGRESOS`, ver `README.md` §4.7). Ejemplo de escala: campeón +15%, subcampeón +8%, 3º-6º +3%, resto 0%.
- **Por clasificación internacional**: +10% adicional por clasificar a Copa Nivel 1, +5% por Copa Nivel 2 (se suma al premio de posición de liga).
- **Por avance de fase en copa**: bono fijo por cada ronda superada (octavos, cuartos, semifinal, final/campeón), creciente.
- **Individual**: el jugador con mayor `Rendimiento` acumulado de la temporada en su división recibe: +1 nivel de `Moral` (temporal) y +5-10% de `Valor_Derechos_Deportivos_USD`.

## 6. Llamados a selección

- Candidatos: jugadores cuyo `GEN` está en el **top 5%** de su `Nacionalidad` dentro del dataset activo, evaluado en cada fecha FIFA (no todas las jornadas).
- El resultado del llamado en sí es un evento narrativo/noticia (fuera de este cálculo); el **impacto mecánico** al volver de un llamado es:
  - `Cansancio_Pct` +10 a +25 (viaje + partidos de selección).
  - `Moral` +1 nivel (temporal, por el reconocimiento).
  - `Valor_Derechos_Deportivos_USD` +3-8%.

## 7. Cierre de temporada e historial

Al final de cada temporada se archiva un registro **inmutable**, indexado por `Temporada` (número incremental) + `Pais` + `Division`:

- Tabla final de posiciones de la división.
- Campeón de copa local y de cada copa internacional (si el país participó).
- Ascendidos / descendidos.
- Premios entregados (por equipo y el premio individual).
- Snapshot de `GEN` / `Potencial` / `Valor_Derechos_Deportivos_USD` de cada jugador al cierre (para poder graficar progresión multi-temporada sin recalcular).

Este historial permite responder preguntas como "¿cómo le fue a mi club las últimas 5 temporadas?" o "¿cómo evolucionó este jugador?" leyendo directamente el archivo, sin volver a correr la simulación.

## 8. Sección de noticias

4 categorías fijas, para que el programa sepa dónde clasificar cada evento que generan los demás cálculos:

| Categoría | Qué incluye |
|---|---|
| **Resultados** | Resumen de la jornada (resultados, goleadores si se simulan, tabla). |
| **Transferencias** | Fichajes y ventas confirmados (del club del usuario y relevantes de la liga). |
| **Gestión** | Decisiones económicas, evaluación de junta, mejoras de infraestructura. |
| **Otros equipos y gestión interna** | Novedades relevantes de rivales + eventos internos del club del usuario (lesiones, llamados a selección, caprichos/adquisiciones, hitos de jugadores). |

Esta sección no calcula nada por sí misma: solo **clasifica** los eventos discretos que ya producen los demás README's (lesión → "Gestión interna", venta de jugador → "Transferencias", etc.).

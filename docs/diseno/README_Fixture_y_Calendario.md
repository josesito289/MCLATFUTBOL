# README — Fixture y Calendario de Temporada

Define cómo se genera el calendario de **las 40 ligas** (10 países × 4 divisiones), el de las **2 copas internacionales** y el de la **copa local**, la regla de "el usuario juega un día antes", y cómo se recalcula todo para cada temporada siguiente tras ascensos/descensos. Ver `README_Reglas_Simulacion.md` para las escalas comunes y `README_Competicion_y_Temporada.md` para el formato de liga/copas ya definido.

---

## 1. Algoritmo de fixture de liga (18 equipos, 34 fechas)

Se usa el **método del círculo** (round-robin estándar), determinista y barato de calcular — no hace falta ningún sorteo complejo:

1. Numerar los 18 equipos de la división: `E0…E17`.
2. Fijar `E0` y rotar los 17 restantes en sentido horario, fecha a fecha: en la fecha `i` (1 a 17), `E0` juega contra el equipo que cae enfrente en la rotación, y el resto de los 16 forman 8 parejas según su posición en el círculo.
3. Esto produce **17 fechas** (vuelta de ida) donde cada equipo juega una vez contra cada uno de los otros 17.
4. Las **17 fechas de vuelta** (18-34) repiten exactamente los mismos cruces, invirtiendo localía (quien jugó de local en la ida, juega de visitante en la vuelta).
5. Resultado: **34 fechas**, 9 partidos por fecha, 18×17=306 cruces (153 ida + 153 vuelta).

Este algoritmo se corre **una vez por división por temporada** (40 veces en total), de forma independiente — las 40 ligas no comparten equipos, así que no hay conflicto de fechas entre ellas más allá de alinear el número de jornada (ver sección 3).

## 2. Calendario de la copa local

- Formato: eliminación directa a **partido único** (no ida y vuelta, para no alargar la temporada), desde **32avos** hasta la final — **5 rondas**: 32→16→8→4→2→1.
- Participan los 18 equipos de 1ª división + equipos invitados de divisiones inferiores hasta completar el cupo de 32 (criterio simple: los mejores ubicados de 2ª división de la temporada anterior completan el resto de cupos).
- Las 5 rondas se insertan en semanas donde la liga no tiene choques de copa internacional (ver prioridad en sección 4).

## 3. Calendario de las copas internacionales

Usa los cupos ya definidos en `README_Competicion_y_Temporada.md` §3.

| | Copa Nivel 1 | Copa Nivel 2 |
|---|---|---|
| Participantes | 16 equipos | 20 equipos |
| Fase de grupos | 4 grupos de 4, todos contra todos ida y vuelta → **6 fechas** | 5 grupos de 4, todos contra todos ida y vuelta → **6 fechas** |
| Clasifican a knockout | 1º y 2º de cada grupo → 8 equipos | 1º de cada grupo (5) + los 3 mejores 2º lugares (por puntos, luego diferencia de gol) → 8 equipos |
| Knockout | Cuartos → Semifinal → Final, ida y vuelta salvo la final (partido único en sede neutral) → **7 fechas** | Igual formato → **7 fechas** |
| Total fechas de copa | **13** | **13** |

Si el cupo de repesca opcional (campeón de Bolivia/Venezuela a Copa Nivel 1) se activa, se agrega una **ronda previa de ida y vuelta** antes de la fase de grupos para que el bracket de grupos se mantenga en 16 equipos exactos.

## 4. Calendario maestro de la temporada

Semana a semana, para un equipo que participa en todo (liga + copa local + copa internacional):

| Bloque | Semanas aprox. | Contenido |
|---|---|---|
| Pretemporada | 1-4 | Ventana de transferencias larga (`README_Economia_y_Transferencias.md` §8), amistosos (no simulados en detalle) |
| Primera mitad de liga | 5-21 | Fechas 1-17 de liga, intercaladas con copa local (rondas que no choquen) y fase de grupos de copa internacional si clasificó la temporada anterior |
| Ventana corta | 22 | Ventana de transferencias corta |
| Segunda mitad de liga | 23-39 | Fechas 18-34 de liga, intercaladas con knockout de copa internacional y copa local |
| Cierre | 40 | Cierre de temporada e historial (`README_Competicion_y_Temporada.md` §7) |

**Prioridad en caso de choque de fecha** (ya establecida, se reitera aquí como regla de armado del calendario): Liga > Copa internacional > Copa local. Si una semana tiene partido de liga Y de copa internacional, la fecha de copa internacional se mueve a la semana más próxima libre (normalmente hay semanas de descanso FIFA que sirven de colchón). La copa local siempre cede el paso y se reprograma.

La mayoría de los equipos (los que no clasifican a ninguna copa) solo tienen Liga + copa local, por lo que su calendario real es mucho más liviano que el de un clasificado a copa internacional.

## 5. Regla "el usuario juega un día antes"

Cada fecha de liga (y de copa) se resuelve en una ventana de **2 días**:

- **Día A**: se simula únicamente el partido del equipo controlado por el usuario (y el de su rival de esa fecha).
- **Día B**: se simulan todos los demás partidos de esa misma fecha, en todas las divisiones y países.

Esto permite que el resultado del usuario esté disponible antes que el resto de la jornada (para feed de noticias, decisiones previas a ver cómo le fue a los rivales, etc.), sin tener que esperar a que se resuelvan los ~360 partidos restantes de la fecha.

## 6. Instrucción para temporadas posteriores

Al cerrar una temporada (`README_Competicion_y_Temporada.md` §7), para generar el calendario de la temporada **N+1**:

1. **Actualizar la membresía de cada división** con los ascensos/descensos ya resueltos (2 suben / 2 bajan por par de divisiones) — cada división vuelve a tener exactamente 18 equipos.
2. **Re-ejecutar el método del círculo** (sección 1) para cada una de las 40 divisiones con la nueva lista de 18 equipos. No se reutiliza el fixture de la temporada anterior.
3. **Rotar el punto de partida del círculo** (qué equipo se fija como `E0` y el orden de rotación) de una temporada a otra, para que no se repita siempre el mismo partido de apertura de temporada.
4. **Recalcular los cupos de copa internacional** según las tablas finales de la temporada anterior (sección 3 de `README_Competicion_y_Temporada.md`).
5. **Recalcular el calendario maestro** (sección 4 de este documento) solo para los equipos que clasificaron a copa esta vez — puede ser un set distinto de equipos al de la temporada anterior.
6. El historial de la temporada cerrada queda archivado e inmutable; el nuevo calendario no lo modifica, solo lo referencia (ej. para mostrar "la temporada pasada terminaste 3º").

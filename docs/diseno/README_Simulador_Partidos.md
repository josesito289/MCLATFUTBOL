# README — Simulador Virtual de Partidos (motor de resultado instantáneo)

Define la lógica completa para que, con **un solo botón "Simular"**, se resuelvan de una vez **todos los partidos de la jornada** (las 40 ligas + las copas que caigan esa semana — hasta ~370-400 partidos simultáneos) con su resultado, estadísticas de equipo y **estadísticas de cada jugador**. No es una simulación minuto a minuto ni narrada en vivo: es un motor **estadístico** (del tipo que usan los simuladores de gestión deportiva reales), pensado para resolver todo en una sola pasada rápida.

Ver `README_Reglas_Simulacion.md` para escalas comunes, `README_Jugadores_y_Plantilla.md` para rendimiento/cansancio/lesiones ya definidos (aquí se ejecutan, no se redefinen), y `README_Fixture_y_Calendario.md` para qué partidos caen en cada jornada.

---

## 1. Principio de diseño

El motor se diseña para ser **vectorizable**: en vez de recorrer partido por partido con lógica condicional pesada, cada paso se calcula para **todos los partidos de la jornada a la vez** (operaciones de array/tabla), y solo se usan bucles livianos donde es inevitable (atribuir un gol a un jugador específico). Esto es lo que permite que una sola pulsación de "Simular" resuelva cientos de partidos en segundos. La sección 8 detalla el orden de ejecución pensado para esto.

## 2. Paso 1 — Armar el once titular de cada equipo

Para cada equipo que juega esa jornada:

1. **Excluir** jugadores lesionados (`README_Jugadores_y_Plantilla.md` §5) y expulsados en el partido anterior si su sanción sigue vigente (1 partido de sanción por tarjeta roja, ver sección 6).
2. **Elegir 11 titulares** respetando la `Formacion` del equipo (`equipos.csv`, ej. 4-3-3 = 1 POR + 4 DEF + 3 MED + 3 DEL) y, dentro de cada línea, los de mayor `GEN` disponibles.
3. **Regla de rotación**: si un jugador candidato tiene `Cansancio_Pct` > 75, un 40% de probabilidad de que el entrenador lo mande al banco y suba al siguiente mejor disponible en su línea — salvo que sea el único disponible en su posición (nunca se deja un equipo sin arquero jugable).
4. El resto de jugadores disponibles no lesionados quedan como **banco** (hasta 7, según tamaño de plantel).

## 3. Paso 2 — Fuerza de equipo (por partido)

Para cada uno de los dos equipos del partido, a partir de sus 11 titulares:

```
Fuerza_Base = Σ(GEN_i × peso_línea_i) / Σ(peso_línea_i)
```

| Línea | Peso según `Tactica` del equipo |
|---|---|
| POR | 1.0 siempre |
| DEF | 1.4 si Táctica = Defensa Compacta o Contraataque; 1.0 en el resto |
| MED | 1.4 si Táctica = Posesión/Tiki-taka o Juego de Posición; 1.0 en el resto |
| DEL | 1.3 si Táctica = Ataque por Bandas o Juego Directo; 1.0 en el resto |

Ajustes posteriores sobre `Fuerza_Base`:

- **Cansancio**: `Fuerza −= max(0, (Cansancio_Pct_promedio_once − 60)) × 0.08`
- **Moral**: `Fuerza += (Moral_promedio_once: Alta=+2, Media=0, Baja=−2)`
- **Localía**: el equipo local recibe `Fuerza += 3 + (Capacidad_Estadio / 20,000)` (tope +6) — un estadio más grande y lleno pesa algo más, sin desbalancear el modelo.
- **Matriz de tácticas** (piedra-papel-tijera simple, solo 3 combinaciones con efecto, el resto neutro):
  - Contraataque **vs** Posesión/Tiki-taka o Juego de Posición → contraataque +2.
  - Presión Alta **vs** Juego Directo → presión alta +2.
  - Defensa Compacta **vs** Ataque por Bandas → defensa compacta +2 (resiste mejor).

`Fuerza_Equipo` final queda típicamente en el rango 35-95 (mismo orden de magnitud que `GEN`).

## 4. Paso 3 — Resultado del partido (modelo de Poisson)

Se calculan los goles esperados (`λ`, lambda) de cada equipo y se muestrea de una distribución de Poisson — es el enfoque estándar en simulación estadística de fútbol (no depende de simular jugada por jugada):

```
λ_local      = 1.35 × (Fuerza_Local / Fuerza_Promedio_Liga) × 1.15
λ_visitante  = 1.35 × (Fuerza_Visitante / Fuerza_Promedio_Liga)

Goles_local      = Poisson(λ_local)      → clip(0, 8)
Goles_visitante  = Poisson(λ_visitante)  → clip(0, 8)
```

- `1.35` = media histórica real de goles por equipo por partido (ancla estadística razonable).
- `1.15` = factor de localía sobre el promedio de goles (adicional al ajuste de Fuerza de la sección 3).
- `Fuerza_Promedio_Liga` se recalcula cada jornada como el promedio de `Fuerza_Equipo` de los 18 equipos de esa división (para que el modelo sea relativo al nivel de cada liga, no absoluto).
- El `clip(0, 8)` evita resultados absurdos por colas largas de la distribución de Poisson.

Este único paso, aplicado con un array de `λ` para todos los partidos de la jornada a la vez (`np.random.poisson` sobre un vector), resuelve de golpe el resultado de los ~370-400 partidos.

## 5. Paso 4 — Atribución de goles y asistencias a jugadores

Por cada gol a repartir dentro de un equipo (bucle liviano, solo sobre los goles reales anotados en la jornada — unos 500-700 eventos en total, no sobre los 400 partidos):

1. **Goleador**: se sortea entre los 11 titulares con probabilidad proporcional a un peso por posición: DC/SD = 10, ED/EI/MCO = 5, MC = 2, MCD/DEF = 1, POR = 0.1 (goles de arquero, rarísimos pero no imposibles), multiplicado por el `GEN` del jugador en esa posición.
2. **Asistencia** (80% de los goles la tienen, 20% quedan sin asistencia — jugada individual o gol en contra): se sortea entre los titulares **distintos al goleador**, con peso por posición invertido hacia la creación: MCO/ED/EI = 10, MC = 6, DEF = 2, DC/SD = 2, POR = 0.
3. Gol en propia puerta: 3% de probabilidad por gol a favor del rival, asignado a un defensor o lateral del equipo que lo recibe (no suma a las estadísticas ofensivas del rival, solo al marcador).

## 6. Paso 5 — Estadísticas de partido por jugador

Para cada titular y cada suplente que entró:

- **`Rendimiento_partido`** (1.0-10.0): fórmula ya definida en `README_Jugadores_y_Plantilla.md` §3 (GEN ajustado por cansancio/moral + ruido), con estos bonos/penalizaciones adicionales resueltos aquí:
  - Equipo ganó: +0.3 a +1.0 repartido entre todo el once (aleatorio por jugador).
  - Equipo perdió: −0.3 a −1.0.
  - Goleador: +1.0 fijo. Asistente: +0.5 fijo.
  - Arquero que no recibió goles (vallas invictas): +0.5.
  - Clip final a `[1.0, 10.0]`.
- **Goles / Asistencias**: ya resueltos en el paso 4.
- **Tarjetas**: amarilla 12% de probabilidad por partido jugado (18% si `Tactica` = Defensa Compacta o Contraataque, por el mayor componente de falta táctica), roja 1.5% (1 amarilla ya mostrada sube el riesgo de la segunda a 8% el resto del partido). Dos amarillas = roja.
- **Minutos jugados**: 90 para titulares sin roja ni cambio; si hay roja, se sortea el minuto de expulsión (1-90) y el equipo juega el resto con 10. Sustituciones: 2-3 por equipo, minuto aleatorio entre 46-90, prioriza sacar al titular con mayor `Cansancio_Pct` acumulado antes del partido.
- **Cansancio post-partido**: se aplica `README_Jugadores_y_Plantilla.md` §4 (titular +15 a +25, suplente que entra +5 a +10).
- **Lesión**: se aplica `README_Jugadores_y_Plantilla.md` §5 (probabilidad base 2-4%, sube con cansancio alto).

## 7. Paso 6 — Efectos posteriores al partido

1. Actualizar la tabla de posiciones de la liga (puntos, goles a favor/contra, diferencia) con el resultado ya resuelto.
2. Persistir `Moral` por jugador: sube/baja según el resultado del equipo y el `Rendimiento_partido` individual (reutiliza la lógica ya definida en `README.md` §4.1 / `README_Jugadores_y_Plantilla.md` §6).
3. Generar los eventos de noticia correspondientes (gol, resultado, lesión, expulsión) con su imagen asociada (`README_Imagenes_Estadios_y_Noticias.md` §2).
4. Guardar el partido completo (resultado + estadísticas de cada jugador) en el historial de la temporada (`README_Competicion_y_Temporada.md` §7).

## 8. Orden de ejecución recomendado para resolver TODA la jornada de una vez

Pensado para que el botón "Simular" resuelva en una sola pasada los ~370-400 partidos de liga + los de copa que caigan esa semana:

1. **Armar titulares** de los 720 equipos (y los de copa internacional si aplica) — paso 2, se puede hacer por tabla (filtrar lesionados/sancionados, ordenar por GEN dentro de cada línea, tomar top-N) sin bucle por equipo.
2. **Calcular `Fuerza_Equipo`** de los 720 equipos de una sola vez (operación vectorizada sobre la tabla de titulares) — paso 3.
3. **Generar los goles** de todos los partidos de la jornada con una sola llamada vectorizada de Poisson sobre el array completo de `λ` — paso 4.
4. **Atribuir goleadores y asistencias** — único bucle "real" del proceso, pero liviano (cientos de eventos, no cientos de partidos con lógica pesada) — paso 5.
5. **Calcular `Rendimiento_partido`, tarjetas, minutos, cansancio y lesiones** de todos los jugadores que jugaron esa jornada, en bloque (operaciones vectorizadas por jugador-partido donde sea posible) — paso 6.
6. **Actualizar tablas de posiciones** y escribir el historial de la jornada — paso 7.
7. **Generar noticias** de la jornada.

Este orden evita el cuello de botella típico de "simular partido por partido en un bucle con mucha lógica adentro": todo lo que es igual para todos los partidos (fuerza de equipo, goles) se calcula en bloque, y el único trabajo verdaderamente secuencial (quién metió cada gol) es barato porque son pocos eventos comparado con la cantidad de partidos.

## 9. Fuera de alcance (deliberado)

- Simulación minuto a minuto o un modo "en vivo" narrado — se deja para una fase futura si se quiere esa experiencia; este motor resuelve el resultado completo de inmediato.
- Modelo de posesión/pases o mapa de calor — no aporta a un motor pensado para velocidad y volumen (cientos de partidos de un tirón).
- IA de sustituciones tácticas reactivas a medio partido (ej. "va perdiendo, mete un delantero más") — queda simplificado a sustituciones por cansancio (sección 6); se puede añadir más adelante como una capa opcional sin romper este diseño.

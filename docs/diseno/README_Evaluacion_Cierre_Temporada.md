# README — Cálculo real de Junta, Afición y Plantilla al cierre de temporada

`README_Economia_y_Transferencias.md` §1-4 definió las **fórmulas** de Junta, Afición, Afición al jugador y Apoyo de la plantilla. Este documento define el **procedimiento operativo real**: en qué orden se calculan, con qué proyección se comparan, y qué **consecuencia concreta** dispara cada umbral — no solo el número, sino qué pasa en el juego.

---

## 1. Orden de cálculo al cierre de temporada

Se ejecuta **una sola vez por club, al cierre de cada temporada**, en este orden (cada paso usa el resultado del anterior):

1. `Rendimiento_Temporada_Equipo` (`README_Competicion_y_Temporada.md` §2).
2. `Gestión_Ingresos` y `Gestión_Gastos` (comparando lo real contra la **proyección** fijada al inicio de temporada — ver sección 2).
3. `Saldo_Actual` (saldo acumulado ingresos − gastos a la fecha).
4. `Junta` (fórmula de `README_Economia_y_Transferencias.md` §1).
5. `Afición` (usa el `Junta` recién calculado, §2 del mismo documento).
6. `Afición_Jugador` por cada jugador del primer equipo (§3).
7. `Apoyo_Plantilla` (§4).
8. **Evaluación de consecuencias** (sección 3 de este documento), que puede generar eventos de noticia (`README_Competicion_y_Temporada.md` §8).
9. Todo lo anterior se escribe en el historial inmutable de la temporada (`README_Competicion_y_Temporada.md` §7).

## 2. Cómo se fija la "proyección" (para Gestión_Ingresos / Gestión_Gastos)

- Al **inicio** de cada temporada, se fija `Ingreso_Proyectado = Presupuesto_Ingresos_Equipo_USD` del club (el mismo valor ya generado/recalculado, `README.md` §4.7 y `README_Jugadores_y_Plantilla.md` §10) y `Gasto_Aprobado = Presupuesto_Gastos_Equipo_USD`.
- Al **cierre**, se compara lo realmente ingresado/gastado (suma de los rubros de `README_Economia_y_Transferencias.md` §5-6 durante la temporada) contra esos dos valores fijados al inicio.
- `Gestión_Ingresos = clip(Ingreso_Real / Ingreso_Proyectado × 100, 0, 120)` (se permite superar 100 si se superó la proyección, tope 120 para no distorsionar el promedio de Junta).
- `Gestión_Gastos = clip(100 − max(0, (Gasto_Real / Gasto_Aprobado − 1) × 200), 0, 100)` (100 si se gastó dentro o por debajo de lo aprobado; cae rápido si se excede).

## 3. Umbrales y consecuencias concretas

### Junta (0-100)

| Rango | Lectura | Consecuencia |
|---|---|---|
| ≥70 | Directiva satisfecha | +10% al margen de gasto tolerado la temporada siguiente (refuerza la flexibilidad ya definida en `README_Economia_y_Transferencias.md` §1) |
| 40-69 | Directiva neutral | Sin cambios |
| 20-39 | Directiva en alerta | Noticia de "Gestión" cuestionando al cuerpo técnico; congela cualquier aumento de presupuesto de gastos para la siguiente temporada |
| <20 | Directiva en crisis | Lo anterior, **y** si se repite 2 temporadas consecutivas: evento de **destitución del cuerpo técnico** (si el usuario es el entrenador, esto es un evento de fin de ciclo en ese club / oferta de salida) |

### Afición (0-100)

| Rango | Lectura | Consecuencia |
|---|---|---|
| ≥70 | Hinchada contenta | +5-10 puntos porcentuales de `%_ocupación` de estadio la temporada siguiente (`README_Economia_y_Transferencias.md` §5) |
| 30-69 | Neutral | Sin cambios |
| <30 | Hinchada en protesta | −10-15 puntos de `%_ocupación`, y noticia de "Otros equipos y gestión interna" (protesta/pancartas) |

### Afición al jugador (0-100, por jugador)

| Rango | Lectura | Consecuencia |
|---|---|---|
| ≥75 (Ídolo) | — | +1 nivel de `Moral` de forma sostenida mientras dure la racha de buen rendimiento |
| 40-74 (Aceptado) | — | Sin cambios |
| <40 (Cuestionado) | — | El jugador entra automáticamente al `Listado_Negociacion` (aunque su `Nivel_Equipo` no lo exigiera), simulando pedido de salida |

### Apoyo de la plantilla al entrenador (0-100)

| Rango | Lectura | Consecuencia |
|---|---|---|
| ≥60 | Vestuario alineado | Sin efecto adicional |
| 35-59 | Vestuario dividido | −1 nivel de `Moral` a los jugadores con `Afición_Jugador` "Cuestionado" (se acentúa el malestar de los ya descontentos) |
| <35 | Vestuario en motín leve | Lo anterior **y** −3 puntos de `Rendimiento_Temporada_Equipo` del arranque de la temporada siguiente (penalización de inercia, se recupera con las primeras fechas) |

## 4. Rachas multi-temporada

Cada club guarda un contador simple de **temporadas consecutivas** por debajo del umbral crítico de Junta (<20) y de Afición (<30). Estos contadores:

- Se **incrementan** si el cierre de la temporada cae de nuevo en el rango crítico.
- Se **reinician a 0** apenas una temporada cierra fuera del rango crítico.
- Disparan la consecuencia "de crisis" (destitución, protesta mayor) solo al llegar a **2 temporadas consecutivas**, no en la primera caída — así una mala temporada puntual no es catastrófica, pero una crisis sostenida sí tiene peso.

## 5. Qué NO se recalcula aquí

El `GEN`/`Potencial` de los jugadores, las lesiones y el cansancio ya tienen su propio ciclo de cierre de temporada, definido en `README_Jugadores_y_Plantilla.md` §1-2 y se ejecutan en paralelo a este documento, no como parte de él.

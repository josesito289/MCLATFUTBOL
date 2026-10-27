# README — Jugadores y Plantilla

Define cómo evolucionan `GEN` y `Potencial` temporada a temporada, el rendimiento y cansancio por partido, lesiones, moral/participación, y los límites de gestión de plantilla (posiciones, extranjeros, edades, valoración, contratos, derechos). Ver `README_Reglas_Simulacion.md` para las escalas comunes.

---

## 1. Progresión / regresión de GEN (1 vez por temporada)

Se recalcula **al cierre de cada temporada**, no partido a partido, para no sobrecargar la simulación.

```
ΔGEN = factor_edad + factor_rendimiento + factor_moral + ruido(-1 a +1)
GEN_nuevo = clip(GEN_actual + ΔGEN, piso_pais, min(Potencial_actual, tope_pais))
```

| Factor | Valor |
|---|---|
| `factor_edad` | +2 si edad ≤23 · 0 si 24-29 · −1 si 30-33 · −3 si ≥34 (salvo Argentina/Brasil 34-36, que quedan en 0 — ya es su "regreso en buena versión", ver `README.md` §4.3) |
| `factor_rendimiento` | +2 si `Rendimiento` promedio de la temporada ≥7 · 0 si 4-7 · −2 si <4 |
| `factor_moral` | +1 si `Moral`=Alta sostenida la mayor parte de la temporada · 0 Media · −1 Baja |

`ΔGEN` queda acotado a **±6 por temporada**. El `Potencial` del jugador actúa siempre como techo duro, y el tope de país/GEN ya definido en `README.md` §4.3 sigue aplicando como techo absoluto.

## 2. Progresión / regresión de Potencial (1 vez por temporada)

- Solo se recalcula para jugadores **menores de 24 años**.
- Variación pequeña: **+1 a +3** si tuvo una temporada de `Rendimiento` alto (≥7) con `Moral` alta sostenida (jugador que "explota" antes de lo esperado).
- **−1 a −2** si tuvo una temporada de `Rendimiento` consistentemente bajo (<4) — estancamiento.
- En cualquier caso: nunca puede quedar por debajo del `GEN` actual del jugador, ni superar el tope duro de su grupo de país ya definido en `README.md` §4.4.

## 3. Rendimiento por partido y por temporada

- **Por partido** (1.0-10.0): parte del `GEN` del jugador, ajustado por:
  - Penalización si `Cansancio_Pct` > 70 (hasta −1.5).
  - Bono si `Moral`=Alta (+0.3) / penalización si Baja (−0.3).
  - Componente aleatorio ligado al resultado del equipo (ganar/empatar/perder) — el detalle de cómo se decide ese resultado pertenece al motor de simulación de partidos, fuera de este documento; aquí solo se fija el rango de ajuste (±1.0).
- **Acumulado de temporada**: promedio simple de los partidos jugados (o ponderado por minutos, si se implementa esa granularidad).

## 4. Cansancio por partido y por temporada

- Cada partido como **titular**: `Cansancio_Pct` +15 a +25 (aleatorio).
- Cada partido como **suplente que entra**: +5 a +10.
- **Recuperación** entre partidos: −10 a −20 por semana sin jugar. Mejoras de sede deportiva aceleran la recuperación (ver `README_Infraestructura_y_Adquisiciones.md`).
- Rango siempre 0-100. Por encima de 80: aumenta el riesgo de lesión (sección 5) y penaliza `Rendimiento` (sección 3).

## 5. Lesiones

| | Valor |
|---|---|
| Probabilidad base por partido | 2-4% |
| Incremento si `Cansancio_Pct` > 80 | hasta +5 puntos porcentuales |
| Reducción por mejor infraestructura médica | ver `README_Infraestructura_y_Adquisiciones.md` |

Severidad (una vez ocurre la lesión):

| Severidad | Duración | Probabilidad |
|---|---|---|
| Leve | 1-2 semanas | 60% |
| Moderada | 3-6 semanas | 30% |
| Grave | 2-6 meses | 10% |

Mientras dura: `Rendimiento`=0 (no juega), `Cansancio_Pct` no sube ni baja (reposo), y `Moral` tiende a bajar levemente (−1 nivel) si la lesión es Moderada o Grave.

## 6. Moral y participación

- `Moral` ya se calcula en función del `Rendimiento` (ver `README.md` §4.1).
- Se agrega **participación**: si un jugador jugó menos del 20% de los partidos disponibles en las últimas 5 jornadas, recibe una penalización adicional de −1 nivel de `Moral` (descontento por falta de oportunidades), independiente del ajuste por rendimiento.

## 7. Gestión de posiciones y overbooking

- Mínimos ya garantizados en la base (`README.md` §4.1): al menos 2 arqueros y al menos 1 jugador en cada línea.
- **Límite de overbooking**: no más de **4 jugadores "extra"** por encima del mínimo funcional de cada posición específica (ej. si la base funcional de centrales es 3-4, no debería haber más de 7-8 en el plantel). El programa revisa este límite cada vez que entra un jugador (fichaje o ascenso de filial) y alerta/bloquea si se excede, para que la plantilla no se desborde con el paso de las temporadas.

## 8. Extranjeros máximos / mínimos (como límite para fichajes futuros)

Mismas proporciones que ya rigen la generación inicial (`README.md` §4.5), ahora aplicadas como **tope duro** al fichar, no solo como distribución de partida:

| División | Colombia / Brasil / Chile | Argentina | Resto |
|---|---|---|---|
| 1ª | máx. 16% | máx. 12% (sin brasileños) | máx. 7% |
| 2ª | máx. 5% | máx. 3% | máx. 2% |
| 3ª-4ª | ~0.5% (excepcional) | ~0.5% | ~0.5% |

Mínimo complementario: al menos **70%** del primer equipo debe ser de la nacionalidad del país del club, en cualquier división.

## 9. Edades variadas

Al simular fichajes/salidas en el tiempo, el programa debe mantener la distribución de edad por división/país ya definida (`README.md` §4.1) dentro de un margen de **±15%**, para que ningún club termine, tras varias temporadas simuladas, con una plantilla de solo veteranos o solo juveniles.

## 10. Valoración del equipo (1 vez por temporada)

`Valoracion_Equipo_Estrellas` se recalcula como el promedio ponderado del `GEN` de los 18 jugadores de mayor valoración del primer equipo (el "XI ideal" + suplentes clave), convertido a la escala de 0.5-5.0 estrellas usando los mismos rangos por división/país ya definidos (`README.md` §4.1).

## 11. Cálculo de contrato

| | Valor |
|---|---|
| Duración | 1 a 5 años (al fichar o renovar) |
| Cláusula de rescisión | `Valor_Derechos_Deportivos_USD × multiplicador 1.2-2.0` (mayor cuanto más joven y mejor GEN) |
| Ajuste de salario al renovar | ±10-20% según la evolución del GEN desde el fichaje o la última renovación |

## 12. Valor de derechos del jugador

Se recalcula cada temporada con la misma fórmula del `README.md` §4.6 (usando el GEN y edad actualizados), más un ajuste de **±10%** según el `Rendimiento` de la última temporada: sobre-rendir sube el valor, bajo rendimiento lo reduce.

## 13. Llamados a selección

Ver `README_Competicion_y_Temporada.md` §6 (criterio de elegibilidad e impacto mecánico).

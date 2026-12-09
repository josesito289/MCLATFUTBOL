# README — Lógica de IA de los equipos rivales

Define cómo se comportan, sin intervención del usuario, los **719 clubes que no controla**: ascensos de su propia academia, retiros, sus propias decisiones de fichaje/venta, y cómo deciden aceptar, rechazar o contraofertar las propuestas de negociación del usuario. Ver `README_Reglas_Simulacion.md` para las escalas comunes.

---

## 1. Ascensos de academia (filial → primer equipo)

Se ejecuta **una vez por temporada, al cierre**, para cada uno de los 719 clubes:

1. Se identifican los jugadores de `Categoria = "Filial"` con **edad ≥18** y `GEN` dentro de los **2 mejores** de su línea (DEF/MED/DEL/POR) dentro del propio filial.
2. Se comparan contra el jugador **más débil** del primer equipo en esa misma línea.
3. Si `GEN` del candidato del filial ≥ `GEN` del más débil del primer equipo **− 3** (un margen de tolerancia, no hace falta que ya sea mejor), el candidato **asciende** al primer equipo y el más débil baja al filial (si tiene <21 años) o se marca como **transferible/retirable** (si ya no cumple la edad de filial).
4. Límite: **máximo 3 ascensos por club y temporada**, para no desordenar la plantilla de golpe.
5. El jugador ascendido recalcula su salario con la fórmula de primer equipo (`README.md` §4.6) a partir de su `GEN` actual.

## 2. Retiros

- Jugadores con edad ≥ **37** (≥39 en Argentina/Brasil, por la excepción de veteranía ya definida en `README.md` §4.3) y `Rendimiento` promedio de la temporada **<4**: probabilidad de retiro del **25% por temporada**, creciente +10 puntos porcentuales por cada año adicional sobre ese umbral.
- Un jugador retirado libera su cupo salarial y su posición queda disponible para ascenso de filial (sección 1) o fichaje (sección 3).

## 3. Decisiones de fichaje y venta propias de la IA

Cada club de IA, en cada ventana de transferencias (`README_Economia_y_Transferencias.md` §8), ejecuta:

1. **Detecta necesidades**: posiciones por debajo del mínimo funcional (`README_Jugadores_y_Plantilla.md` §7) o con el promedio de `GEN` más bajo de su plantilla relativo a las demás líneas.
2. **Prioriza comprar** dentro de su propio país y división cuando sea posible (coherente con la baja frecuencia de traspasos entre países de divisiones 2ª-4ª, `README.md` §4.5); solo mira fuera de su división/país si su `Nivel_Equipo` es "Alto" y el `Junta` de la temporada anterior fue ≥60 (tiene margen para gastar).
3. **Presupuesto de fichajes de la ventana** = `Presupuesto_Ingresos_Equipo_USD × 10-20%` (más alto cuanto mejor el `Nivel_Equipo`), no se endeuda más allá de eso.
4. **Decide vender**: jugadores con `Listado_Negociacion = "Sí"` y que no sean titulares habituales (baja participación, ver `README_Jugadores_y_Plantilla.md` §6) entran a la lista activa de venta de la ventana.
5. Respeta los topes de cantidad por club/ventana y el tope agregado por división ya definidos (`README_Economia_y_Transferencias.md` §8).

## 4. Aceptar / rechazar / contraofertar una oferta del usuario

Cuando el usuario envía una oferta por un jugador de un club de IA, el club calcula un **score de aceptación (0-100)**:

```
Score = 40·(Oferta / Valor_Derechos_Deportivos_USD)
      + 20·(Listado_Negociacion == "Sí" ? 1 : 0)
      + 20·(100 − Participación_reciente_del_jugador) / 100
      + 20·(Junta_temporada_anterior < 40 ? 1 : 0)
```

- `Oferta / Valor_Derechos_Deportivos_USD` se expresa como fracción (ej. 1.0 = ofertó el valor exacto, 1.3 = ofertó 30% más). El primer término por sí solo ya puede dar hasta 40-60+ puntos si la oferta es generosa.
- Si el jugador **no** está en `Listado_Negociacion` y es titular habitual (alta participación) y el club no tiene apuro financiero (`Junta` ≥40), el score rara vez supera 50 salvo con una oferta muy por encima del valor.

**Resolución**:

| Score | Resultado |
|---|---|
| ≥70 | **Acepta** la oferta tal cual |
| 45-69 | **Contraoferta**: pide `Oferta × 1.15-1.35` (aleatorio dentro del rango); el usuario puede volver a ofertar una sola vez más por ventana para ese jugador |
| <45 | **Rechaza**, y si la oferta fue además menor al 70% del `Valor_Derechos_Deportivos_USD`, el club se niega a seguir negociando por ese jugador el resto de la ventana |

Esta misma fórmula de score se usa tanto si el club de IA es vendedor como si es comprador frente a ofertas que haría por iniciativa propia, para mantener un solo criterio de decisión en todo el mercado.

# README — Economía y Transferencias

Define la evaluación de junta/afición/jugador/entrenador, los ingresos, los gastos por categoría, la evolución económica de **todos** los clubes de la base (no solo el del usuario) y el mercado de transferencias. Ver `README_Reglas_Simulacion.md` para las escalas comunes.

---

## 1. Evaluación de la junta directiva (0-100, por temporada)

```
Junta = 35%·Gestión_Ingresos + 25%·Gestión_Gastos + 15%·Saldo_Actual + 25%·Rendimiento_Equipo
```

| Componente | Cómo se calcula |
|---|---|
| Gestión_Ingresos | % de cumplimiento del ingreso proyectado de la temporada (100 = igualó o superó la proyección) |
| Gestión_Gastos | 100 si los gastos quedaron dentro del presupuesto aprobado; penalización proporcional al exceso |
| Saldo_Actual | Normalizado 0-100 según si el saldo acumulado (ingresos − gastos) es positivo y creciente |
| Rendimiento_Equipo | `Rendimiento_Temporada_Equipo`, definido en `README_Competicion_y_Temporada.md` §2 |

**Flexibilidad por nivel/país**: equipos `Nivel_Equipo = Alto` de países Elite/Fuertes reciben **+10 puntos** de margen en `Gestión_Gastos` (la junta tolera más gasto si el equipo rinde); equipos `Bajo` o de países Débiles son **10 puntos más estrictos** en ese mismo componente. Umbrales de referencia: Junta ≥60 = directiva tranquila, <40 = presión/riesgo para el cuerpo técnico.

## 2. Evaluación de la afición (0-100, por temporada)

```
Afición = 50%·Rendimiento_Equipo + 50%·Junta
```

Se reutiliza directamente el score de Junta como proxy de "gestión del equipo" para no duplicar cálculos.

## 3. Evaluación de la afición al jugador (0-100, por temporada)

```
Afición_Jugador = 50%·Rendimiento_temporada_jugador + 30%·(salario razonable vs. GEN) + 20%·(ausencia de lesiones)
```

Franjas: **Ídolo** (≥75) · **Aceptado** (40-74) · **Cuestionado** (<40). El componente de "salario razonable" penaliza a un jugador que cobra mucho y rinde poco frente a su GEN.

## 4. Apoyo de la plantilla al entrenador (0-100, por temporada)

Promedio de `Moral` de todo el primer equipo (Alta=100, Media=60, Baja=20 antes de promediar), con **doble ponderación** para los 11 titulares habituales frente al resto del plantel.

## 5. Ingresos (mensual/por temporada según el rubro)

| Rubro | Fórmula / criterio |
|---|---|
| Boletería | `Capacidad_Estadio × %_ocupación × precio_entrada_promedio × partidos_locales_temporada`. El `%_ocupación` (30%-100%) sube con `Rendimiento_Equipo` y `Afición`. |
| Merchandising | % fijo de un techo de referencia por división (misma lógica que `DIVISION_BASE_INGRESOS`, `README.md` §4.7), escalado por `Afición` y `Valoracion_Equipo_Estrellas`. |
| Patrocinio | Monto fijo por temporada (contrato), según `Nivel_Equipo` y división; puede incluir bonos por desempeño (ej. clasificar a copa). |
| Impacto de patrocinadores exigentes | Algunos contratos obligan a un gasto mínimo en una categoría (ej. marketing); si no se cumple, penalización en Junta y/o Afición. Es una condición por contrato, no una regla fija única. |

## 6. Gastos (por categoría y periodicidad)

| Categoría | Periodicidad | Paquete por defecto | Ampliable a (opcional, más adelante) |
|---|---|---|---|
| Salarios jugadores | Mensual | Salario fijo (`README.md` §4.6) | Primas por rendimiento (% del salario base) |
| Salarios filial | Mensual | Solo sueldo fijo | Primas por rendimiento |
| Salarios administrativos | Mensual | Tesorero, contador, abogado | Auxiliares de administración/contabilidad/legal, equipo SST, talento humano, relaciones exteriores, asesoría financiera |
| Salarios de gestión | Mensual | Fisioterapeuta, 2º entrenador, ojeador de filial | Equipo de ojeadores, clínica de fisioterapia, entrenadores especializados (arqueros, defensas, mediocampistas), equipo de inferiores, coach de mentalidad |
| Salarios operativos | Mensual | Aseo, jardinería | Capataz de mantenimiento, asesoría de proyección de estadio, equipo de aseo de camerinos/buses, encargado de movimiento del equipo |
| Mantenimiento de instalaciones | Mensual | Vehículo, energía, agua, gas, pintura, arreglos generales | A/A camerinos y oficinas, ventilación de estadio, mantenimiento de avión, residencias, sede deportiva, gimnasio, minicanchas |
| Desplazamiento | Mensual | Gasolina, vuelos | Hotel (y premium), vuelos charter, traductor, recibimiento, escolta |
| Inscripción | Anual | Según competición local o internacional | — |
| Marketing | Mensual | Costo fijo | Equipo de marketing propio, maquila de merchandising |
| Financieros | Mensual | Costos bancarios, impuestos mensuales, renta diferida | Intereses de préstamos |
| Transferencia | Puntual | Al ocurrir un fichaje | — |
| Adquisición / mejora | Puntual, manual | Ver `README_Infraestructura_y_Adquisiciones.md` | — |

**Regla general**: cada categoría tiene un paquete automático barato por defecto; las ampliaciones son decisiones manuales del usuario. El programa solo necesita sumar el costo mensual vigente de lo que esté activo en cada categoría.

## 7. Evolución económica de TODOS los clubes (720, no solo el del usuario)

Al cierre de temporada, cada club de la base (controlado o no por el usuario) ajusta su presupuesto para el año siguiente con una versión simplificada de la lógica de Junta:

- Saldo positivo + buen `Rendimiento_Temporada_Equipo` → presupuesto del año siguiente **+5% a +15%**.
- Saldo negativo o bajo rendimiento → presupuesto del año siguiente **−5% a −15%**.

Esto genera progresión visible (clubes que crecen, otros que decaen, ascensos/descensos de nivel económico) sin necesitar simular cada gasto individual de los otros 719 clubes — solo este ajuste agregado por temporada.

## 8. Mercado de transferencias

| Parámetro | Valor |
|---|---|
| Ventanas por temporada | 2 (pretemporada larga + una corta a mitad de año) |
| Transferencias por club y ventana | 1-4 entradas y 1-4 salidas (ponderado: los equipos `Alto` se mueven más que los `Bajo`) |
| Tope agregado por división/ventana | No más del **15%** del total de jugadores de la división se mueve en una ventana |
| Valor de venta | `Valor_Derechos_Deportivos_USD × 0.8-1.3` (negociación). Si `Listado_Negociacion`="Sí": factor más bajo (vende más fácil). Si "No": el club pide sobreprecio, factor 1.1-1.5 |
| Renovaciones por club y temporada | 1-3, priorizando contratos con 1 año o menos restante, mismo tope de "no desorden" |

**Frecuencia de traspasos por tipo de liga** (consistente con lo ya definido en `README.md` §4.5):
- Entre 2ª, 3ª y 4ª división de **países distintos**: prácticamente nulo, no se simula salvo evento especial.
- 1ª división: Brasil y Argentina reciben extranjeros (Argentina con tasa menor y sin brasileños); el resto de países Fuertes se transfieren jugadores entre sí con cierta normalidad, pero no es lo más común — misma tasa ya usada para `Nacionalidad`.

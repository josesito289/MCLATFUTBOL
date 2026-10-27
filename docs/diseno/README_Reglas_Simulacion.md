# Reglas de simulación — Índice maestro

Este documento enlaza la serie de README's que definen los **criterios, fórmulas y límites** que deberá implementar el programa de simulación del videojuego (temporada, economía, plantillas, mercado, infraestructura). No es código: es la especificación de diseño sobre la que se construye cada cálculo.

Complementa a `README.md` (que documenta cómo se generó la base de datos inicial de jugadores/equipos) y a `CHANGELOG.md` (historial de versiones).

## Documentos de esta serie

| Documento | Qué define |
|---|---|
| `README_Competicion_y_Temporada.md` | Formato de liga, ascensos/descensos, las 2 copas internacionales, calendario/fixture, premios, llamados a selección, cierre e historial de temporada, noticias. |
| `README_Jugadores_y_Plantilla.md` | Progresión/regresión de GEN y Potencial, rendimiento y cansancio (partido/temporada), lesiones, moral/participación, límites de plantilla (posiciones, extranjeros, edades), valoración de equipo, contratos, valor de derechos. |
| `README_Economia_y_Transferencias.md` | Evaluación de junta/afición/jugador/entrenador, ingresos, gastos por categoría, evolución económica de **todos** los clubes, mercado de transferencias. |
| `README_Infraestructura_y_Adquisiciones.md` | Estadio, sede deportiva, transporte, propiedades, caprichos, venta de activos, catálogo de adquisiciones por nivel de club. |

## Principio de diseño general

Cada cálculo se definió con **pocos factores (2-4) y límites explícitos**, tal como se pidió, para que sea implementable de forma directa: nada de fórmulas con decenas de variables. Donde el encargo no daba un número exacto, se fijó un valor concreto y razonable (igual que en el README de datos), para que el sistema sea jugable desde ya y se pueda afinar con el tiempo.

## Escalas comunes (reutilizadas en todos los documentos)

Para no repetir definiciones, estos son los "insumos" que ya existen en `jugadores.csv` / `equipos.csv` y que los nuevos cálculos consumen tal cual:

| Variable | Rango / valores | Fuente |
|---|---|---|
| `GEN` | ~28-95 (tope distinto por país) | README.md §4.3 |
| `Potencial` | ~45-85 (tope distinto por país) | README.md §4.4 |
| `Rendimiento` | 1.0-10.0 | README.md §4.1 |
| `Moral` | Alta / Media / Baja | README.md §4.1 |
| `Cansancio_Pct` | 0-100 (0=descansado, 100=exhausto) | README.md §4.1 |
| `Nivel_Equipo` | Alto / Medio / Bajo | README.md §4.1 |
| `Valoracion_Equipo_Estrellas` | 0.5-5.0 | README.md §4.1 |
| `Division` | 1 (máxima) a 4 (mínima) | README.md §2 |
| Fuerza de país | Ver tabla abajo | — |

### Clasificación de fuerza de país (nueva, para copas y mercado)

Se introduce un tercer nivel para separar a Argentina/Brasil dentro del grupo "fuerte", ya usado de forma implícita en el GEN y los estadios:

| Nivel | Países |
|---|---|
| **Elite** | Argentina, Brasil |
| **Fuerte** | Chile, Colombia, Ecuador, Paraguay, Perú, Uruguay |
| **Débil** | Bolivia, Venezuela |

### Convención de periodicidad

Cada cálculo indica su frecuencia: **por partido**, **por temporada** (al cierre), o **mensual** (gastos/ingresos recurrentes). Esto evita recalcular todo a cada simulación de partido cuando no hace falta — p. ej., GEN y Potencial se revisan 1 vez por temporada, no partido a partido.

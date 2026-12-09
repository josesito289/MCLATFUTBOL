# README — Nivel de Estadio y de Instalaciones Físicas

Define `Nivel_Estadio` (0-14, nuevo) y `Nivel_Instalaciones_Fisicas` (1-6, nuevo), cómo se calculan a partir de lo que ya existe en el dataset, y cómo suben con las mejoras. La asignación de **imagen** para cada nivel se define aparte, en `README_Imagenes_Estadios_y_Noticias.md` (este documento solo fija el nivel numérico/categórico).

---

## 1. `Nivel_Estadio` (0-14) — relación con `Capacidad_Estadio`

`Capacidad_Estadio` (aforo en espectadores) **ya existe** en `equipos.csv` (`README.md` §4.8) y no se modifica. `Nivel_Estadio` es un atributo **nuevo y en gran parte independiente**: representa la calidad/categoría de la construcción (tribunas, techado, iluminación, palcos), no solo el aforo — dos clubes con aforo numérico parecido pueden tener un `Nivel_Estadio` distinto si uno es un estadio más moderno/mejor construido.

### 1.1 Asignación inicial (al generar/cargar el club)

El nivel se determina en 4 bandas, reutilizando exactamente lo que ya existe (`Division`, `Nivel_Equipo`, y la clasificación de país de `README_Reglas_Simulacion.md`):

| Banda | Regla (usa campos ya existentes) | Rango de `Nivel_Estadio` |
|---|---|---|
| A | `Division` ∈ {3, 4} (cualquier país) | 0-3 |
| B | `Division` = 2 (cualquier país) **o** `Division` = 1 con `Nivel_Equipo` ∈ {Medio, Bajo} | 4-6 |
| C | `Division` = 1, `Nivel_Equipo` = Alto, país **Fuerte o Débil** | 7-10 |
| D | `Division` = 1, `Nivel_Equipo` = Alto, país **Elite** (Argentina/Brasil) | 11-14 |

Dentro de la banda que le toca, el nivel exacto se sortea **al azar**, con un sesgo leve hacia el extremo superior de la banda si `Capacidad_Estadio` del club está en el tercio más alto dentro de su propio grupo (banda), y hacia el extremo inferior si está en el tercio más bajo. Esto asegura que "no todos los equipos de la banda tengan el mismo estadio, pero el estadio esté en ese rango", tal como se pidió, sin perder del todo la coherencia con el aforo numérico ya generado.

## 2. `Nivel_Instalaciones_Fisicas` (1-6)

Reutiliza directamente los **6 niveles de club** ya definidos en `README_Infraestructura_y_Adquisiciones.md` §7 (Amateur → Élite mundial), que ya traían su propio catálogo de instalaciones "Deportivas" por nivel — este documento solo define **cómo se calcula el número**, no repite el catálogo.

### 2.1 Asignación inicial

| `Nivel_Instalaciones_Fisicas` | Regla |
|---|---|
| 1 | `Division` = 4 |
| 2 | `Division` = 3 |
| 3 | `Division` = 2, **o** `Division` = 1 con `Nivel_Equipo` = Bajo |
| 4 | `Division` = 1, `Nivel_Equipo` = Medio |
| 5 | `Division` = 1, `Nivel_Equipo` = Alto, país Fuerte o Débil |
| 6 | `Division` = 1, `Nivel_Equipo` = Alto, país Elite |

## 3. Cómo suben de nivel (mejoras)

- `Nivel_Estadio` sube con las **fases de mejora de estadio** (`README_Infraestructura_y_Adquisiciones.md` §1): cada fase completada sube el nivel en **+1**, hasta un máximo de **+3 niveles por encima de la banda inicial** del club (un club de banda A puede llegar como máximo a nivel 6, nunca a 11+, sin importar cuánto invierta — los saltos de banda completos requieren ascender de división o de `Nivel_Equipo`, no solo invertir en el estadio).
- `Nivel_Instalaciones_Fisicas` sube con las **fases de mejora de sede deportiva** (`README_Infraestructura_y_Adquisiciones.md` §2): cada fase completada sube el nivel en **+1**, mismo tope de **+3 por encima del nivel inicial**.
- Si el club **asciende o desciende de división**, se recalcula la banda/nivel inicial de la sección 1.1/2.1 de cero, pero el club **conserva como piso** cualquier nivel ya alcanzado por mejoras propias (nunca baja de nivel por un descenso, solo deja de poder subir más allá de su nuevo tope de banda hasta volver a ascender).

## 4. Resumen de campos nuevos en `equipos.csv`

| Campo | Tipo | Rango | Depende de |
|---|---|---|---|
| `Nivel_Estadio` | entero | 0-14 | `Division`, `Nivel_Equipo`, país, `Capacidad_Estadio`, fases de mejora de estadio |
| `Nivel_Instalaciones_Fisicas` | entero | 1-6 | `Division`, `Nivel_Equipo`, país, fases de mejora de sede deportiva |

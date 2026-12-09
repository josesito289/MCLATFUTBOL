# README — Lógica de Imágenes (Estadios e Instalaciones / Noticias)

Define cómo se asigna cada imagen de `lista_imagenes.txt` (23 imágenes de estadio + 36 imágenes de escenas de noticias) a un club o a un evento. La lógica de imágenes de **instalaciones físicas queda pendiente** (se definirá después, como ya se acordó). Ver `README_Estadio_e_Instalaciones.md` para los niveles numéricos que este documento traduce a archivo de imagen.

---

## 1. Imágenes de estadio (`nivelX[.1].jpg`)

Hay **23 imágenes** para 15 niveles (0-14): los niveles 0-5 tienen **1 variante**, los niveles 6-13 tienen **2 variantes** (`nivelX.jpg` y `nivelX.1..jpg`, nótese el doble punto antes de `.jpg` en el nombre real del archivo — hay que respetarlo tal cual al referenciar el archivo), y el nivel 14 tiene **solo 1 variante** (`nivel14.1..jpg`, no existe un `nivel14.jpg` plano — pendiente de que se cargue si se quiere una segunda variante).

### 1.1 Las 4 bandas (coinciden con `Nivel_Estadio` de `README_Estadio_e_Instalaciones.md`)

| Banda | `Nivel_Estadio` | Imágenes disponibles | División / tipo de club |
|---|---|---|---|
| A | 0-3 | nivel0, nivel1, nivel2, nivel3 | 3ª y 4ª división |
| B | 4-6 | nivel4, nivel5, nivel6, nivel6.1 | 1ª y 2ª división (clubes `Medio`/`Bajo` de 1ª, y todo 2ª) |
| C | 7-10 | nivel7, nivel7.1, nivel8, nivel8.1, nivel9, nivel9.1, nivel10, nivel10.1 | 1ª división, mejores equipos, países no élite |
| D | 11-14 | nivel11, nivel11.1, nivel12, nivel12.1, nivel13, nivel13.1, nivel14.1 | 1ª división, equipos élite de ligas élite (Argentina/Brasil) |

### 1.2 Selección dentro de la banda

Dado el `Nivel_Estadio` exacto del club (0-14, ya calculado en `README_Estadio_e_Instalaciones.md`):

1. Si el nivel tiene **1 sola imagen** (0-5, y 14), se usa esa.
2. Si el nivel tiene **2 variantes** (6-13), se elige al azar entre `nivelX.jpg` y `nivelX.1..jpg` (50/50) — ambas representan el mismo nivel, solo dan variedad visual para que no todos los clubes del mismo nivel exacto se vean idénticos.
3. Esta imagen se re-sortea **solo** cuando el club sube de `Nivel_Estadio` (por mejora de estadio); mientras el nivel no cambie, la imagen asignada se mantiene fija (no se resortea cada vez que se abre la pantalla del club).

## 2. Imágenes de noticias ("Escena…")

8 categorías de evento × 4 divisiones (cuarta, segunda, primera, primera EX) = 32 combinaciones esperadas; hay **36 archivos** por las duplicaciones/variantes de nombre que se detallan en la sección 3.

### 2.1 Mapeo de división real → etiqueta de imagen

| División real del club | Etiqueta de imagen a usar |
|---|---|
| 4ª (cualquier país) | `cuarta division` |
| 3ª (cualquier país) | `cuarta division` (sin imagen propia — ver pendiente en sección 3) |
| 2ª (cualquier país) | `segunda division` |
| 1ª, país **Fuerte o Débil** (no Argentina/Brasil) | `primera division` |
| 1ª, país **Elite** (Argentina/Brasil) | `primera EX division` |

Esto reutiliza exactamente la clasificación Elite/Fuerte/Débil de `README_Reglas_Simulacion.md` — "EX" se interpreta como **"Élite"**, consistente con el resto del sistema (confirmar con el encargo si la intención original de "EX" era otra).

### 2.2 Mapeo de evento → categoría de imagen

| Evento que genera la noticia | Categoría de imagen |
|---|---|
| Victoria del equipo / buen resultado | `Escena celebracion jugadores` |
| Gol anotado (evento puntual dentro del partido) | `Escena gol` |
| Derrota / mal resultado | `Escena aficionados decepcionados` |
| Resultado destacado en general / clasificación lograda | `Escena aficionados emocionados` |
| Previa de partido / día de partido | `Escena aficionados ingresando` |
| Fichaje confirmado, presentación de un jugador | `Escena jugadores foto` |
| Rueda de prensa o declaraciones de un jugador | `Escena jugadores entrevista` |
| Llegada de refuerzos / pretemporada / concentración | `Escena jugadores llegando` |
| Decisión económica, balance de cierre, mejora de infraestructura aprobada | `Escena junta directiva` |
| Declaraciones del entrenador (previa o post-partido) | `Escena tecnico dando entrevista` |

Se elige la imagen cruzando esta tabla con la tabla de la sección 2.1 (división del club protagonista de la noticia).

## 3. Inconsistencias detectadas en los nombres de archivo (pendientes de confirmar)

Se listan explícitamente para que se puedan corregir en el origen o para dejar claro qué solución temporal se aplicó:

| Archivo / hueco | Problema | Solución aplicada mientras tanto |
|---|---|---|
| `Escena gol 1 primera BM division.jpg` | Dice "primera **BM**", no "primera" ni "primera EX" — probable error de tipeo | Se trata como `primera division` (no-élite) hasta confirmar qué significaba "BM" |
| `Escena jugadores entrevista` | Falta la variante plana `primera division` (solo existen cuarta, **primero** EX —nótese "primero" en vez de "primera"—, y segunda) | Para `primera division` (no-élite) se usa temporalmente la imagen de `primera EX`; para `primera EX` se usa el archivo ya existente pese al "primero" mal escrito |
| `Escena jugadores llegando` | Falta la variante `primera EX division` (solo existen cuarta, primera, segunda) | Se usa temporalmente la imagen plana de `primera division` también para clubes Elite en esta categoría |
| División 3ª | No existe ninguna imagen de "Escena…" para tercera división en ninguna categoría | Se usa la imagen de `cuarta division` como reemplazo para todos los eventos de 3ª división |

Ninguna de estas soluciones temporales bloquea la implementación: el sistema queda funcionando con un archivo para cada combinación evento×división, solo con menor variedad visual en esas 4 celdas hasta que se carguen los archivos faltantes o se corrijan los nombres.

## 4. Convención de nombres recomendada para la PWA

Para evitar tener que parsear los nombres originales (con espacios, mayúsculas y typos) en tiempo de ejecución, se recomienda renombrar una sola vez al cargarlas a un esquema fijo:

```
/assets/estadios/nivel_{0..14}[_b].jpg          (la "b" marca la segunda variante, cuando exista)
/assets/noticias/{evento}_{division}.jpg        (evento y division en snake_case, ya normalizados)
```

Los nombres originales de `lista_imagenes.txt` se usan solo como **fuente** para ese renombrado inicial (tabla de mapeo manual, dado el bajo número de archivos y las inconsistencias ya señaladas), no como convención viva del sistema.

# Base de datos ficticia de fútbol sudamericano — README

Generador procedural de una base de datos de jugadores, equipos y ligas de fútbol sudamericano, pensada para alimentar la base de datos de un videojuego. Todos los nombres de jugadores, equipos y datos numéricos son **ficticios/sintéticos**: no representan personas ni entidades reales, aunque se inspiran libremente en patrones reales del fútbol sudamericano (nivel competitivo relativo entre países, tamaños de estadio, estructura de sueldos, etc.).

---

## 1. Alcance y escala

- **10 países** CONMEBOL: Argentina, Bolivia, Brasil, Chile, Colombia, Ecuador, Paraguay, Perú, Uruguay, Venezuela.
- **4 divisiones por país** (1ª a 4ª), **18 equipos por división** → **720 equipos** en total.
- Cada equipo tiene un **primer equipo** (22-28 jugadores) y un **filial / fuerzas básicas** (16-20 jugadores, edades 16-21).
- **~31,000 filas de jugadores** y **720 filas de equipos** en el dataset actual.

## 2. Archivos entregados

| Archivo | Contenido | Granularidad |
|---|---|---|
| `jugadores.csv` | Todos los jugadores (primer equipo + filial) de los 720 equipos | 1 fila = 1 jugador |
| `equipos.csv` | Atributos propios del club (colores, táctica, estadio, presupuesto, plantillas) | 1 fila = 1 equipo |
| `resumen_sueldos.csv` | Agregados de sueldo anual por país/división/nivel de equipo/categoría | 1 fila = 1 combinación |
| `README.md` | Este documento | — |
| `CHANGELOG.md` | Historial de cambios del dataset | — |

Los archivos `jugadores.csv` y `equipos.csv` comparten las claves `Pais`, `Liga`, `Division`, `Equipo` para poder cruzarlos (join) si se cargan en una base de datos relacional.

## 3. Metodología general

El dataset se genera con un único script Python (`generate_data.py`), en dos fases por cada combinación país × división × equipo:

1. **Fase equipo**: se decide primero el nombre, nivel (Alto/Medio/Bajo), valoración en estrellas, presupuesto, colores, formación, táctica y capacidad de estadio del club.
2. **Fase plantel**: con esos atributos del equipo ya fijados, se generan los jugadores del primer equipo y del filial, cuyo GEN, sueldo, valor de mercado, etc. dependen de los atributos del equipo que los contiene (a mayor nivel/estrellas del equipo, mejores jugadores en promedio).

Todo el proceso es **aleatorio pero ponderado**: en vez de asignar valores uniformemente al azar, cada columna usa distribuciones (normales, uniformes o categóricas con pesos) centradas y acotadas según el país, la división y, en el caso de los jugadores, la edad — siguiendo las reglas de negocio que se fueron definiendo a lo largo de la conversación (ver `CHANGELOG.md`).

### Reproducibilidad

El script fija semillas (`random.seed(7)`, `np.random.seed(7)`), así que **siempre genera exactamente el mismo dataset** mientras no se cambie el código. Esto permite:
- Regenerar el archivo de forma idéntica si se pierde.
- Aplicar un cambio puntual (p. ej. "sube los sueldos de Bolivia 10%") de forma controlada y reproducible, sin reintroducir aleatoriedad no deseada en el resto de columnas.

Si se desea un dataset distinto en cada corrida, basta con quitar o cambiar la semilla.

---

## 4. Detalle columna por columna

### 4.1 `jugadores.csv`

**Identificación de equipo** (embebidas en cada fila de jugador para facilitar el uso del CSV sin hacer join):

- `Pais`, `Liga` (ej. "Liga Primera A Argentina"), `Division` (1-4), `Equipo`.
- `Valoracion_Equipo_Estrellas`: 0.5 a 5.0 estrellas, en pasos de 0.5. Rango de estrellas por división y "fuerza del país":
  - Países fuertes (Brasil, Argentina, Chile, Ecuador, Colombia, Uruguay, Perú, Paraguay): 1ª=3.0-5.0, 2ª=2.0-4.0, 3ª=1.5-3.0, 4ª=0.5-2.0.
  - Países débiles (Bolivia, Venezuela): 1ª=2.0-3.5, 2ª=1.5-3.0, 3ª=1.0-2.5, 4ª=0.5-1.5.
  - Dentro de ese rango, el `Nivel_Equipo` del club (ver abajo) decide si cae en el tercio alto, medio o bajo.
- `Nivel_Equipo`: "Alto" (25% de los equipos), "Medio" (45%), "Bajo" (30%), asignado al azar por equipo. Determina su posición dentro del rango de estrellas de su división/país y empuja hacia arriba o abajo el GEN de sus jugadores, su táctica y (en algunos países) la capacidad de su estadio.

**Datos del jugador**:

- `Categoria`: "Primer Equipo" (22-28 jugadores/equipo) o "Filial" (16-20 jugadores, 16-21 años). Cada plantel garantiza mínimo 2 arqueros y al menos un jugador en cada línea (defensa/medio/ataque); las proporciones varían por equipo (ej. un equipo puede tener 3 arqueros/10 defensas/9 medios/6 delanteros y otro una mezcla distinta).
- `Nombre_Jugador`: nombre + apellido tomados de listas propias de nombres/apellidos típicos por país (≈15-30 nombres y 15-30 apellidos por país, combinados al azar) — no corresponden a personas reales. Para extranjeros se usa la lista del país de `Nacionalidad`. Para los "exóticos" (ver abajo) hay listas cortas propias (Nigeria, Ghana, Camerún, España, Portugal, Italia, Países Bajos, Japón, Corea del Sur, Francia).
- `Edad`: se sortea por bloques etarios (16-17, 18-20, 21-24, 25-29, 30-34, 35-38, 39-48) con pesos que varían por división (más veteranos/"señores" en 4ª que en 1ª) y por país:
  - Argentina, Brasil, Ecuador: pesos de juventud multiplicados (más pibes de 16-20).
  - Perú, Bolivia, Chile, Colombia, Venezuela: pesos de juventud reducidos (menos jóvenes).
  - Colombia en 3ª/4ª: corrección adicional para dejar "un número considerable, no muy alto" de jóvenes.
  - Filial: siempre uniforme entre 16 y 21 años.
- `Posicion`: POR, DFC, LD, LI, MCD, MC, MCO, ED, EI, DC, SD.
- `GEN` (valoración general, 1-99 aprox.): modelo de 4 componentes, explicado en la sección 4.3.
- `Potencial`: techo de crecimiento proyectado del jugador, explicado en la sección 4.4.
- `Nacionalidad`: ver sección 4.5 (extranjeros).
- `Rendimiento` (1.0-10.0): se deriva linealmente del GEN normalizado sobre el rango global posible (28-95), con ruido gaussiano (desv. estándar 1.0).
- `Cansancio_Pct`: entero 0-100, completamente al azar (uniforme), tal como se pidió ("al azar").
- `Sueldo_Semanal_USD` y `Valor_Derechos_Deportivos_USD`: ver sección 4.6.
- `Listado_Negociacion`: "Sí"/"No". Probabilidad de estar listado depende del `Nivel_Equipo` del club: Alto 8%, Medio 15%, Bajo 25% (los equipos más débiles negocian/venden más jugadores).
- `Moral`: "Alta"/"Media"/"Baja", muestreada con pesos que dependen del `Rendimiento` del jugador (a mayor rendimiento, mayor probabilidad de moral alta).
- `Equipo_Anterior`: igual al equipo actual (por defecto, como se pidió).
- `Antiguedad_Anios`: 3 para todos (por defecto, como se pidió).
- `Presupuesto_Ingresos_Equipo_USD` / `Presupuesto_Gastos_Equipo_USD`: presupuesto anual del CLUB (mismo valor repetido en todas las filas de jugadores de ese equipo); ver sección 4.7.

### 4.2 `equipos.csv`

- `Colores_Institucionales`: exactamente 2 colores, tomados al azar (sin repetir) de una paleta de 16 colores en español (Rojo, Azul, Verde, Amarillo, Blanco, Negro, Celeste, Dorado, Plateado, Violeta, Granate, Naranja, Rosado, Turquesa, Bordó, Gris), formateados como `"Color1 y Color2"`.
- `Tactica`: una de 7 tácticas ("Posesión / Tiki-taka", "Presión Alta", "Juego de Posición", "Ataque por Bandas", "Juego Directo", "Contraataque", "Defensa Compacta"), elegida según el `Nivel_Equipo`:
  - Alto → más probable Tiki-taka / Presión Alta / Juego de Posición / Ataque por Bandas.
  - Medio → Ataque por Bandas / Juego Directo / Presión Alta / Contraataque.
  - Bajo → Defensa Compacta / Contraataque / Juego Directo.
- `Formacion`: se elige de un conjunto de formaciones coherentes con la táctica ya asignada (ej. Tiki-taka → 4-3-3 / 4-2-3-1 / 4-1-4-1; Defensa Compacta → 5-3-2 / 4-5-1 / 5-4-1), para que el dato tenga sentido futbolístico y no sea una combinación aleatoria pura.
- `Capacidad_Estadio`: ver sección 4.8.
- `Jugadores_Primer_Equipo` / `Jugadores_Filial`: tamaño real del plantel generado para ese equipo (22-28 y 16-20 respectivamente).
- Resto de columnas: iguales a las descritas en `jugadores.csv` (`Valoracion_Equipo_Estrellas`, `Nivel_Equipo`, presupuestos), repetidas aquí a nivel de equipo sin duplicación por jugador.

### 4.3 Modelo de GEN (valoración general)

```
GEN = base_país + offset_división + offset_nivel_de_equipo + offset_edad(país) + ruido
```

- **base_país**: Argentina/Brasil = 77; Colombia = 66; Chile = 65; Uruguay = 64; Ecuador = 62; Perú = 60; Paraguay = 58; Bolivia/Venezuela = 55.
- **offset_división**: 1ª = 0, 2ª = −7, 3ª = −14, 4ª = −21.
- **offset_nivel_de_equipo**: ±5 puntos según dónde cae la valoración en estrellas del equipo dentro del rango de su división/país (equipos "Alto" suman, "Bajo" restan).
- **offset_edad(país)**: curva de madurez — negativo y creciente en magnitud para menores de 23 años (hasta −22 a los 16), neutro entre 24-30 (pico), negativo de nuevo después de los 33 (hasta −16 en 39+). **Excepción Argentina/Brasil**: los jóvenes (≤23) reciben +5 extra, y los veteranos de 34-36 años reciben un bono especial (+6, "vuelven del exterior en su mejor versión") en vez del declive normal.
- **ruido**: gaussiano, desviación estándar 4.
- **Techo (cap) por país**: Argentina/Brasil = 95 (solo alcanzable por veteranía); Chile/Colombia = 82; Uruguay = 81; Ecuador = 80; Perú = 79; Paraguay = 77; Bolivia/Venezuela = 73. Piso global = 28.
- Jugadores de filial: se les resta adicionalmente un valor aleatorio entre 2 y 10 puntos sobre el GEN que les habría correspondido como profesionales, reflejando que son promesas sin probar a nivel profesional.

Resultado validado: solo Argentina y Brasil superan 83 de GEN, y de forma poco frecuente (~0.6% de los jugadores de primer equipo en todo el dataset); el promedio de ambos países en 1ª división ronda 75-76.

### 4.4 Modelo de Potencial

Representa el techo de crecimiento proyectado de un jugador. Solo es relevante para menores de 22 años; para 22+ se asume que el jugador ya está cerca de su techo real.

- **Edad ≥ 22**: `Potencial = GEN + aleatorio(0 a 4)`, acotado al mismo techo de país usado para el GEN (95 Argentina/Brasil, 82 Chile/Colombia, etc.) — el potencial ya está prácticamente realizado.
- **Edad < 22**, por grupo de país:
  - **Argentina/Brasil** (tope absoluto 85): probabilidad de "potencial élite" = 0.8% × 0.8% = 0.0064% → si se cumple, Potencial = aleatorio(78-85); si no, Potencial = aleatorio(68-77).
  - **Colombia/Chile/Ecuador/Perú/Uruguay** (tope absoluto 81): probabilidad de "potencial alto" = 0.3% en 1ª división, 0.1% en 2ª-4ª → si se cumple, Potencial = aleatorio(74-81); si no, Potencial = aleatorio(55-73).
  - **Bolivia/Paraguay/Venezuela** (tope absoluto 78 — supuesto propio, ver sección 5): probabilidad = 1.5% en 1ª (supuesto propio), 0.8% en 2ª y 0.2% en 3ª-4ª (tal como se definió para la regla genérica) → si se cumple, Potencial = aleatorio(68-78); si no, Potencial = aleatorio(45-64).
- En todos los casos, `Potencial` se ajusta para **nunca ser menor al GEN actual** del jugador (no tendría sentido que el techo proyectado sea menor a la habilidad ya demostrada), y luego se recorta estrictamente al tope de su grupo de país.

### 4.5 Nacionalidad y extranjeros

- Filial: siempre de la nacionalidad del país del equipo.
- Primer equipo, por división:
  - **1ª división**: Colombia/Brasil/Chile 16% de probabilidad de extranjero, con una bolsa amplia que incluye a los vecinos sudamericanos y nacionalidades "exóticas" (Nigeria, Ghana, Camerún, España, Portugal, Italia, Países Bajos, Japón, Corea del Sur, Francia). Argentina 12%, solo con chilenos, colombianos, uruguayos, ecuatorianos, peruanos y paraguayos (nunca brasileños, como se pidió). Resto de países 7%, con cualquier vecino sudamericano.
  - **2ª división**: probabilidades mucho menores (5% Colombia/Brasil/Chile, 3% Argentina con la misma bolsa restringida, 2% el resto).
  - **3ª-4ª división**: 0.5% en todos los países (prácticamente nulo).

### 4.6 Sueldos y valor de mercado

- `Sueldo_Semanal_USD` (primer equipo): `techo_división × (GEN/99)² × multiplicador_país × aleatorio(0.75-1.25)`, con techo de referencia por división (1ª=15,000, 2ª=4,000, 3ª=1,200, 4ª=300 USD/semana) y piso de 40 USD.
- `Sueldo_Semanal_USD` (filial): igual fórmula pero al 5% del techo de división y proporcional lineal al GEN (no al cuadrado), con techo de 800 USD/semana y piso de 15 USD — "super bajos", como se pidió.
- **multiplicador_país** (poder económico relativo): Brasil 1.35, Argentina 1.25, Colombia 1.10, Chile 1.05, Ecuador/Uruguay 0.95, Perú 0.90, Paraguay 0.80, Bolivia/Venezuela 0.55.
- `Valor_Derechos_Deportivos_USD`: `sueldo_semanal × 52 × factor_edad × aleatorio(0.85-1.15)`, con `factor_edad` = 4.5 (≤23 años), 3.0 (24-29), 1.8 (30-33), 1.0 (34-36), 0.5 (37+) — los jugadores jóvenes valen proporcionalmente más que su sueldo.

### 4.7 Presupuesto del club

`Ingresos = base_división × (estrellas/5) × multiplicador_país × aleatorio(0.85-1.15)`, con base anual de referencia por división: 1ª=8,000,000 USD, 2ª=2,500,000, 3ª=700,000, 4ª=150,000. `Gastos = Ingresos × aleatorio(0.80-1.05)`.

### 4.8 Capacidad de estadio

- **Divisiones de ascenso (2ª-4ª), en cualquier país**: 100-5,000 espectadores.
- **1ª división**:
  - Brasil: 6 equipos elegidos al azar por división tienen estadio "mega" (45,000-80,000); el resto, 20,000-60,000.
  - Argentina: todos los equipos, 20,000-60,000 (sin excepción de mega-estadios).
  - Colombia/Chile/Uruguay/Perú: equipos con `Nivel_Equipo = "Alto"` → 25,000-55,000; el resto (Medio/Bajo) → 5,000-10,000.
  - Ecuador/Paraguay/Bolivia/Venezuela: 100-5,000 (mismo rango que las divisiones de ascenso, al no estar mencionados entre los países con estadios grandes).

### 4.9 Nombres de equipo

Se combinan 7 estilos (ponderados, sin repetir nombre dentro de un mismo país): animales —preferentemente de connotación agresiva— (Leones, Jaguares, Dragones, Cocodrilos...), elementos naturales (Tormenta, Huracán, Eclipse...), virtudes/palabras de poder (Victoria, Titanes, Gladiadores, Invictos...), colores (Violeta FC, Dorado FC...), el estilo clásico "Deportivo/Atlético/Real/Asociación + topónimo inventado" (Atlético Puerto Alto FC...), nombres de santos (San Lorenzo, Santa Fe, San Rafael...) y universidades/institutos (Universidad del Sur, Instituto Técnico...). Todos terminan en **FC**, salvo Argentina que termina en **CAF**, como se pidió.

---

## 5. Supuestos propios (donde el encargo no especificaba un valor exacto)

Se documentan aquí para que puedan ajustarse si no reflejan lo que se tenía en mente:

- **Tope de Potencial para Bolivia/Paraguay/Venezuela**: 78 (no se dio un valor explícito; se fijó ligeramente por encima de su techo de GEN de 73-77).
- **Probabilidad de "potencial alto" en 1ª división para Bolivia/Paraguay/Venezuela**: 1.5% (se dio la regla para 2ª=0.8% y 3ª/4ª=0.2%, pero no para 1ª; se asumió un valor mayor, coherente con "los jugadores de primera tienen mayor potencial").
- **Rango de Potencial para jugadores "no élite"** en cada grupo de país (68-77 Argentina/Brasil, 55-73 grupo medio, 45-64 Bolivia/Paraguay/Venezuela): inferidos para ser coherentes con los techos y tasas de "alto potencial" indicados.
- **Cansancio_Pct**: se definió como entero 0-100 sin unidad específica (no se indicó si debía ser porcentaje, categoría, etc.).
- **Tácticas y formaciones**: el encargo pedía la columna pero no una lista cerrada; se definió un catálogo de 7 tácticas y se mapeó cada una a 2-3 formaciones coherentes, con tendencia según el nivel del equipo.
- **Paleta de 16 colores institucionales**: no se pidió una lista específica, se usó una paleta genérica de colores de camiseta.

## 6. Limitaciones conocidas

- En ~1.8% de los jugadores menores de 22 años de Argentina/Brasil, el Potencial supera el rango "típico" de 68-77 **no por el sorteo de "élite" (que es prácticamente nulo, 0.0064%), sino porque su GEN actual ya es alto** (el modelo de GEN, al tener ruido aleatorio, ocasionalmente da valores altos a jóvenes en equipos top) y el Potencial nunca puede ser menor al GEN actual.
- 3 filas (de 30,957) tienen un GEN puntual tan alto por ruido aleatorio (87-91, jóvenes brasileños de 21 años) que supera incluso el tope "élite" de Potencial (85); en esos 3 casos el Potencial quedó recortado a 85, ligeramente por debajo del GEN (único caso en que Potencial < GEN en todo el dataset).
- El dataset es completamente sintético y no debe usarse como fuente de datos reales de jugadores, clubes o ligas.

## 7. Herramientas internas utilizadas

- **Lenguaje**: Python 3.13.
- **Librerías**: `pandas` 3.0.5 (construcción de los DataFrames y exportación a CSV), `numpy` 2.5.3 (distribuciones aleatorias, recortes/clips de rangos), `random` (módulo estándar, para sorteos categóricos y de enteros), `os` (manejo de rutas de salida).
- **Script**: un único archivo `generate_data.py` (~790 líneas) que contiene todas las tablas de constantes (bases por país, topes, rangos de estrellas, paletas de nombres, etc.) y las funciones de generación, organizado en secciones (nombres, posiciones, edad, estrellas/nivel, presupuesto, GEN/rendimiento, sueldos/valor de mercado, extranjeros, colores/táctica/formación, capacidad de estadio, cansancio/potencial, y el bucle principal de generación).
- **Entorno de ejecución**: sandbox en la nube de Anthropic (contenedor Linux efímero), sin acceso a internet para esta tarea — todo el contenido es generado proceduralmente, no se consultaron fuentes externas de datos reales.
- **Empaquetado**: `zip` de línea de comandos para agrupar los CSV en un único archivo entregable.
- **Validación**: después de cada corrida se ejecutaron verificaciones automáticas en Python/pandas (conteos, mínimos/máximos, porcentajes por grupo) para confirmar que cada regla de negocio (sin equipos sin arquero, topes de GEN/Potencial respetados, rangos de capacidad de estadio correctos, etc.) se cumplía antes de entregar el archivo.

## 8. Reproducibilidad y próximos cambios

El script completo se conserva en el entorno de trabajo, por lo que cualquier ajuste (cambiar una probabilidad, un rango, agregar una columna, otro país, etc.) se puede aplicar y regenerar el dataset completo en 1-2 segundos. Ver `CHANGELOG.md` para el historial de versiones entregadas.

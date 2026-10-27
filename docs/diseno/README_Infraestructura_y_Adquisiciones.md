# README — Infraestructura y Adquisiciones

Define las mejoras de estadio y sede deportiva, el transporte, las propiedades, los "caprichos", la venta de activos y el catálogo completo de adquisiciones por nivel de club. Ver `README_Reglas_Simulacion.md` para las escalas comunes.

---

## 1. Estadio

- Mejoras por **fases y subfases** (ej. Fase 1: césped + iluminación · Fase 2: tribuna · Fase 3: palcos · Fase 4: ampliación de aforo). Cada fase define: costo, tiempo de construcción (semanas/meses) y aumento de `Capacidad_Estadio`.
- Impacto: Junta (+), Afición (+), Rendimiento del equipo vía menor `Cansancio_Pct` en condición de local (−), y Plantilla (comodidad/moral, +).

## 2. Sede deportiva

- Misma lógica de fases/subfases que el estadio. Impacta el **ritmo de recuperación de `Cansancio_Pct`** (ver `README_Jugadores_y_Plantilla.md` §4) y reduce la **probabilidad base de lesión** (§5 del mismo documento), además de Junta, Afición y Plantilla.

## 3. Transporte

- Empieza con **2 mini-vans**. Mejoras disponibles en orden: micro → bus de lujo → avión privado.
- Impacta Junta, Afición, Rendimiento (menos `Cansancio_Pct` en viajes largos/vuelos) y Plantilla.

## 4. Propiedades (lotes, edificios)

- Compra y venta libres. Impacta Junta, Afición y Plantilla (sin impacto directo en Rendimiento).

## 5. Caprichos

Camionetas de lujo para directivos, secretarias atractivas, y similares del catálogo de la sección 7. Impactan Junta, Afición y Plantilla, con efecto proporcionalmente **más notorio en divisiones inferiores**. Pueden disparar eventos de noticias/prensa (ver `README_Competicion_y_Temporada.md` §8, categoría "Otros equipos y gestión interna").

## 6. Venta de activos

- Se puede vender cualquier propiedad del club libremente.
- Si se vende el **estadio**, la **sede deportiva**, o el **único medio de transporte** (debe quedar mínimo 1), el club pasa automáticamente a régimen de **alquiler** de ese activo: desaparece el gasto de mantenimiento propio y aparece un gasto mensual de alquiler.

## 7. Catálogo de adquisiciones por nivel de club

El nivel del club (1-6) es orientativo según su progresión económica (ligado a `Nivel_Equipo`, división y evolución del presupuesto, `README_Economia_y_Transferencias.md` §7), no un bloqueo estricto: un club puede tener algunas adquisiciones de un nivel superior si su presupuesto lo permite.

### Nivel 1 — Club amateur
- **Deportivas**: material de entrenamiento, vestuarios básicos, botiquín, campo e iluminación.
- **Productivas**: puesto de bebidas, merchandising artesanal, alquiler de espacios.
- **Personales**: apartamento modesto, bicicleta o coche económico, portátil.
- **Graciosas**: calcetines de la suerte, taza del club, campana de la victoria, mascota improvisada, mini trofeo aún no ganado.

### Nivel 2 — Semiprofesional / divisiones inferiores
- **Deportivas**: gimnasio básico, fisioterapia, sala de análisis, campo auxiliar, primeras instalaciones juveniles.
- **Productivas**: tienda oficial pequeña, escuela de fútbol, cancha de fútbol 5/7, cafetería, aparcamiento.
- **Personales**: apartamento cómodo, coche compacto, biblioteca táctica.
- **Graciosas**: autobús extravagante, sala de videojuegos, karaoke, himno local, estatua de cartón del entrenador.

### Nivel 3 — Profesional pequeño
- **Deportivas**: centro de entrenamiento, centro médico, academia juvenil, scouting nacional, residencia juvenil.
- **Productivas**: tienda permanente, restaurante, campamentos de verano, museo pequeño, paneles solares.
- **Personales**: casa amplia, coche de gama media, oficina de análisis, colección de camisetas.
- **Graciosas**: barbacoa gigante, muro de memes rivales, campana enorme, mascota con redes sociales.

### Nivel 4 — Consolidado / aspirante al ascenso
- **Deportivas**: campos múltiples, rehabilitación avanzada, análisis de datos, scouting internacional, equipos sub-21/reservas.
- **Productivas**: hotel deportivo, museo, zona de aficionados, oficinas en alquiler, centro de eventos, complejo de fútbol 5/7.
- **Personales**: casa con jardín, coche de alta gama moderado, casa de descanso, reloj de lujo.
- **Graciosas**: estatua del entrenador, fuente con forma de balón, tren eléctrico decorativo, réplica gigante de un trofeo no ganado.

### Nivel 5 — Primera división
- **Deportivas**: complejo de alto rendimiento, laboratorio deportivo, centro médico multidisciplinario, academia residencial, estadio mejorado.
- **Productivas**: tiendas en varias zonas, hotel de categoría alta, aparcamiento, complejo comercial, museo interactivo.
- **Personales**: vivienda de lujo, automóvil deportivo, sala de trofeos personal.
- **Graciosas**: mascota profesional, autobús temático, sillón de masaje en el despacho, sala de karaoke de lujo.

### Nivel 6 — Élite mundial
- **Deportivas**: ciudad deportiva completa, estadio nuevo o ampliado, laboratorio avanzado, academia internacional, red mundial de scouting.
- **Productivas**: cadena internacional de tiendas, hotel y complejo de ocio, edificio de oficinas, eventos globales, energía solar.
- **Personales**: mansión, varios vehículos, avión privado, colección de arte o relojes.
- **Graciosas**: helipuerto, trono de entrenador, estatua dorada, fuente monumental, sala de supersticiones extravagante.

## 8. Reglas recomendadas

1. Las instalaciones y negocios pertenecen al **club**; la casa, los vehículos y las colecciones personales pertenecen al **entrenador**.
2. Cada compra define **precio, mantenimiento y tiempo de construcción**.
3. El beneficio de cada adquisición debe ser claro: rendimiento deportivo, formación, ahorro, ingresos o personalización — nunca una compra "muda" sin efecto identificable.
4. Los caprichos absurdos pueden disparar **noticias**, bromas de prensa y eventos especiales (ver `README_Competicion_y_Temporada.md` §8).
5. Al cambiar de club, el entrenador **conserva sus bienes personales**, pero no se lleva los activos de la institución.

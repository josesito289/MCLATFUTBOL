// dataLoader.js
// Carga perezosa (lazy) del dataset: los CSV no se leen hasta que hacen
// falta, y una vez parseados quedan en memoria (no se vuelven a parsear).
// Lo que SI se escribe en IndexedDB es solo lo que la carrera actual
// necesita tener persistido (ver storage.js) — parsear en memoria es barato,
// pero llenar IndexedDB con las ~31.000 filas del dataset completo sin
// necesidad no lo es, asi que ahi si se guarda solo lo elegido/consultado.

import { parseCSV } from "./csv.js";

let _equipos = null; // Array<Object> | null, cache en memoria
let _jugadores = null;

async function fetchText(path) {
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`No se pudo cargar ${path} (HTTP ${res.status})`);
  }
  return res.text();
}

export async function loadEquiposCSV() {
  if (_equipos) return _equipos;
  const text = await fetchText("data/equipos.csv");
  _equipos = parseCSV(text);
  return _equipos;
}

export async function loadJugadoresCSV() {
  if (_jugadores) return _jugadores;
  const text = await fetchText("data/jugadores.csv");
  _jugadores = parseCSV(text);
  return _jugadores;
}

/** Lista de paises distintos presentes en equipos.csv, en el orden en que aparecen. */
export async function getPaisesDisponibles() {
  const equipos = await loadEquiposCSV();
  return [...new Set(equipos.map((e) => e.Pais))];
}

/** Ligas disponibles para un pais dado. */
export async function getLigasPorPais(pais) {
  const equipos = await loadEquiposCSV();
  return [...new Set(equipos.filter((e) => e.Pais === pais).map((e) => e.Liga))];
}

/** Equipos disponibles para un pais+liga dados. */
export async function getEquiposPorPaisLiga(pais, liga) {
  const equipos = await loadEquiposCSV();
  return equipos.filter((e) => e.Pais === pais && e.Liga === liga);
}

/**
 * Un equipo puntual por pais+nombre. IMPORTANTE (bug real corregido en la
 * Fase 1.3, al cargar el dataset completo): "Equipo" NO es un nombre unico
 * en todo el dataset — 151 de los 300 nombres distintos se repiten en 2 o
 * mas paises (hasta 5 paises distintos para un mismo nombre). Buscar solo
 * por nombre podia devolver el equipo de OTRO pais. `pais` es obligatorio
 * a partir de ahora; se deja `undefined` como ultimo recurso por compatibilidad
 * pero cualquier llamador nuevo debe pasarlo siempre.
 */
export async function getEquipoPorNombre(pais, nombreEquipo) {
  const equipos = await loadEquiposCSV();
  return equipos.find((e) => (pais === undefined || e.Pais === pais) && e.Equipo === nombreEquipo) || null;
}

/** Todos los equipos de una liga (para tablas de posiciones). */
export async function getEquiposDeLiga(liga) {
  const equipos = await loadEquiposCSV();
  return equipos.filter((e) => e.Liga === liga);
}

/**
 * Todos los equipos de un pais+division (Fase 1.3, fixture.js): el nombre de
 * "Equipo" SOLO es unico dentro de su propio pais (hay 720 filas pero solo
 * 300 nombres distintos — varios paises reusan el mismo nombre de club), asi
 * que a partir de aca el identificador real de un equipo es siempre
 * Pais+Equipo (ver equipoKey() en fixture.js), nunca el nombre solo.
 */
export async function getEquiposPorPaisDivision(pais, division) {
  const equipos = await loadEquiposCSV();
  return equipos.filter((e) => e.Pais === pais && String(e.Division) === String(division));
}

/** Todos los equipos de un pais (las 4 divisiones). */
export async function getEquiposPorPais(pais) {
  const equipos = await loadEquiposCSV();
  return equipos.filter((e) => e.Pais === pais);
}

/**
 * Jugadores (primer equipo + filial) de un equipo puntual, por pais+nombre
 * (mismo motivo que getEquipoPorNombre: el nombre solo no alcanza).
 */
export async function getJugadoresPorEquipo(pais, nombreEquipo) {
  const jugadores = await loadJugadoresCSV();
  return jugadores.filter((j) => (pais === undefined || j.Pais === pais) && j.Equipo === nombreEquipo);
}

/** Solo el Primer Equipo de un equipo puntual (para Plantilla y transferencias). */
export async function getPrimerEquipoPorEquipo(pais, nombreEquipo) {
  const jugadores = await getJugadoresPorEquipo(pais, nombreEquipo);
  return jugadores.filter((j) => j.Categoria === "Primer Equipo");
}

/** Solo el Filial de un equipo puntual (para Academia juvenil). */
export async function getFilialPorEquipo(pais, nombreEquipo) {
  const jugadores = await getJugadoresPorEquipo(pais, nombreEquipo);
  return jugadores.filter((j) => j.Categoria === "Filial");
}

/** Todos los jugadores de una liga (cualquier equipo), para rankings/top-10. */
export async function getJugadoresDeLiga(liga) {
  const jugadores = await loadJugadoresCSV();
  return jugadores.filter((j) => j.Liga === liga);
}

/**
 * Paises CONMEBOL conocidos por el dataset (ver README_Dataset.md seccion 1),
 * usados tambien para poblar el selector de "Nacionalidad" del DT.
 */
export const PAISES_CONMEBOL = [
  "Argentina",
  "Bolivia",
  "Brasil",
  "Chile",
  "Colombia",
  "Ecuador",
  "Paraguay",
  "Perú",
  "Uruguay",
  "Venezuela",
];

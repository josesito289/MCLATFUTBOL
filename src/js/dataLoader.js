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

/** Un equipo puntual por nombre exacto. */
export async function getEquipoPorNombre(nombreEquipo) {
  const equipos = await loadEquiposCSV();
  return equipos.find((e) => e.Equipo === nombreEquipo) || null;
}

/** Todos los equipos de una liga (para tablas de posiciones). */
export async function getEquiposDeLiga(liga) {
  const equipos = await loadEquiposCSV();
  return equipos.filter((e) => e.Liga === liga);
}

/** Jugadores (primer equipo + filial) de un equipo puntual. */
export async function getJugadoresPorEquipo(nombreEquipo) {
  const jugadores = await loadJugadoresCSV();
  return jugadores.filter((j) => j.Equipo === nombreEquipo);
}

/** Solo el Primer Equipo de un equipo puntual (para Plantilla y transferencias). */
export async function getPrimerEquipoPorEquipo(nombreEquipo) {
  const jugadores = await getJugadoresPorEquipo(nombreEquipo);
  return jugadores.filter((j) => j.Categoria === "Primer Equipo");
}

/** Solo el Filial de un equipo puntual (para Academia juvenil). */
export async function getFilialPorEquipo(nombreEquipo) {
  const jugadores = await getJugadoresPorEquipo(nombreEquipo);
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

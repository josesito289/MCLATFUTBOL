// miEquipo.js
// El equipo del usuario es el UNICO que se puede modificar de verdad
// (ascender/liberar jugadores de la Academia, renovar contratos, fichar).
// Por eso su plantilla vive y se edita en IndexedDB (ver storage.js),
// a diferencia de los equipos rivales, que se consultan de solo lectura
// desde el CSV en memoria (ver dataLoader.js) porque no se tocan.
//
// Toda pantalla que necesite "mi plantilla" debe leerla de aca, no de
// dataLoader.getJugadoresPorEquipo(), para ver siempre el estado mas
// reciente (incluidos los cambios hechos en Academia/Plantilla).

import { getCarreraActual, getRecordsByIndex, putRecord, deleteRecord } from "./storage.js";

export async function getMiPlantillaCompleta() {
  const carrera = await getCarreraActual();
  if (!carrera) return [];
  return getRecordsByIndex("jugadores", "byEquipo", carrera.equipo);
}

export async function getMiPrimerEquipo() {
  const plantilla = await getMiPlantillaCompleta();
  return plantilla.filter((j) => j.Categoria === "Primer Equipo");
}

export async function getMiFilial() {
  const plantilla = await getMiPlantillaCompleta();
  return plantilla.filter((j) => j.Categoria === "Filial");
}

/** Guarda cambios sobre un jugador propio (debe incluir su _id). */
export function actualizarJugadorPropio(jugador) {
  if (jugador._id === undefined) {
    throw new Error("actualizarJugadorPropio: falta _id del jugador.");
  }
  return putRecord("jugadores", jugador);
}

/** Elimina a un jugador propio (liberar, desde Academia o Plantilla). */
export function liberarJugadorPropio(idJugador) {
  return deleteRecord("jugadores", idJugador);
}

/** Agrega un jugador nuevo a la plantilla propia (p. ej. al aceptar un fichaje). */
export function ficharJugador(jugador) {
  const { _id, ...resto } = jugador; // _id se reasigna (autoincrement) en el equipo nuevo
  return putRecord("jugadores", resto);
}

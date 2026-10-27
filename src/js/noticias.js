// noticias.js
// Sistema de noticias segun docs/diseno/README_Competicion_y_Temporada.md
// seccion 8: 4 categorias fijas que SOLO clasifican eventos discretos que ya
// producen las demas pantallas (no calcula nada por si mismo). No tenemos un
// CSV de noticias (el usuario confirmo que esa seccion vive en el README,
// no en un archivo aparte), asi que esto genera el texto de cada evento en
// el momento en que ocurre dentro de la propia app.
//
import { putRecord, getAllRecords } from "./storage.js";

// Categorias (deben coincidir exactamente con las del README):
export const CATEGORIAS = {
  RESULTADOS: "Resultados",
  TRANSFERENCIAS: "Transferencias",
  GESTION: "Gestión",
  OTROS: "Otros equipos y gestión interna",
};

/** Registra un evento nuevo. fecha: texto libre (p. ej. carrera.fechaInterna). */
export async function registrarEvento(categoria, texto, fecha = "") {
  return putRecord("eventos", {
    categoria,
    texto,
    fecha,
    creadoEn: Date.now(),
  });
}

/** Todos los eventos, mas reciente primero. */
export async function getEventosRecientes(limite = 20) {
  const eventos = await getAllRecords("eventos");
  eventos.sort((a, b) => b.creadoEn - a.creadoEn);
  return limite ? eventos.slice(0, limite) : eventos;
}

export async function getEventosPorCategoria(categoria, limite = 20) {
  const eventos = await getEventosRecientes(0);
  const filtrados = eventos.filter((e) => e.categoria === categoria);
  return limite ? filtrados.slice(0, limite) : filtrados;
}

// ---- Helpers de conveniencia para los eventos mas comunes de la Fase 1.2 ----

export function registrarFichaje({ jugador, origen, destino, fecha }) {
  return registrarEvento(
    CATEGORIAS.TRANSFERENCIAS,
    `${jugador} ficha por ${destino} (proveniente de ${origen}).`,
    fecha
  );
}

export function registrarAscensoFilial({ jugador, fecha }) {
  return registrarEvento(
    CATEGORIAS.OTROS,
    `${jugador} sube de la Academia juvenil al primer equipo.`,
    fecha
  );
}

export function registrarLiberacion({ jugador, equipo, fecha }) {
  return registrarEvento(CATEGORIAS.OTROS, `${equipo} libera a ${jugador}.`, fecha);
}

export function registrarDecisionEconomica({ texto, fecha }) {
  return registrarEvento(CATEGORIAS.GESTION, texto, fecha);
}

export function registrarInteresJugador({ jugador, equipoRival, fecha }) {
  return registrarEvento(
    CATEGORIAS.OTROS,
    `El cuerpo tecnico marca como interesante a ${jugador} (${equipoRival}).`,
    fecha
  );
}

export function registrarNegociacionEnviada({ jugador, equipoRival, tipo, fecha }) {
  return registrarEvento(
    CATEGORIAS.TRANSFERENCIAS,
    `Se envió una oferta de ${tipo} por ${jugador} (${equipoRival}). Se espera respuesta en unos días.`,
    fecha
  );
}

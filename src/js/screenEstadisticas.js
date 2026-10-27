// screenEstadisticas.js
// Subpantalla "Estadisticas y reportes" (Fase 1.2.1).
//
// La tabla de posiciones y el top-10 de la liga dependen de partidos
// jugados, que todavia no existen (motor de partidos: Fase 2). En vez de
// inventar numeros, se muestran en 0 (que es lo correcto en la jornada 0)
// o con una nota aclaratoria donde un 0 no alcanza a explicar la ausencia
// de dato (top-10, lesionados).
//
// Nota de interpretacion (ver README §11): el pedido original describe "dos
// botones al lado del nombre que permiten cambiar de liga"; se implemento
// como dos selects encadenados Pais -> Liga (igual que en la pantalla de
// carga), que cumple la misma intencion (elegir cualquier pais/liga) con un
// control mas comodo de usar que un boton +/- sobre una lista larga.

import { getCarreraActual } from "./storage.js";
import {
  getPaisesDisponibles,
  getLigasPorPais,
  getEquiposDeLiga,
  getJugadoresDeLiga,
} from "./dataLoader.js";
import { getMiPrimerEquipo } from "./miEquipo.js";
import { createListNavigator, campoHTML, estadoJugador } from "./playerUtils.js";

let carrera = null;
let navPropio = null;
let navRival = null;
let propioListaActual = [];
let rivalListaActual = [];

function els() {
  return {
    selectPais: document.getElementById("est-select-pais"),
    selectLiga: document.getElementById("est-select-liga"),
    tablaBody: document.getElementById("est-tabla-body"),
    fichaPropio: document.getElementById("est-propio-ficha"),
    btnPropioPrev: document.getElementById("est-propio-prev"),
    btnPropioNext: document.getElementById("est-propio-next"),
    selectEquipoRival: document.getElementById("est-select-equipo-rival"),
    fichaRival: document.getElementById("est-rival-ficha"),
    btnRivalPrev: document.getElementById("est-rival-prev"),
    btnRivalNext: document.getElementById("est-rival-next"),
  };
}

function llenarSelect(selectEl, opciones) {
  selectEl.innerHTML = "";
  opciones.forEach((valor) => {
    const opt = document.createElement("option");
    opt.value = valor;
    opt.textContent = valor;
    selectEl.appendChild(opt);
  });
}

function fichaJugadorHTML(j, { incluirPartidosJugados }) {
  const campos = [
    campoHTML("Nombre", j.Nombre_Jugador),
    campoHTML("Posición", j.Posicion),
    campoHTML("GEN", j.GEN),
    campoHTML("Nacionalidad", j.Nacionalidad),
    campoHTML("Edad", j.Edad),
    campoHTML("Rendimiento", j.Rendimiento),
  ];
  if (incluirPartidosJugados) campos.push(campoHTML("Partidos jugados", 0));
  campos.push(
    campoHTML("Goles anotados", j.Posicion === "POR" ? "—" : 0),
    campoHTML("Asistencias", j.Posicion === "POR" ? "—" : 0),
    campoHTML(
      "Porterías invictas",
      ["POR", "DFC", "LD", "LI"].includes(j.Posicion) ? 0 : "—"
    ),
    campoHTML("Estado", estadoJugador(j))
  );
  return `<div class="ficha-grid">${campos.join("")}</div>`;
}

async function pintarTablaLiga(liga) {
  const { tablaBody } = els();
  const equipos = await getEquiposDeLiga(liga);
  const ordenados = [...equipos].sort(
    (a, b) => Number(b.Valoracion_Equipo_Estrellas) - Number(a.Valoracion_Equipo_Estrellas)
  );

  tablaBody.innerHTML = "";
  ordenados.forEach((e, i) => {
    const tr = document.createElement("tr");
    if (e.Equipo === carrera.equipo) tr.classList.add("fila-equipo-propio");
    tr.innerHTML = `<td>${i + 1}</td><td>${e.Equipo}</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td>`;
    tablaBody.appendChild(tr);
  });
}

async function onCambioPais() {
  const { selectPais, selectLiga } = els();
  const ligas = await getLigasPorPais(selectPais.value);
  llenarSelect(selectLiga, ligas);
  await onCambioLiga();
}

async function onCambioLiga() {
  const { selectLiga, selectEquipoRival } = els();
  const liga = selectLiga.value;

  await pintarTablaLiga(liga);

  const equiposRival = (await getEquiposDeLiga(liga)).filter((e) => e.Equipo !== carrera.equipo);
  llenarSelect(
    selectEquipoRival,
    equiposRival.map((e) => e.Equipo)
  );
  await onCambioEquipoRival();
}

async function onCambioEquipoRival() {
  const { selectEquipoRival, selectLiga } = els();
  const equipoRival = selectEquipoRival.value;
  const jugadores = await getJugadoresDeLiga(selectLiga.value);
  rivalListaActual = jugadores.filter((j) => j.Equipo === equipoRival);
  navRival.reset();
}

async function poblarPaisesYLigas() {
  const { selectPais, selectLiga } = els();
  const paises = await getPaisesDisponibles();
  llenarSelect(selectPais, paises);
  if (paises.includes(carrera.pais)) selectPais.value = carrera.pais;

  const ligas = await getLigasPorPais(selectPais.value);
  llenarSelect(selectLiga, ligas);
  if (ligas.includes(carrera.liga)) selectLiga.value = carrera.liga;

  await onCambioLiga();
}

export async function refresh() {
  carrera = await getCarreraActual();
  if (!carrera) return;

  propioListaActual = await getMiPrimerEquipo();
  navPropio.reset();

  await poblarPaisesYLigas();
}

export function init() {
  const {
    selectPais,
    selectLiga,
    selectEquipoRival,
    fichaPropio,
    fichaRival,
    btnPropioPrev,
    btnPropioNext,
    btnRivalPrev,
    btnRivalNext,
  } = els();

  selectPais.addEventListener("change", onCambioPais);
  selectLiga.addEventListener("change", onCambioLiga);
  selectEquipoRival.addEventListener("change", onCambioEquipoRival);

  navPropio = createListNavigator({
    getList: () => propioListaActual,
    onChange: (j) => {
      fichaPropio.innerHTML = j
        ? fichaJugadorHTML(j, { incluirPartidosJugados: false })
        : '<p class="mensaje-info">Sin jugadores.</p>';
    },
    btnPrev: btnPropioPrev,
    btnNext: btnPropioNext,
  });

  navRival = createListNavigator({
    getList: () => rivalListaActual,
    onChange: (j) => {
      fichaRival.innerHTML = j
        ? fichaJugadorHTML(j, { incluirPartidosJugados: true })
        : '<p class="mensaje-info">Este equipo no tiene jugadores cargados.</p>';
    },
    btnPrev: btnRivalPrev,
    btnNext: btnRivalNext,
  });
}

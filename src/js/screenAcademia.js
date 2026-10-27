// screenAcademia.js
// Subpantalla "Academia juvenil" (Fase 1.2.4).
//
// Gestion real sobre la propia filial (subir a primer equipo / liberar,
// ambas escriben en IndexedDB de verdad) + marcar como "interesante" a
// jugadores de la academia rival.
//
// Limitacion documentada (ver README §11): el pedido original dice que
// cuando el equipo rival "suba" a ese jugador interesante a su primer
// equipo, deberia avisar en Plantilla. Eso requiere un motor que haga
// avanzar el tiempo y tome decisiones por los rivales, que es Fase 2+. Por
// ahora, marcar como interesante guarda la marca (persistida en
// IndexedDB) y genera una noticia; el aviso automatico de ascenso rival
// queda pendiente para cuando exista ese motor.

import { getCarreraActual, getRecord, putRecord, deleteRecord } from "./storage.js";
import {
  getPaisesDisponibles,
  getLigasPorPais,
  getEquiposDeLiga,
  getJugadoresDeLiga,
} from "./dataLoader.js";
import { getMiFilial, actualizarJugadorPropio, liberarJugadorPropio } from "./miEquipo.js";
import { createListNavigator, campoHTML, estadoJugador, playerKey } from "./playerUtils.js";
import { registrarAscensoFilial, registrarLiberacion, registrarInteresJugador } from "./noticias.js";

let carrera = null;
let navPropio = null;
let navRival = null;
let propioListaActual = [];
let rivalListaActual = [];
let propioActualSeleccionado = null;
let rivalActualSeleccionado = null;

function els() {
  return {
    selectPais: document.getElementById("aca-select-pais"),
    selectLiga: document.getElementById("aca-select-liga"),
    tablaBody: document.getElementById("aca-tabla-body"),
    fichaPropio: document.getElementById("aca-propio-ficha"),
    btnPropioPrev: document.getElementById("aca-propio-prev"),
    btnPropioNext: document.getElementById("aca-propio-next"),
    btnSubir: document.getElementById("aca-btn-subir"),
    btnLiberar: document.getElementById("aca-btn-liberar"),
    formSubir: document.getElementById("aca-form-subir"),
    inputSueldo: document.getElementById("aca-input-sueldo"),
    inputDuracion: document.getElementById("aca-input-duracion"),
    btnRegistrar: document.getElementById("aca-btn-registrar"),
    gestionMensaje: document.getElementById("aca-gestion-mensaje"),
    selectEquipoRival: document.getElementById("aca-select-equipo-rival"),
    fichaRival: document.getElementById("aca-rival-ficha"),
    btnRivalPrev: document.getElementById("aca-rival-prev"),
    btnRivalNext: document.getElementById("aca-rival-next"),
    btnMarcarInteres: document.getElementById("aca-btn-marcar-interes"),
    interesMensaje: document.getElementById("aca-interes-mensaje"),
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

function mostrarMensaje(el, texto) {
  el.textContent = texto;
  el.hidden = !texto;
}

function fichaFilialHTML(j, { incluirPartidosJugados }) {
  const campos = [
    campoHTML("Nombre", j.Nombre_Jugador),
    campoHTML("Posición", j.Posicion),
    campoHTML("GEN", j.GEN),
    campoHTML("Potencial", j.Potencial),
  ];
  if (!incluirPartidosJugados) campos.push(campoHTML("Cansancio", `${j.Cansancio_Pct}%`));
  campos.push(campoHTML("Nacionalidad", j.Nacionalidad), campoHTML("Edad", j.Edad), campoHTML("Rendimiento", j.Rendimiento));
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
  llenarSelect(selectEquipoRival, equiposRival.map((e) => e.Equipo));
  await onCambioEquipoRival();
}

async function onCambioEquipoRival() {
  const { selectEquipoRival, selectLiga } = els();
  const equipoRival = selectEquipoRival.value;
  const jugadores = await getJugadoresDeLiga(selectLiga.value);
  rivalListaActual = jugadores.filter((j) => j.Equipo === equipoRival && j.Categoria === "Filial");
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

async function refrescarPropios() {
  propioListaActual = await getMiFilial();
  navPropio.refresh();
}

async function onSubirClick() {
  const { formSubir, inputSueldo, inputDuracion } = els();
  if (!propioActualSeleccionado) return;
  inputSueldo.value = Math.max(15, Math.round(Number(propioActualSeleccionado.Sueldo_Semanal_USD) * 4) || 100);
  inputDuracion.value = 2;
  formSubir.hidden = false;
}

async function onRegistrarClick() {
  const { inputSueldo, inputDuracion, formSubir } = els();
  if (!propioActualSeleccionado) return;

  const jugador = {
    ...propioActualSeleccionado,
    Categoria: "Primer Equipo",
    Sueldo_Semanal_USD: Number(inputSueldo.value) || propioActualSeleccionado.Sueldo_Semanal_USD,
    Duracion_Contrato_Anios: Math.min(5, Math.max(1, Number(inputDuracion.value) || 2)),
  };
  await actualizarJugadorPropio(jugador);
  await registrarAscensoFilial({ jugador: jugador.Nombre_Jugador, fecha: carrera.fechaInterna });

  formSubir.hidden = true;
  mostrarMensaje(
    els().gestionMensaje,
    `${jugador.Nombre_Jugador} subió al primer equipo (ver Plantilla y transferencias).`
  );
  await refrescarPropios();
}

async function onLiberarClick() {
  if (!propioActualSeleccionado) return;
  const nombre = propioActualSeleccionado.Nombre_Jugador;
  await liberarJugadorPropio(propioActualSeleccionado._id);
  await registrarLiberacion({ jugador: nombre, equipo: carrera.equipo, fecha: carrera.fechaInterna });
  mostrarMensaje(els().gestionMensaje, `${nombre} fue liberado del club.`);
  await refrescarPropios();
}

async function onMarcarInteresClick() {
  if (!rivalActualSeleccionado) return;
  const key = playerKey(rivalActualSeleccionado);

  const existente = await getRecord("marcasInteres", key);
  if (existente) {
    mostrarMensaje(els().interesMensaje, "Ese jugador ya estaba marcado como interesante.");
    return;
  }

  await putRecord("marcasInteres", {
    playerKey: key,
    jugador: rivalActualSeleccionado.Nombre_Jugador,
    equipo: rivalActualSeleccionado.Equipo,
    liga: rivalActualSeleccionado.Liga,
    marcadoEn: Date.now(),
  });
  await registrarInteresJugador({
    jugador: rivalActualSeleccionado.Nombre_Jugador,
    equipoRival: rivalActualSeleccionado.Equipo,
    fecha: carrera.fechaInterna,
  });
  mostrarMensaje(
    els().interesMensaje,
    `${rivalActualSeleccionado.Nombre_Jugador} queda marcado como interesante.`
  );
}

export async function refresh() {
  carrera = await getCarreraActual();
  if (!carrera) return;

  els().formSubir.hidden = true;
  mostrarMensaje(els().gestionMensaje, "");
  mostrarMensaje(els().interesMensaje, "");

  await refrescarPropios();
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
    btnSubir,
    btnLiberar,
    btnRegistrar,
    btnMarcarInteres,
  } = els();

  selectPais.addEventListener("change", onCambioPais);
  selectLiga.addEventListener("change", onCambioLiga);
  selectEquipoRival.addEventListener("change", onCambioEquipoRival);
  btnSubir.addEventListener("click", onSubirClick);
  btnLiberar.addEventListener("click", onLiberarClick);
  btnRegistrar.addEventListener("click", onRegistrarClick);
  btnMarcarInteres.addEventListener("click", onMarcarInteresClick);

  navPropio = createListNavigator({
    getList: () => propioListaActual,
    onChange: (j) => {
      propioActualSeleccionado = j;
      els().formSubir.hidden = true;
      fichaPropio.innerHTML = j
        ? fichaFilialHTML(j, { incluirPartidosJugados: false })
        : '<p class="mensaje-info">No hay jugadores en la academia.</p>';
    },
    btnPrev: btnPropioPrev,
    btnNext: btnPropioNext,
  });

  navRival = createListNavigator({
    getList: () => rivalListaActual,
    onChange: (j) => {
      rivalActualSeleccionado = j;
      fichaRival.innerHTML = j
        ? fichaFilialHTML(j, { incluirPartidosJugados: true })
        : '<p class="mensaje-info">Este equipo no tiene jugadores de academia cargados.</p>';
    },
    btnPrev: btnRivalPrev,
    btnNext: btnRivalNext,
  });
}

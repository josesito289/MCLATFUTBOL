// screenPlantilla.js
// Subpantalla "Plantilla y transferencias" (Fase 1.2.2) — la mas grande de
// la Fase 1.2.
//
// Decisiones de interpretacion (ver README §11):
// - "Navegar con teclas de navegacion y seleccionar con doble click o
//   enter": en pantalla tactil no existe el doble click, asi que un solo
//   tap/click sobre una fila la selecciona directamente (mas usable en
//   Android). Con teclado, Enter sobre la fila con foco hace lo mismo.
// - El "boton para cambiar el Listado de negociacion (Transferible, Cedible
//   (1 anio), Liberar)" se separo en dos controles: un select de 2 estados
//   (Transferible/Cedible) para la negociacion normal, y un boton aparte
//   "Liberar" para la accion irreversible de cortar al jugador — mezclar
//   una baja permanente dentro de un selector de 3 opciones es mas facil
//   de tocar por error en un telefono.
// - Las solicitudes entrantes de otros equipos (seccion "responder a
//   solicitudes") dependen de que un motor simule decisiones de los
//   equipos rivales a lo largo del tiempo, que es Fase 2+. La bandeja esta
//   lista (store "negociaciones", tipo "entrante") pero por ahora siempre
//   aparece vacia, honestamente, en vez de inventar ofertas falsas.
// - El campo "Listado_Negociacion" del dataset es binario (Si/No). Al
//   mostrar el listado de un jugador RIVAL se traduce "Si" -> "Transferible"
//   y "No" -> "Ninguno" (el dataset no distingue "Cedible" ni "Libre" para
//   terceros).

import { getCarreraActual, getAllRecords, putRecord } from "./storage.js";
import { getPaisesDisponibles, getLigasPorPais, getEquiposPorPaisLiga, getJugadoresPorEquipo } from "./dataLoader.js";
import { getMiPrimerEquipo, actualizarJugadorPropio, liberarJugadorPropio } from "./miEquipo.js";
import { campoHTML, estadoJugador, duracionContratoActual, fmtUSD } from "./playerUtils.js";
import { registrarLiberacion, registrarNegociacionEnviada, registrarDecisionEconomica } from "./noticias.js";

let carrera = null;
let propioLista = [];
let propioSeleccionado = null;
let rivalLista = [];
let rivalSeleccionado = null;
let equiposRivalCache = [];

function els() {
  return {
    propioTablaBody: document.getElementById("pla-propio-tabla-body"),
    propioFicha: document.getElementById("pla-propio-ficha"),
    selectListado: document.getElementById("pla-select-listado"),
    btnRenovar: document.getElementById("pla-btn-renovar"),
    btnLiberar: document.getElementById("pla-btn-liberar"),
    formRenovar: document.getElementById("pla-form-renovar"),
    inputDuracion: document.getElementById("pla-input-duracion"),
    inputSueldo: document.getElementById("pla-input-sueldo"),
    btnConfirmarRenovar: document.getElementById("pla-btn-confirmar-renovar"),
    gestionMensaje: document.getElementById("pla-gestion-mensaje"),
    solicitudesLista: document.getElementById("pla-solicitudes-lista"),

    selectPais: document.getElementById("pla-select-pais"),
    selectLiga: document.getElementById("pla-select-liga"),
    selectEquipoRival: document.getElementById("pla-select-equipo-rival"),
    rivalTablaBody: document.getElementById("pla-rival-tabla-body"),
    rivalFicha: document.getElementById("pla-rival-ficha"),
    selectTipoNegociacion: document.getElementById("pla-select-tipo-negociacion"),
    formNegociacion: document.getElementById("pla-form-negociacion"),
    labelSueldo: document.getElementById("pla-label-sueldo"),
    labelDuracion: document.getElementById("pla-label-duracion"),
    inputValorDerechos: document.getElementById("pla-input-valor-derechos"),
    inputValorSueldo: document.getElementById("pla-input-valor-sueldo"),
    inputValorDuracion: document.getElementById("pla-input-valor-duracion"),
    btnEnviarNegociacion: document.getElementById("pla-btn-enviar-negociacion"),
    negociacionMensaje: document.getElementById("pla-negociacion-mensaje"),
    enviadasLista: document.getElementById("pla-enviadas-lista"),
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

// ---------------------------------------------------------------- IZQUIERDA

function pintarTablaPropia() {
  const { propioTablaBody } = els();
  propioTablaBody.innerHTML = "";

  propioLista.forEach((j) => {
    const tr = document.createElement("tr");
    tr.tabIndex = 0;
    tr.className = "fila-seleccionable";
    if (propioSeleccionado && propioSeleccionado._id === j._id) tr.classList.add("fila-activa");
    tr.innerHTML = `<td>${j.Nombre_Jugador}</td><td>${j.Posicion}</td><td>${j.GEN}</td><td>${j.Potencial}</td><td>${j.Cansancio_Pct}%</td><td>${j.Edad}</td><td>${j.Rendimiento}</td>`;
    tr.addEventListener("click", () => seleccionarPropio(j));
    tr.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") seleccionarPropio(j);
    });
    propioTablaBody.appendChild(tr);
  });
}

function seleccionarPropio(j) {
  propioSeleccionado = j;
  pintarTablaPropia();
  pintarFichaPropia();
}

function pintarFichaPropia() {
  const { propioFicha, selectListado, btnRenovar, btnLiberar, formRenovar } = els();
  formRenovar.hidden = true;

  if (!propioSeleccionado) {
    propioFicha.innerHTML = '<p class="mensaje-info">Elegí un jugador de la lista.</p>';
    selectListado.disabled = true;
    btnRenovar.disabled = true;
    btnLiberar.disabled = true;
    return;
  }

  const j = propioSeleccionado;
  const campos = [
    campoHTML("Salario semanal", fmtUSD(j.Sueldo_Semanal_USD)),
    campoHTML("Nacionalidad", j.Nacionalidad),
    campoHTML("Valor derechos", fmtUSD(j.Valor_Derechos_Deportivos_USD)),
    campoHTML("Moral", j.Moral),
    campoHTML("Partidos jugados", 0),
    campoHTML("Goles anotados", j.Posicion === "POR" ? "—" : 0),
    campoHTML("Asistencias", j.Posicion === "POR" ? "—" : 0),
    campoHTML(
      "Porterías invictas",
      ["POR", "DFC", "LD", "LI"].includes(j.Posicion) ? 0 : "—"
    ),
    campoHTML("Estado", estadoJugador(j)),
    campoHTML("Contrato", `${duracionContratoActual(j)} año(s) restante(s)`),
    campoHTML("Equipo anterior", j.Equipo_Anterior),
    campoHTML("Antigüedad en el club", `${j.Antiguedad_Anios} año(s)`),
  ];
  propioFicha.innerHTML = `<div class="ficha-grid">${campos.join("")}</div>`;

  selectListado.disabled = false;
  selectListado.value = j.ListadoNegociacionPropio || "";
  btnRenovar.disabled = false;
  btnLiberar.disabled = false;
}

async function onCambioListado() {
  if (!propioSeleccionado) return;
  const nuevoValor = els().selectListado.value;
  propioSeleccionado.ListadoNegociacionPropio = nuevoValor || undefined;
  await actualizarJugadorPropio(propioSeleccionado);
  mostrarMensaje(
    els().gestionMensaje,
    nuevoValor
      ? `${propioSeleccionado.Nombre_Jugador} queda como "${nuevoValor}".`
      : `${propioSeleccionado.Nombre_Jugador} ya no está listado para negociar.`
  );
}

function onRenovarClick() {
  if (!propioSeleccionado) return;
  const { formRenovar, inputDuracion, inputSueldo } = els();
  inputDuracion.value = duracionContratoActual(propioSeleccionado);
  inputSueldo.value = propioSeleccionado.Sueldo_Semanal_USD;
  formRenovar.hidden = false;
}

async function onConfirmarRenovarClick() {
  if (!propioSeleccionado) return;
  const { inputDuracion, inputSueldo, formRenovar } = els();

  propioSeleccionado.Duracion_Contrato_Anios = Math.min(5, Math.max(1, Number(inputDuracion.value) || 3));
  propioSeleccionado.Sueldo_Semanal_USD = Math.max(15, Number(inputSueldo.value) || propioSeleccionado.Sueldo_Semanal_USD);
  await actualizarJugadorPropio(propioSeleccionado);

  formRenovar.hidden = true;
  mostrarMensaje(
    els().gestionMensaje,
    `Contrato de ${propioSeleccionado.Nombre_Jugador} renovado: ${propioSeleccionado.Duracion_Contrato_Anios} año(s), ${fmtUSD(propioSeleccionado.Sueldo_Semanal_USD)}/semana.`
  );
  await registrarDecisionEconomica({
    texto: `${propioSeleccionado.Nombre_Jugador} renovó contrato con ${carrera.equipo}.`,
    fecha: carrera.fechaInterna,
  });
  pintarFichaPropia();
}

async function onLiberarClick() {
  if (!propioSeleccionado) return;
  const nombre = propioSeleccionado.Nombre_Jugador;
  await liberarJugadorPropio(propioSeleccionado._id);
  await registrarLiberacion({ jugador: nombre, equipo: carrera.equipo, fecha: carrera.fechaInterna });

  propioSeleccionado = null;
  await refrescarPropios();
  mostrarMensaje(els().gestionMensaje, `${nombre} fue liberado del club.`);
}

async function refrescarPropios() {
  propioLista = await getMiPrimerEquipo();
  if (propioSeleccionado) {
    propioSeleccionado = propioLista.find((j) => j._id === propioSeleccionado._id) || null;
  }
  pintarTablaPropia();
  pintarFichaPropia();
}

async function pintarSolicitudesEntrantes() {
  const { solicitudesLista } = els();
  const todas = await getAllRecords("negociaciones");
  const entrantes = todas.filter((n) => n.direccion === "entrante" && n.estado === "pendiente");

  if (entrantes.length === 0) {
    solicitudesLista.innerHTML =
      '<p class="mensaje-info">No hay solicitudes pendientes de otros equipos por ahora (depende de que exista el motor que hace decidir a los rivales, Fase 2+).</p>';
    return;
  }

  solicitudesLista.innerHTML = entrantes
    .map(
      (n) => `
      <div class="solicitud-item">
        <span>${n.jugador} (${n.posicion}, GEN ${n.gen}) — oferta de ${n.equipoOfertante}</span>
        <div class="gestion-fila">
          <button data-id="${n._id}" data-accion="aceptar" class="btn-gestion">Aceptar</button>
          <button data-id="${n._id}" data-accion="rechazar" class="btn-gestion btn-gestion-peligro">Rechazar</button>
        </div>
      </div>`
    )
    .join("");
}

// ------------------------------------------------------------------ DERECHA

async function onCambioPais() {
  const { selectPais, selectLiga } = els();
  const ligas = await getLigasPorPais(selectPais.value);
  llenarSelect(selectLiga, ligas);
  await onCambioLiga();
}

async function onCambioLiga() {
  const { selectPais, selectLiga, selectEquipoRival } = els();
  equiposRivalCache = (await getEquiposPorPaisLiga(selectPais.value, selectLiga.value)).filter(
    (e) => e.Equipo !== carrera.equipo
  );
  llenarSelect(selectEquipoRival, equiposRivalCache.map((e) => e.Equipo));
  await onCambioEquipoRival();
}

async function onCambioEquipoRival() {
  const { selectPais, selectEquipoRival } = els();
  const equipo = selectEquipoRival.value;
  const jugadores = await getJugadoresPorEquipo(selectPais.value, equipo);
  rivalLista = jugadores.filter((j) => j.Categoria === "Primer Equipo");
  rivalSeleccionado = null;
  pintarTablaRival();
  pintarFichaRival();
}

function pintarTablaRival() {
  const { rivalTablaBody } = els();
  rivalTablaBody.innerHTML = "";

  rivalLista.forEach((j) => {
    const tr = document.createElement("tr");
    tr.tabIndex = 0;
    tr.className = "fila-seleccionable";
    if (rivalSeleccionado && rivalSeleccionado.Nombre_Jugador === j.Nombre_Jugador && rivalSeleccionado.Edad === j.Edad) {
      tr.classList.add("fila-activa");
    }
    tr.innerHTML = `<td>${j.Nombre_Jugador}</td><td>${j.Posicion}</td><td>${j.GEN}</td><td>${j.Potencial}</td><td>${j.Edad}</td><td>${j.Rendimiento}</td>`;
    tr.addEventListener("click", () => seleccionarRival(j));
    tr.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") seleccionarRival(j);
    });
    rivalTablaBody.appendChild(tr);
  });
}

function seleccionarRival(j) {
  rivalSeleccionado = j;
  pintarTablaRival();
  pintarFichaRival();
}

function pintarFichaRival() {
  const { rivalFicha, selectTipoNegociacion, formNegociacion } = els();
  formNegociacion.hidden = true;

  if (!rivalSeleccionado) {
    rivalFicha.innerHTML = '<p class="mensaje-info">Elegí un equipo y un jugador.</p>';
    selectTipoNegociacion.disabled = true;
    return;
  }

  const j = rivalSeleccionado;
  const listado = j.Listado_Negociacion === "Si" ? "Transferible" : "Ninguno";
  const campos = [
    campoHTML("Rendimiento", j.Rendimiento),
    campoHTML("Nacionalidad", j.Nacionalidad),
    campoHTML("Moral", j.Moral),
    campoHTML("Partidos jugados", 0),
    campoHTML("Goles anotados", j.Posicion === "POR" ? "—" : 0),
    campoHTML("Asistencias", j.Posicion === "POR" ? "—" : 0),
    campoHTML(
      "Porterías invictas",
      ["POR", "DFC", "LD", "LI"].includes(j.Posicion) ? 0 : "—"
    ),
    campoHTML("Estado", estadoJugador(j)),
    campoHTML("Listado negociación", listado),
    campoHTML("Contrato", `${duracionContratoActual(j)} año(s) restante(s)`),
    campoHTML("Equipo anterior", j.Equipo_Anterior),
  ];
  rivalFicha.innerHTML = `<div class="ficha-grid">${campos.join("")}</div>`;
  selectTipoNegociacion.disabled = false;
  selectTipoNegociacion.value = "";
}

function onCambioTipoNegociacion() {
  const { selectTipoNegociacion, formNegociacion, labelSueldo, labelDuracion, inputValorDerechos, inputValorSueldo, inputValorDuracion } =
    els();
  const tipo = selectTipoNegociacion.value;

  if (!tipo || !rivalSeleccionado) {
    formNegociacion.hidden = true;
    return;
  }

  inputValorDerechos.value = Math.round(Number(rivalSeleccionado.Valor_Derechos_Deportivos_USD) || 0);

  if (tipo === "Transferencia") {
    labelSueldo.hidden = false;
    labelDuracion.hidden = false;
    inputValorSueldo.value = Math.round(Number(rivalSeleccionado.Sueldo_Semanal_USD) || 0);
    inputValorDuracion.value = 3;
  } else {
    // Cesion: no se modifica el sueldo del jugador, solo la duracion de la cesion.
    labelSueldo.hidden = true;
    labelDuracion.hidden = false;
    inputValorDuracion.value = 1;
  }

  formNegociacion.hidden = false;
}

async function onEnviarNegociacionClick() {
  if (!rivalSeleccionado) return;
  const { selectTipoNegociacion, inputValorDerechos, inputValorSueldo, inputValorDuracion, formNegociacion } = els();
  const tipo = selectTipoNegociacion.value;
  if (!tipo) return;

  await putRecord("negociaciones", {
    direccion: "saliente",
    tipo,
    jugador: rivalSeleccionado.Nombre_Jugador,
    posicion: rivalSeleccionado.Posicion,
    gen: rivalSeleccionado.GEN,
    equipoOrigen: rivalSeleccionado.Equipo,
    equipoDestino: carrera.equipo,
    valorDerechos: Number(inputValorDerechos.value) || 0,
    valorSueldo: tipo === "Transferencia" ? Number(inputValorSueldo.value) || 0 : null,
    duracionAnios: Number(inputValorDuracion.value) || 1,
    estado: "pendiente",
    creadoEn: Date.now(),
    fechaInterna: carrera.fechaInterna,
  });

  await registrarNegociacionEnviada({
    jugador: rivalSeleccionado.Nombre_Jugador,
    equipoRival: rivalSeleccionado.Equipo,
    tipo: tipo === "Transferencia" ? "transferencia" : "cesión",
    fecha: carrera.fechaInterna,
  });

  formNegociacion.hidden = true;
  mostrarMensaje(
    els().negociacionMensaje,
    `Oferta enviada por ${rivalSeleccionado.Nombre_Jugador}. El otro equipo responderá cuando exista el avance de calendario (Fase 2).`
  );
  await pintarEnviadas();
}

async function pintarEnviadas() {
  const { enviadasLista } = els();
  const todas = await getAllRecords("negociaciones");
  const salientes = todas.filter((n) => n.direccion === "saliente").sort((a, b) => b.creadoEn - a.creadoEn);

  if (salientes.length === 0) {
    enviadasLista.innerHTML = '<p class="mensaje-info">Todavía no enviaste ninguna oferta.</p>';
    return;
  }

  enviadasLista.innerHTML = salientes
    .map(
      (n) =>
        `<div class="solicitud-item"><span>${n.tipo === "Transferencia" ? "Transferencia" : "Cesión"} de ${n.jugador} (${n.equipoOrigen}) — ${fmtUSD(n.valorDerechos)} — <em>${n.estado}</em></span></div>`
    )
    .join("");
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

  propioSeleccionado = null;
  rivalSeleccionado = null;
  mostrarMensaje(els().gestionMensaje, "");
  mostrarMensaje(els().negociacionMensaje, "");

  await refrescarPropios();
  await pintarSolicitudesEntrantes();
  await poblarPaisesYLigas();
  await pintarEnviadas();
}

export function init() {
  const e = els();

  e.selectListado.addEventListener("change", onCambioListado);
  e.btnRenovar.addEventListener("click", onRenovarClick);
  e.btnConfirmarRenovar.addEventListener("click", onConfirmarRenovarClick);
  e.btnLiberar.addEventListener("click", onLiberarClick);

  e.selectPais.addEventListener("change", onCambioPais);
  e.selectLiga.addEventListener("change", onCambioLiga);
  e.selectEquipoRival.addEventListener("change", onCambioEquipoRival);
  e.selectTipoNegociacion.addEventListener("change", onCambioTipoNegociacion);
  e.btnEnviarNegociacion.addEventListener("click", onEnviarNegociacionClick);
}

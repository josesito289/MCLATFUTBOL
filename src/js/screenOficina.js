// screenOficina.js
// Subpantalla "Oficina" (Fase 1.2.3).
//
// Decisiones de interpretacion (ver README §11):
// - El pedido original solo describe contenido para "la parte izquierda"
//   de esta pantalla (a diferencia de las otras 3 subpantallas, que tienen
//   izquierda+derecha) -> se uso el ancho completo en una sola columna.
// - "Costos/salarios a la fecha": sin un calendario que haga avanzar
//   semanas/meses (Fase 2), no se "pagan" sueldos todavia de verdad. Los
//   costos a la fecha SI son reales (suman lo que ya se registro en el
//   libro contable: el asiento inicial + lo que el usuario contrate ahora).
//   Los salarios se muestran como proyeccion anual (Sueldo_Semanal_USD x
//   52 de toda la plantilla), aclarado en la etiqueta, en vez de fingir
//   un "pagado a la fecha" que todavia no paso.
// - Confianza de junta / apoyo de aficion: depende de Rendimiento_Temporada_Equipo
//   (necesita partidos jugados, README_Economia_y_Transferencias.md §1-2),
//   asi que se dejan en "—" igual que en la pantalla principal. Apoyo de
//   plantilla si se calcula (viene de Moral, que ya existe en el dataset).

import { getCarreraActual, guardarCarreraActual } from "./storage.js";
import { getEquipoPorNombre } from "./dataLoader.js";
import { getMiPlantillaCompleta, getMiPrimerEquipo } from "./miEquipo.js";
import { apoyoPlantilla, fmtUSD } from "./playerUtils.js";
import {
  getTransaccionesOrdenadas,
  getSaldoActual,
  getTotalGastosAFecha,
  registrarTransaccion,
  CATALOGO_GASTOS_OPCIONALES,
  generarOfertasPatrocinio,
} from "./oficina.js";
import { registrarDecisionEconomica, getEventosPorCategoria, CATEGORIAS } from "./noticias.js";

let carrera = null;
let equipoRow = null;

function els() {
  return {
    kpiCostos: document.getElementById("ofi-kpi-costos"),
    kpiSalarios: document.getElementById("ofi-kpi-salarios"),
    kpiSaldo: document.getElementById("ofi-kpi-saldo"),
    kpiJunta: document.getElementById("ofi-kpi-junta"),
    kpiAficion: document.getElementById("ofi-kpi-aficion"),
    kpiPlantilla: document.getElementById("ofi-kpi-plantilla"),
    estrellas: document.getElementById("ofi-estrellas"),
    btnSaldoInicial: document.getElementById("ofi-btn-saldo-inicial"),
    saldoInicialTexto: document.getElementById("ofi-saldo-inicial-texto"),
    ledgerBody: document.getElementById("ofi-ledger-body"),
    patrocinioOpciones: document.getElementById("ofi-patrocinio-opciones"),
    gastosOpciones: document.getElementById("ofi-gastos-opciones"),
    mensajesLista: document.getElementById("ofi-mensajes-lista"),
  };
}

async function pintarKPIs() {
  const { kpiCostos, kpiSalarios, kpiSaldo, kpiJunta, kpiAficion, kpiPlantilla, estrellas } = els();

  const [costos, saldo, plantillaCompleta, primerEquipo] = await Promise.all([
    getTotalGastosAFecha(),
    getSaldoActual(),
    getMiPlantillaCompleta(),
    getMiPrimerEquipo(),
  ]);

  const salariosAnuales = plantillaCompleta.reduce((acc, j) => acc + (Number(j.Sueldo_Semanal_USD) || 0) * 52, 0);

  kpiCostos.textContent = fmtUSD(costos);
  kpiSalarios.textContent = fmtUSD(salariosAnuales);
  kpiSaldo.textContent = fmtUSD(saldo);
  kpiJunta.textContent = "—";
  kpiAficion.textContent = "—";
  kpiPlantilla.textContent = primerEquipo.length ? `${Math.round(apoyoPlantilla(primerEquipo))}` : "—";
  estrellas.textContent = equipoRow ? `${equipoRow.Valoracion_Equipo_Estrellas}★` : "—";
}

async function pintarLedger() {
  const { ledgerBody } = els();
  const transacciones = await getTransaccionesOrdenadas();

  ledgerBody.innerHTML = "";
  transacciones.forEach((t) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${t.tipo}</td><td>${t.descripcion}</td><td>${t.fecha}</td><td>${fmtUSD(t.valorEntradas)}</td><td>${fmtUSD(t.valorSalidas)}</td><td>${fmtUSD(t.saldo)}</td>`;
    ledgerBody.appendChild(tr);
  });
}

async function onVerSaldoInicial() {
  const { saldoInicialTexto } = els();
  const transacciones = await getTransaccionesOrdenadas();
  const inicial = [...transacciones].reverse().find((t) => t.tipo === "Saldo inicial de temporada");

  saldoInicialTexto.textContent = inicial
    ? `Ingresos proyectados ${fmtUSD(inicial.valorEntradas)} − Gastos proyectados ${fmtUSD(inicial.valorSalidas)} = ${fmtUSD(inicial.saldo)}`
    : "No se encontró el asiento de saldo inicial.";
  saldoInicialTexto.hidden = false;
}

function pintarPatrocinio() {
  const { patrocinioOpciones } = els();
  const ofertas = generarOfertasPatrocinio(equipoRow);
  const yaElegido = carrera.patrocinioElegidoId;

  patrocinioOpciones.innerHTML = ofertas
    .map((o) => {
      const esElElegido = o.id === yaElegido;
      const deshabilitado = yaElegido ? "disabled" : "";
      return `
        <div class="solicitud-item">
          <span>
            <strong>${o.nombre}</strong> — ${fmtUSD(o.montoAnual)}/año.
            ${o.descripcion}
            ${esElElegido ? " <em>(elegido)</em>" : ""}
          </span>
          <button data-patrocinio-id="${o.id}" class="btn-gestion" ${deshabilitado}>${esElElegido ? "Elegido" : "Elegir"}</button>
        </div>`;
    })
    .join("");

  patrocinioOpciones.querySelectorAll("[data-patrocinio-id]").forEach((btn) => {
    btn.addEventListener("click", () => onElegirPatrocinio(btn.dataset.patrocinioId, ofertas));
  });
}

async function onElegirPatrocinio(id, ofertas) {
  if (carrera.patrocinioElegidoId) return;
  const oferta = ofertas.find((o) => o.id === id);
  if (!oferta) return;

  await registrarTransaccion({
    tipo: "Ingreso por patrocinio",
    descripcion: oferta.nombre,
    fecha: carrera.fechaInterna,
    valorEntradas: oferta.montoAnual,
    valorSalidas: 0,
  });
  await registrarDecisionEconomica({
    texto: `${carrera.equipo} firma patrocinio con ${oferta.nombre} por ${fmtUSD(oferta.montoAnual)}/año.`,
    fecha: carrera.fechaInterna,
  });

  carrera.patrocinioElegidoId = id;
  await guardarCarreraActual(carrera);

  await refrescarTodo();
}

function pintarGastosOpcionales() {
  const { gastosOpciones } = els();
  const activos = carrera.gastosOpcionalesActivos || [];

  gastosOpciones.innerHTML = CATALOGO_GASTOS_OPCIONALES.map((g) => {
    const estaActivo = activos.includes(g.id);
    return `
      <div class="solicitud-item">
        <span><strong>${g.nombre}</strong> (${g.categoria}) — ${fmtUSD(g.costoMensual)}/mes${estaActivo ? " — <em>activo</em>" : ""}</span>
        <button data-gasto-id="${g.id}" class="btn-gestion" ${estaActivo ? "disabled" : ""}>${estaActivo ? "Contratado" : "Contratar"}</button>
      </div>`;
  }).join("");

  gastosOpciones.querySelectorAll("[data-gasto-id]").forEach((btn) => {
    btn.addEventListener("click", () => onContratarGasto(btn.dataset.gastoId));
  });
}

async function onContratarGasto(id) {
  const gasto = CATALOGO_GASTOS_OPCIONALES.find((g) => g.id === id);
  if (!gasto) return;

  // Sin un calendario que avance mes a mes todavia (Fase 2), se postea un
  // unico cargo representando el primer mes; el recargo mensual automatico
  // se activa cuando exista ese avance de fecha.
  await registrarTransaccion({
    tipo: "Gasto opcional contratado",
    descripcion: `${gasto.nombre} (primer mes; se repetirá automáticamente cuando exista el avance de calendario)`,
    fecha: carrera.fechaInterna,
    valorEntradas: 0,
    valorSalidas: gasto.costoMensual,
  });
  await registrarDecisionEconomica({
    texto: `${carrera.equipo} contrata: ${gasto.nombre}.`,
    fecha: carrera.fechaInterna,
  });

  carrera.gastosOpcionalesActivos = [...(carrera.gastosOpcionalesActivos || []), id];
  await guardarCarreraActual(carrera);

  await refrescarTodo();
}

async function pintarMensajes() {
  const { mensajesLista } = els();
  const eventos = await getEventosPorCategoria(CATEGORIAS.GESTION, 15);

  mensajesLista.innerHTML = eventos.length
    ? eventos.map((e) => `<div class="solicitud-item"><span>${e.texto}</span></div>`).join("")
    : '<p class="mensaje-info">Todavía no hay mensajes de junta o afición.</p>';
}

async function refrescarTodo() {
  await Promise.all([pintarKPIs(), pintarLedger(), pintarMensajes()]);
  pintarPatrocinio();
  pintarGastosOpcionales();
}

export async function refresh() {
  carrera = await getCarreraActual();
  if (!carrera) return;
  equipoRow = await getEquipoPorNombre(carrera.pais, carrera.equipo);

  els().saldoInicialTexto.hidden = true;
  await refrescarTodo();
}

export function init() {
  els().btnSaldoInicial.addEventListener("click", onVerSaldoInicial);
}

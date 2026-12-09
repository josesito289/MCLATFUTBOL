// screenPrincipal.js
// Pantalla principal: encabezado, menu izquierdo (5 opciones), e
// informacion a la derecha (proximo partido/posicion/presupuesto, noticias,
// tabla de liga, resultados y proximos partidos).
//
// Varias cosas de esta pantalla todavia no tienen datos reales porque
// dependen de sistemas que se construyen en fases siguientes (motor de
// partidos en Fase 2, cierre de temporada/apoyos en README_Economia...):
// se muestran con un "—" o una nota aclaratoria en vez de inventar numeros,
// para no mostrar informacion falsa.

import { getCarreraActual } from "./storage.js";
import { getEquipoPorNombre, getEquiposDeLiga } from "./dataLoader.js";
import { getMiPrimerEquipo } from "./miEquipo.js";
import { coloresEquipoAGradiente } from "./colorUtils.js";
import { getEventosRecientes } from "./noticias.js";
import { apoyoPlantilla } from "./playerUtils.js";
import { equipoKey, getProximoPartido } from "./fixture.js";
import { getTablaPosiciones } from "./motorPartidos.js";

const NOTICIAS_PLACEHOLDER = [
  "Pretemporada en marcha: la plantilla se prepara para el arranque de la liga.",
  "Todavía no se registran movimientos en el mercado de pases.",
  "La directiva espera un buen comienzo de temporada.",
  "La afición llega con expectativas altas a la nueva campaña.",
];
// Nota: texto de relleno hasta que llegue el CSV de noticias y el motor que
// clasifica eventos reales (ver docs/diseno/README_Competicion_y_Temporada.md, seccion 8).

const NOTICIA_ICONOS = [
  '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f5f5f0"/><polygon points="12,7 14.5,8.8 13.6,11.7 10.4,11.7 9.5,8.8" fill="#123a27"/></svg>',
  '<svg viewBox="0 0 24 24"><path d="M7 4h10v3a5 5 0 0 1-5 5 5 5 0 0 1-5-5V4z" fill="#e8b923"/><rect x="10.5" y="12" width="3" height="4" fill="#e8b923"/><rect x="8" y="16" width="8" height="2" rx="1" fill="#e8b923"/></svg>',
  '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="10" ry="6" fill="none" stroke="#e8b923" stroke-width="1.4"/><ellipse cx="12" cy="12" rx="5.5" ry="3" fill="none" stroke="#e8b923" stroke-width="1"/></svg>',
];

let noticiaTimer = null;
let tablaTimer = null;
let tablaOrdenada = [];
let tablaModo = "top";

const formatoUSD = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

let noticiasActuales = NOTICIAS_PLACEHOLDER;

function pintarNoticia(i) {
  document.getElementById("noticia-texto").textContent = noticiasActuales[i];
  document.getElementById("noticia-imagen").innerHTML = NOTICIA_ICONOS[i % NOTICIA_ICONOS.length];
}

async function iniciarRotacionNoticias() {
  // Si ya hay eventos reales registrados (fichajes, lesiones, decisiones de
  // la Oficina, etc. — ver noticias.js) se muestran esos; si la carrera
  // recien arranca y todavia no paso nada, se usan los textos genericos.
  const eventos = await getEventosRecientes(8);
  noticiasActuales = eventos.length ? eventos.map((e) => e.texto) : NOTICIAS_PLACEHOLDER;

  if (noticiaTimer) clearInterval(noticiaTimer);
  let i = 0;
  pintarNoticia(i);
  noticiaTimer = setInterval(() => {
    i = (i + 1) % noticiasActuales.length;
    pintarNoticia(i);
  }, 8000);
}

function pintarTabla(equipoActual) {
  const tbody = document.getElementById("tabla-liga-body");
  tbody.innerHTML = "";

  const top = tablaModo === "top";
  const slice = top ? tablaOrdenada.slice(0, 5) : tablaOrdenada.slice(-5);
  const offset = top ? 0 : Math.max(0, tablaOrdenada.length - 5);

  slice.forEach((e, i) => {
    const tr = document.createElement("tr");
    if (e.Equipo === equipoActual) tr.classList.add("fila-equipo-propio");
    tr.innerHTML = `<td>${offset + i + 1}</td><td>${e.Equipo}</td><td>${e.Nivel_Equipo}</td><td>${e.Valoracion_Equipo_Estrellas}★</td>`;
    tbody.appendChild(tr);
  });
}

function iniciarAlternanciaTabla(equipos, equipoActual) {
  tablaOrdenada = [...equipos].sort(
    (a, b) => Number(b.Valoracion_Equipo_Estrellas) - Number(a.Valoracion_Equipo_Estrellas)
  );
  tablaModo = "top";
  pintarTabla(equipoActual);

  if (tablaTimer) clearInterval(tablaTimer);
  tablaTimer = setInterval(() => {
    tablaModo = tablaModo === "top" ? "bottom" : "top";
    pintarTabla(equipoActual);
  }, 6000);
}

const NOMBRE_COMPETICION = {
  liga: "Liga",
  copaLocal: "Copa local",
  copaInternacionalN1: "Copa Internacional Nivel 1",
  copaInternacionalN2: "Copa Internacional Nivel 2",
};

/** Próximo partido (ver fixture.js/motorPartidos.js, Fase 1.3) y posición
 * real en la tabla de liga (ver motorPartidos.js), ahora que ambos existen. */
async function pintarProximoPartidoYPosicion(carrera, equipo) {
  const miClave = equipoKey({ Pais: carrera.pais, Equipo: carrera.equipo });

  const proximo = await getProximoPartido(miClave);
  if (proximo) {
    const esLocal = proximo.local === miClave;
    const rivalClave = esLocal ? proximo.visitante : proximo.local;
    const rival = rivalClave.split("||")[1];
    const competicion = NOMBRE_COMPETICION[proximo.competicion] || proximo.competicion;
    document.getElementById("info-proximo").textContent =
      `Semana ${proximo.semana} · ${competicion}: ${esLocal ? "vs" : "@"} ${rival}`;
  } else {
    document.getElementById("info-proximo").textContent = "Temporada sin más partidos pendientes";
  }

  if (equipo) {
    const tabla = await getTablaPosiciones(carrera.temporadaActual || 1, carrera.pais, equipo.Division);
    const idx = tabla.findIndex((f) => f.equipoKey === miClave);
    document.getElementById("info-posicion").textContent = idx >= 0 ? `${idx + 1}° (${tabla[idx].puntos} pts)` : "—";
  } else {
    document.getElementById("info-posicion").textContent = "—";
  }
}

function onGenerarReporte() {
  alert(
    "Los reportes (historial de jornadas / jornada actual) se habilitan cuando haya partidos simulados — a partir de la Fase 2."
  );
}

/** Vuelve a leer la carrera guardada y repinta toda la pantalla. Se llama al
 * entrar a una carrera (nueva o cargada) y puede volver a llamarse cuando
 * haga falta refrescar datos. */
export async function refresh() {
  const carrera = await getCarreraActual();
  if (!carrera) return;

  const equipo = await getEquipoPorNombre(carrera.pais, carrera.equipo);

  document.getElementById("header-equipo").textContent = carrera.equipo;
  document.getElementById("header-dt").textContent =
    `DT: ${carrera.dtNombre} · ${carrera.dtNacionalidad}, ${carrera.dtEdad} años`;
  document.getElementById("header-fecha").textContent = carrera.fechaInterna || "—";
  document.getElementById("header-colores").style.backgroundImage = coloresEquipoAGradiente(
    equipo?.Colores_Institucionales
  );

  // Posicion en tabla, Junta y Aficion dependen de Rendimiento_Temporada_Equipo
  // (puntos de liga + rendimiento de la plantilla titular — ver
  // docs/diseno/README_Economia_y_Transferencias.md §1-2), que no existe
  // todavia sin partidos jugados (Fase 2). Se dejan en blanco en vez de
  // inventar un numero.
  document.getElementById("header-posicion").textContent = "—";
  document.getElementById("header-junta").textContent = "—";
  document.getElementById("header-aficion").textContent = "—";

  // Apoyo de plantilla SI es calculable ya: es el promedio de Moral del
  // plantel (con doble ponderacion a los 11 de mayor GEN, como aproximacion
  // de "titulares habituales" mientras no exista un sistema de alineacion
  // — ver README_Economia_y_Transferencias.md §4 y README §11 de este proyecto).
  const primerEquipo = await getMiPrimerEquipo();
  document.getElementById("header-plantilla").textContent = primerEquipo.length
    ? `${Math.round(apoyoPlantilla(primerEquipo))}`
    : "—";

  await pintarProximoPartidoYPosicion(carrera, equipo);
  document.getElementById("info-presupuesto").textContent = equipo
    ? formatoUSD.format(
        Number(equipo.Presupuesto_Ingresos_Equipo_USD) - Number(equipo.Presupuesto_Gastos_Equipo_USD)
      )
    : "—";

  document.getElementById("liga-nombre").textContent = carrera.liga;

  const equiposLiga = await getEquiposDeLiga(carrera.liga);
  iniciarAlternanciaTabla(equiposLiga, carrera.equipo);

  await iniciarRotacionNoticias();
}

export function init() {
  document.getElementById("btn-generar-reporte").addEventListener("click", onGenerarReporte);
}

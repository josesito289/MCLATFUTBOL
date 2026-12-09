// screenCarga.js
// Pantalla de carga / inicio de carrera — solo se llega aca al elegir
// "Nueva carrera" en la pantalla inicial (ver spec Fase 1.1).
//
// Pais -> Liga -> Equipo salen de equipos.csv (cascada: elegir un pais
// filtra las ligas disponibles, elegir una liga filtra los equipos).
// Nacionalidad del DT usa la lista fija de paises CONMEBOL del dataset.

import { replaceScreen } from "./screens.js";
import { putRecords, guardarCarreraActual } from "./storage.js";
import { registrarEvento, CATEGORIAS } from "./noticias.js";
import { registrarTransaccion } from "./oficina.js";
import { generarCalendarioTemporada } from "./fixture.js";
import {
  getPaisesDisponibles,
  getLigasPorPais,
  getEquiposPorPaisLiga,
  getEquipoPorNombre,
  getJugadoresPorEquipo,
  PAISES_CONMEBOL,
} from "./dataLoader.js";
import { coloresEquipoAGradiente } from "./colorUtils.js";

const ANIO_ACTUAL_REAL = new Date().getFullYear();

let equiposCache = []; // equipos de la liga actualmente seleccionada
let inicializado = false;

function els() {
  return {
    selectPais: document.getElementById("select-pais"),
    selectLiga: document.getElementById("select-liga"),
    selectEquipo: document.getElementById("select-equipo"),
    selectNacionalidad: document.getElementById("select-dt-nacionalidad"),
    selectTemporada: document.getElementById("select-temporada"),
    inputNombre: document.getElementById("input-dt-nombre"),
    inputEdad: document.getElementById("input-dt-edad"),
    form: document.getElementById("form-nueva-carrera"),
    btnGuardar: document.getElementById("btn-guardar-continuar"),
    errorEl: document.getElementById("carga-error"),
    cargandoEl: document.getElementById("carga-cargando"),
    preview: document.getElementById("equipo-preview"),
    previewColores: document.getElementById("equipo-preview-colores"),
    previewTexto: document.getElementById("equipo-preview-texto"),
  };
}

function llenarSelect(selectEl, opciones, { placeholder } = {}) {
  selectEl.innerHTML = "";
  if (placeholder) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = placeholder;
    opt.disabled = true;
    opt.selected = true;
    selectEl.appendChild(opt);
  }
  opciones.forEach((valor) => {
    const opt = document.createElement("option");
    opt.value = valor;
    opt.textContent = valor;
    selectEl.appendChild(opt);
  });
}

function mostrarError(msg) {
  const { errorEl } = els();
  errorEl.textContent = msg || "";
  errorEl.hidden = !msg;
}

async function onCambioPais() {
  const { selectPais, selectLiga } = els();
  const ligas = await getLigasPorPais(selectPais.value);
  llenarSelect(selectLiga, ligas);
  await onCambioLiga();
}

async function onCambioLiga() {
  const { selectPais, selectLiga, selectEquipo } = els();
  equiposCache = await getEquiposPorPaisLiga(selectPais.value, selectLiga.value);
  llenarSelect(
    selectEquipo,
    equiposCache.map((e) => e.Equipo)
  );
  onCambioEquipo();
}

function onCambioEquipo() {
  const { selectEquipo, preview, previewColores, previewTexto } = els();
  const equipo = equiposCache.find((e) => e.Equipo === selectEquipo.value);
  if (!equipo) {
    preview.hidden = true;
    return;
  }
  previewColores.style.backgroundImage = coloresEquipoAGradiente(equipo.Colores_Institucionales);
  previewTexto.textContent = `${equipo.Valoracion_Equipo_Estrellas}★ · Nivel ${equipo.Nivel_Equipo} · ${equipo.Formacion} (${equipo.Tactica})`;
  preview.hidden = false;
}

function llenarTemporadas() {
  const { selectTemporada } = els();
  const anios = [];
  for (let a = ANIO_ACTUAL_REAL - 2; a <= ANIO_ACTUAL_REAL + 8; a++) anios.push(String(a));
  llenarSelect(selectTemporada, anios);
  selectTemporada.value = String(ANIO_ACTUAL_REAL);
}

async function poblarFormulario() {
  const { selectNacionalidad } = els();
  llenarSelect(selectNacionalidad, PAISES_CONMEBOL);

  llenarTemporadas();

  const paises = await getPaisesDisponibles();
  llenarSelect(els().selectPais, paises);
  await onCambioPais();
}

function validar({ dtNombre, dtEdad }) {
  if (!dtNombre.trim()) return "Falta el nombre del DT.";
  if (!Number.isFinite(dtEdad) || dtEdad < 18 || dtEdad > 90) {
    return "La edad del DT debe estar entre 18 y 90.";
  }
  return null;
}

async function onSubmit(ev) {
  ev.preventDefault();
  mostrarError("");

  const { selectPais, selectLiga, selectEquipo, selectNacionalidad, selectTemporada, inputNombre, inputEdad, btnGuardar, cargandoEl } =
    els();

  const datos = {
    pais: selectPais.value,
    liga: selectLiga.value,
    equipo: selectEquipo.value,
    dtNombre: inputNombre.value,
    dtNacionalidad: selectNacionalidad.value,
    dtEdad: Number(inputEdad.value),
    temporadaInicio: Number(selectTemporada.value),
  };

  const error = validar(datos);
  if (error) {
    mostrarError(error);
    return;
  }

  btnGuardar.disabled = true;
  cargandoEl.hidden = false;

  try {
    const [equipoRow, jugadoresRows] = await Promise.all([
      getEquipoPorNombre(datos.pais, datos.equipo),
      getJugadoresPorEquipo(datos.pais, datos.equipo),
    ]);

    await putRecords("equipos", [equipoRow]);
    await putRecords("jugadores", jugadoresRows);

    // Libro contable: una unica fila de "saldo inicial" al arrancar la
    // carrera, con los presupuestos proyectados del club (ver README §11 y
    // docs/diseno/README_Economia_y_Transferencias.md §5-6). Los movimientos
    // mes a mes recien se podran postear automaticamente cuando exista el
    // avance de fecha de la Fase 2; por ahora la Oficina parte de este unico
    // asiento y de lo que el usuario registre a mano.
    const ingresos = Number(equipoRow?.Presupuesto_Ingresos_Equipo_USD) || 0;
    const gastos = Number(equipoRow?.Presupuesto_Gastos_Equipo_USD) || 0;
    await registrarTransaccion({
      tipo: "Saldo inicial de temporada",
      descripcion: "Presupuesto proyectado aprobado por la junta",
      fecha: `Pretemporada ${datos.temporadaInicio}`,
      valorEntradas: ingresos,
      valorSalidas: gastos,
    });

    await registrarEvento(
      CATEGORIAS.GESTION,
      `Arranca la pretemporada ${datos.temporadaInicio} para ${datos.equipo}. Presupuesto aprobado por la junta.`,
      `Pretemporada ${datos.temporadaInicio}`
    );

    // Calendario de la temporada (Fase 1.3, fixture.js): las 40 ligas + las
    // 10 copas locales (ronda 1) + las 2 copas internacionales (fase de
    // grupos). Se arma una sola vez al crear la carrera; queda persistido
    // en IndexedDB (store "partidos") listo para cuando exista el motor de
    // simulacion que lo vaya resolviendo semana a semana.
    const resumenCalendario = await generarCalendarioTemporada(1);
    await registrarEvento(
      CATEGORIAS.GESTION,
      `Se armó el calendario de la temporada ${datos.temporadaInicio}: ${resumenCalendario.totalFilas} partidos entre liga y copas.`,
      `Pretemporada ${datos.temporadaInicio}`
    );

    await guardarCarreraActual({
      dtNombre: datos.dtNombre,
      dtNacionalidad: datos.dtNacionalidad,
      dtEdad: datos.dtEdad,
      pais: datos.pais,
      liga: datos.liga,
      equipo: datos.equipo,
      temporadaInicio: datos.temporadaInicio,
      fechaInterna: `Pretemporada ${datos.temporadaInicio}`,
      temporadaActual: 1,
      semanaActual: 1,
      creadaEn: Date.now(),
    });

    replaceScreen("principal");
    document.dispatchEvent(new CustomEvent("fm:carrera-lista"));
  } catch (err) {
    mostrarError("No se pudo guardar la carrera: " + err.message);
  } finally {
    btnGuardar.disabled = false;
    cargandoEl.hidden = true;
  }
}

export function init() {
  const { selectPais, selectLiga, selectEquipo, form } = els();

  selectPais.addEventListener("change", onCambioPais);
  selectLiga.addEventListener("change", onCambioLiga);
  selectEquipo.addEventListener("change", onCambioEquipo);
  form.addEventListener("submit", onSubmit);

  // El formulario se puebla una sola vez (el dataset no cambia en caliente).
  // Si en el futuro hace falta refrescarlo cada vez que se entra a la
  // pantalla, screens.js expone onScreenChange() para engancharse ahi.
  if (!inicializado) {
    inicializado = true;
    poblarFormulario().catch((err) => mostrarError("No se pudo cargar el dataset: " + err.message));
  }
}

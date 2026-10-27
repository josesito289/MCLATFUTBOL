// screenInicial.js
// Pantalla inicial: "Nueva carrera" / "Cargar carrera".
//
// Segun el pedido original: si el usuario elige "Cargar carrera" se lo
// redirige de inmediato a la pantalla principal (sin pasar por la pantalla
// de carga, que es solo para "Nueva carrera"). Como agregado razonable:
// si todavia no hay ninguna partida guardada en este dispositivo, se ofrece
// importar un respaldo .json en vez de dejar al usuario sin poder continuar.

import { showScreen, replaceScreen } from "./screens.js";
import { getCarreraActual, importarRespaldoDesdeArchivo } from "./storage.js";

function mostrarError(msg) {
  const el = document.getElementById("inicial-error");
  el.textContent = msg || "";
  el.hidden = !msg;
}

async function onCargarCarrera() {
  mostrarError("");
  const carrera = await getCarreraActual();

  if (carrera) {
    irAPrincipal();
    return;
  }

  document.getElementById("inicial-cargar-fallback").hidden = false;
}

async function onImportarArchivo(ev) {
  const file = ev.target.files[0];
  if (!file) return;

  try {
    await importarRespaldoDesdeArchivo(file);
    document.getElementById("inicial-cargar-fallback").hidden = true;
    irAPrincipal();
  } catch (err) {
    mostrarError("No se pudo leer el respaldo: " + err.message);
  } finally {
    ev.target.value = "";
  }
}

function irAPrincipal() {
  // replaceScreen (no showScreen): al entrar a una partida ya guardada no
  // tiene sentido que "Atras" vuelva a la pantalla inicial en blanco.
  replaceScreen("principal");
  document.dispatchEvent(new CustomEvent("fm:carrera-lista"));
}

export function init() {
  document.getElementById("btn-nueva-carrera").addEventListener("click", () => {
    mostrarError("");
    document.getElementById("inicial-cargar-fallback").hidden = true;
    showScreen("carga");
  });

  document.getElementById("btn-cargar-carrera").addEventListener("click", onCargarCarrera);
  document.getElementById("input-import-backup").addEventListener("change", onImportarArchivo);
}

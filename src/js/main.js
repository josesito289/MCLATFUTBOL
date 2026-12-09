// main.js — arranque de la app: registra el Service Worker, inicializa cada
// modulo y conecta los eventos que cruzan entre pantallas (pausa, aviso de
// rotacion, visibilidad de los controles).

import * as screens from "./screens.js";
import * as controls from "./controls.js";
import * as screenInicial from "./screenInicial.js";
import * as screenCarga from "./screenCarga.js";
import * as screenPrincipal from "./screenPrincipal.js";
import * as screenEstadisticas from "./screenEstadisticas.js";
import * as screenAcademia from "./screenAcademia.js";
import * as screenPlantilla from "./screenPlantilla.js";
import * as screenOficina from "./screenOficina.js";
import * as screenPartido from "./screenPartido.js";
import { descargarRespaldo } from "./storage.js";

// Cada subpantalla de la Fase 1.2 expone refresh() para repintarse con
// datos actuales al entrar; se llama desde onScreenChange() mas abajo.
const REFRESH_POR_PANTALLA = {
  principal: () => screenPrincipal.refresh(),
  "sub-estadisticas": () => screenEstadisticas.refresh(),
  "sub-academia": () => screenAcademia.refresh(),
  "sub-plantilla": () => screenPlantilla.refresh(),
  "sub-oficina": () => screenOficina.refresh(),
  "sub-partido": () => screenPartido.refresh(),
};

// Pantallas en las que tiene sentido mostrar el joystick/botones/pausa.
// En "inicial" y "carga" son formularios normales (selects, texto) y el
// overlay del control solo estorbaria.
const PANTALLAS_CON_CONTROLES = new Set([
  "principal",
  "sub-partido",
  "sub-estadisticas",
  "sub-plantilla",
  "sub-oficina",
  "sub-academia",
]);

function actualizarVisibilidadControles(pantalla) {
  controls.setControlsVisible(PANTALLAS_CON_CONTROLES.has(pantalla));
}

function actualizarAvisoRotacion() {
  const esVertical = window.innerHeight > window.innerWidth;
  document.getElementById("rotate-overlay").hidden = !esVertical;
}

function abrirPausa() {
  document.getElementById("pause-menu").hidden = false;
}

function cerrarPausa() {
  document.getElementById("pause-menu").hidden = true;
}

function wirePausa() {
  window.addEventListener("fm:pause", () => {
    const menu = document.getElementById("pause-menu");
    menu.hidden ? abrirPausa() : cerrarPausa();
  });

  document.getElementById("btn-resume").addEventListener("click", cerrarPausa);

  document.getElementById("btn-export-backup").addEventListener("click", async () => {
    try {
      await descargarRespaldo();
    } catch (err) {
      alert("No se pudo exportar el respaldo: " + err.message);
    }
  });

  document.getElementById("btn-go-home-from-pause").addEventListener("click", () => {
    cerrarPausa();
    screens.goHome();
  });
}

function registrarServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((err) => {
      console.warn("No se pudo registrar el Service Worker:", err);
    });
  });
}

function init() {
  screens.init();
  controls.init();
  screenInicial.init();
  screenCarga.init();
  screenPrincipal.init();
  screenEstadisticas.init();
  screenAcademia.init();
  screenPlantilla.init();
  screenOficina.init();
  screenPartido.init();
  wirePausa();

  screens.onScreenChange((pantalla) => {
    actualizarVisibilidadControles(pantalla);
    const refrescar = REFRESH_POR_PANTALLA[pantalla];
    if (refrescar) refrescar();
  });
  actualizarVisibilidadControles(screens.currentScreen());

  document.addEventListener("fm:carrera-lista", () => {
    screenPrincipal.refresh();
  });

  window.addEventListener("resize", actualizarAvisoRotacion);
  window.addEventListener("orientationchange", actualizarAvisoRotacion);
  actualizarAvisoRotacion();

  registrarServiceWorker();
}

init();

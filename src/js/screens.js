// screens.js
// Manejador de navegacion entre "pantallas" (no pestañas reales del
// navegador — ver README seccion 3). Cada pantalla es un <section class="screen">
// del DOM; se muestra una sola a la vez y se mantiene una pila para el
// boton "Atras". El boton "Menu" vuelve siempre a la pantalla inicial.

const HOME_SCREEN = "inicial";

let stack = [HOME_SCREEN];
const listeners = new Set();

function getScreenEl(id) {
  return document.querySelector(`.screen[data-screen="${id}"]`);
}

function render() {
  const current = stack[stack.length - 1];
  document.querySelectorAll(".screen").forEach((el) => {
    const isCurrent = el.dataset.screen === current;
    el.hidden = !isCurrent;
  });
  listeners.forEach((fn) => fn(current));
}

/** Navega a una pantalla nueva, apilandola sobre la actual. */
export function showScreen(id) {
  if (!getScreenEl(id)) {
    console.warn(`screens.js: no existe la pantalla "${id}"`);
    return;
  }
  stack.push(id);
  render();
}

/**
 * Reemplaza la pantalla actual en vez de apilar una nueva (util cuando no
 * tiene sentido volver con "Atras" al paso anterior, por ejemplo despues de
 * guardar una carrera nueva y pasar a la pantalla principal).
 */
export function replaceScreen(id) {
  if (!getScreenEl(id)) {
    console.warn(`screens.js: no existe la pantalla "${id}"`);
    return;
  }
  stack[stack.length - 1] = id;
  render();
}

/** Vuelve a la pantalla anterior en la pila (boton "Atras"). */
export function goBack() {
  if (stack.length > 1) {
    stack.pop();
  }
  render();
}

/** Vuelve directo a la pantalla inicial y reinicia la pila (boton "Menu"). */
export function goHome() {
  stack = [HOME_SCREEN];
  render();
}

export function currentScreen() {
  return stack[stack.length - 1];
}

/** Permite a otros modulos enterarse de cada cambio de pantalla. */
export function onScreenChange(fn) {
  listeners.add(fn);
}

/**
 * Conecta automaticamente todos los botones [data-action="back"] y
 * [data-action="home"] que haya en el documento, mas los [data-target]
 * del menu de la pantalla principal.
 */
export function wireNavigationButtons() {
  document.querySelectorAll('[data-action="back"]').forEach((btn) => {
    btn.addEventListener("click", () => goBack());
  });
  document.querySelectorAll('[data-action="home"]').forEach((btn) => {
    btn.addEventListener("click", () => goHome());
  });
  document.querySelectorAll(".menu-item[data-target]").forEach((btn) => {
    btn.addEventListener("click", () => showScreen(btn.dataset.target));
  });
}

export function init() {
  wireNavigationButtons();
  render();
}

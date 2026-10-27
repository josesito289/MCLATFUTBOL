// controls.js
// Joystick virtual izquierdo + 4 botones de accion a la derecha + boton de
// pausa central, controlables por tacto/mouse (Pointer Events, funciona
// igual en Chrome de PC que en el telefono) y por teclado Bluetooth:
//   W A S D -> joystick (arriba/izquierda/abajo/derecha)
//   Q E     -> accion 1 / accion 2
//   Espacio -> pausa
//
// Nota (ver README Fase 0, seccion 4): el pedido original menciona 4 teclas
// de accion via Bluetooth bajo el conjunto "WASDQE", pero ese conjunto solo
// trae 2 letras libres para accion (Q y E) ademas de las 4 del joystick.
// Por ahora Q/E se mapean a accion1/accion2; accion3/accion4 solo son
// accesibles por tacto hasta que se confirme que teclas usar para ellas.
//
// Ademas, por comodidad al probar en PC, Enter dispara accion1 (sirve como
// "confirmar/seleccionar", qu es lo que vas a pedir mas adelante para elegir
// jugadores con "doble click o enter" en Fase 1.2).
//
// Este modulo no sabe nada de pantallas ni de IndexedDB: solo escucha
// entrada y emite eventos en window para que quien este interesado
// (main.js, o cada pantalla) reaccione:
//   "fm:direction" -> { detail: { direction: "up"|"down"|"left"|"right"|null } }
//   "fm:action"    -> { detail: { action: "action1".."action4" } }
//   "fm:pause"     -> sin detail, se dispara al togglear pausa

const DEAD_ZONE = 0.35; // fraccion del radio del joystick antes de contar como direccion

let joystickZone, joystickBase, joystickStick;
let activePointerId = null;
let lastDirection = null;

function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(name, detail ? { detail } : undefined));
}

function directionFromVector(dx, dy, radius) {
  const magnitude = Math.hypot(dx, dy) / radius;
  if (magnitude < DEAD_ZONE) return null;
  // angulo en grados, 0 = derecha, 90 = abajo (coordenadas de pantalla)
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle >= -45 && angle < 45) return "right";
  if (angle >= 45 && angle < 135) return "down";
  if (angle >= -135 && angle < -45) return "up";
  return "left";
}

function setStickPosition(dx, dy) {
  joystickStick.style.transform = `translate(${dx}px, ${dy}px)`;
}

function resetStick() {
  setStickPosition(0, 0);
  if (lastDirection !== null) {
    lastDirection = null;
    emit("fm:direction", { direction: null });
  }
}

function handlePointerDown(ev) {
  if (activePointerId !== null) return;
  activePointerId = ev.pointerId;
  joystickZone.setPointerCapture(activePointerId);
  handlePointerMove(ev);
}

function handlePointerMove(ev) {
  if (ev.pointerId !== activePointerId) return;

  const rect = joystickBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const radius = rect.width / 2;

  let dx = ev.clientX - cx;
  let dy = ev.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > radius) {
    dx = (dx / dist) * radius;
    dy = (dy / dist) * radius;
  }

  setStickPosition(dx, dy);

  const direction = directionFromVector(dx, dy, radius);
  if (direction !== lastDirection) {
    lastDirection = direction;
    emit("fm:direction", { direction });
  }
}

function handlePointerUp(ev) {
  if (ev.pointerId !== activePointerId) return;
  activePointerId = null;
  resetStick();
}

function setupJoystick() {
  joystickZone = document.getElementById("joystick-zone");
  joystickBase = document.getElementById("joystick-base");
  joystickStick = document.getElementById("joystick-stick");

  joystickZone.addEventListener("pointerdown", handlePointerDown);
  joystickZone.addEventListener("pointermove", handlePointerMove);
  joystickZone.addEventListener("pointerup", handlePointerUp);
  joystickZone.addEventListener("pointercancel", handlePointerUp);
}

function setupActionButtons() {
  document.querySelectorAll(".btn-action").forEach((btn) => {
    btn.addEventListener("pointerdown", () => {
      emit("fm:action", { action: btn.dataset.action });
    });
  });
}

function setupPauseButton() {
  document.getElementById("btn-pause").addEventListener("click", () => {
    emit("fm:pause");
  });
}

const KEY_DIRECTIONS = {
  KeyW: "up",
  KeyA: "left",
  KeyS: "down",
  KeyD: "right",
};

const KEY_ACTIONS = {
  KeyQ: "action1",
  KeyE: "action2",
  Enter: "action1",
};

const heldKeys = new Set();

function currentKeyboardDirection() {
  // Si hay varias teclas de direccion apretadas, se prioriza la ultima.
  for (const code of [...heldKeys].reverse()) {
    if (KEY_DIRECTIONS[code]) return KEY_DIRECTIONS[code];
  }
  return null;
}

function setupKeyboard() {
  window.addEventListener("keydown", (ev) => {
    if (ev.repeat) return;

    if (ev.code === "Space") {
      ev.preventDefault();
      emit("fm:pause");
      return;
    }

    if (KEY_ACTIONS[ev.code]) {
      emit("fm:action", { action: KEY_ACTIONS[ev.code] });
    }

    if (KEY_DIRECTIONS[ev.code]) {
      heldKeys.add(ev.code);
      const direction = currentKeyboardDirection();
      if (direction !== lastDirection) {
        lastDirection = direction;
        emit("fm:direction", { direction });
      }
    }
  });

  window.addEventListener("keyup", (ev) => {
    if (KEY_DIRECTIONS[ev.code]) {
      heldKeys.delete(ev.code);
      const direction = currentKeyboardDirection();
      if (direction !== lastDirection) {
        lastDirection = direction;
        emit("fm:direction", { direction });
      }
    }
  });
}

/** Muestra u oculta la barra de controles en pantalla (joystick+botones+pausa). */
export function setControlsVisible(visible) {
  document.getElementById("controls").hidden = !visible;
}

export function init() {
  setupJoystick();
  setupActionButtons();
  setupPauseButton();
  setupKeyboard();
}

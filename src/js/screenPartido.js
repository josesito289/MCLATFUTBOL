// screenPartido.js (Fase 1.3)
// Pantalla "Avanzar o ir al partido". El simulador visual 2D ("Partido del
// dia") queda para la Fase 3 tal como se acordo con el usuario; mientras
// tanto esta pantalla es el punto de entrada "detras de camaras" al motor
// de simulacion estadistica (motorPartidos.js): un boton que resuelve la
// semana actual del calendario (liga + copas) y muestra un resumen de
// texto simple con el resultado del equipo del usuario.

import { getCarreraActual, guardarCarreraActual } from "./storage.js";
import { simularSemana } from "./motorPartidos.js";
import { getProximoPartido, equipoKey } from "./fixture.js";

function els() {
  return {
    placeholder: document.getElementById("partido-placeholder"),
    btnSimular: document.getElementById("btn-simular-jornada"),
    resumen: document.getElementById("partido-resumen"),
    cargando: document.getElementById("partido-cargando"),
  };
}

async function onSimular() {
  const { btnSimular, resumen, cargando } = els();
  const carrera = await getCarreraActual();
  if (!carrera) return;

  btnSimular.disabled = true;
  cargando.hidden = false;
  resumen.textContent = "";

  try {
    const temporada = carrera.temporadaActual || 1;
    const semana = carrera.semanaActual || 1;
    const resultado = await simularSemana(temporada, semana);

    if (resultado.partidosSimulados === 0) {
      resumen.textContent = `Semana ${semana}: ${resultado.mensaje}`;
    } else {
      const linea1 = `Se jugó la semana ${semana}: ${resultado.partidosSimulados} partidos resueltos (liga + copas).`;
      const linea2 = resultado.resultadoDelUsuario
        ? `Tu resultado: ${resultado.resultadoDelUsuario}`
        : "Tu equipo no tenía partido programado esta semana.";
      resumen.textContent = `${linea1}\n${linea2}`;
    }

    await refresh();
  } catch (err) {
    resumen.textContent = "No se pudo simular la jornada: " + err.message;
  } finally {
    btnSimular.disabled = false;
    cargando.hidden = true;
  }
}

/** Se llama al entrar a la pantalla: repinta el próximo partido pendiente. */
export async function refresh() {
  const { placeholder } = els();
  const carrera = await getCarreraActual();
  if (!carrera) return;

  const miClave = equipoKey({ Pais: carrera.pais, Equipo: carrera.equipo });
  const proximo = await getProximoPartido(miClave);

  if (!proximo) {
    placeholder.textContent = "No quedan partidos pendientes en el calendario de la temporada.";
    return;
  }

  const esLocal = proximo.local === miClave;
  const rival = (esLocal ? proximo.visitante : proximo.local).split("||")[1];
  placeholder.textContent = `Semana ${proximo.semana} (semana actual del calendario: ${
    carrera.semanaActual || 1
  }). Tu próximo partido: ${esLocal ? "vs" : "@"} ${rival}.`;
}

export function init() {
  els().btnSimular.addEventListener("click", onSimular);
}

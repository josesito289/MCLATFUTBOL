// playerUtils.js
// Utilidades compartidas por las subpantallas de la Fase 1.2 para trabajar
// con jugadores que vienen del CSV en memoria (no todos viven en IndexedDB,
// ver storage.js).

/**
 * El dataset no trae un identificador unico por jugador (no hay columna
 * "ID"). Se arma una clave estable combinando pais + equipo + nombre + edad
 * + posicion. IMPORTANTE (bug real corregido en la Fase 1.3, al cargar el
 * dataset completo): el nombre de "Equipo" NO es unico el solo — hay 720
 * equipos pero solo 300 nombres distintos (varios paises repiten nombre de
 * club) — asi que hacia falta agregar "Pais" a la clave o jugadores de
 * paises distintos con el mismo nombre/edad/posicion hubieran colisionado.
 * Mismo criterio que equipoKey() en fixture.js.
 */
export function playerKey(jugador) {
  return `${jugador.Pais}||${jugador.Equipo}__${jugador.Nombre_Jugador}__${jugador.Edad}__${jugador.Posicion}`;
}

/**
 * Genera un numero pseudoaleatorio pero ESTABLE (0..1) a partir de un texto,
 * para poder asignar valores "aleatorios" (p. ej. duracion de contrato) que
 * no cambien en cada repintado de pantalla sin tener que persistirlos.
 */
function hashFraccion(texto) {
  let h = 0;
  for (let i = 0; i < texto.length; i++) {
    h = (h * 31 + texto.charCodeAt(i)) | 0;
  }
  return (h >>> 0) / 4294967295;
}

/**
 * Duracion de contrato (1 a 5 anios, ver README_Jugadores_y_Plantilla §11).
 * El CSV de muestra no trae esta columna; se deriva de forma estable por
 * jugador hasta que el usuario la cambie de verdad (renovacion).
 */
export function duracionContratoDefault(jugador) {
  return 1 + Math.floor(hashFraccion(playerKey(jugador) + "::contrato") * 5);
}

export function duracionContratoActual(jugador) {
  const n = Number(jugador.Duracion_Contrato_Anios);
  return Number.isFinite(n) && n > 0 ? n : duracionContratoDefault(jugador);
}

/**
 * Crea un "navegador" generico de lista: guarda el indice actual, expone
 * next()/prev()/current() y conecta un par de botones laterales (<-- -->),
 * deshabilitandolos automaticamente en los extremos de la lista.
 *
 * @param {Object} opts
 * @param {() => Array} opts.getList - devuelve la lista actual (se vuelve a
 *        pedir en cada navegacion, por si cambio: p. ej. se liberara un jugador).
 * @param {(item, index, list) => void} opts.onChange - se llama con el item
 *        actual cada vez que cambia (incluida la primera vez).
 * @param {HTMLButtonElement} [opts.btnPrev]
 * @param {HTMLButtonElement} [opts.btnNext]
 */
export function createListNavigator({ getList, onChange, btnPrev, btnNext }) {
  let index = 0;

  function clamp(list) {
    if (list.length === 0) return 0;
    return Math.max(0, Math.min(index, list.length - 1));
  }

  function render() {
    const list = getList() || [];
    index = clamp(list);
    const item = list.length ? list[index] : null;

    if (btnPrev) btnPrev.disabled = list.length === 0 || index <= 0;
    if (btnNext) btnNext.disabled = list.length === 0 || index >= list.length - 1;

    onChange(item, index, list);
  }

  if (btnPrev) {
    btnPrev.addEventListener("click", () => {
      index = Math.max(0, index - 1);
      render();
    });
  }
  if (btnNext) {
    btnNext.addEventListener("click", () => {
      const list = getList() || [];
      index = Math.min(list.length - 1, index + 1);
      render();
    });
  }

  return {
    /** Vuelve a pedir la lista y repinta (p. ej. tras liberar un jugador). */
    refresh: render,
    /** Reinicia al primer elemento y repinta (p. ej. al cambiar de equipo). */
    reset() {
      index = 0;
      render();
    },
  };
}

const MORAL_VALOR = { Alta: 100, Media: 60, Baja: 20 };

/** Convierte "Alta"/"Media"/"Baja" a un numero 0-100 (ver README_Economia §4). */
export function moralANumero(moral) {
  return MORAL_VALOR[moral] ?? 60;
}

/**
 * Apoyo de la plantilla al entrenador (0-100): promedio de Moral del
 * primer equipo, con doble ponderacion a los 11 jugadores de mayor GEN
 * como aproximacion de "titulares habituales" (ver
 * docs/diseno/README_Economia_y_Transferencias.md §4 y README §11 de este
 * proyecto: todavia no hay sistema de alineacion que defina titulares reales).
 */
export function apoyoPlantilla(primerEquipo) {
  const ordenado = [...primerEquipo].sort((a, b) => Number(b.GEN) - Number(a.GEN));
  const titulares = ordenado.slice(0, 11);
  const suplentes = ordenado.slice(11);

  let sumaPesos = 0;
  let sumaValores = 0;
  titulares.forEach((j) => {
    sumaValores += moralANumero(j.Moral) * 2;
    sumaPesos += 2;
  });
  suplentes.forEach((j) => {
    sumaValores += moralANumero(j.Moral);
    sumaPesos += 1;
  });

  return sumaPesos ? sumaValores / sumaPesos : 60;
}

/**
 * Arma el estado del jugador ("Activo" o "Lesionado (N semanas)") a partir
 * de los campos que el jugador ya tenga. El dataset de muestra no trae un
 * campo de lesion explicito (el motor de lesiones es Fase 2, por partido
 * jugado — ver README_Jugadores_y_Plantilla §5), asi que mientras no haya
 * partidos jugados todos los jugadores estan "Activo".
 */
export function estadoJugador(jugador) {
  if (jugador.Lesion_SemanasRestantes && Number(jugador.Lesion_SemanasRestantes) > 0) {
    return `Lesionado (${jugador.Lesion_SemanasRestantes} sem.)`;
  }
  return "Activo";
}

/** Fila <div> "Etiqueta: valor" reutilizada por las fichas de jugador de cada pantalla. */
export function campoHTML(etiqueta, valor) {
  return `<div class="ficha-campo"><span class="ficha-etiqueta">${etiqueta}</span><span class="ficha-valor">${valor}</span></div>`;
}

export function esJugadorDeCampo(posicion) {
  return posicion !== "POR";
}

export function esDefensaOPortero(posicion) {
  return posicion === "POR" || ["DFC", "LD", "LI"].includes(posicion);
}

const formatoUSD = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
export function fmtUSD(valor) {
  return formatoUSD.format(Number(valor) || 0);
}

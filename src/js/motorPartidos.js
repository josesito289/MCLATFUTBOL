// motorPartidos.js — Fase 1.3: motor de simulacion estadistica de partidos
// (resultado instantaneo, no minuto a minuto). Implementa
// docs/diseno/README_Simulador_Partidos.md, ejecutando las formulas de
// cansancio/lesion ya definidas en docs/diseno/README_Jugadores_y_Plantilla.md
// §3-5 (ese documento las define, este las corre).
//
// El archivo tiene 2 partes:
//   1. Funciones PURAS (sin IndexedDB): alineacion, fuerza de equipo, goles
//      (Poisson), atribucion de goles/asistencias, estadisticas de partido
//      por jugador. Se pueden probar aisladas, sin red ni base de datos.
//   2. Orquestacion (simularSemana): junta los partidos de una semana desde
//      la store "partidos" (ver fixture.js), arma los equipos reales (datos
//      propios desde miEquipo.js, rivales desde dataLoader.js + el estado
//      dinamico de estadoJugadores.js), corre la parte 1 para cada partido,
//      y escribe de vuelta resultados + tabla de posiciones + estado de
//      jugadores + noticias.
//
// Simplificaciones documentadas (ver README.md §14 del juego):
//   - El "componente aleatorio ±1.0 ligado al resultado" de
//     README_Jugadores_y_Plantilla.md §3 se resuelve ACA con los bonos mas
//     especificos de README_Simulador_Partidos.md §6 (gano/perdio,
//     goleador/asistente, valla invicta) en vez de sumar los dos por
//     separado (se solaparian).
//   - Sustituciones: se simulan 2-3 por equipo sacando a los titulares con
//     mayor cansancio, pero no se simula el impacto de QUIEN entra sobre el
//     resultado (el resultado ya quedo fijado por la Fuerza_Equipo de los
//     titulares) — es un ajuste de minutos/cansancio/estadisticas de
//     plantilla, no del resultado del partido.

import { putRecords, getRecordsByIndex, getAllRecords } from "./storage.js";
import { getMiPrimerEquipo } from "./miEquipo.js";
import { getEquiposPorPaisDivision, loadJugadoresCSV, loadEquiposCSV } from "./dataLoader.js";
import { playerKey } from "./playerUtils.js";
import { registrarEvento, CATEGORIAS } from "./noticias.js";
import { getCarreraActual, guardarCarreraActual } from "./storage.js";

// ===================== 1. FUNCIONES PURAS =====================

export const LINEA_POR_POSICION = {
  POR: "POR",
  DFC: "DEF",
  LD: "DEF",
  LI: "DEF",
  MCD: "MED",
  MC: "MED",
  MCO: "MED",
  ED: "DEL",
  EI: "DEL",
  DC: "DEL",
  SD: "DEL",
};

const TACTICAS_BONUS_DEF = ["Defensa Compacta", "Contraataque"];
const TACTICAS_BONUS_MED = ["Posesion / Tiki-taka", "Juego de Posicion"];
const TACTICAS_BONUS_DEL = ["Ataque por Bandas", "Juego Directo"];

export function pesoLinea(linea, tactica) {
  if (linea === "POR") return 1.0;
  if (linea === "DEF") return TACTICAS_BONUS_DEF.includes(tactica) ? 1.4 : 1.0;
  if (linea === "MED") return TACTICAS_BONUS_MED.includes(tactica) ? 1.4 : 1.0;
  if (linea === "DEL") return TACTICAS_BONUS_DEL.includes(tactica) ? 1.3 : 1.0;
  return 1.0;
}

/**
 * "4-3-3" -> {DEF:4, MED:3, DEL:3} ; "4-2-3-1" -> {DEF:4, MED:5, DEL:1}.
 * Parser generico: 1er numero = DEF, ultimo = DEL, lo de en medio (sumado)
 * = MED. POR siempre es 1 y no forma parte de la cadena.
 */
export function parsearFormacion(formacion) {
  const partes = String(formacion)
    .split("-")
    .map((n) => parseInt(n, 10))
    .filter((n) => !Number.isNaN(n));
  if (partes.length < 2) return { DEF: 4, MED: 4, DEL: 2 }; // formacion invalida -> 4-4-2 por defecto
  const DEF = partes[0];
  const DEL = partes[partes.length - 1];
  const MED = partes.slice(1, -1).reduce((a, b) => a + b, 0);
  return { DEF, MED, DEL };
}

/**
 * Elige el once titular (README_Simulador_Partidos.md §2). `disponibles` ya
 * tiene que venir filtrado de lesionados/sancionados. Cada jugador necesita
 * {clave, Posicion, GEN, cansancioPct}.
 */
export function elegirOnceTitular(disponibles, formacion) {
  const conteo = parsearFormacion(formacion);
  const porLinea = { POR: [], DEF: [], MED: [], DEL: [] };
  for (const j of disponibles) {
    const linea = LINEA_POR_POSICION[j.Posicion] || "MED";
    porLinea[linea].push(j);
  }
  for (const linea of Object.keys(porLinea)) {
    porLinea[linea].sort((a, b) => Number(b.GEN) - Number(a.GEN));
  }

  const necesarios = { POR: 1, DEF: conteo.DEF, MED: conteo.MED, DEL: conteo.DEL };
  const titulares = [];
  const usados = new Set();

  for (const linea of ["POR", "DEF", "MED", "DEL"]) {
    const candidatos = porLinea[linea];
    const elegidos = [];
    for (const candidato of candidatos) {
      if (elegidos.length >= necesarios[linea]) break;
      const esUnicoDisponible = candidatos.length - elegidos.length <= necesarios[linea] - elegidos.length;
      // regla de rotacion: cansado -> 40% de probabilidad de ir al banco,
      // salvo que sea el unico que queda para cubrir el puesto.
      if (Number(candidato.cansancioPct) > 75 && Math.random() < 0.4 && !esUnicoDisponible) {
        continue;
      }
      elegidos.push(candidato);
      usados.add(candidato.clave);
    }
    // si por la rotacion quedaron puestos sin cubrir, se completa igual
    // (nunca se deja una linea corta, menos el arquero).
    for (const candidato of candidatos) {
      if (elegidos.length >= necesarios[linea]) break;
      if (!usados.has(candidato.clave)) {
        elegidos.push(candidato);
        usados.add(candidato.clave);
      }
    }
    titulares.push(...elegidos);
  }

  const banco = disponibles.filter((j) => !usados.has(j.clave)).slice(0, 7);
  return { titulares, banco };
}

const BONUS_MORAL_FUERZA = { Alta: 2, Media: 0, Baja: -2 };

/** Fuerza_Base + ajustes de cansancio/moral (README_Simulador_Partidos.md §3, sin localia ni matriz todavia). */
export function fuerzaBase(titulares, tactica) {
  let sumaPesos = 0;
  let sumaValores = 0;
  let sumaCansancio = 0;
  let sumaMoralBonus = 0;
  for (const j of titulares) {
    const linea = LINEA_POR_POSICION[j.Posicion] || "MED";
    const peso = pesoLinea(linea, tactica);
    sumaValores += Number(j.GEN) * peso;
    sumaPesos += peso;
    sumaCansancio += Number(j.cansancioPct) || 0;
    sumaMoralBonus += BONUS_MORAL_FUERZA[j.moral] ?? 0;
  }
  const base = sumaPesos ? sumaValores / sumaPesos : 50;
  const cansancioPromedio = titulares.length ? sumaCansancio / titulares.length : 0;
  const penalizacionCansancio = Math.max(0, cansancioPromedio - 60) * 0.08;
  const bonoMoral = titulares.length ? sumaMoralBonus / titulares.length : 0;
  return base - penalizacionCansancio + bonoMoral;
}

/** Matriz de tacticas (README_Simulador_Partidos.md §3, piedra-papel-tijera simple). */
export function bonoMatrizTacticas(tacticaPropia, tacticaRival) {
  if (tacticaPropia === "Contraataque" && ["Posesion / Tiki-taka", "Juego de Posicion"].includes(tacticaRival)) return 2;
  if (tacticaPropia === "Presion Alta" && tacticaRival === "Juego Directo") return 2;
  if (tacticaPropia === "Defensa Compacta" && tacticaRival === "Ataque por Bandas") return 2;
  return 0;
}

/** Fuerza_Equipo final de un lado del partido (con localia y matriz de tacticas ya aplicadas). */
export function calcularFuerzaEquipo({ titulares, tactica, tacticaRival, esLocal, capacidadEstadio }) {
  let fuerza = fuerzaBase(titulares, tactica);
  if (esLocal) {
    fuerza += Math.min(6, 3 + Number(capacidadEstadio || 0) / 20000);
  }
  fuerza += bonoMatrizTacticas(tactica, tacticaRival);
  return fuerza;
}

/** Muestra de una Poisson(lambda) — algoritmo de Knuth. */
export function muestraPoisson(lambda) {
  if (lambda <= 0) return 0;
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > L);
  return k - 1;
}

/** Goles de ambos equipos (README_Simulador_Partidos.md §4). */
export function simularGoles(fuerzaLocal, fuerzaVisitante, fuerzaPromedioLiga) {
  const base = fuerzaPromedioLiga > 0 ? fuerzaPromedioLiga : (fuerzaLocal + fuerzaVisitante) / 2;
  const lambdaLocal = 1.35 * (fuerzaLocal / base) * 1.15;
  const lambdaVisitante = 1.35 * (fuerzaVisitante / base);
  return {
    golesLocal: Math.min(8, muestraPoisson(lambdaLocal)),
    golesVisitante: Math.min(8, muestraPoisson(lambdaVisitante)),
  };
}

const PESO_GOLEADOR = { DC: 10, SD: 10, ED: 5, EI: 5, MCO: 5, MC: 2, MCD: 1, DFC: 1, LD: 1, LI: 1, POR: 0.1 };
const PESO_ASISTENTE = { MCO: 10, ED: 10, EI: 10, MC: 6, DFC: 2, LD: 2, LI: 2, DC: 2, SD: 2, POR: 0 };
const POSICIONES_DEFENSIVAS = ["DFC", "LD", "LI"];

function sorteoPonderado(candidatos, pesoPorPosicion, excluirClave) {
  const pesos = candidatos
    .filter((j) => j.clave !== excluirClave)
    .map((j) => ({ j, peso: (pesoPorPosicion[j.Posicion] ?? 1) * Number(j.GEN) }));
  const total = pesos.reduce((a, p) => a + p.peso, 0);
  if (total <= 0) return null;
  let r = Math.random() * total;
  for (const p of pesos) {
    r -= p.peso;
    if (r <= 0) return p.j;
  }
  return pesos[pesos.length - 1].j;
}

/** Reparte los goles de un equipo entre sus titulares (goleador + asistente), con autogol ocasional. */
export function distribuirGoles(titularesQueAnotan, titularesQueReciben, cantidadGoles) {
  const eventos = [];
  for (let i = 0; i < cantidadGoles; i++) {
    if (titularesQueReciben.length && Math.random() < 0.03) {
      // autogol: lo hace un defensor del equipo que RECIBE el gol
      const defensores = titularesQueReciben.filter((j) => POSICIONES_DEFENSIVAS.includes(j.Posicion));
      const autor = (defensores.length ? defensores : titularesQueReciben)[
        Math.floor(Math.random() * (defensores.length ? defensores.length : titularesQueReciben.length))
      ];
      eventos.push({ tipo: "autogol", jugadorClave: autor.clave, equipoDelAutor: "receptor" });
      continue;
    }
    const goleador = sorteoPonderado(titularesQueAnotan, PESO_GOLEADOR, null);
    if (!goleador) continue;
    const hayAsistencia = Math.random() < 0.8;
    const asistente = hayAsistencia ? sorteoPonderado(titularesQueAnotan, PESO_ASISTENTE, goleador.clave) : null;
    eventos.push({
      tipo: "gol",
      jugadorClave: goleador.clave,
      asistenteClave: asistente ? asistente.clave : null,
      equipoDelAutor: "anotador",
    });
  }
  return eventos;
}

const RANGO_GEN = [28, 95];

/** Rendimiento_partido (README_Jugadores_y_Plantilla.md §3 + bonos de README_Simulador_Partidos.md §6). */
export function calcularRendimientoPartido(jugador, { resultado, fueGoleador, fueAsistente, vallaInvicta }) {
  const [genMin, genMax] = RANGO_GEN;
  let r = 1 + ((Number(jugador.GEN) - genMin) / (genMax - genMin)) * 9;
  r += (Math.random() * 2 - 1) * 1.0; // ruido gaussiano aproximado con uniforme simetrico
  if (Number(jugador.cansancioPct) > 70) {
    r -= Math.min(1.5, ((Number(jugador.cansancioPct) - 70) / 30) * 1.5);
  }
  if (jugador.moral === "Alta") r += 0.3;
  if (jugador.moral === "Baja") r -= 0.3;

  if (resultado === "gano") r += 0.3 + Math.random() * 0.7;
  if (resultado === "perdio") r -= 0.3 + Math.random() * 0.7;
  if (fueGoleador) r += 1.0;
  if (fueAsistente) r += 0.5;
  if (vallaInvicta) r += 0.5;

  return Math.max(1.0, Math.min(10.0, r));
}

/** Tarjetas de un jugador en el partido (README_Simulador_Partidos.md §6). */
export function sortearTarjetas(tactica) {
  const probAmarilla = ["Defensa Compacta", "Contraataque"].includes(tactica) ? 0.18 : 0.12;
  const amarilla = Math.random() < probAmarilla;
  const probRoja = amarilla ? 0.08 : 0.015; // 2 amarillas = roja (se resuelve como roja directa aca)
  const roja = Math.random() < probRoja;
  return { amarilla: amarilla && !roja, roja }; // si hay roja, se cuenta como expulsion (ya sea directa o por 2da amarilla)
}

/** Cansancio post-partido (README_Jugadores_y_Plantilla.md §4). */
export function cansancioPostPartido(cansancioPrevio, fueTitular) {
  const incremento = fueTitular ? 15 + Math.random() * 10 : 5 + Math.random() * 5;
  return Math.min(100, Number(cansancioPrevio) + incremento);
}

const SEVERIDAD_LESION = [
  { nombre: "Leve", prob: 0.6, semanasMin: 1, semanasMax: 2 },
  { nombre: "Moderada", prob: 0.3, semanasMin: 3, semanasMax: 6 },
  { nombre: "Grave", prob: 0.1, semanasMin: 8, semanasMax: 26 }, // "2-6 meses" ~ 8-26 semanas
];

/** Tira el dado de lesion de un jugador tras jugar (README_Jugadores_y_Plantilla.md §5). */
export function sortearLesion(cansancioPct) {
  let prob = 0.02 + Math.random() * 0.02; // 2-4% base
  if (Number(cansancioPct) > 80) prob += Math.random() * 0.05;
  if (Math.random() >= prob) return null;

  const r = Math.random();
  let acumulado = 0;
  for (const s of SEVERIDAD_LESION) {
    acumulado += s.prob;
    if (r <= acumulado) {
      const semanas = Math.round(s.semanasMin + Math.random() * (s.semanasMax - s.semanasMin));
      return { severidad: s.nombre, semanas };
    }
  }
  return { severidad: "Leve", semanas: 1 };
}

/**
 * Simula un partido completo entre dos equipos ya armados (titulares +
 * contexto). Devuelve el resultado y, por cada jugador que jugo, sus
 * estadisticas de partido (clave -> stats) listas para persistir.
 */
export function simularPartido({ local, visitante, fuerzaPromedioLiga }) {
  const fuerzaLocal = calcularFuerzaEquipo({
    titulares: local.titulares,
    tactica: local.tactica,
    tacticaRival: visitante.tactica,
    esLocal: true,
    capacidadEstadio: local.capacidadEstadio,
  });
  const fuerzaVisitante = calcularFuerzaEquipo({
    titulares: visitante.titulares,
    tactica: visitante.tactica,
    tacticaRival: local.tactica,
    esLocal: false,
    capacidadEstadio: 0,
  });

  const { golesLocal: golesLocalPropios, golesVisitante: golesVisitantePropios } = simularGoles(
    fuerzaLocal,
    fuerzaVisitante,
    fuerzaPromedioLiga
  );

  const eventosLocal = distribuirGoles(local.titulares, visitante.titulares, golesLocalPropios);
  const eventosVisitante = distribuirGoles(visitante.titulares, local.titulares, golesVisitantePropios);

  // autogoles de un lado suman gol para el OTRO lado en el marcador
  const autogolesEnContraDeLocal = eventosVisitante.filter((e) => e.tipo === "autogol").length;
  const autogolesEnContraDeVisitante = eventosLocal.filter((e) => e.tipo === "autogol").length;
  const golesLocal = Math.min(8, golesLocalPropios - 0 + autogolesEnContraDeVisitante);
  const golesVisitante = Math.min(8, golesVisitantePropios - 0 + autogolesEnContraDeLocal);

  const resultadoLocal = golesLocal > golesVisitante ? "gano" : golesLocal < golesVisitante ? "perdio" : "empato";
  const resultadoVisitante = resultadoLocal === "gano" ? "perdio" : resultadoLocal === "perdio" ? "gano" : "empato";

  const statsPorJugador = new Map();

  function procesarEquipo(equipo, eventosPropios, resultado, encajoGoles) {
    const golesPorClave = new Map();
    const asistenciasPorClave = new Map();
    for (const e of eventosPropios) {
      if (e.tipo === "gol") {
        golesPorClave.set(e.jugadorClave, (golesPorClave.get(e.jugadorClave) || 0) + 1);
        if (e.asistenteClave) {
          asistenciasPorClave.set(e.asistenteClave, (asistenciasPorClave.get(e.asistenteClave) || 0) + 1);
        }
      }
    }
    const vallaInvicta = encajoGoles === 0;
    for (const j of equipo.titulares) {
      const fueGoleador = golesPorClave.has(j.clave);
      const fueAsistente = asistenciasPorClave.has(j.clave);
      const rendimiento = calcularRendimientoPartido(j, {
        resultado,
        fueGoleador,
        fueAsistente,
        vallaInvicta: vallaInvicta && j.Posicion === "POR",
      });
      const { amarilla, roja } = sortearTarjetas(equipo.tactica);
      const cansancioNuevo = cansancioPostPartido(j.cansancioPct, true);
      const lesion = sortearLesion(cansancioNuevo);
      statsPorJugador.set(j.clave, {
        fueTitular: true,
        minutos: roja ? Math.floor(1 + Math.random() * 89) : 90,
        goles: golesPorClave.get(j.clave) || 0,
        asistencias: asistenciasPorClave.get(j.clave) || 0,
        rendimiento,
        amarilla,
        roja,
        cansancioNuevo,
        lesion,
      });
    }
    // suplentes que "entran": 2-3 al azar del banco, cansancio leve, sin impacto en el resultado
    const cantidadSubs = Math.min(equipo.banco.length, 2 + Math.floor(Math.random() * 2));
    const ordenadosPorCansancio = [...equipo.banco].sort((a, b) => Number(b.cansancioPct) - Number(a.cansancioPct));
    for (let i = 0; i < cantidadSubs; i++) {
      const j = ordenadosPorCansancio[i];
      if (!j) break;
      const cansancioNuevo = cansancioPostPartido(j.cansancioPct, false);
      statsPorJugador.set(j.clave, {
        fueTitular: false,
        minutos: Math.floor(1 + Math.random() * 44), // entra entre el minuto 46 y 90
        goles: 0,
        asistencias: 0,
        rendimiento: calcularRendimientoPartido(j, { resultado, fueGoleador: false, fueAsistente: false, vallaInvicta: false }),
        amarilla: false,
        roja: false,
        cansancioNuevo,
        lesion: sortearLesion(cansancioNuevo),
      });
    }
  }

  procesarEquipo(local, eventosLocal, resultadoLocal, golesVisitante);
  procesarEquipo(visitante, eventosVisitante, resultadoVisitante, golesLocal);

  return { golesLocal, golesVisitante, statsPorJugador };
}

// ===================== 2. ORQUESTACION (simularSemana) =====================
//
// Nota de rendimiento: para no hacer miles de lecturas/escrituras sueltas a
// IndexedDB (una "jornada" global mueve ~360+ partidos de liga + partidos de
// copa, con ~22-25 jugadores involucrados por partido), todo el estado
// dinamico de jugadores se carga UNA VEZ al entrar a simularSemana() (un
// solo getAllRecords), se trabaja en memoria con un Map, y se escribe de
// vuelta en un solo putRecords al final. Mismo criterio para "partidos" y
// "posiciones".

function estadoBase(jugadorCSV) {
  return {
    cansancioPct: Number(jugadorCSV.Cansancio_Pct) || 0,
    moral: jugadorCSV.Moral || "Media",
    lesionadoHastaSemana: null,
    suspendidoHastaSemana: null,
    statsTemporada: { goles: 0, asistencias: 0, amarillas: 0, rojas: 0, partidosJugados: 0 },
  };
}

/**
 * Arma el contexto de un equipo para un partido: sus 25 jugadores de primer
 * equipo (propios desde IndexedDB via miEquipo.js, rivales desde el CSV
 * estatico) con el estado dinamico ya mezclado encima, descartando
 * lesionados/sancionados, y resuelve el once titular.
 */
async function armarContextoEquipo(equipoRow, { esPropio, estadoPorClave, semana }) {
  let jugadoresBase;
  if (esPropio) {
    jugadoresBase = (await getMiPrimerEquipo()).map((j) => ({ ...j, _esPropio: true }));
  } else {
    const todos = await loadJugadoresCSV();
    jugadoresBase = todos
      .filter((j) => j.Pais === equipoRow.Pais && j.Equipo === equipoRow.Equipo && j.Categoria === "Primer Equipo")
      .map((j) => ({ ...j, _esPropio: false }));
  }

  const disponibles = [];
  for (const j of jugadoresBase) {
    const clave = j._esPropio ? `own:${j._id}` : `rival:${playerKey(j)}`;
    let estado = estadoPorClave.get(clave);
    if (!estado) {
      estado = estadoBase(j);
      estadoPorClave.set(clave, estado);
    }
    if (estado.lesionadoHastaSemana && estado.lesionadoHastaSemana >= semana) continue;
    if (estado.suspendidoHastaSemana && estado.suspendidoHastaSemana >= semana) continue;
    disponibles.push({
      clave,
      Posicion: j.Posicion,
      GEN: j.GEN,
      cansancioPct: estado.cansancioPct,
      moral: estado.moral,
    });
  }

  const { titulares, banco } = elegirOnceTitular(disponibles, equipoRow.Formacion);
  return { titulares, banco, tactica: equipoRow.Tactica, capacidadEstadio: equipoRow.Capacidad_Estadio };
}

function aplicarStatsAlEstado(estado, stats, { amarilla, roja }) {
  estado.cansancioPct = stats.cansancioNuevo;
  if (stats.lesion) {
    // "semanas" de lesion -> se guarda como semana limite (semana actual +
    // duracion) en el llamador, aca solo se deja la marca cruda.
    estado._lesionSorteada = stats.lesion;
  }
  if (roja) estado._suspendidoProximoPartido = true;
  estado.statsTemporada.goles += stats.goles;
  estado.statsTemporada.asistencias += stats.asistencias;
  estado.statsTemporada.amarillas += amarilla ? 1 : 0;
  estado.statsTemporada.rojas += roja ? 1 : 0;
  estado.statsTemporada.partidosJugados += 1;
}

/**
 * Resuelve TODOS los partidos sin jugar de una semana del calendario (liga
 * + copas, de la temporada actual) y persiste resultados, estado de
 * jugadores y tabla de posiciones. Pensado para llamarse una semana a la
 * vez desde la pantalla de partido ("Simular jornada").
 *
 * Lo que NO hace todavia (ver fixture.js para las funciones que lo resuelven
 * una vez haya resultados): avanzar de ronda en copa local, armar el
 * knockout de copas internacionales una vez cerrada la fase de grupos.
 */
export async function simularSemana(temporada, semana) {
  const partidos = (await getRecordsByIndex("partidos", "bySemana", [temporada, semana])).filter((p) => !p.jugado);
  const carrera = await getCarreraActual();

  if (partidos.length === 0) {
    // Semanas sin partidos programados (p. ej. 1-4, reservadas para
    // pretemporada - ver semanaDeFechaLiga en fixture.js): no hay nada que
    // resolver, pero igual se avanza semanaActual para que el usuario no
    // quede trabado tocando "Simular jornada" sin que pase nada.
    if (carrera && carrera.semanaActual === semana) {
      await guardarCarreraActual({ ...carrera, semanaActual: semana + 1 });
    }
    return { partidosSimulados: 0, mensaje: "No hay partidos programados para esta semana." };
  }

  const equipos = await loadEquiposCSV();
  const equipoPorClave = new Map(equipos.map((e) => [`${e.Pais}||${e.Equipo}`, e]));
  const estadoPorClave = new Map((await getAllRecords("estadoJugadores")).map((e) => [e._clave, e]));

  // fuerza promedio de liga por division: hace falta calcular la fuerza de
  // los 18 equipos de cada division ANTES de resolver sus partidos de esa
  // semana (si la semana no tiene partidos de liga de esa division, no se
  // usa). Simplificacion: se recalcula solo para las divisiones que juegan
  // esta semana, usando el contexto de equipo ya armado (cachea para no
  // rearmar el mismo equipo 2 veces si juega liga Y copa la misma semana).
  const contextoCache = new Map(); // equipoKey -> contexto
  async function contextoDe(equipoRow) {
    const key = `${equipoRow.Pais}||${equipoRow.Equipo}`;
    if (contextoCache.has(key)) return contextoCache.get(key);
    const esPropio = !!carrera && carrera.pais === equipoRow.Pais && carrera.equipo === equipoRow.Equipo;
    const ctx = await armarContextoEquipo(equipoRow, { esPropio, estadoPorClave, semana });
    contextoCache.set(key, ctx);
    return ctx;
  }

  const fuerzaPromedioPorDivision = new Map(); // "pais|division" -> numero
  const partidosDeLiga = partidos.filter((p) => p.competicion === "liga");
  const divisionesEnJuego = new Set(partidosDeLiga.map((p) => `${p.pais}|${p.division}`));
  for (const claveDivision of divisionesEnJuego) {
    const [pais, division] = claveDivision.split("|");
    const equiposDivision = await getEquiposPorPaisDivision(pais, division);
    let suma = 0;
    for (const eq of equiposDivision) {
      const ctx = await contextoDe(eq);
      suma += calcularFuerzaEquipo({
        titulares: ctx.titulares,
        tactica: ctx.tactica,
        tacticaRival: ctx.tactica,
        esLocal: false,
        capacidadEstadio: 0,
      });
    }
    fuerzaPromedioPorDivision.set(claveDivision, suma / equiposDivision.length);
  }

  const partidosActualizados = [];
  const noticiasAGenerar = [];
  // se precarga con lo que ya habia en IndexedDB para esta temporada: cada
  // llamada a simularSemana() solo trae los partidos de ESA semana, asi que
  // sin esto la tabla de posiciones se reiniciaria a 0 en cada jornada en
  // vez de acumular (bug encontrado y corregido durante las pruebas).
  const posicionesExistentes = await getAllRecords("posiciones");
  const posicionesAActualizar = new Map(
    posicionesExistentes.filter((p) => p.temporada === temporada).map((p) => [p._clave, p])
  );

  for (const partido of partidos) {
    const equipoLocalRow = equipoPorClave.get(partido.local);
    const equipoVisitanteRow = equipoPorClave.get(partido.visitante);
    if (!equipoLocalRow || !equipoVisitanteRow) continue; // dato inconsistente, se salta

    const ctxLocal = await contextoDe(equipoLocalRow);
    const ctxVisitante = await contextoDe(equipoVisitanteRow);
    const fuerzaPromedioLiga =
      partido.competicion === "liga" ? fuerzaPromedioPorDivision.get(`${partido.pais}|${partido.division}`) : 0;

    const resultado = simularPartido({ local: ctxLocal, visitante: ctxVisitante, fuerzaPromedioLiga });

    for (const [clave, stats] of resultado.statsPorJugador) {
      const estado = estadoPorClave.get(clave);
      if (!estado) continue;
      aplicarStatsAlEstado(estado, stats, stats);
      if (stats.lesion) estado.lesionadoHastaSemana = semana + stats.lesion.semanas;
      if (stats.roja) estado.suspendidoHastaSemana = semana + 1;
    }

    partidosActualizados.push({
      ...partido,
      jugado: true,
      golesLocal: resultado.golesLocal,
      golesVisitante: resultado.golesVisitante,
    });

    if (partido.competicion === "liga") {
      actualizarPosicion(posicionesAActualizar, temporada, partido, equipoLocalRow, resultado.golesLocal, resultado.golesVisitante, true);
      actualizarPosicion(posicionesAActualizar, temporada, partido, equipoVisitanteRow, resultado.golesVisitante, resultado.golesLocal, false);
    }

    // noticia solo para el partido del equipo del usuario (evita generar
    // ~400 noticias por jornada)
    const esPartidoDelUsuario =
      carrera && (partido.local === `${carrera.pais}||${carrera.equipo}` || partido.visitante === `${carrera.pais}||${carrera.equipo}`);
    if (esPartidoDelUsuario) {
      noticiasAGenerar.push(
        `${equipoLocalRow.Equipo} ${resultado.golesLocal} - ${resultado.golesVisitante} ${equipoVisitanteRow.Equipo}`
      );
    }
  }

  await putRecords("partidos", partidosActualizados);
  await putRecords("estadoJugadores", [...estadoPorClave.values()].map((e, i) => ({ ...e, _clave: e._clave || [...estadoPorClave.keys()][i] })));
  await putRecords("posiciones", [...posicionesAActualizar.values()]);

  for (const texto of noticiasAGenerar) {
    await registrarEvento(CATEGORIAS.RESULTADOS, texto, `Semana ${semana}`);
  }

  if (carrera) {
    await guardarCarreraActual({ ...carrera, semanaActual: semana + 1 });
  }

  return {
    partidosSimulados: partidosActualizados.length,
    resultadoDelUsuario: noticiasAGenerar[0] || null,
  };
}

function actualizarPosicion(mapa, temporada, partido, equipoRow, golesFavor, golesContra, esLocal) {
  const clave = `${temporada}|${partido.pais}|${partido.division}|${equipoRow.Pais}||${equipoRow.Equipo}`;
  const fila = mapa.get(clave) || {
    _clave: clave,
    temporada,
    pais: partido.pais,
    division: partido.division,
    equipo: equipoRow.Equipo,
    equipoKey: `${equipoRow.Pais}||${equipoRow.Equipo}`,
    pj: 0,
    pg: 0,
    pe: 0,
    pp: 0,
    gf: 0,
    gc: 0,
    puntos: 0,
  };
  fila.pj++;
  fila.gf += golesFavor;
  fila.gc += golesContra;
  if (golesFavor > golesContra) {
    fila.pg++;
    fila.puntos += 3;
  } else if (golesFavor === golesContra) {
    fila.pe++;
    fila.puntos += 1;
  } else {
    fila.pp++;
  }
  mapa.set(clave, fila);
}

/** Tabla de posiciones actual de una division (ordenada por puntos, luego diferencia de gol). */
export async function getTablaPosiciones(temporada, pais, division) {
  const todas = await getAllRecords("posiciones");
  return todas
    .filter((p) => p.temporada === temporada && p.pais === pais && String(p.division) === String(division))
    .sort((a, b) => b.puntos - a.puntos || b.gf - b.gc - (a.gf - a.gc) || b.gf - a.gf);
}

// fixture.js — Fase 1.3: calendario y fixture de temporada.
// Implementa docs/diseno/README_Fixture_y_Calendario.md y los cupos de
// copas de docs/diseno/README_Competicion_y_Temporada.md §3.
//
// IMPORTANTE sobre identidad de equipo: "Equipo" (el nombre) NO es unico en
// todo el dataset (720 filas, solo 300 nombres distintos — varios paises
// reusan nombres de club). El identificador real en todo este modulo es
// SIEMPRE equipoKey(equipo) = `${Pais}||${Equipo}` (igual de espiritu que la
// playerKey ya usada para jugadores rivales en playerUtils.js).
//
// Que arma este modulo (listo y persistido en IndexedDB store "partidos"):
//   1. Fixture de liga de las 40 divisiones (metodo del circulo, 34 fechas).
//   2. Sorteo inicial (ronda de 32) de la copa local de cada uno de los 10
//      paises.
//   3. Cupos + sorteo de grupos de las 2 copas internacionales.
// Lo que NO arma todavia (depende de resultados que aun no existen sin
// motor de partidos, ver tarea pendiente "Motor de simulacion"):
//   - Que pareja juega la ronda 2+ de copa local (depende de quien gano la
//     ronda 1). Se deja la funcion siguienteRondaCopaLocal() lista para
//     que el motor de partidos la llame cuando corresponda.
//   - El cuadro de eliminacion de las copas internacionales (depende de
//     quien clasifica de cada grupo). Se deja avanzarKnockoutCopaInternacional()
//     lista para el motor de partidos.
//   - El cupo adicional de copa local campeon -> Copa Nivel 1 (depende de
//     quien gano la copa local de ese pais la temporada anterior: no hay
//     temporada anterior todavia en una carrera nueva). Ver nota en
//     generarCopaInternacional().

import { getEquiposPorPaisDivision, getEquiposPorPais } from "./dataLoader.js";
import { putRecords, getRecordsByIndex, clearStore } from "./storage.js";

export const PAISES_ELITE = ["Argentina", "Brasil"];
export const PAISES_FUERTE = ["Chile", "Colombia", "Ecuador", "Paraguay", "Peru", "Uruguay"];
export const PAISES_DEBIL = ["Bolivia", "Venezuela"];
export const PAISES_ELITE_O_FUERTE = [...PAISES_ELITE, ...PAISES_FUERTE];

export function clasificacionPais(pais) {
  if (PAISES_ELITE.includes(pais)) return "Elite";
  if (PAISES_FUERTE.includes(pais)) return "Fuerte";
  return "Debil";
}

export function equipoKey(equipo) {
  return `${equipo.Pais}||${equipo.Equipo}`;
}

/**
 * Metodo del circulo (round-robin estandar, README_Fixture_y_Calendario.md
 * §1): dados N equipos (N par), devuelve 2*(N-1) fechas, cada una con N/2
 * partidos. Las primeras N-1 fechas son la "ida"; las siguientes N-1 son la
 * "vuelta" con localia invertida.
 */
export function metodoCirculo(equipos) {
  const n = equipos.length;
  if (n % 2 !== 0) throw new Error("metodoCirculo necesita una cantidad par de equipos");

  const fijos = equipos.slice(1); // todos menos el primero, que queda fijo
  const rondasIda = [];

  for (let fecha = 0; fecha < n - 1; fecha++) {
    const partidos = [];
    // E0 contra el que cae enfrente en la rotacion actual
    const rotando = [equipos[0], ...fijos];
    const mitad = n / 2;
    for (let i = 0; i < mitad; i++) {
      const local = rotando[i];
      const visitante = rotando[n - 1 - i];
      // Alterna cual lado es local fecha a fecha para no favorecer siempre
      // al mismo equipo en los cruces del centro de la rotacion.
      if (fecha % 2 === 0) {
        partidos.push({ local, visitante });
      } else {
        partidos.push({ local: visitante, visitante: local });
      }
    }
    rondasIda.push(partidos);
    // rotar: el ultimo de "fijos" pasa al frente
    fijos.unshift(fijos.pop());
  }

  const rondasVuelta = rondasIda.map((fecha) =>
    fecha.map((p) => ({ local: p.visitante, visitante: p.local }))
  );

  return [...rondasIda, ...rondasVuelta];
}

/** Fixture de liga completo (34 fechas) para un pais+division (18 equipos). */
export async function generarFixtureLiga(pais, division) {
  const equipos = await getEquiposPorPaisDivision(pais, division);
  if (equipos.length !== 18) {
    throw new Error(
      `Se esperaban 18 equipos en ${pais} division ${division}, se encontraron ${equipos.length}`
    );
  }
  const keys = equipos.map(equipoKey);
  const fechas = metodoCirculo(keys);

  return fechas.map((partidos, i) => ({
    competicion: "liga",
    pais,
    division: Number(division),
    fecha: i + 1,
    partidos, // [{local, visitante}] como equipoKey
  }));
}

/**
 * Candidatos a invitado de copa local (README_Fixture_y_Calendario.md §2):
 * "los mejores ubicados de 2a division de la temporada anterior completan
 * el resto de cupos". En una carrera nueva (temporada 1) no existe una
 * temporada anterior todavia, asi que se usa `Valoracion_Equipo_Estrellas`
 * como variable de reemplazo (mismo criterio ya documentado en README §11
 * para la tabla de posiciones antes de que exista el motor de partidos).
 */
async function invitadosCopaLocal(pais, cupos) {
  const division2 = await getEquiposPorPaisDivision(pais, 2);
  return [...division2]
    .sort((a, b) => Number(b.Valoracion_Equipo_Estrellas) - Number(a.Valoracion_Equipo_Estrellas))
    .slice(0, cupos)
    .map(equipoKey);
}

/**
 * Sorteo inicial (ronda de 32) de la copa local de un pais.
 * 18 equipos de 1a division + 14 invitados de 2a division = 32.
 * Formato: eliminacion directa a partido unico, 5 rondas (32->16->8->4->2->1).
 * Solo se puede generar de antemano la RONDA 1 (los cruces de las rondas
 * siguientes dependen de quien gane cada partido) — usar
 * siguienteRondaCopaLocal() una vez el motor de partidos resuelva una ronda.
 */
export async function generarCopaLocal(pais) {
  const division1 = await getEquiposPorPaisDivision(pais, 1);
  const invitados = await invitadosCopaLocal(pais, 32 - division1.length);
  const participantes = [...division1.map(equipoKey), ...invitados];

  if (participantes.length !== 32) {
    throw new Error(`Copa local de ${pais}: se esperaban 32 participantes, hay ${participantes.length}`);
  }

  // Emparejamiento simple y determinista: mitad de la lista contra la otra
  // mitad (no hay sorteo real de bombos definido en el README).
  const partidos = [];
  for (let i = 0; i < 16; i++) {
    partidos.push({ local: participantes[i], visitante: participantes[31 - i] });
  }

  return {
    competicion: "copaLocal",
    pais,
    ronda: "32avos",
    numeroRonda: 1,
    partidos,
  };
}

const NOMBRES_RONDA_COPA_LOCAL = ["32avos", "16avos", "8avos", "Cuartos", "Semifinal", "Final"];

/**
 * A partir de los resultados ya jugados de una ronda de copa local (array de
 * {local, visitante, golesLocal, golesVisitante}), arma la ronda siguiente.
 * Pensada para que el motor de partidos la llame apenas resuelva cada ronda.
 * Si ya era la Final, devuelve null (no hay ronda siguiente).
 */
export function siguienteRondaCopaLocal(pais, numeroRondaAnterior, resultadosRondaAnterior) {
  if (numeroRondaAnterior >= 5) return null; // la ronda 5 (Final) no tiene siguiente

  const ganadores = resultadosRondaAnterior.map((p) => {
    if (p.golesLocal === p.golesVisitante) {
      throw new Error("Copa local a partido unico no deberia terminar en empate sin definicion");
    }
    return p.golesLocal > p.golesVisitante ? p.local : p.visitante;
  });

  const partidos = [];
  for (let i = 0; i < ganadores.length / 2; i++) {
    partidos.push({ local: ganadores[i * 2], visitante: ganadores[i * 2 + 1] });
  }

  return {
    competicion: "copaLocal",
    pais,
    ronda: NOMBRES_RONDA_COPA_LOCAL[numeroRondaAnterior],
    numeroRonda: numeroRondaAnterior + 1,
    partidos,
  };
}

/**
 * Cupos de copa internacional (README_Competicion_y_Temporada.md §3).
 * Temporada 1 de una carrera nueva: todavia no hay tabla de posiciones real
 * ni campeon de copa local jugado, asi que (igual criterio que copa local)
 * se usa Valoracion_Equipo_Estrellas como variable de reemplazo para "1o/2o"
 * y "3o/4o" de liga. El "cupo adicional de campeon de copa local" de la
 * Copa Nivel 1 y el parametro opcional de repesca de paises Debiles NO se
 * aplican todavia (no hay forma de saber un campeon sin motor de partidos)
 * — quedan anotados como pendiente para cuando exista el cierre de
 * temporada real.
 */
export async function cuposCopaInternacional(nivel) {
  const equiposPorPaisOrdenados = async (pais) => {
    const div1 = await getEquiposPorPaisDivision(pais, 1);
    return [...div1].sort(
      (a, b) => Number(b.Valoracion_Equipo_Estrellas) - Number(a.Valoracion_Equipo_Estrellas)
    );
  };

  if (nivel === 1) {
    const cupos = [];
    for (const pais of PAISES_ELITE_O_FUERTE) {
      const ordenados = await equiposPorPaisOrdenados(pais);
      cupos.push(...ordenados.slice(0, 2).map(equipoKey));
    }
    return cupos; // 8 paises x 2 = 16
  }

  if (nivel === 2) {
    const cupos = [];
    for (const pais of PAISES_ELITE_O_FUERTE) {
      const ordenados = await equiposPorPaisOrdenados(pais);
      cupos.push(...ordenados.slice(2, 4).map(equipoKey));
    }
    for (const pais of PAISES_DEBIL) {
      const ordenados = await equiposPorPaisOrdenados(pais);
      cupos.push(...ordenados.slice(0, 2).map(equipoKey));
    }
    return cupos; // 8 paises x 2 + 2 paises x 2 = 20
  }

  throw new Error("nivel de copa internacional invalido: " + nivel);
}

/**
 * Reparte equipoKeys en `numGrupos` grupos de 4, intentando no repetir pais
 * dentro del mismo grupo (bombos simples por pais de origen, ya que el
 * README no define un sorteo real con bombos por rendimiento). Si un pais
 * aporta mas equipos que grupos disponibles, el resto cae donde haya lugar.
 */
function armarGrupos(equipoKeysConPais, numGrupos) {
  const grupos = Array.from({ length: numGrupos }, () => []);
  const porPais = new Map();
  for (const { key, pais } of equipoKeysConPais) {
    if (!porPais.has(pais)) porPais.set(pais, []);
    porPais.get(pais).push(key);
  }

  let indiceGrupo = 0;
  for (const keys of porPais.values()) {
    for (const key of keys) {
      // busca el proximo grupo que no tenga ya un equipo de este pais
      let intentos = 0;
      while (grupos[indiceGrupo].some((k2) => k2.split("||")[0] === key.split("||")[0]) && intentos < numGrupos) {
        indiceGrupo = (indiceGrupo + 1) % numGrupos;
        intentos++;
      }
      grupos[indiceGrupo].push(key);
      indiceGrupo = (indiceGrupo + 1) % numGrupos;
    }
  }
  return grupos;
}

const LETRAS_GRUPO = ["A", "B", "C", "D", "E"];

/**
 * Fase de grupos de una copa internacional: arma los grupos de 4 y el
 * fixture de 6 fechas (ida y vuelta, todos contra todos dentro del grupo).
 * El knockout (cuartos/semi/final) depende de quien clasifica de cada
 * grupo y se arma despues con avanzarKnockoutCopaInternacional().
 */
export async function generarCopaInternacional(nivel) {
  const numGrupos = nivel === 1 ? 4 : 5;
  const equipoKeys = await cuposCopaInternacional(nivel);
  const conPais = equipoKeys.map((key) => ({ key, pais: key.split("||")[0] }));
  const grupos = armarGrupos(conPais, numGrupos);

  const fechas = Array.from({ length: 6 }, () => []);
  grupos.forEach((equiposGrupo, iGrupo) => {
    const fechasGrupo = metodoCirculo(equiposGrupo); // 4 equipos -> 6 fechas, 2 partidos c/u
    fechasGrupo.forEach((partidos, iFecha) => {
      fechas[iFecha].push(
        ...partidos.map((p) => ({ ...p, grupo: LETRAS_GRUPO[iGrupo] }))
      );
    });
  });

  return {
    competicion: nivel === 1 ? "copaInternacionalN1" : "copaInternacionalN2",
    nivel,
    grupos: grupos.map((equiposGrupo, i) => ({ nombre: LETRAS_GRUPO[i], equipos: equiposGrupo })),
    fechasGrupos: fechas.map((partidos, i) => ({ fecha: i + 1, partidos })),
  };
}

const NOMBRES_RONDA_KNOCKOUT = ["Cuartos", "Semifinal", "Final"];

/**
 * A partir de la tabla de posiciones final de cada grupo (array de arrays,
 * uno por grupo, cada equipo con {equipoKey, puntos, difGoles, golesFavor}
 * ya ordenado de mejor a peor), arma el cuadro de cuartos de final.
 * Nivel 1: clasifican 1o y 2o de cada uno de los 4 grupos (8 equipos).
 * Nivel 2: clasifica el 1o de cada uno de los 5 grupos + los 3 mejores 2os
 * (por puntos, luego diferencia de gol) = 8 equipos.
 * El resto de las rondas (semifinal, final) se arman con
 * siguienteRondaKnockoutCopaInternacional() una vez jugados los cuartos.
 */
export function clasificadosAKnockout(nivel, tablasGrupos) {
  if (nivel === 1) {
    return tablasGrupos.flatMap((tabla) => tabla.slice(0, 2).map((t) => t.equipoKey));
  }

  const primeros = tablasGrupos.map((tabla) => tabla[0].equipoKey);
  const segundos = tablasGrupos
    .map((tabla) => tabla[1])
    .sort((a, b) => b.puntos - a.puntos || b.difGoles - a.difGoles || b.golesFavor - a.golesFavor)
    .slice(0, 3)
    .map((t) => t.equipoKey);

  return [...primeros, ...segundos]; // 5 + 3 = 8
}

/**
 * Arma los cruces de cuartos de final (ida y vuelta) a partir de los 8
 * clasificados. Emparejamiento simple: mitad de la lista contra la otra
 * mitad (no hay bombos de knockout definidos en el README).
 */
export function generarKnockoutCopaInternacional(nivel, equiposClasificados) {
  if (equiposClasificados.length !== 8) {
    throw new Error("El knockout de copa internacional necesita exactamente 8 clasificados");
  }
  const partidos = [];
  for (let i = 0; i < 4; i++) {
    partidos.push({ local: equiposClasificados[i], visitante: equiposClasificados[7 - i] });
  }
  return {
    competicion: nivel === 1 ? "copaInternacionalN1" : "copaInternacionalN2",
    nivel,
    ronda: "Cuartos",
    numeroRonda: 1,
    idaYVuelta: true,
    partidos,
  };
}

/**
 * Ronda siguiente del knockout (semifinal o final) a partir de los ganadores
 * de la ronda anterior (agregado ida+vuelta ya resuelto por el motor de
 * partidos). La final es partido unico en sede neutral (idaYVuelta: false).
 */
export function siguienteRondaKnockoutCopaInternacional(nivel, numeroRondaAnterior, ganadoresRondaAnterior) {
  if (numeroRondaAnterior >= 3) return null;
  const partidos = [];
  for (let i = 0; i < ganadoresRondaAnterior.length / 2; i++) {
    partidos.push({ local: ganadoresRondaAnterior[i * 2], visitante: ganadoresRondaAnterior[i * 2 + 1] });
  }
  const numeroRonda = numeroRondaAnterior + 1;
  return {
    competicion: nivel === 1 ? "copaInternacionalN1" : "copaInternacionalN2",
    nivel,
    ronda: NOMBRES_RONDA_KNOCKOUT[numeroRonda - 1],
    numeroRonda,
    idaYVuelta: numeroRonda < 3, // la final (ronda 3) es partido unico
    partidos,
  };
}

/**
 * Asigna la "semana" del calendario maestro (README_Fixture_y_Calendario.md
 * §4) a cada fecha ya generada. Simplificacion documentada (ver README §13):
 * como el motor de partidos resuelve todo por formula en una sola pasada
 * (no hay restriccion fisica real de "un equipo no puede jugar 2 veces la
 * misma semana"), las fechas de liga ocupan 1 semana cada una tal como
 * manda la tabla maestra (semanas 5-21 y 23-39), y las fechas de copa se
 * intercalan dentro de esa misma ventana en vez de pelear por semanas
 * libres que el calendario maestro no les reserva aparte.
 *   - Semanas 1-4: pretemporada (sin partidos).
 *   - Semanas 5-21 (17): fechas de liga 1-17 (ida), 1 por semana.
 *   - Semanas 5-10: fechas de grupos de copa internacional (6 fechas de
 *     cada nivel, repartidas lo mas parejo posible).
 *   - Semanas 11-15: rondas 1-2 de copa local (32avos y 16avos).
 *   - Semana 22: ventana corta de transferencias (sin partidos).
 *   - Semanas 23-39 (17): fechas de liga 18-34 (vuelta), 1 por semana.
 *   - Semanas 23-29: knockout de copas internacionales (cuartos ida/vuelta,
 *     semi ida/vuelta, final) conforme se van jugando los grupos.
 *   - Semanas 30-34: rondas 3-5 de copa local (8avos, cuartos, semi, final)
 *     + semana de margen.
 *   - Semana 40: cierre de temporada.
 */
export function semanaDeFechaLiga(fecha) {
  // fecha 1-17 -> semanas 5-21 ; fecha 18-34 -> semanas 23-39
  if (fecha <= 17) return 4 + fecha;
  return 22 + (fecha - 17);
}

export function semanaDeFechaGrupoCopa(fecha) {
  return 4 + fecha; // 1-6 -> semanas 5-10
}

export function semanaDeRondaCopaLocal(numeroRonda) {
  // 1 (32avos) y 2 (16avos) caen en la primera mitad del calendario (no
  // dependen de ningun resultado todavia); 3-5 son orientativas (dependen
  // de que el motor de partidos ya haya resuelto las rondas anteriores) y
  // se re-fechan en el momento en vez de reservarles semana fija.
  return 10 + numeroRonda; // 1->11, 2->12
}

/**
 * Genera el calendario completo de una temporada (las 40 ligas + las 10
 * copas locales con su ronda inicial + las 2 copas internacionales con su
 * fase de grupos) y lo persiste en la store "partidos". Borra cualquier
 * calendario anterior de esa misma temporada antes de escribir el nuevo
 * (pensado para poder re-generar sin duplicar filas).
 */
export async function generarCalendarioTemporada(temporada) {
  const paises = [...new Set([...PAISES_ELITE_O_FUERTE, ...PAISES_DEBIL])];
  const filas = [];

  // 1) Liga: 40 divisiones (10 paises x 4 divisiones)
  for (const pais of paises) {
    for (let division = 1; division <= 4; division++) {
      const fechas = await generarFixtureLiga(pais, division);
      for (const f of fechas) {
        filas.push(...filaPartidoDesdeFecha(temporada, f, semanaDeFechaLiga(f.fecha)));
      }
    }
  }

  // 2) Copa local: ronda 1 (32avos) de cada uno de los 10 paises
  for (const pais of paises) {
    const ronda1 = await generarCopaLocal(pais);
    filas.push(...filasPartidoDesdeRondaCopaLocal(temporada, ronda1, semanaDeRondaCopaLocal(1)));
  }

  // 3) Copas internacionales: fase de grupos (nivel 1 y 2)
  for (const nivel of [1, 2]) {
    const copa = await generarCopaInternacional(nivel);
    for (const fg of copa.fechasGrupos) {
      filas.push(...filasPartidoDesdeFechaGrupo(temporada, copa, fg, semanaDeFechaGrupoCopa(fg.fecha)));
    }
  }

  await clearStore("partidos"); // (ver nota arriba: borra TODO partidos, no solo esta temporada — unica temporada soportada por ahora)
  await putRecords("partidos", filas);

  return {
    totalPartidosLiga: filas.filter((f) => f.competicion === "liga").length,
    totalPartidosCopaLocal: filas.filter((f) => f.competicion === "copaLocal").length,
    totalPartidosCopaN1: filas.filter((f) => f.competicion === "copaInternacionalN1").length,
    totalPartidosCopaN2: filas.filter((f) => f.competicion === "copaInternacionalN2").length,
    totalFilas: filas.length,
  };
}

function filaPartidoDesdeFecha(temporada, fechaLiga, semana) {
  return fechaLiga.partidos.map((p) => ({
    temporada,
    semana,
    competicion: "liga",
    pais: fechaLiga.pais,
    division: fechaLiga.division,
    fecha: fechaLiga.fecha,
    local: p.local,
    visitante: p.visitante,
    equiposEnPartido: [p.local, p.visitante],
    jugado: false,
    golesLocal: null,
    golesVisitante: null,
  }));
}
function filasPartidoDesdeRondaCopaLocal(temporada, ronda, semana) {
  return ronda.partidos.map((p) => ({
    temporada,
    semana,
    competicion: "copaLocal",
    pais: ronda.pais,
    ronda: ronda.ronda,
    numeroRonda: ronda.numeroRonda,
    local: p.local,
    visitante: p.visitante,
    equiposEnPartido: [p.local, p.visitante],
    jugado: false,
    golesLocal: null,
    golesVisitante: null,
  }));
}

function filasPartidoDesdeFechaGrupo(temporada, copa, fechaGrupo, semana) {
  return fechaGrupo.partidos.map((p) => ({
    temporada,
    semana,
    competicion: copa.competicion,
    nivel: copa.nivel,
    grupo: p.grupo,
    fecha: fechaGrupo.fecha,
    local: p.local,
    visitante: p.visitante,
    equiposEnPartido: [p.local, p.visitante],
    jugado: false,
    golesLocal: null,
    golesVisitante: null,
  }));
}

/** Todos los partidos (jugados o no) de un equipo en la temporada actual. */
export async function getPartidosDeEquipo(equipoKeyBuscado) {
  const todos = await getRecordsByIndex("partidos", "byEquipo", equipoKeyBuscado);
  return todos.sort((a, b) => a.semana - b.semana);
}

/** El proximo partido sin jugar de un equipo (o null si no le queda ninguno cargado). */
export async function getProximoPartido(equipoKeyBuscado) {
  const partidos = await getPartidosDeEquipo(equipoKeyBuscado);
  return partidos.find((p) => !p.jugado) || null;
}

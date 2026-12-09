// storage.js
// Capa de almacenamiento: IndexedDB como base de datos viva de la partida,
// mas exportar/importar un respaldo en JSON (ver README seccion 5).
//
// Object stores:
//  - "carrera":    1 sola fila (id="current") con los datos de la partida:
//                  DT, equipo/pais/liga elegidos, temporada de inicio, fecha interna.
//  - "equipos":    filas de equipos.csv ya cargadas (keyPath "Equipo"). Por ahora
//                  solo se persiste el equipo del usuario (ver dataLoader.js).
//  - "jugadores":  filas de jugadores.csv del equipo del usuario (keyPath
//                  autoincremental, indexadas por "Equipo"). Los jugadores
//                  rivales se consultan en memoria y no se escriben aca salvo
//                  que se fichen/asciendan al equipo del usuario.
//  - "transacciones" (Fase 1.2, Oficina): libro contable del club, keyPath
//                  autoincremental. Cada fila: tipo, descripcion, fecha,
//                  valorEntradas, valorSalidas, saldo.
//  - "negociaciones" (Fase 1.2, Plantilla y transferencias): ofertas de
//                  transferencia/cesion iniciadas por el usuario hacia
//                  jugadores rivales. keyPath autoincremental. Sin un
//                  calendario de temporada todavia (eso es Fase 2), quedan
//                  en estado "pendiente" hasta que ese sistema exista.
//  - "eventos" (Fase 1.2, sistema de noticias): feed de hechos discretos que
//                  van generando las demas pantallas, clasificados en las 4
//                  categorias de docs/diseno/README_Competicion_y_Temporada.md
//                  seccion 8 (Resultados / Transferencias / Gestion / Otros
//                  equipos y gestion interna). keyPath autoincremental.
//  - "marcasInteres" (Fase 1.2, Academia juvenil): jugadores filiales rivales
//                  marcados como "interesante" por el usuario. keyPath =
//                  playerKey (ver playerUtils.js), porque esos jugadores no
//                  viven en la store "jugadores" (son rivales, no se fichan).
//  - "partidos" (Fase 1.3, fixture.js): todo partido generado para la
//                  temporada actual (liga + copa local + copas
//                  internacionales), jugado o no. keyPath autoincremental,
//                  indexado por temporada y por semana del calendario
//                  maestro. Ver fixture.js para el formato de cada fila.
//  - "posiciones" (Fase 1.3, fixture.js): tabla de posiciones de liga por
//                  pais+division+equipo+temporada. keyPath = string
//                  "temporada|pais|division|equipoKey".
//  - "estadoJugadores" (Fase 1.3, motorPartidos.js): estado dinamico de UN
//                  jugador que cambia partido a partido (cansancio, moral,
//                  lesion, suspension, estadisticas acumuladas de
//                  temporada). keyPath = string, "own:<_id>" para jugadores
//                  propios (ver miEquipo.js) o "rival:<playerKey>" para
//                  jugadores rivales (ver playerUtils.js) — se arma la
//                  primera vez que ese jugador participa de un partido
//                  simulado; antes de eso se usan los valores base del CSV.

const DB_NAME = "futbolManagerDB";
const DB_VERSION = 4;

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains("carrera")) {
        db.createObjectStore("carrera", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("equipos")) {
        db.createObjectStore("equipos", { keyPath: "Equipo" });
      }
      if (!db.objectStoreNames.contains("jugadores")) {
        const store = db.createObjectStore("jugadores", {
          keyPath: "_id",
          autoIncrement: true,
        });
        store.createIndex("byEquipo", "Equipo", { unique: false });
      }
      if (!db.objectStoreNames.contains("transacciones")) {
        db.createObjectStore("transacciones", { keyPath: "_id", autoIncrement: true });
      }
      if (!db.objectStoreNames.contains("negociaciones")) {
        db.createObjectStore("negociaciones", { keyPath: "_id", autoIncrement: true });
      }
      if (!db.objectStoreNames.contains("eventos")) {
        db.createObjectStore("eventos", { keyPath: "_id", autoIncrement: true });
      }
      if (!db.objectStoreNames.contains("marcasInteres")) {
        db.createObjectStore("marcasInteres", { keyPath: "playerKey" });
      }
      if (!db.objectStoreNames.contains("partidos")) {
        const store = db.createObjectStore("partidos", { keyPath: "_id", autoIncrement: true });
        store.createIndex("byTemporada", "temporada", { unique: false });
        store.createIndex("bySemana", ["temporada", "semana"], { unique: false });
        store.createIndex("byEquipo", "equiposEnPartido", { unique: false, multiEntry: true });
      }
      if (!db.objectStoreNames.contains("posiciones")) {
        db.createObjectStore("posiciones", { keyPath: "_clave" });
      }
      if (!db.objectStoreNames.contains("estadoJugadores")) {
        db.createObjectStore("estadoJugadores", { keyPath: "_clave" });
      }
    };

    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror = (event) => reject(event.target.error);
  });

  return dbPromise;
}

function tx(storeName, mode) {
  return openDB().then((db) => db.transaction(storeName, mode).objectStore(storeName));
}

export function putRecord(storeName, record) {
  return tx(storeName, "readwrite").then(
    (store) =>
      new Promise((resolve, reject) => {
        const req = store.put(record);
        req.onsuccess = () => resolve(record);
        req.onerror = (e) => reject(e.target.error);
      })
  );
}

export function putRecords(storeName, records) {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const store = db.transaction(storeName, "readwrite").objectStore(storeName);
        records.forEach((r) => store.put(r));
        store.transaction.oncomplete = () => resolve(records.length);
        store.transaction.onerror = (e) => reject(e.target.error);
      })
  );
}

export function getRecord(storeName, key) {
  return tx(storeName, "readonly").then(
    (store) =>
      new Promise((resolve, reject) => {
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = (e) => reject(e.target.error);
      })
  );
}

export function getAllRecords(storeName) {
  return tx(storeName, "readonly").then(
    (store) =>
      new Promise((resolve, reject) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = (e) => reject(e.target.error);
      })
  );
}

export function getRecordsByIndex(storeName, indexName, value) {
  return tx(storeName, "readonly").then(
    (store) =>
      new Promise((resolve, reject) => {
        const req = store.index(indexName).getAll(value);
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = (e) => reject(e.target.error);
      })
  );
}

export function deleteRecord(storeName, key) {
  return tx(storeName, "readwrite").then(
    (store) =>
      new Promise((resolve, reject) => {
        const req = store.delete(key);
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject(e.target.error);
      })
  );
}

export function clearStore(storeName) {
  return tx(storeName, "readwrite").then(
    (store) =>
      new Promise((resolve, reject) => {
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject(e.target.error);
      })
  );
}

/** Devuelve el registro de la carrera actual (o null si no hay ninguna). */
export function getCarreraActual() {
  return getRecord("carrera", "current");
}

export function guardarCarreraActual(data) {
  return putRecord("carrera", { id: "current", ...data });
}

/**
 * Arma un objeto plano con todo el estado guardado (las 3 object stores),
 * listo para bajar como archivo .json de respaldo.
 */
const STORES_RESPALDO = [
  "carrera",
  "equipos",
  "jugadores",
  "transacciones",
  "negociaciones",
  "eventos",
  "marcasInteres",
  "partidos",
  "posiciones",
  "estadoJugadores",
];

export async function exportarRespaldo() {
  const resultados = await Promise.all(STORES_RESPALDO.map((s) => getAllRecords(s)));
  const data = {
    _tipo: "futbol-manager-respaldo",
    _version: 4,
    _exportadoEn: new Date().toISOString(),
  };
  STORES_RESPALDO.forEach((s, i) => {
    data[s] = resultados[i];
  });
  return data;
}

/**
 * Reemplaza todo lo que haya en IndexedDB por el contenido de un respaldo
 * previamente exportado con exportarRespaldo(). Soporta tanto respaldos
 * _version 1 (Fase 1.1, solo carrera/equipos/jugadores) como _version 2
 * (Fase 1.2 en adelante) -- a los stores nuevos que no vengan en un
 * respaldo viejo simplemente se los deja vacios.
 */
export async function importarRespaldo(data) {
  if (!data || data._tipo !== "futbol-manager-respaldo") {
    throw new Error("El archivo no es un respaldo valido de Futbol Manager.");
  }

  await Promise.all(STORES_RESPALDO.map((s) => clearStore(s)));

  for (const s of STORES_RESPALDO) {
    if (data[s]?.length) await putRecords(s, data[s]);
  }

  return true;
}

/** Dispara la descarga de un archivo .json con el respaldo actual. */
export async function descargarRespaldo(nombreArchivo = "futbol-manager-respaldo.json") {
  const data = await exportarRespaldo();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Lee un archivo .json elegido por el usuario (input type=file) y lo importa. */
export async function importarRespaldoDesdeArchivo(file) {
  const texto = await file.text();
  const data = JSON.parse(texto);
  return importarRespaldo(data);
}

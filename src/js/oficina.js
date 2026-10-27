// oficina.js
// Logica de datos de la subpantalla Oficina: libro contable (ledger),
// catalogo de gastos opcionales y generador de ofertas de patrocinio.
// Ver docs/diseno/README_Economia_y_Transferencias.md §5-6 y
// docs/diseno/README_Infraestructura_y_Adquisiciones.md.

import { getAllRecords, putRecord } from "./storage.js";

/** Todas las transacciones, de mas reciente a mas antigua. */
export async function getTransaccionesOrdenadas() {
  const todas = await getAllRecords("transacciones");
  return todas.sort((a, b) => b.creadoEn - a.creadoEn);
}

/** Saldo acumulado actual (el de la transaccion cronologicamente mas reciente). */
export async function getSaldoActual() {
  const ordenadas = await getTransaccionesOrdenadas();
  return ordenadas.length ? ordenadas[0].saldo : 0;
}

export async function getTotalGastosAFecha() {
  const todas = await getAllRecords("transacciones");
  return todas.reduce((acc, t) => acc + (Number(t.valorSalidas) || 0), 0);
}

export async function getTotalIngresosAFecha() {
  const todas = await getAllRecords("transacciones");
  return todas.reduce((acc, t) => acc + (Number(t.valorEntradas) || 0), 0);
}

/**
 * Registra una transaccion nueva, calculando el saldo acumulado a partir
 * del saldo anterior (saldo_nuevo = saldo_anterior + entradas - salidas).
 */
export async function registrarTransaccion({ tipo, descripcion, fecha, valorEntradas = 0, valorSalidas = 0 }) {
  const saldoAnterior = await getSaldoActual();
  const saldo = saldoAnterior + valorEntradas - valorSalidas;
  return putRecord("transacciones", {
    tipo,
    descripcion,
    fecha,
    valorEntradas,
    valorSalidas,
    saldo,
    creadoEn: Date.now(),
  });
}

/**
 * Catalogo de gastos opcionales (Fase 1.2): un recorte chico del listado
 * completo de ampliaciones de README_Economia_y_Transferencias.md §6,
 * como ejemplo jugable. El costo es un valor de referencia fijo (no
 * escala por division/pais todavia) — ampliar esta tabla es sencillo.
 */
export const CATALOGO_GASTOS_OPCIONALES = [
  { id: "aux-contabilidad", categoria: "Salarios administrativos", nombre: "Auxiliar de contabilidad", costoMensual: 400, impactoJunta: 2, impactoAficion: 0 },
  { id: "aux-legal", categoria: "Salarios administrativos", nombre: "Auxiliar del equipo legal", costoMensual: 450, impactoJunta: 2, impactoAficion: 0 },
  { id: "clinica-fisio", categoria: "Salarios de gestión", nombre: "Clínica de fisioterapia externa", costoMensual: 1200, impactoJunta: 1, impactoAficion: 1 },
  { id: "entrenador-arqueros", categoria: "Salarios de gestión", nombre: "Entrenador especializado de arqueros", costoMensual: 1500, impactoJunta: 1, impactoAficion: 2 },
  { id: "equipo-ojeadores", categoria: "Salarios de gestión", nombre: "Equipo de ojeadores especializados", costoMensual: 2000, impactoJunta: 2, impactoAficion: 1 },
  { id: "capataz-mantenimiento", categoria: "Salarios operativos", nombre: "Capataz de mantenimiento del estadio", costoMensual: 800, impactoJunta: 1, impactoAficion: 0 },
  { id: "aa-camerinos", categoria: "Mantenimiento de instalaciones", nombre: "Aire acondicionado para camerinos", costoMensual: 300, impactoJunta: 0, impactoAficion: 2 },
  { id: "marketing-propio", categoria: "Marketing", nombre: "Equipo de marketing propio", costoMensual: 2500, impactoJunta: 2, impactoAficion: 3 },
];

/**
 * Genera 3 ofertas de patrocinio "al azar" (deterministicas por equipo,
 * para no romper si se repinta la pantalla) segun Nivel_Equipo y division
 * del club — ver README_Economia_y_Transferencias.md §5.
 */
export function generarOfertasPatrocinio(equipoRow) {
  const nivel = equipoRow?.Nivel_Equipo || "Medio";
  const base = { Alto: 180000, Medio: 90000, Bajo: 40000 }[nivel] || 90000;

  return [
    {
      id: "patrocinio-conservador",
      nombre: "Patrocinador local (conservador)",
      montoAnual: Math.round(base * 0.7),
      gastoMinimoCategoria: null,
      descripcion: "Monto fijo, sin exigencias de gasto mínimo.",
    },
    {
      id: "patrocinio-estandar",
      nombre: "Marca regional (estándar)",
      montoAnual: Math.round(base * 1.0),
      gastoMinimoCategoria: "Marketing",
      gastoMinimoValor: Math.round(base * 0.1),
      descripcion: "Exige un gasto mínimo anual en Marketing; si no se cumple, penaliza Junta/Afición.",
    },
    {
      id: "patrocinio-agresivo",
      nombre: "Marca internacional (agresivo)",
      montoAnual: Math.round(base * 1.4),
      gastoMinimoCategoria: "Marketing",
      gastoMinimoValor: Math.round(base * 0.2),
      descripcion: "El monto más alto, pero exige el doble de gasto mínimo en Marketing.",
    },
  ];
}

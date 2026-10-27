// csv.js
// Parser de CSV minimo pero robusto: quita el BOM UTF-8 (los CSV del dataset
// vienen guardados como "UTF-8 con BOM" — ver README.md seccion 5 / Fase 0)
// y soporta campos entre comillas con comas o comillas escapadas dentro,
// por si el dataset completo llega a necesitarlo mas adelante.

/**
 * Convierte el texto crudo de un CSV en un array de objetos, usando la
 * primera fila como encabezados.
 * @param {string} text
 * @returns {Array<Object>}
 */
export function parseCSV(text) {
  if (!text) return [];

  // Quitar BOM UTF-8 si esta presente (EF BB BF -> ﻿ al decodificar).
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  const rows = parseRows(text);
  if (rows.length === 0) return [];

  const headers = rows[0].map((h) => h.trim());
  const out = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    // Saltar lineas vacias finales (comunes al final de un CSV exportado).
    if (row.length === 1 && row[0] === "") continue;

    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c] !== undefined ? row[c] : "";
    }
    out.push(obj);
  }

  return out;
}

/**
 * Parser caracter a caracter: separa el texto en filas de celdas,
 * respetando comillas dobles (con comas, saltos de linea o comillas
 * escapadas "" dentro de un campo entre comillas).
 */
function parseRows(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      // ignorar, el \n que sigue cierra la fila
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  // Ultima celda/fila si el archivo no termina en salto de linea.
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

/**
 * Helper para parsear un numero de un CSV sin romper si viene vacio.
 */
export function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

// colorUtils.js
// Traduce los nombres de colores en español que usa el dataset
// (ver README_Dataset.md seccion 4.2, paleta de 16 colores institucionales)
// a valores CSS, para pintar el circulo de colores del equipo.

const COLOR_MAP = {
  Rojo: "#d7263d",
  Azul: "#1d4e89",
  Verde: "#1f7a3f",
  Amarillo: "#f2c14e",
  Blanco: "#f5f5f0",
  Negro: "#1a1a1a",
  Celeste: "#4fb6e8",
  Dorado: "#c9a227",
  Plateado: "#b9bcc2",
  Violeta: "#6a3fa0",
  Granate: "#6e1423",
  Naranja: "#e8731a",
  Rosado: "#e86aa6",
  Turquesa: "#2bb3a3",
  "Bordó": "#6b2737",
  Gris: "#7a7a7a",
};

/**
 * Convierte "Color1 y Color2" (formato del dataset) en un gradiente CSS de
 * dos mitades, para usar como background-image de un circulo/insignia.
 */
export function coloresEquipoAGradiente(coloresStr) {
  if (!coloresStr) return "#333";
  const partes = coloresStr.split(" y ").map((c) => c.trim());
  const hex1 = COLOR_MAP[partes[0]] || "#333";
  const hex2 = COLOR_MAP[partes[1]] || hex1;
  return `linear-gradient(90deg, ${hex1} 50%, ${hex2} 50%)`;
}

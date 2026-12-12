/** Cores de cliente (empresa): 8, fortes, uma por cliente. Nenhuma se repete nas etiquetas. Mudou? Atualize a migração 0006. */
export const COMPANY_PALETTE = [
  { hex: "#2563eb", name: "Azul" },
  { hex: "#16a34a", name: "Verde" },
  { hex: "#ea580c", name: "Laranja" },
  { hex: "#9333ea", name: "Roxo" },
  { hex: "#db2777", name: "Rosa" },
  { hex: "#0891b2", name: "Ciano" },
  { hex: "#ca8a04", name: "Amarelo" },
  { hex: "#475569", name: "Grafite" },
];

/** Cores de etiqueta: 10, só delas. */
export const LABEL_PALETTE = [
  { hex: "#dc2626", name: "Vermelho" },
  { hex: "#4f46e5", name: "Índigo" },
  { hex: "#0d9488", name: "Verde-água" },
  { hex: "#65a30d", name: "Lima" },
  { hex: "#d97706", name: "Âmbar" },
  { hex: "#be123c", name: "Carmim" },
  { hex: "#0284c7", name: "Celeste" },
  { hex: "#7c3aed", name: "Violeta" },
  { hex: "#c026d3", name: "Magenta" },
  { hex: "#92400e", name: "Marrom" },
];

export const COMPANY_COLORS = COMPANY_PALETTE.map((c) => c.hex);
export const LABEL_COLORS = LABEL_PALETTE.map((c) => c.hex);
export const colorName = (hex: string) =>
  [...COMPANY_PALETTE, ...LABEL_PALETTE].find((c) => c.hex === hex)?.name ?? "Cor extra";

const toHex = (h: number, s: number, l: number) => {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
};

/**
 * Cor de um cliente novo: sorteia entre as 8 que ainda estão livres. Com as 8 em uso (não deve passar de 8
 * clientes), gera uma cor aleatória que não seja de nenhum cliente nem das etiquetas.
 */
export function pickCompanyColor(used: string[], random = Math.random): string {
  const free = COMPANY_COLORS.filter((c) => !used.includes(c));
  if (free.length) return free[Math.floor(random() * free.length)];
  for (;;) {
    const c = toHex(Math.floor(random() * 360), 0.65, 0.45);
    if (!used.includes(c) && !LABEL_COLORS.includes(c)) return c;
  }
}

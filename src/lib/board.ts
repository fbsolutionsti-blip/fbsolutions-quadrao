import type { Card, CardStatus } from "./types";

const GAP = 1024;

export const STATUS: { id: CardStatus; label: string }[] = [
  { id: "todo", label: "A fazer" },
  { id: "doing", label: "Fazendo" },
  { id: "done", label: "Feito" },
];

/** Cartões de uma seção do quadro (cliente + status), na ordem manual. */
export const section = (cards: Card[], companyId: string | null, status: CardStatus) =>
  cards.filter((c) => c.companyId === companyId && c.status === status).sort((a, b) => a.position - b.position);

/** Posição no fim de uma seção. */
export const endPosition = (cards: Card[], companyId: string | null, status: CardStatus) =>
  Math.max(0, ...section(cards, companyId, status).map((c) => c.position)) + GAP;

/**
 * Posição ao soltar `movingId` numa seção já ordenada: antes (ou depois, com `after`) de `overId`;
 * sem `overId`, no fim. A lista pode conter o próprio cartão movido.
 */
export function dropPosition(list: Card[], movingId: string, overId: string | null, after: boolean): number {
  const rest = list.filter((c) => c.id !== movingId);
  let i = overId ? rest.findIndex((c) => c.id === overId) : -1;
  if (i === -1) i = rest.length;
  else if (after) i++;
  const prev = rest[i - 1]?.position;
  const next = rest[i]?.position;
  if (prev === undefined && next === undefined) return GAP;
  if (prev === undefined) return next! - GAP;
  if (next === undefined) return prev + GAP;
  return (prev + next) / 2;
}

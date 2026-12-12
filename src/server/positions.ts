export const GAP = 1024;

/** Posição para inserir entre dois vizinhos (null = ponta da lista). */
export function positionBetween(prev: number | null, next: number | null): number {
  if (prev === null && next === null) return GAP;
  if (prev === null) return next! / 2;
  if (next === null) return prev + GAP;
  return (prev + next) / 2;
}

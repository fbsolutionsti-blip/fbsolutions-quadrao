import { requireUser } from "@/server/auth";
import { api } from "@/server/http";
import { getMainBoard, listWeeks, purgeExpiredDone } from "@/server/service";

/** Histórico: concluídas (somem 2 meses depois de concluídas), mais recente primeiro, e as semanas fechadas. */
export const GET = api(async () => {
  await requireUser();
  await purgeExpiredDone();
  const [board, weeks] = await Promise.all([getMainBoard("done"), listWeeks()]);
  return { cards: board.cards, weeks };
});

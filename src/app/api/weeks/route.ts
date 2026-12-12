import { z } from "zod";
import { requireUser } from "@/server/auth";
import { api, body } from "@/server/http";
import { closeWeek } from "@/server/service";

/** Fechar semana (os dois usuários): conclui as tarefas escolhidas em Feito e registra a semana. */
export const POST = api(async (req: Request) => {
  const user = await requireUser();
  const { cardIds } = await body(req, z.object({ cardIds: z.array(z.string().uuid()).max(500) }));
  return Response.json(await closeWeek(user.id, cardIds), { status: 201 });
});

import { requireUser } from "@/server/auth";
import { api, body } from "@/server/http";
import { createCard, newCardSchema } from "@/server/service";

/** Nova tarefa: entra no fim da seção (cliente + status) dela. */
export const POST = api(async (req: Request) => {
  await requireUser();
  const input = await body(req, newCardSchema);
  return Response.json({ card: await createCard(input) }, { status: 201 });
});

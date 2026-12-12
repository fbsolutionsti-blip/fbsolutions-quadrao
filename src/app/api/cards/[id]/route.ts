import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/server/auth";
import { db, schema } from "@/server/db";
import { api, body, found, HttpError } from "@/server/http";
import { STATUSES } from "@/server/service";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  companyId: z.string().uuid().nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  status: z.enum(STATUSES).optional(), // mover de seção (A fazer, Fazendo, Feito)
  position: z.number().finite().optional(),
  archived: z.boolean().optional(),
  completed: z.boolean().optional(), // concluir (só em Feito) ou reabrir
});

export const PATCH = api(async (req: Request, ctx: RouteContext<"/api/cards/[id]">) => {
  await requireUser();
  const { completed, ...rest } = await body(req, patchSchema);
  const patch: Partial<typeof schema.cards.$inferInsert> = rest;
  const id = (await ctx.params).id;
  if (completed !== undefined) {
    patch.completedAt = completed ? new Date() : null;
    patch.weekId = null; // concluída avulsa aguarda o próximo fechamento; reaberta sai da semana
  }
  if (!Object.keys(patch).length) return { ok: true };
  if (completed) {
    const [card] = await db().select({ status: schema.cards.status }).from(schema.cards).where(eq(schema.cards.id, id));
    if ((patch.status ?? found(card, "Cartão").status) !== "done")
      throw new HttpError(409, "Só dá para concluir tarefas em Feito");
  }
  if (patch.companyId)
    found((await db().select().from(schema.companies).where(eq(schema.companies.id, patch.companyId)))[0], "Cliente");
  const [row] = await db().update(schema.cards).set(patch).where(eq(schema.cards.id, id)).returning();
  return { card: found(row, "Cartão") };
});

export const DELETE = api(async (_req: Request, ctx: RouteContext<"/api/cards/[id]">) => {
  await requireUser();
  const [row] = await db()
    .delete(schema.cards)
    .where(eq(schema.cards.id, (await ctx.params).id))
    .returning();
  found(row, "Cartão");
});
